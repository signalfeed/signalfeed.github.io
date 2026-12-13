// PDF.js 4.10.38 (Apache-2.0, Mozilla), self-hosted; byte-identical to the npm pdfjs-dist@4.10.38 build files.
// Load the PDF engine only after a visitor chooses a file.
let pdfjsPromise;
function loadPdfEngine() {
  if (!pdfjsPromise) pdfjsPromise = import("./assets/vendor/pdfjs-4.10.38/pdf.min.mjs").then(lib => {
    lib.GlobalWorkerOptions.workerSrc = "./assets/vendor/pdfjs-4.10.38/pdf.worker.min.mjs";
    return lib;
  }).catch(() => {
    pdfjsPromise = null;
    throw new Error("The checker could not load. Check your connection, reload this page and try again.");
  });
  return pdfjsPromise;
}
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const plain = s => String(s).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
const MAX_BATCH = 10;
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PAGES = 300;
const ICON = {ok: "Found", bad: "Problem", warn: "Review"};
function signalResult(label, state) {
  // A clear scan signal must not read as “Possible scanned pages — Found”.
  if (state === "ok" && ["Possible scanned pages", "Table header tags", "Figure alt text"].includes(label)) return "No flag";
  return ICON[state];
}
const count = (n, one, many) => n + " " + (n === 1 ? one : (many || one + "s"));
const reviewLine = n => n === 1 ? "1 item needs review." : n + " items need review.";

let currentCheck = null;
let view = {list: [], batch: false};

const FIX = {
  "Structure tags": ["Add structure tags where a page has meaningful content without tags.", "automatic-pdf-accessibility-rebuild.html"],
  "Marked as tagged": ["Check the tag structure before marking the document as tagged.", "automatic-pdf-accessibility-rebuild.html"],
  "Document language": ["Check the default language in the file properties and set it if missing.", "verapdf-pdf-ua-errors.html"],
  "Document title": ["Add a title that describes the document.", "verapdf-pdf-ua-errors.html"],
  "Title shown instead of file name": ["Set the document to display its title when opened.", "verapdf-pdf-ua-errors.html"],
  "Possible scanned pages": ["Check for scans. Use text recognition where needed, then tag the content in reading order.", "scanned-minutes-accessible.html"],
  "Pages with no text": ["Check for blank pages and add a text equivalent for meaningful content.", "scanned-minutes-accessible.html"],
  "Heading tags": ["Tag headings in order, from H1 down.", "accessible-word-to-pdf.html"],
  "Figure alt text": ["Add alt text to informative images and mark decorative ones.", "accessible-word-to-pdf.html"],
  "Table header tags": ["Check that header cells are tagged and linked to the right rows or columns.", "accessible-budget-tables.html"]
};

function fixItems(rows) {
  return rows.filter(r => r[1] !== "ok")
    .sort((a, b) => (a[1] === "bad" ? 0 : 1) - (b[1] === "bad" ? 0 : 1))
    .map(r => {
      const f = FIX[r[0]] || ["Review this item before delivery.", "title-ii-pdf-guide.html"];
      return {label: r[0], state: r[1], action: f[0], url: f[1]};
    });
}

function releaseCheck(run) {
  if (run.task && !run.cleanup) run.cleanup = run.task.destroy().catch(() => {});
  return run.cleanup;
}
function finishCheck(run) {
  if (currentCheck !== run) return;
  currentCheck = null;
  $("file").disabled = false;
  $("cancel-check").hidden = true;
  $("check-progress").hidden = true;
  $("results").setAttribute("aria-busy", "false");
}

function walk(node, out) {
  if (!node) return;
  if (node.role) { out.roles[node.role] = (out.roles[node.role] || 0) + 1;
    if (node.role === "Figure") { out.figures++; if (node.alt && node.alt.trim()) out.alts++; }
    if (node.role === "Table") { out.tables++; if (hasRole(node, "TH")) out.tablesWithTH++; } }
  if (node.lang) out.langs.add(node.lang);
  (node.children || []).forEach(c => walk(c, out));
}
function hasRole(node, role) { return (node.children || []).some(c => c.role === role || hasRole(c, role)); }

function findLang(bytes) {
  // The catalog's /Lang is often uncompressed; when it is inside a compressed object stream we can't see it here.
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 4000000)));
  const m = head.match(/\/Lang\s*\(([^)]{2,20})\)/) || head.match(/\/Lang\s*<([0-9A-Fa-f]{4,80})>/);
  if (!m) return null;
  if (/^[0-9A-Fa-f]+$/.test(m[1]) && m[0].includes("<")) {
    let s = ""; const h = m[1].replace(/^FEFF/i, "");
    for (let i = 0; i < h.length; i += 4) s += String.fromCharCode(parseInt(h.substr(i, 4), 16));
    return s;
  }
  return m[1];
}

async function analyze(file, run, batch, label) {
  $("status").textContent = "Loading the checker for " + file.name + "...";
  const pdfjsLib = await loadPdfEngine();
  if (run.cancelled) return;
  $("status").textContent = "Reading " + file.name + "...";
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (run.cancelled) return;
  const lang = findLang(bytes);
  run.task = pdfjsLib.getDocument({data: bytes, isEvalSupported: false});
  const doc = await run.task.promise;
  if (run.cancelled) return;
  const meta = await doc.getMetadata().catch(() => ({}));
  const mark = await doc.getMarkInfo().catch(() => null);
  const prefs = await (doc.getViewerPreferences ? doc.getViewerPreferences() : Promise.resolve(null)).catch(() => null);
  if (run.cancelled) return;
  const out = {roles: {}, figures: 0, alts: 0, tables: 0, tablesWithTH: 0, langs: new Set()};
  let taggedPages = 0, lowTextImage = [], noTextPages = [], images = 0;
  const pages = Math.min(doc.numPages, MAX_PAGES);
  if (!batch) {
    $("check-progress").max = pages;
    $("check-progress").hidden = false;
    $("check-progress").setAttribute("aria-label", "PDF pages checked");
  }
  for (let i = 1; i <= pages; i++) {
    if (run.cancelled) return;
    $("status").textContent = (label ? label + ": " : "") + "checking page " + i + " of " + pages + "...";
    const page = await doc.getPage(i);
    const tree = await page.getStructTree().catch(() => null);
    if (tree && tree.children && tree.children.length) { taggedPages++; walk(tree, out); }
    const text = await page.getTextContent();
    const words = text.items.map(t => t.str).join(" ").trim().split(/\s+/).filter(Boolean).length;
    const ops = await page.getOperatorList();
    const hasImg = ops.fnArray.some(f => f === pdfjsLib.OPS.paintImageXObject || f === pdfjsLib.OPS.paintJpegXObject || f === pdfjsLib.OPS.paintInlineImageXObject);
    if (hasImg) images++;
    if (hasImg && words <= 20) lowTextImage.push(i);
    else if (words === 0) noTextPages.push(i);
    if (run.cancelled) return;
    if (!batch) $("check-progress").value = i;
  }
  if (run.cancelled) return;
  const list = a => (a.length > 1 ? "Pages " : "Page ") + a.slice(0, 20).join(", ") + (a.length > 20 ? "..." : "");
  const title = (meta.info && meta.info.Title || "").trim();
  const headings = Object.keys(out.roles).filter(r => /^H\d?$|^Heading/.test(r)).reduce((a, r) => a + out.roles[r], 0);
  const rows = [];
  const add = (label, state, detail) => rows.push([label, state, detail]);
  add("Structure tags", taggedPages === pages ? "ok" : "bad",
      taggedPages === 0 ? "No structure tags found on the pages checked. Screen readers may miss the structure of the content."
      : (pages === 1 ? "Tags found on this page." : "Tags found on " + taggedPages + " of " + pages + " checked pages.") + " Verify that the tags and reading order match the content.");
  add("Marked as tagged", mark && mark.Marked ? "ok" : (taggedPages ? "warn" : "bad"),
      mark && mark.Marked ? "The PDF identifies itself as tagged." : "The PDF could not be confirmed as tagged.");
  add("Document language", lang || out.langs.size ? "ok" : "warn", lang ? "Language detected: " + esc(lang) + "." : (out.langs.size
      ? "Language found on content: " + esc([...out.langs].join(", ")) + ". Check the document’s default language."
      : "No language detected. Check the file properties, since some settings may be compressed."));
  add("Document title", title ? "ok" : "bad", title ? "“" + esc(title) + "”. Check that it describes the document." : "Without a title, a reader may announce the file name.");
  add("Title shown instead of file name", prefs && prefs.DisplayDocTitle ? "ok" : "warn",
      prefs && prefs.DisplayDocTitle ? "The PDF asks viewers to show the title." : "The PDF doesn’t specify that viewers should show the title.");
  add("Possible scanned pages", lowTextImage.length ? "bad" : "ok",
      lowTextImage.length ? list(lowTextImage) + ": images with little or no readable text. These may be scans."
      : "No pages with images and very little text detected. Text accuracy still needs verification.");
  if (noTextPages.length) add("Pages with no text", "warn", list(noTextPages) + ": no text could be extracted. Check for content that a screen reader could miss.");
  add("Heading tags", headings ? "ok" : (taggedPages ? "warn" : "bad"), headings ? count(headings, "heading tag") + " detected. Check that the levels match the document’s outline." : "No heading tags detected. Readers may have trouble jumping between sections.");
  add("Figure alt text", out.figures ? (out.alts === out.figures ? "ok" : "bad") : (images ? "warn" : "ok"),
      out.figures ? "Descriptions found on " + out.alts + " of " + count(out.figures, "figure tag") + ". Check that each description conveys the right information."
      : (images ? "Images detected without figure tags. Check whether they’re decorative." : "No images detected."));
  add("Table header tags", out.tables ? (out.tablesWithTH === out.tables ? "warn" : "bad") : "ok",
      out.tables ? "Header tags found in " + out.tablesWithTH + " of " + count(out.tables, "tagged table") + ". Check which cells each header describes."
      : "No table tags detected.");
  const fails = rows.filter(r => r[1] === "bad").length, reviews = rows.filter(r => r[1] === "warn").length;
  return {name: file.name, pages: doc.numPages, checked: pages, fails, reviews, rows, fixes: fixItems(rows)};
}

function signalTable(rows, caption) {
  return "<table class='result-table'><caption class='note' style='text-align:left'>" + esc(caption) + "</caption><thead><tr><th scope='col'>Signal</th><th scope='col'>Result</th><th scope='col'>Details</th></tr></thead><tbody>" +
    rows.map(r => "<tr><th scope='row'>" + r[0] + "</th><td class='" + r[1] + "'>" + signalResult(r[0], r[1]) + "</td><td>" + r[2] + "</td></tr>").join("") +
    "</tbody></table>";
}

function fixPlan(fixes) {
  return "<div class='fix-plan'><h3>Fix in this order</h3>" + (fixes.length
    ? "<p class='fix-intro'>Start with the problems, then the items to review. Each link opens a short guide.</p><ol>" +
      fixes.map(f => "<li><strong>" + esc(f.label) + ".</strong> " + esc(f.action) + " <a href='" + f.url + "'>How to fix it</a></li>").join("") + "</ol>"
    : "<p class='fix-intro'>No issues were flagged on the pages checked. Verify the reading order and the meaning of each tag.</p>") + "</div>";
}

function actionsHTML(extra) {
  return "<div class='result-actions'><button class='btn btn-primary' id='copy-summary' type='button'>Copy summary</button>" + (extra || "") +
    "<button class='btn btn-ghost' id='check-another' type='button'>Check another PDF</button>" +
    "<p class='copy-status' id='copy-status' role='status' aria-live='polite'></p></div>";
}

function preflightCTA() {
  return "<p class='note'>Need a written report? For one public PDF up to 200 pages, get the PDF/UA-1 test results, a count of structural elements and a recommendation on whether to rebuild it. " +
    "<a href='https://signalfeed.dev/preflight.html' data-ga-event='preflight_checker_result'>Get the accessibility report · $49</a></p>";
}

function summaryPreview(text) {
  return "<details class='summary-preview'><summary>Summary text</summary><pre id='summary-text' tabindex='0'>" + esc(text) + "</pre></details>";
}

function feedbackPrompt(phrase) {
  return "<div class='feedback-strip'><p><strong>Did " + phrase + " help?</strong> <span class='feedback-hint'>One click opens a short survey with your answer filled in, in a new tab.</span></p><div class='feedback-answers'>" +
    [["yes", "Yes"], ["partly", "Partly"], ["no", "No"]].map(([key, label]) =>
      "<a href='feedback.html?from=checker&helpful=" + key + "' target='_blank' rel='noopener' aria-label='" + label + ", " + phrase + " helped'>" + label + "</a>").join("") +
    "</div></div>";
}

function pageCoverage(r) {
  return r.checked < r.pages ? "First " + r.checked + " of " + r.pages + " pages checked" : count(r.pages, "page") + " checked";
}

function batchCounts(list) {
  const done = list.filter(r => !r.error).length;
  return list.length + " selected · " + done + " checked · " + (list.length - done) + " not checked";
}

function summaryText() {
  const list = view.list;
  if (!list.length) return "";
  const date = new Date().toLocaleDateString("en-US", {year: "numeric", month: "long", day: "numeric"});
  const lines = ["SignalFeed PDF accessibility check", date, ""];
  if (view.batch) lines.push(batchCounts(list), "");
  for (const r of list) {
    const name = r.name.replace(/[\r\n]+/g, " ");
    lines.push(name);
    if (r.error) {
      lines.push("Not checked. " + r.error, "");
      continue;
    }
    lines.push(pageCoverage(r), count(r.fails, "potential problem") + " · " + count(r.reviews, "item") + " to review");
    if (!view.batch) {
      lines.push("", "Signals");
      r.rows.forEach(row => lines.push(plain(row[0]) + " — " + signalResult(row[0], row[1]) + " — " + plain(row[2])));
    }
    if (r.fixes.length) {
      lines.push("Suggested fixes");
      r.fixes.forEach((f, i) => lines.push((i + 1) + ". " + f.label + " — " + f.action, "   https://signalfeed.dev/" + f.url));
    } else {
      lines.push("No structural issues flagged in the pages checked.");
    }
    lines.push("");
  }
  lines.push("These automated checks can’t verify reading order or certify accessibility.", "https://signalfeed.dev/checker.html");
  return lines.join("\n");
}

function renderSingle(r) {
  view = {list: [r], batch: false};
  $("results").innerHTML = "<h2>Results for " + esc(r.name) + "</h2><p>" + pageCoverage(r) + ". " +
    "<span class='" + (r.fails ? "bad" : "ok") + "'>" + count(r.fails, "potential problem") + " flagged.</span> " + reviewLine(r.reviews) + " " +
    "These automated checks can’t confirm reading order, tag accuracy or whether image descriptions are meaningful." +
    "</p>" +
    signalTable(r.rows, "Basic structural signals") +
    fixPlan(r.fixes) +
    actionsHTML("") +
    summaryPreview(summaryText()) +
    feedbackPrompt("this check") +
    preflightCTA();
  $("view-results").hidden = false;
}

function renderBatch(results, skipped) {
  const good = results.filter(r => !r.error);
  // Preserve a result for each selection, even when no PDF could be read.
  const excluded = skipped.map(f => ({name: f.name, error: "The batch limit is " + MAX_BATCH + " files. Choose this file in another batch."}));
  view = {list: results.concat(excluded), batch: true};
  const problems = good.reduce((n, r) => n + r.fails, 0);
  const reviews = good.reduce((n, r) => n + r.reviews, 0);
  const withProblems = good.filter(r => r.fails).length;
  const items = results.map((r, i) => {
    if (r.error) {
      return "<div class='batch-item' id='batch-" + i + "'><div class='batch-body'><p class='batch-name'>" + esc(r.name) + "</p>" +
        "<p><strong>Not checked.</strong> " + esc(r.error) + "</p></div></div>";
    }
    const top = r.fixes.length ? "Start with: " + esc(r.fixes[0].label) : "No issues flagged on the pages checked";
    return "<details class='batch-item' id='batch-" + i + "'" + (r === good[0] ? " open" : "") + "><summary><span class='batch-name'>" + esc(r.name) + "</span>" +
      "<span class='batch-meta'>" + pageCoverage(r) + " &middot; " + count(r.fails, "potential problem") + " &middot; " + r.reviews + " to review</span>" +
      "<span class='batch-top'>" + top + "</span></summary>" +
      "<div class='batch-body'>" +
      signalTable(r.rows, "Basic structural signals") +
      fixPlan(r.fixes) + "</div></details>";
  }).join("");
  const limit = skipped.length
    ? "<p class='note'>Only the first " + MAX_BATCH + " files fit in one batch. Choose the remaining " + count(skipped.length, "file") + " separately. The summary and CSV list the files we skipped.</p>"
    : "";
  const findings = good.length
    ? "<p><span class='" + (problems ? "bad" : "ok") + "'>" + count(problems, "potential problem") + " flagged</span> in " + withProblems + " of " + count(good.length, "checked file") + ". " +
      reviewLine(reviews) + " Select a file for details and suggested fixes. These checks can’t certify accessibility.</p>"
    : "<p>None of these files could be checked. Choose a readable PDF up to 50 MB and try again.</p>";
  $("results").innerHTML = "<h2>PDF check results</h2><p>" + batchCounts(view.list) + "</p>" + limit + findings +
    "<div class='batch-list'>" + items + "</div>" +
    actionsHTML("<button class='btn btn-ghost' id='batch-csv' type='button'>Download results &middot; CSV</button>") +
    summaryPreview(summaryText()) +
    (good.length ? feedbackPrompt("this batch") + preflightCTA() : "");
  $("view-results").hidden = false;
}

function csvCell(value) {
  let text = String(value);
  // Treat filenames as data when a spreadsheet opens the export.
  if (/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function batchCSV(list) {
  const rows = [["file", "pages", "problems", "review", "signal", "result", "details", "pages_checked"]];
  for (const r of list) {
    if (r.error) {
      rows.push([r.name, "", "", "", "", "Not checked", r.error, 0]);
      continue;
    }
    for (const [label, state, details] of r.rows) {
      rows.push([r.name, r.pages, r.fails, r.reviews, plain(label), signalResult(label, state), plain(details), r.checked]);
    }
  }
  // A UTF-8 marker lets Excel open accented file names and labels directly.
  return "\ufeff" + rows.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

function downloadBatch() {
  const blob = new Blob([batchCSV(view.list)], {type: "text/csv;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "signalfeed-pdf-check.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (err) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
}

function showCopyFallback(text) {
  const status = $("copy-status");
  if (!status) return;
  status.replaceChildren();
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.rows = 6;
  ta.className = "copy-fallback";
  ta.setAttribute("aria-label", "Summary text to copy");
  const note = document.createElement("span");
  note.textContent = " Copy failed. The text is selected: press Ctrl+C or Command+C.";
  status.append(ta, note);
  ta.focus();
  ta.select();
}

function friendlyError(err) {
  if (err.name === "PasswordException") return "Password protected.";
  if (err.name === "InvalidPDFException") return "Not a readable PDF.";
  if (err.message && err.message.startsWith("The checker could not load")) return err.message;
  return "The check could not finish this file.";
}

$("results").addEventListener("click", async e => {
  const copy = e.target.closest("#copy-summary");
  if (copy) {
    const text = summaryText();
    copy.dataset.copied = text;
    const ok = await copyText(text);
    const status = $("copy-status");
    if (status) {
      if (ok) status.textContent = "Summary copied to the clipboard.";
      else showCopyFallback(text);
    }
  }
  if (e.target.closest("#batch-csv")) downloadBatch();
  if (e.target.closest("#check-another")) {
    view = {list: [], batch: false};
    $("results").replaceChildren();
    $("view-results").hidden = true;
    $("status").textContent = "Choose a PDF when you are ready.";
    $("file").focus();
  }
});

$("cancel-check").addEventListener("click", () => {
  const run = currentCheck;
  if (!run) return;
  run.cancelled = true;
  releaseCheck(run);
  finishCheck(run);
  $("status").textContent = "Check cancelled. Choose a PDF when you are ready.";
  $("file").focus();
});

$("file").addEventListener("change", async e => {
  const chosen = Array.from(e.target.files || []);
  if (!chosen.length || currentCheck) return;
  e.target.value = ""; // Allow choosing the same files again after a check or error.
  view = {list: [], batch: false};
  $("results").replaceChildren();
  $("view-results").hidden = true;
  const files = chosen.slice(0, MAX_BATCH);
  const skipped = chosen.slice(MAX_BATCH);

  if (files.length === 1) {
    const only = files[0];
    if (!only.size) { $("status").textContent = "This file is empty. Choose a PDF with content."; return; }
    if (only.size > MAX_BYTES) { $("status").textContent = "This file is larger than 50 MB. Choose a smaller PDF."; return; }
  }

  const run = {cancelled: false, task: null, cleanup: null};
  currentCheck = run;
  const batch = files.length > 1;
  if (window.sfTrack) window.sfTrack('checker_start', {file_count: files.length, batch: batch});
  $("file").disabled = true;
  $("cancel-check").hidden = false;
  $("results").setAttribute("aria-busy", "true");
  if (batch) {
    $("check-progress").max = files.length;
    $("check-progress").value = 0;
    $("check-progress").hidden = false;
    $("check-progress").setAttribute("aria-label", "PDFs checked");
  }
  const results = [];
  try {
    for (let i = 0; i < files.length; i++) {
      if (run.cancelled) return;
      const f = files[i];
      if (!f.size) { results.push({name: f.name, error: "The file is empty."}); continue; }
      if (f.size > MAX_BYTES) { results.push({name: f.name, error: "The file exceeds 50 MB."}); continue; }
      $("status").textContent = "Checking " + (i + 1) + " of " + files.length + ": " + f.name;
      try {
        results.push(await analyze(f, run, batch, batch ? "File " + (i + 1) + " of " + files.length : ""));
      } catch (err) {
        results.push({name: f.name, error: friendlyError(err)});
      } finally {
        await releaseCheck(run);
        run.task = null;
        run.cleanup = null;
        if (batch) $("check-progress").value = i + 1;
      }
    }
    if (run.cancelled) return;
    if (window.sfTrack) {
      const checked = results.filter(r => !r.error);
      window.sfTrack('checker_complete', {
        file_count: results.length,
        checked_files: checked.length,
        pages_checked: checked.reduce((n, r) => n + r.checked, 0),
        problems: checked.reduce((n, r) => n + r.fails, 0),
        review_items: checked.reduce((n, r) => n + r.reviews, 0),
        errors: results.length - checked.length,
        batch: batch
      });
    }
    if (results.length === 1 && results[0].error) {
      $("status").textContent = results[0].error + " " + (results[0].error.indexOf("The checker could not load") === 0 ? "" : "Choose another file.");
      return;
    }
    if (!batch) {
      renderSingle(results[0]);
      $("status").textContent = "Checked " + results[0].name + ". Select View results for details.";
    } else {
      renderBatch(results, skipped);
      $("status").textContent = batchCounts(view.list) + ". See the results below.";
    }
  } finally {
    finishCheck(run);
    await releaseCheck(run);
  }
});
$("file").disabled = false;

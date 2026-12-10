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
let currentCheck = null;
let lastResult = null;
const FIX = {
  "Structure tags": ["Rebuild the tag tree so every page has structure.", "automatic-pdf-accessibility-rebuild.html"],
  "Marked as tagged": ["Set the Marked flag and add tags to the pages that need them.", "automatic-pdf-accessibility-rebuild.html"],
  "Document language": ["Set the document language in the file properties.", "verapdf-pdf-ua-errors.html"],
  "Document title": ["Add a title that describes the document, not the file name.", "verapdf-pdf-ua-errors.html"],
  "Title shown instead of file name": ["Turn on DisplayDocTitle so readers announce the title.", "verapdf-pdf-ua-errors.html"],
  "Possible scanned pages": ["OCR the scans, then add tags and reading order.", "scanned-minutes-accessible.html"],
  "Pages with no text": ["Check whether the page is blank. OCR any page that carries content.", "scanned-minutes-accessible.html"],
  "Heading tags": ["Tag headings in order, from H1 down.", "accessible-word-to-pdf.html"],
  "Figure alt text": ["Add alt text to informative images and mark decorative ones.", "accessible-word-to-pdf.html"],
  "Table header tags": ["Tag header cells and set their scope.", "accessible-budget-tables.html"]
};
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
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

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

async function check(file, run) {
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
  const pages = Math.min(doc.numPages, 300);
  $("check-progress").max = pages;
  $("check-progress").hidden = false;
  for (let i = 1; i <= pages; i++) {
    if (run.cancelled) return;
    $("status").textContent = "Checking page " + i + " of " + pages + "...";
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
    $("check-progress").value = i;
  }
  if (run.cancelled) return;
  const list = a => (a.length > 1 ? "Pages " : "Page ") + a.slice(0, 20).join(", ") + (a.length > 20 ? "..." : "");
  const title = (meta.info && meta.info.Title || "").trim();
  const headings = Object.keys(out.roles).filter(r => /^H\d?$|^Heading/.test(r)).reduce((a, r) => a + out.roles[r], 0);
  const rows = [];
  const add = (label, state, detail) => rows.push([label, state, detail]);
  add("Structure tags", taggedPages === pages ? "ok" : "bad",
      taggedPages === 0 ? "No structure tags detected on any checked page. A screen reader gets an unstructured stream of text; this usually needs remediation."
      : "Structure tags detected on " + taggedPages + " of " + pages + " checked page(s)." + (taggedPages < pages ? " Untagged pages need remediation." : "") + " Tag correctness and reading order need manual review.");
  add("Marked as tagged", mark && mark.Marked ? "ok" : (taggedPages ? "warn" : "bad"), mark && mark.Marked ? "MarkInfo flag found." : "The MarkInfo flag is missing.");
  add("Document language", lang || out.langs.size ? "ok" : "warn", lang ? "Found: " + esc(lang) + "." : (out.langs.size ? "Found on content: " + esc([...out.langs].join(", ")) + "." : "Not found. It may be missing, or stored compressed where this tool can't see it; confirm in Acrobat or PAC."));
  add("Document title", title ? "ok" : "bad", title ? "Found: “" + esc(title) + "”. Check that it describes the document." : "No title in the metadata, so readers announce the file name.");
  add("Title shown instead of file name", prefs && prefs.DisplayDocTitle ? "ok" : "warn", prefs && prefs.DisplayDocTitle ? "DisplayDocTitle is set." : "DisplayDocTitle is not set (PDF/UA expects it).");
  add("Possible scanned pages", lowTextImage.length ? "bad" : "ok",
      lowTextImage.length ? list(lowTextImage) + ": images with little or no extractable text. They may be scans that need OCR and tagging."
      : "No image-heavy, low-text pages detected by this heuristic. It doesn't test whether OCR text is complete or accurate.");
  if (noTextPages.length) add("Pages with no text", "warn", list(noTextPages) + ": no extractable text. Fine if blank or decorative; otherwise review them.");
  add("Heading tags", headings ? "ok" : (taggedPages ? "warn" : "bad"), headings ? headings + " heading tag(s) detected. Check that levels and wording match the document's outline." : "No heading tags detected, so readers can't navigate by section.");
  add("Figure alt text", out.figures ? (out.alts === out.figures ? "ok" : "bad") : (images ? "warn" : "ok"),
      out.figures ? out.alts + " of " + out.figures + " figure tag(s) have alt text. Check that each description conveys the right information."
      : (images ? "Images are present but none are tagged as figures; check whether they are decorative." : "No images found."));
  add("Table header tags", out.tables ? (out.tablesWithTH === out.tables ? "warn" : "bad") : "ok",
      out.tables ? out.tablesWithTH + " of " + out.tables + " table(s) contain header cell tags." + (out.tablesWithTH < out.tables ? " Tables without headers need fixing." : "") + " Header-to-cell relationships need manual review."
      : "No table tags detected.");
  const icon = {ok: "Found", bad: "Problem", warn: "Review"};
  const fails = rows.filter(r => r[1] === "bad").length, reviews = rows.filter(r => r[1] === "warn").length;
  const fixes = rows.filter(r => r[1] !== "ok")
    .sort((a, b) => (a[1] === "bad" ? 0 : 1) - (b[1] === "bad" ? 0 : 1))
    .map(r => {
      const f = FIX[r[0]] || ["Review this item before delivery.", "title-ii-pdf-guide.html"];
      return "<li><strong>" + esc(r[0]) + ".</strong> " + esc(f[0]) + " <a href='" + f[1] + "'>How to fix it</a></li>";
    });
  lastResult = {name: file.name, pages: doc.numPages, checked: pages, fails, reviews, rows};
  $("results").innerHTML = "<h2>Results for " + esc(file.name) + "</h2><p>" + doc.numPages + " page(s)" + (doc.numPages > pages ? ", first " + pages + " checked" : "") + ". " +
    "<span class='" + (fails ? "bad" : "ok") + "'>" + fails + " potential problem(s) flagged.</span> " + reviews + " item(s) need review. " +
    "These basic signals do not establish that the PDF is accessible; reading order, tag correctness and descriptions need a person and a screen reader." +
    "</p><p class='result-scroll-note note'>Swipe or scroll sideways to see all table columns.</p><table class='result-table'><caption class='note' style='text-align:left'>Basic structural signals</caption><thead><tr><th scope='col'>Signal</th><th scope='col'>Result</th><th scope='col'>Details</th></tr></thead><tbody>" +
    rows.map(r => "<tr><th scope='row'>" + r[0] + "</th><td class='" + r[1] + "'>" + icon[r[1]] + "</td><td>" + r[2] + "</td></tr>").join("") + "</tbody></table>" +
    "<div class='fix-plan'><h3>Fix in this order</h3>" + (fixes.length
      ? "<p class='fix-intro'>Start with the problems, then the items to review. Each link opens a short guide.</p><ol>" + fixes.join("") + "</ol>"
      : "<p class='fix-intro'>No structural problems were flagged. The manual checks below still apply.</p>") + "</div>" +
    "<div class='result-actions'><button class='btn btn-primary' id='copy-summary' type='button'>Copy summary</button><button class='btn btn-ghost' id='check-another' type='button'>Check another PDF</button><p class='copy-status' id='copy-status' role='status' aria-live='polite'></p></div>" +
    "<p class='note'>These are first-pass signals, not a full PDF/UA conformance test. Want the full check? <a href='https://docs.google.com/forms/d/e/1FAIpQLSeW9i_A6U1wCdDEtv9paZdCrC5SlrTCVPSvzuYtyeowbaynSw/viewform?usp=pp_url&entry.1343052519=Free%20veraPDF%20report%20for%20the%20PDF%20linked%20below'>Send us a public link to the file</a> and we will run veraPDF (PDF/UA-1) and send you the report free, with a plain-English list of what to fix.</p>";
  $("view-results").hidden = false;
  $("status").textContent = "Done: " + file.name + ". Results are below; use View results to read them.";
}
const plain = s => String(s).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
function summaryText() {
  if (!lastResult) return "";
  const r = lastResult;
  const lines = [
    "SignalFeed PDF quick check",
    "File: " + r.name,
    "Checked: " + new Date().toLocaleDateString("en-US", {year: "numeric", month: "long", day: "numeric"}),
    "Pages: " + r.pages + (r.pages > r.checked ? " (first " + r.checked + " checked)" : ""),
    "Potential problems: " + r.fails + " | Need review: " + r.reviews,
    ""
  ];
  r.rows.forEach(row => lines.push(plain(row[0]) + " — " + ({ok: "Found", bad: "Problem", warn: "Review"}[row[1]]) + " — " + plain(row[2])));
  lines.push("", "This is a basic structural check, not a PDF/UA conformance test.", "https://signalfeed.dev/checker.html");
  return lines.join("\n");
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
$("results").addEventListener("click", async e => {
  if (e.target.closest("#copy-summary")) {
    const text = summaryText();
    const ok = await copyText(text);
    const status = $("copy-status");
    if (status) {
      if (ok) status.textContent = "Summary copied to the clipboard.";
      else showCopyFallback(text);
    }
  }
  if (e.target.closest("#check-another")) {
    lastResult = null;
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
  const file = e.target.files[0];
  if (!file || currentCheck) return;
  e.target.value = ""; // Allow choosing the same file again after a check or error.
  lastResult = null;
  $("results").replaceChildren();
  $("view-results").hidden = true;
  if (!file.size || file.size > 50 * 1024 * 1024) {
    $("status").textContent = file.size ? "This file is larger than 50 MB. Choose a smaller PDF." : "This file is empty. Choose a PDF with content.";
    return;
  }
  const run = {cancelled: false, task: null, cleanup: null};
  currentCheck = run;
  $("file").disabled = true;
  $("cancel-check").hidden = false;
  $("check-progress").value = 0;
  $("results").setAttribute("aria-busy", "true");
  try { await check(file, run); }
  catch (err) {
    if (!run.cancelled) {
      $("status").textContent = err.name === "PasswordException"
        ? "This PDF is password protected. Choose an unlocked copy that you are allowed to use."
        : err.name === "InvalidPDFException"
          ? "This file could not be opened as a PDF. Choose another file or export a fresh PDF."
          : err.message.startsWith("The checker could not load")
            ? err.message
            : "The checker could not finish this PDF. Choose another file or reload the page and try again.";
    }
  } finally {
    finishCheck(run);
    await releaseCheck(run);
  }
});
$("file").disabled = false;

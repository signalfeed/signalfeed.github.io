// SignalFeed PDF workbench: local batch check, saved projects, fix tracking.
// The PDF engine is self-hosted (pdf.js 4.10.38, Apache-2.0). No file is uploaded.

const VERSION = "1.0.0";
const BUILD = "2026-12-11";
const STORE_KEY = "sf-workbench-v1";
const MAX_FILES = 25;
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PAGES = 300;
const ICON = {ok: "Found", bad: "Problem", warn: "Review"};
const STATUSES = ["To fix", "To review", "Fixed", "Accepted", "Skip"];
const STATUS_CLASS = {"To fix": "fix", "To review": "review", "Fixed": "done", "Accepted": "done", "Skip": "skip"};

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const plain = s => String(s).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
const count = (n, one, many) => n + " " + (n === 1 ? one : (many || one + "s"));
const now = () => new Date().toISOString();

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

let pdfjsPromise;
function loadPdfEngine() {
  if (!pdfjsPromise) pdfjsPromise = import("./assets/vendor/pdfjs-4.10.38/pdf.min.mjs").then(lib => {
    lib.GlobalWorkerOptions.workerSrc = "./assets/vendor/pdfjs-4.10.38/pdf.worker.min.mjs";
    return lib;
  }).catch(() => {
    pdfjsPromise = null;
    throw new Error("The workbench could not load. Check your connection, reload this page and try again.");
  });
  return pdfjsPromise;
}

function fixItems(rows) {
  return rows.filter(r => r[1] !== "ok")
    .sort((a, b) => (a[1] === "bad" ? 0 : 1) - (b[1] === "bad" ? 0 : 1))
    .map(r => {
      const f = FIX[r[0]] || ["Review this item before delivery.", "title-ii-pdf-guide.html"];
      return {label: r[0], state: r[1], action: f[0], url: f[1]};
    });
}

function walk(node, out) {
  if (!node) return;
  if (node.role) {
    out.roles[node.role] = (out.roles[node.role] || 0) + 1;
    if (node.role === "Figure") { out.figures++; if (node.alt && node.alt.trim()) out.alts++; }
    if (node.role === "Table") { out.tables++; if (hasRole(node, "TH")) out.tablesWithTH++; }
  }
  if (node.lang) out.langs.add(node.lang);
  (node.children || []).forEach(c => walk(c, out));
}
function hasRole(node, role) { return (node.children || []).some(c => c.role === role || hasRole(c, role)); }

function findLang(bytes) {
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

async function analyze(file, hooks = {}) {
  const {onStatus = () => {}, onPage = () => {}, isCancelled = () => false} = hooks;
  onStatus("Loading the checker for " + file.name + "...");
  const pdfjsLib = await loadPdfEngine();
  if (isCancelled()) return null;
  onStatus("Reading " + file.name + "...");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (isCancelled()) return null;
  const lang = findLang(bytes);
  const task = pdfjsLib.getDocument({data: bytes, isEvalSupported: false});
  try {
    const doc = await task.promise;
    if (isCancelled()) return null;
    const meta = await doc.getMetadata().catch(() => ({}));
    const mark = await doc.getMarkInfo().catch(() => null);
    const prefs = await (doc.getViewerPreferences ? doc.getViewerPreferences() : Promise.resolve(null)).catch(() => null);
    if (isCancelled()) return null;
    const out = {roles: {}, figures: 0, alts: 0, tables: 0, tablesWithTH: 0, langs: new Set()};
    let taggedPages = 0, lowTextImage = [], noTextPages = [], images = 0;
    const pages = Math.min(doc.numPages, MAX_PAGES);
    for (let i = 1; i <= pages; i++) {
      if (isCancelled()) return null;
      onStatus("checking page " + i + " of " + pages + "...");
      onPage(i, pages);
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
      if (isCancelled()) return null;
    }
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
    const fails = rows.filter(r => r[1] === "bad").length, reviews = rows.filter(r => r[1] === "warn").length;
    return {name: file.name, pages: doc.numPages, checked: pages, fails, reviews, rows, fixes: fixItems(rows), status: "", note: "", previous: null};
  } finally {
    try { await task.destroy(); } catch (e) { /* no action */ }
  }
}

function signalTable(rows, caption) {
  return "<table class='result-table'><caption class='note' style='text-align:left'>" + esc(caption) + "</caption><thead><tr><th scope='col'>Signal</th><th scope='col'>Result</th><th scope='col'>Details</th></tr></thead><tbody>" +
    rows.map(r => {
      const state = ICON[r[1]] ? r[1] : "warn";
      return "<tr><th scope='row'>" + r[0] + "</th><td class='" + state + "'>" + ICON[state] + "</td><td>" + r[2] + "</td></tr>";
    }).join("") +
    "</tbody></table>";
}

function fixPlan(fixes) {
  return "<div class='fix-plan'><h3>Fix in this order</h3>" + (fixes.length
    ? "<p class='fix-intro'>Start with the problems, then the items to review. Each link opens a short guide.</p><ol>" +
      fixes.map(f => {
        const url = /^[a-z0-9-]+\.html$/.test(f.url) ? f.url : "title-ii-pdf-guide.html";
        return "<li><strong>" + esc(f.label) + ".</strong> " + esc(f.action) + " <a href='" + esc(url) + "'>How to fix it</a></li>";
      }).join("") + "</ol>"
    : "<p class='fix-intro'>No structural problems were flagged. The manual checks below still apply.</p>") + "</div>";
}

function friendlyError(err) {
  if (err.name === "PasswordException") return "Password protected; not checked.";
  if (err.name === "InvalidPDFException") return "Not a readable PDF; not checked.";
  if (err.message && err.message.startsWith("The workbench could not load")) return err.message;
  return "The check could not finish this file; not checked.";
}

/* Projects --------------------------------------------------------------- */
function uid(prefix) {
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}
function defaultStatus(r) {
  if (r.error) return "Skip";
  if (r.fails) return "To fix";
  if (r.reviews) return "To review";
  return "Accepted";
}
function makeProject(name) {
  return {id: uid("p"), name: name || "My project", created: now(), updated: now(), files: []};
}
function cleanFile(f) {
  if (!f || typeof f.name !== "string") return null;
  // Imported project files are data, not markup. Store their rows as text and
  // rebuild fix links from the trusted guide map below.
  const rows = Array.isArray(f.rows) ? f.rows.filter(r => Array.isArray(r) && r.length >= 2).map(r => {
    const state = ["ok", "bad", "warn"].includes(r[1]) ? r[1] : "warn";
    return [esc(plain(String(r[0] == null ? "" : r[0]))), state, esc(plain(String(r[2] == null ? "" : r[2])))];
  }) : [];
  const previous = f.previous && typeof f.previous === "object" ? {
    fails: Number(f.previous.fails) || 0,
    reviews: Number(f.previous.reviews) || 0,
    at: typeof f.previous.at === "string" ? f.previous.at : "",
    name: typeof f.previous.name === "string" ? f.previous.name : ""
  } : null;
  return {
    name: f.name,
    pages: Number(f.pages) || 0,
    checked: Number(f.checked) || 0,
    fails: Number(f.fails) || 0,
    reviews: Number(f.reviews) || 0,
    rows,
    fixes: f.error ? [] : fixItems(rows),
    status: STATUSES.includes(f.status) ? f.status : defaultStatus(f),
    note: typeof f.note === "string" ? f.note.slice(0, 300) : "",
    previous,
    error: typeof f.error === "string" ? f.error : ""
  };
}
function cleanProject(p) {
  if (!p || typeof p.name !== "string") return null;
  return {
    id: typeof p.id === "string" ? p.id : uid("p"),
    name: p.name.slice(0, 80) || "Untitled project",
    created: p.created || now(),
    updated: p.updated || now(),
    files: Array.isArray(p.files) ? p.files.map(cleanFile).filter(Boolean) : []
  };
}
function loadDb() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return {version: 1, active: null, projects: []};
    const data = JSON.parse(raw);
    const projects = Array.isArray(data.projects) ? data.projects.map(cleanProject).filter(Boolean) : [];
    return {version: 1, active: typeof data.active === "string" ? data.active : null, projects};
  } catch (e) {
    return {version: 1, active: null, projects: []};
  }
}
let db = loadDb();
let busy = false;
let cancelRequested = false;
let openIndex = -1;
let recheckIndex = -1;
let saveTimer = null;

function active() {
  return db.projects.find(p => p.id === db.active) || db.projects[0] || null;
}
function persist() {
  const p = active();
  if (p) { db.active = p.id; p.updated = now(); }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
  } catch (e) {
    $("status").textContent = "This browser could not save the project. Export it to keep a copy.";
  }
}
function save() {
  const p = active();
  if (p) { db.active = p.id; p.updated = now(); }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 120);
}
function saveNow() {
  clearTimeout(saveTimer);
  persist();
}

/* Rendering -------------------------------------------------------------- */
function render() {
  const p = active();
  renderProjects(p);
  renderHead(p);
  renderDashboard(p);
  renderFiles(p);
  $("empty").hidden = !!(p && p.files.length);
  $("files").disabled = busy;
  $("cancel").hidden = !busy;
  $("project-new").disabled = busy;
  $("project-delete").disabled = busy || !p;
  $("project-rename").disabled = busy || !p;
  $("project-import").disabled = busy;
  $("wb-version").textContent = "v" + VERSION;
}

function renderProjects(p) {
  $("project-select").innerHTML = db.projects.map(x =>
    "<option value='" + esc(x.id) + "'" + (p && x.id === p.id ? " selected" : "") + ">" + esc(x.name) + " (" + x.files.length + ")</option>"
  ).join("");
  $("project-select").disabled = busy || !db.projects.length;
}

function renderHead(p) {
  if (!p) {
    $("wb-card-title").textContent = "No project";
    $("project-note").textContent = "Create a project to begin.";
    return;
  }
  $("wb-card-title").textContent = p.name;
  const pages = p.files.reduce((n, f) => n + f.checked, 0);
  $("project-note").textContent = count(p.files.length, "file") + " · " + count(pages, "page") + " checked · saved in this browser";
}

function totals(p) {
  const files = p ? p.files : [];
  const pages = files.reduce((n, f) => n + f.checked, 0);
  const fails = files.reduce((n, f) => n + f.fails, 0);
  const reviews = files.reduce((n, f) => n + f.reviews, 0);
  const tracked = files.filter(f => f.status !== "Skip");
  const done = tracked.filter(f => f.status === "Fixed" || f.status === "Accepted").length;
  return {files: files.length, tracked: tracked.length, pages, fails, reviews, done, pct: tracked.length ? Math.round(100 * done / tracked.length) : 0};
}

function renderDashboard(p) {
  const t = totals(p);
  const show = !!(p && p.files.length);
  $("dashboard").hidden = !show;
  if (!show) return;
  $("kpi-files").textContent = String(t.files);
  $("kpi-pages").textContent = String(t.pages);
  $("kpi-problems").textContent = String(t.fails);
  $("kpi-review").textContent = String(t.reviews);
  $("kpi-done").textContent = String(t.done);
  $("done-bar").style.width = t.pct + "%";
  $("done-text").textContent = t.tracked
    ? t.done + " of " + count(t.tracked, "file") + " fixed or accepted (" + t.pct + "%)."
    : "No files in progress. Skipped files are not counted.";
  renderSignals(p);
}

function renderSignals(p) {
  const map = new Map();
  p.files.forEach(f => (f.rows || []).forEach(r => {
    if (r[1] === "ok") return;
    const key = plain(r[0]);
    const item = map.get(key) || {label: key, bad: 0, warn: 0, files: new Set()};
    if (r[1] === "bad") item.bad++; else item.warn++;
    item.files.add(f.name);
    map.set(key, item);
  }));
  const items = [...map.values()].sort((a, b) => b.files.size - a.files.size || b.bad - a.bad || a.label.localeCompare(b.label));
  if (!items.length) {
    $("signals").innerHTML = "<p class='wb-signals-empty'>No problems or review items across this project.</p>";
    return;
  }
  const max = items[0].files.size || 1;
  $("signals").innerHTML = items.slice(0, 12).map(item =>
    "<div class='wb-signal'><span class='wb-signal-label'>" + esc(item.label) + "</span>" +
    "<span class='wb-signal-bar' aria-hidden='true'><span style='width:" + Math.max(4, Math.round(100 * item.files.size / max)) + "%'></span></span>" +
    "<span class='wb-signal-count'>" + count(item.files.size, "file") + "</span></div>"
  ).join("") + (items.length > 12 ? "<p class='wb-signals-empty'>" + (items.length - 12) + " more signals in the files below.</p>" : "");
}

function statusBadge(f) {
  const s = f.status || defaultStatus(f);
  return "<span class='wb-file-badge wb-badge-" + (STATUS_CLASS[s] || "skip") + "'>" + esc(s) + "</span>";
}

function deltaHTML(f) {
  if (!f.previous) return "";
  const before = Number(f.previous.fails) || 0;
  const after = Number(f.fails) || 0;
  const diff = after - before;
  const change = diff === 0 ? "no change" : (diff < 0 ? "−" + Math.abs(diff) : "+" + diff);
  return "<p class='wb-delta'>Re-checked " + esc((f.previous.at || "").slice(0, 10)) + ": problems " + before + " → " + after + " (" + change + "). Review items: " +
    (Number(f.previous.reviews) || 0) + " → " + (Number(f.reviews) || 0) + ".</p>";
}

function fileHTML(f, i) {
  if (f.error) {
    return "<details class='wb-file' data-index='" + i + "'" + (openIndex === i ? " open" : "") + "><summary>" +
      "<span class='wb-file-name'>" + esc(f.name) + "</span>" +
      "<span class='wb-file-badge wb-badge-skip'>Not checked</span>" +
      "<span class='wb-file-meta'>" + esc(f.error) + "</span></summary>" +
      "<div class='wb-file-body'><p class='wb-file-meta'>" + esc(f.error) + " Remove it or try a different copy.</p>" +
      "<div class='wb-control-buttons'><button class='btn btn-ghost wb-small' type='button' data-action='remove'>Remove</button></div></div></details>";
  }
  const top = f.previous ? " · last check: " + count(Number(f.previous.fails) || 0, "problem") + ", " + (Number(f.previous.reviews) || 0) + " to review" : "";
  return "<details class='wb-file' data-index='" + i + "'" + (openIndex === i ? " open" : "") + "><summary>" +
    "<span class='wb-file-name'>" + esc(f.name) + "</span>" +
    statusBadge(f) +
    "<span class='wb-file-meta'>" + count(f.checked, "page") + (f.pages > f.checked ? " of " + f.pages : "") + " · " + count(f.fails, "problem") + " · " + f.reviews + " to review" + top + "</span>" +
    "</summary><div class='wb-file-body'>" +
    "<div class='wb-controls'>" +
      "<div><label for='status-" + i + "'>Status</label><select id='status-" + i + "' data-action='status'>" +
        STATUSES.map(s => "<option" + (f.status === s ? " selected" : "") + ">" + s + "</option>").join("") +
      "</select></div>" +
      "<div class='wb-control-note'><label for='note-" + i + "'>Note</label><input id='note-" + i + "' data-action='note' type='text' maxlength='300' value='" + esc(f.note || "") + "' placeholder='Owner, due date, decision'></div>" +
      "<div class='wb-control-buttons'><button class='btn btn-ghost wb-small' type='button' data-action='recheck'>Re-check file</button>" +
      "<button class='btn btn-ghost wb-small' type='button' data-action='remove'>Remove</button></div>" +
    "</div>" + deltaHTML(f) +
    "<div class='result-table-wrap' tabindex='0' role='region' aria-label='Signals for " + esc(f.name) + "'>" + signalTable(f.rows, "Basic structural signals · " + f.name) + "</div>" +
    fixPlan(f.fixes) + "</div></details>";
}

function renderFiles(p) {
  if (!p || !p.files.length) { $("files-list").innerHTML = ""; return; }
  $("files-list").innerHTML = p.files.map((f, i) => fileHTML(f, i)).join("");
}

/* Adding files ----------------------------------------------------------- */
function setBusy(on) {
  busy = on;
  $("progress").hidden = !on;
  $("files").disabled = on;
  $("cancel").hidden = !on;
  if (on) $("cancel").disabled = false;
  $("project-new").disabled = on;
  $("project-import").disabled = on;
  $("project-select").disabled = on || !db.projects.length;
}

async function addFiles(list) {
  if (busy) return;
  let chosen = Array.from(list).filter(f => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
  if (!chosen.length) {
    $("status").textContent = "Choose PDF files to add.";
    return;
  }
  let p = active();
  if (!p) { p = makeProject("My project"); db.projects.push(p); db.active = p.id; }
  const room = MAX_FILES - p.files.length;
  if (room <= 0) {
    $("status").textContent = "This project has " + MAX_FILES + " files. Start a new project for the next batch.";
    return;
  }
  const extra = Math.max(0, chosen.length - room);
  chosen = chosen.slice(0, room);
  setBusy(true);
  cancelRequested = false;
  $("progress").max = chosen.length;
  $("progress").value = 0;
  let added = 0;
  try {
    for (let i = 0; i < chosen.length; i++) {
      if (cancelRequested) break;
      const file = chosen[i];
      if (!file.size) {
        p.files.push(cleanFile({name: file.name, error: "Empty file; not checked.", status: "Skip"}));
        added++;
        p.updated = now();
        save();
        render();
        continue;
      }
      if (file.size > MAX_BYTES) {
        p.files.push(cleanFile({name: file.name, error: "Larger than 50 MB; not checked.", status: "Skip"}));
        added++;
        p.updated = now();
        save();
        render();
        continue;
      }
      $("status").textContent = "Checking file " + (i + 1) + " of " + chosen.length + ": " + file.name;
      try {
        const r = await analyze(file, {
          onStatus: s => { $("status").textContent = "File " + (i + 1) + " of " + chosen.length + ": " + s; },
          onPage: (page, pages) => { $("progress").value = i + (page / pages); },
          isCancelled: () => cancelRequested
        });
        if (!r) break;
        r.status = defaultStatus(r);
        r.note = "";
        r.previous = null;
        p.files.push(r);
        added++;
        openIndex = p.files.length - 1;
      } catch (err) {
        p.files.push(cleanFile({name: file.name, error: friendlyError(err), status: "Skip"}));
        added++;
      }
      p.updated = now();
      save();
      render();
      $("progress").value = i + 1;
    }
  } finally {
    setBusy(false);
    render();
    if (window.sfTrack) {
      const checked = p.files.filter(f => !f.error);
      window.sfTrack('workbench_complete', {
        file_count: p.files.length,
        checked_files: checked.length,
        pages_checked: checked.reduce((n, f) => n + f.checked, 0),
        problems: checked.reduce((n, f) => n + f.fails, 0),
        review_items: checked.reduce((n, f) => n + f.reviews, 0),
        errors: p.files.length - checked.length,
        batch: chosen.length > 1
      });
    }
  }
  if (cancelRequested) {
    $("status").textContent = "Check cancelled. " + added + " file" + (added === 1 ? "" : "s") + " kept in the project.";
  } else {
    $("status").textContent = "Added " + added + " file" + (added === 1 ? "" : "s") + "." + (extra ? " " + extra + " left out; this project holds " + MAX_FILES + "." : "") +
      " Results are below. Open a file to see its signals and fix plan.";
  }
}

/* Re-check --------------------------------------------------------------- */
async function recheck(file) {
  const p = active();
  const index = recheckIndex;
  if (busy || !p || index < 0 || !p.files[index]) return;
  const old = p.files[index];
  setBusy(true);
  cancelRequested = false;
  $("progress").max = 1;
  $("progress").value = 0;
  $("status").textContent = "Re-checking " + file.name + "...";
  try {
    const r = await analyze(file, {
      onStatus: s => { $("status").textContent = "Re-check: " + s; },
      onPage: (page, pages) => { $("progress").value = page / pages; },
      isCancelled: () => cancelRequested
    });
    if (!r) { $("status").textContent = "Re-check cancelled."; return; }
    r.status = old.status;
    r.note = old.note;
    r.previous = {fails: old.fails, reviews: old.reviews, at: now(), name: old.name};
    p.files[index] = r;
    openIndex = index;
    p.updated = now();
    saveNow();
    render();
    $("status").textContent = "Re-checked " + r.name + ": " + old.fails + " → " + r.fails + " problem" + (r.fails === 1 ? "" : "s") + ", " +
      old.reviews + " → " + r.reviews + " to review.";
  } catch (err) {
    $("status").textContent = "Re-check failed: " + friendlyError(err);
  } finally {
    setBusy(false);
    render();
    recheckIndex = -1;
    $("recheck-file").value = "";
  }
}

/* Exports ---------------------------------------------------------------- */
function download(name, text, type) {
  const blob = new Blob([text], {type: type || "text/plain;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function csvCell(v) {
  const s = String(v == null ? "" : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "project";
}
function exportCSV() {
  const p = active();
  if (!p || !p.files.length) { $("status").textContent = "Add files before downloading a CSV."; return; }
  const rows = [["project", "file", "pages", "pages_checked", "problems", "review", "status", "note", "previous_problems", "signal", "result", "details"]];
  p.files.forEach(f => {
    const base = [p.name, f.name, f.pages, f.checked, f.fails, f.reviews, f.status, f.note || "", f.previous ? f.previous.fails : ""];
    if (f.error) rows.push(base.concat(["", "Not checked", f.error]));
    else (f.rows || []).forEach(r => rows.push(base.concat([plain(r[0]), ICON[r[1]], plain(r[2])])));
  });
  download("signalfeed-workbench-" + slug(p.name) + ".csv", rows.map(r => r.map(csvCell).join(",")).join("\n") + "\n", "text/csv;charset=utf-8");
  if (window.sfTrack) window.sfTrack('workbench_export', {format: 'csv'});
  $("status").textContent = "CSV downloaded for " + p.name + ".";
}
function exportMarkdown() {
  const p = active();
  if (!p || !p.files.length) { $("status").textContent = "Add files before downloading a plan."; return; }
  const t = totals(p);
  const lines = ["# PDF workbench: " + p.name, "", "Generated: " + new Date().toLocaleString("en-US"),
    "Checked with SignalFeed PDF workbench v" + VERSION + " (basic structural signals, not a PDF/UA conformance test).",
    "",     "Files: " + t.files + " | Pages checked: " + t.pages + " | Problems: " + t.fails + " | To review: " + t.reviews + " | Fixed or accepted: " + t.done + "/" + t.tracked,
    "", "## Problems by signal", ""];
  const map = new Map();
  p.files.forEach(f => (f.rows || []).forEach(r => {
    if (r[1] === "ok") return;
    const k = plain(r[0]);
    map.set(k, (map.get(k) || 0) + 1);
  }));
  if (map.size) [...map.entries()].sort((a, b) => b[1] - a[1]).forEach(([label, n]) => lines.push("- " + label + ": " + n + " file" + (n === 1 ? "" : "s")));
  else lines.push("- None flagged.");
  lines.push("", "## Files", "", "| File | Pages | Problems | To review | Status | Note |", "| --- | ---: | ---: | ---: | --- | --- |");
  p.files.forEach(f => lines.push("| " + String(f.name).replace(/\|/g, "\\|") + " | " + f.checked + (f.pages > f.checked ? " of " + f.pages : "") + " | " + f.fails + " | " + f.reviews + " | " + f.status + " | " + String(f.note || "").replace(/\|/g, "\\|") + " |"));
  lines.push("", "## Fix plans", "");
  p.files.forEach(f => {
    if (f.error) { lines.push("### " + f.name, "", f.error, ""); return; }
    lines.push("### " + f.name, "", "Status: " + f.status + (f.previous ? " (re-checked: problems " + f.previous.fails + " → " + f.fails + ")" : ""));
    if (f.note) lines.push("", "Note: " + f.note);
    lines.push("");
    if (!f.fixes.length) lines.push("No structural problems flagged. Manual checks still apply.");
    else f.fixes.forEach((x, i) => lines.push((i + 1) + ". **" + x.label + "**: " + x.action + " Guide: " + x.url));
    lines.push("");
  });
  lines.push("---", "These are first-pass signals. Reading order, tag correctness and descriptions need a person and a screen reader.", "https://signalfeed.dev/workbench.html");
  download("signalfeed-workbench-" + slug(p.name) + ".md", lines.join("\n"), "text/markdown;charset=utf-8");
  if (window.sfTrack) window.sfTrack('workbench_export', {format: 'markdown'});
  $("status").textContent = "Plan downloaded for " + p.name + ".";
}
function exportProject() {
  const p = active();
  if (!p) return;
  download("signalfeed-workbench-" + slug(p.name) + ".json", JSON.stringify({format: "sf-workbench-project", version: 1, exported: now(), project: p}, null, 2), "application/json");
  $("status").textContent = "Project exported. The file holds results and notes, not the PDFs.";
}
function importProject(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      const p = cleanProject(data && data.project ? data.project : data);
      if (!p) throw new Error("No project found.");
      p.id = uid("p");
      p.name = p.name + " (imported)";
      p.updated = now();
      db.projects.push(p);
      db.active = p.id;
      saveNow();
      render();
      $("status").textContent = "Imported " + p.name + ". Re-check the files after a repair; the PDFs are not in the file.";
    } catch (e) {
      $("status").textContent = "That file is not a workbench project. Choose a JSON export from this page.";
    }
  };
  reader.readAsText(file);
}

/* Project dialogs -------------------------------------------------------- */
let projectMode = "new";
function openProjectDialog(mode) {
  if (busy) return;
  projectMode = mode;
  const p = active();
  $("project-dialog-title").textContent = mode === "rename" ? "Rename project" : "New project";
  $("project-name").value = mode === "rename" && p ? p.name : "";
  $("project-dialog").showModal();
  $("project-name").focus();
  $("project-name").select();
}
function saveProjectName() {
  const name = $("project-name").value.trim();
  if (!name) return false;
  if (projectMode === "rename") {
    const p = active();
    if (p) p.name = name.slice(0, 80);
  } else {
    const p = makeProject(name.slice(0, 80));
    db.projects.push(p);
    db.active = p.id;
  }
  saveNow();
  render();
  return true;
}

/* Bug reports ------------------------------------------------------------ */
let bugId = null;
function makeBugId() {
  const d = new Date();
  const date = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
  return "SF-" + date + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}
function bugStats() {
  const p = active();
  const t = totals(p);
  return {files: t.files, pages: t.pages, problems: t.fails, reviews: t.reviews, done: t.done};
}
function diagnosticsLines() {
  const s = bugStats();
  return [
    "Report ID: " + (bugId || "(not created)"),
    "Workbench version: " + VERSION + " (" + BUILD + ")",
    "When: " + now(),
    "Page: " + location.origin + location.pathname,
    "Browser: " + navigator.userAgent,
    "Platform: " + (navigator.userAgentData && navigator.userAgentData.platform || navigator.platform || "unknown"),
    "Files: " + s.files + " | Pages checked: " + s.pages + " | Problems: " + s.problems + " | To review: " + s.reviews + " | Fixed or accepted: " + s.done
  ];
}
function bugReport() {
  const includeFiles = $("bug-files").checked;
  const p = active();
  const lines = [
    "SignalFeed PDF workbench bug report",
    "",
    diagnosticsLines().join("\n"),
    "",
    "What happened:",
    $("bug-summary").value.trim() || "(not given)",
    "",
    "Steps to reproduce:",
    $("bug-steps").value.trim() || "(not given)",
    "",
    "Expected:",
    $("bug-expected").value.trim() || "(not given)",
    "",
    "Actual:",
    $("bug-actual").value.trim() || "(not given)",
    "",
    "File names:",
    includeFiles && p && p.files.length ? p.files.map(f => "- " + f.name).join("\n") : "not included",
    "",
    "No document content is included in this report. The files stayed in the browser."
  ];
  return {id: bugId, text: lines.join("\n")};
}
function updateBugPreview() {
  $("bug-preview").textContent = bugReport().text;
}
function githubIssueUrl(report) {
  const title = "[Workbench] " + report.id + " — " + ($("bug-summary").value.trim().slice(0, 90) || "Bug report");
  const body = report.text + "\n\n---\nOpened from the SignalFeed PDF workbench. Please remove anything sensitive before submitting; this issue is public.";
  return "https://github.com/signalfeed/signalfeed.github.io/issues/new?title=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(body);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }
}

/* Events ----------------------------------------------------------------- */
$("files").addEventListener("change", e => {
  const files = Array.from(e.target.files || []);
  e.target.value = "";
  if (files.length) addFiles(files);
});

$("cancel").addEventListener("click", () => {
  cancelRequested = true;
  $("cancel").disabled = true;
  $("status").textContent = "Cancelling after the current page...";
});

$("files-list").addEventListener("click", e => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const box = btn.closest("[data-index]");
  const i = box ? Number(box.dataset.index) : -1;
  const p = active();
  if (!p || !p.files[i]) return;
  if (btn.dataset.action === "remove") {
    p.files.splice(i, 1);
    openIndex = -1;
    save();
    render();
    $("status").textContent = "File removed from the project.";
  }
  if (btn.dataset.action === "recheck") {
    recheckIndex = i;
    $("recheck-file").value = "";
    $("recheck-file").click();
  }
});

$("files-list").addEventListener("change", e => {
  const el = e.target.closest("[data-action='status']");
  if (!el) return;
  const box = el.closest("[data-index]");
  const p = active();
  const i = box ? Number(box.dataset.index) : -1;
  if (!p || !p.files[i]) return;
  p.files[i].status = el.value;
  openIndex = i;
  saveNow();
  render();
  const next = document.getElementById("status-" + i);
  if (next) next.focus();
});

$("files-list").addEventListener("input", e => {
  const el = e.target.closest("[data-action='note']");
  if (!el) return;
  const box = el.closest("[data-index]");
  const p = active();
  const i = box ? Number(box.dataset.index) : -1;
  if (!p || !p.files[i]) return;
  p.files[i].note = el.value.slice(0, 300);
  save();
});

$("export-csv").addEventListener("click", exportCSV);
$("export-md").addEventListener("click", exportMarkdown);
$("project-export").addEventListener("click", exportProject);
$("project-import").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", e => {
  const f = (e.target.files || [])[0];
  e.target.value = "";
  if (f) importProject(f);
});
$("project-select").addEventListener("change", e => {
  db.active = e.target.value;
  openIndex = -1;
  saveNow();
  render();
});
$("project-new").addEventListener("click", () => openProjectDialog("new"));
$("project-rename").addEventListener("click", () => openProjectDialog("rename"));
$("project-cancel").addEventListener("click", () => $("project-dialog").close());
$("project-form").addEventListener("submit", e => {
  e.preventDefault();
  if (saveProjectName()) $("project-dialog").close();
});
$("project-delete").addEventListener("click", () => {
  const p = active();
  if (!p) return;
  if (!confirm("Delete the project “" + p.name + "”? Its results and notes will be removed from this browser. Export it first if you need a copy.")) return;
  db.projects = db.projects.filter(x => x.id !== p.id);
  if (!db.projects.length) db.projects.push(makeProject("My project"));
  db.active = db.projects[0].id;
  openIndex = -1;
  saveNow();
  render();
  $("status").textContent = "Project deleted.";
});

$("bug-open").addEventListener("click", () => {
  bugId = makeBugId();
  $("bug-form").reset();
  $("bug-result").replaceChildren();
  updateBugPreview();
  $("bug-dialog").showModal();
  $("bug-summary").focus();
});
$("bug-close").addEventListener("click", () => $("bug-dialog").close());
$("bug-files").addEventListener("change", updateBugPreview);
["bug-summary", "bug-steps", "bug-expected", "bug-actual"].forEach(id => $(id).addEventListener("input", updateBugPreview));
$("bug-form").addEventListener("submit", e => {
  e.preventDefault();
  if (!$("bug-summary").value.trim()) {
    $("bug-summary").reportValidity();
    return;
  }
  const report = bugReport();
  const url = githubIssueUrl(report);
  window.open(url, "_blank", "noopener");
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Open the prefilled GitHub issue";
  $("bug-result").replaceChildren(document.createTextNode("Report " + report.id + " is ready. If the new tab did not open, "), link, document.createTextNode("."));
});
const bugFallback = document.querySelector(".wb-bug-fallback a");
if (bugFallback) bugFallback.addEventListener("click", event => {
  event.preventDefault();
  const target = new URL(bugFallback.href, location.href);
  target.searchParams.set("from", "/workbench.html");
  const summary = $("bug-summary").value.trim();
  const steps = $("bug-steps").value.trim();
  const expected = $("bug-expected").value.trim();
  const actual = $("bug-actual").value.trim();
  if (summary) target.searchParams.set("what", summary + (actual ? "\n\nWhat happened instead: " + actual : ""));
  if (steps) target.searchParams.set("steps", steps);
  if (expected) target.searchParams.set("expected", expected);
  location.href = target.toString();
});

$("bug-copy").addEventListener("click", async () => {
  if (!$("bug-summary").value.trim()) { $("bug-summary").reportValidity(); return; }
  const ok = await copyText(bugReport().text);
  $("bug-result").textContent = ok ? "Report " + bugId + " copied. Paste it into GitHub or the SignalFeed bug report form." : "Copy failed. Open Report details and select the text.";
});
$("bug-download").addEventListener("click", () => {
  if (!$("bug-summary").value.trim()) { $("bug-summary").reportValidity(); return; }
  const report = bugReport();
  download("signalfeed-workbench-bug-" + report.id + ".json", JSON.stringify({id: report.id, version: VERSION, created: now(), report: report.text, diagnostics: diagnosticsLines()}, null, 2), "application/json");
  $("bug-result").textContent = "Report " + report.id + " downloaded.";
});

/* Start ------------------------------------------------------------------ */
if (!db.projects.length) db.projects.push(makeProject("My project"));
if (!db.projects.some(p => p.id === db.active)) db.active = db.projects[0].id;
const hiddenRecheck = document.createElement("input");
hiddenRecheck.type = "file";
hiddenRecheck.accept = "application/pdf,.pdf";
hiddenRecheck.id = "recheck-file";
hiddenRecheck.hidden = true;
document.body.appendChild(hiddenRecheck);
hiddenRecheck.addEventListener("change", e => {
  const f = (e.target.files || [])[0];
  if (f) recheck(f);
});

window.addEventListener("pagehide", saveNow);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveNow();
});

render();
$("status").textContent = active() && active().files.length
  ? "Project loaded. Open a file to see its signals, or add more PDFs."
  : "Choose PDFs to start a project. Results stay in this browser.";

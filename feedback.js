// Feedback survey. Builds one structured message and opens the SignalFeed form prefilled.
// Nothing is stored or sent from this page; the Google Form sends it.
const FORM = "https://docs.google.com/forms/d/e/1FAIpQLSeW9i_A6U1wCdDEtv9paZdCrC5SlrTCVPSvzuYtyeowbaynSw/viewform";
const ENTRY = {message: "1343052519", email: "279396479", page: "1120382415"};

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const from = params.get("from") || "";
const helpful = params.get("helpful") || "";

const PURPOSES = {checker: "Check a PDF", finder: "Find data about a place"};
const SOURCES = {
  checker: "PDF quick check (checker.html)",
  finder: "State backlog finder (find.html)"
};
const FOUND = {yes: "Yes", partly: "Partly", no: "No"};

function choose(name, value) {
  const input = Array.from(document.querySelectorAll('input[name="' + name + '"]')).find(i => i.value === value);
  if (input) input.checked = true;
}

function showSource() {
  if (!SOURCES[from]) return;
  const note = $("feedback-source");
  note.textContent = "About your visit to the " + SOURCES[from] + ". You can change any answer.";
  note.hidden = false;
}

function setError(field, on) {
  const box = $(field + "-error");
  if (box) box.hidden = !on;
  const group = $(field === "email" ? "email" : "q-" + field);
  if (group) {
    if (on) group.setAttribute("aria-invalid", "true");
    else group.removeAttribute("aria-invalid");
  }
}

function focusField(field) {
  if (field === "email") { $("email").focus(); return; }
  const first = document.querySelector('input[name="' + field + '"]');
  if (first) first.focus();
}

function messageFor() {
  const purpose = document.querySelector('input[name="purpose"]:checked');
  const found = document.querySelector('input[name="found"]:checked');
  const ease = document.querySelector('input[name="ease"]:checked');
  const more = $("more").value.trim();
  return [
    "Feedback: SignalFeed site survey",
    "Source: " + (SOURCES[from] || "Site survey (feedback.html)"),
    "What brought you here today: " + (purpose ? purpose.value : ""),
    "Did you find what you needed: " + (found ? found.value : ""),
    "How easy was it to use: " + (ease ? ease.value : ""),
    "What would make this site more useful: " + (more || "(not answered)")
  ].join("\n");
}

function formUrl(message) {
  const email = $("email").value.trim();
  return FORM + "?usp=pp_url"
    + "&entry." + ENTRY.message + "=" + encodeURIComponent(message)
    + "&entry." + ENTRY.email + "=" + encodeURIComponent(email)
    + "&entry." + ENTRY.page + "=" + encodeURIComponent("https://signalfeed.dev/feedback.html" + (from ? "?from=" + encodeURIComponent(from) : ""));
}

function validate() {
  const checks = [
    {field: "purpose", ok: !!document.querySelector('input[name="purpose"]:checked'), msg: "Choose what brought you here."},
    {field: "found", ok: !!document.querySelector('input[name="found"]:checked'), msg: "Choose an answer."},
    {field: "ease", ok: !!document.querySelector('input[name="ease"]:checked'), msg: "Choose an answer."},
    {field: "email", ok: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($("email").value.trim()), msg: "Enter an email address so we can reply."}
  ];
  const bad = checks.filter(c => !c.ok);
  checks.forEach(c => setError(c.field, !c.ok));
  const summary = $("feedback-error");
  if (!bad.length) {
    summary.hidden = true;
    summary.textContent = "";
    return true;
  }
  summary.textContent = bad.length === 1 ? "One answer needs attention." : bad.length + " answers need attention.";
  summary.hidden = false;
  summary.focus();
  focusField(bad[0].field);
  return false;
}

showSource();
if (PURPOSES[from]) choose("purpose", PURPOSES[from]);
if (FOUND[helpful]) choose("found", FOUND[helpful]);

$("feedback-form").addEventListener("submit", e => {
  e.preventDefault();
  if (!validate()) return;
  const url = formUrl(messageFor());
  $("feedback-reopen").href = url;
  $("feedback-form").hidden = true;
  $("feedback-card-title").hidden = true;
  $("feedback-source").hidden = true;
  const done = $("feedback-done");
  done.hidden = false;
  done.focus();
  window.open(url, "_blank", "noopener");
});

$("feedback-edit").addEventListener("click", () => {
  $("feedback-done").hidden = true;
  $("feedback-form").hidden = false;
  $("feedback-card-title").hidden = false;
  if (SOURCES[from]) $("feedback-source").hidden = false;
  $("feedback-card-title").scrollIntoView({block: "start"});
  const first = document.querySelector('input[name="purpose"]');
  if (first) first.focus();
});

$("feedback-form").addEventListener("change", e => {
  if (e.target.name === "purpose") setError("purpose", false);
  if (e.target.name === "found") setError("found", false);
  if (e.target.name === "ease") setError("ease", false);
});
$("email").addEventListener("input", () => setError("email", false));

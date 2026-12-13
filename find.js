// State backlog finder. Reads find-index.json, filters in the browser, exports the view.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const track = (name, params) => { if (window.sfTrack) window.sfTrack(name, params); };

let data = null;
let sector = "all";
let query = "";
let searchTrackTimer;

function cell(row, label, location) {
  if (!row) return `<td class="find-none" data-label="${esc(label)}"><span aria-hidden="true">—</span><span class="sr-only">No sample</span></td>`;
  const stat = row.untagged != null ? row.untagged + "% untagged" : "View sample";
  const sub = row.pdfs != null ? row.pdfs.toLocaleString("en-US") + " PDFs" : "";
  return `<td data-label="${esc(label)}"><span class="find-val"><a href="${esc(row.url)}" aria-label="${esc(stat)}, ${esc(label)}, ${esc(location)}">${esc(stat)}</a>${sub ? `<span class="find-sub">${esc(sub)}</span>` : ""}</span></td>`;
}

function matches(state) {
  if (sector !== "all" && !state.rows[sector]) return false;
  if (!query) return true;
  const q = query.toLowerCase();
  if (q.length === 2 && data.states.some(s => s.abbr.toLowerCase() === q))
    return state.abbr.toLowerCase() === q;
  return state.name.toLowerCase().includes(q) || state.abbr.toLowerCase().startsWith(q);
}

function render() {
  if (!data) return;
  const states = data.states.filter(matches);
  const sectors = data.sectors;
  const head = $("find-head");
  const rows = $("find-rows");
  const table = $("find-table");

  if (sector === "all") {
    table.classList.remove("is-sector");
    head.innerHTML = "<tr><th scope=\"col\">Location</th>" + sectors.map(s => `<th scope="col">${esc(s.label)}</th>`).join("") + "</tr>";
    rows.innerHTML = states.map(st => "<tr><th scope=\"row\">" + esc(st.name) + (st.abbr ? ` <span class="find-abbr">${esc(st.abbr)}</span>` : "") + "</th>" +
      sectors.map(s => cell(st.rows[s.key], s.label, st.name)).join("") + "</tr>").join("");
    $("find-count").textContent = states.length + (states.length === 1 ? " location" : " locations") + " · " +
      states.reduce((n, st) => n + Object.keys(st.rows).length, 0) + " samples · all types";
  } else {
    const label = sectors.find(s => s.key === sector).label;
    table.classList.add("is-sector");
    head.innerHTML = `<tr><th scope="col">Location</th><th scope="col">Untagged</th><th scope="col">Scanned</th><th scope="col">PDFs sampled</th><th scope="col">Results</th></tr>`;
    const list = states.sort((a, b) => (b.rows[sector].untagged || 0) - (a.rows[sector].untagged || 0) || a.name.localeCompare(b.name));
    rows.innerHTML = list.map(st => {
      const r = st.rows[sector];
      return `<tr><th scope="row">${esc(st.name)}${st.abbr ? ` <span class="find-abbr">${esc(st.abbr)}</span>` : ""}</th>` +
        `<td data-label="Untagged"><strong>${r.untagged != null ? r.untagged + "%" : "—"}</strong></td>` +
        `<td data-label="Scanned">${r.scanned != null ? r.scanned + "%" : "—"}</td>` +
        `<td data-label="PDFs sampled">${r.pdfs != null ? r.pdfs.toLocaleString("en-US") : "—"}</td>` +
        `<td data-label="Results"><a href="${esc(r.url)}" aria-label="View sample for ${esc(st.name)}, ${esc(label)}">View sample</a></td></tr>`;
    }).join("");
    $("find-count").textContent = list.length + (list.length === 1 ? " location" : " locations") + " · " + label.toLowerCase() + " · highest untagged share first";
  }

  const empty = states.length === 0;
  $("find-empty").hidden = !empty;
  if (empty) $("find-empty").textContent = sector === "all"
    ? "No sample found. Try a full name or two-letter abbreviation."
    : "No sample matches both filters. Choose All types or try another location.";
  $("find-table").closest(".find-table-wrap").hidden = empty;
  $("find-csv").disabled = empty;
}

function csv() {
  if (!data) return;
  const states = data.states.filter(matches);
  const sectors = sector === "all" ? data.sectors : data.sectors.filter(s => s.key === sector);
  const lines = [["state", "abbr", "sector", "untagged_pct", "scanned_pct", "pdfs_sampled", "url"].join(",")];
  states.forEach(st => sectors.forEach(s => {
    const r = st.rows[s.key];
    if (!r) return;
    lines.push([st.name, st.abbr, s.label, r.untagged ?? "", r.scanned ?? "", r.pdfs ?? "", "https://signalfeed.dev/" + r.url]
      .map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(","));
  }));
  track("finder_export", {sector: sector, state_count: states.length});
  const blob = new Blob([lines.join("\n") + "\n"], {type: "text/csv;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "signalfeed-backlog-" + (sector === "all" ? "all-sectors" : sector) + ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function start() {
  try {
    const res = await fetch("find-index.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    data = await res.json();
  } catch (err) {
    $("find-count").textContent = "The index could not load. Reload the page and try again.";
    $("find-rows").innerHTML = '<tr><td class="find-loading">The index could not load. Check your connection, reload the page and try again.</td></tr>';
    return;
  }
  $("find-chips").innerHTML = [{key: "all", label: "All types"}].concat(data.sectors)
    .map(s => `<button class="find-chip" type="button" data-sector="${esc(s.key)}" aria-pressed="${s.key === "all"}">${esc(s.label)}</button>`).join("");
  render();
}

$("find-chips").addEventListener("click", e => {
  const btn = e.target.closest("[data-sector]");
  if (!btn) return;
  sector = btn.dataset.sector;
  $("find-chips").querySelectorAll("[data-sector]").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
  render();
  track("finder_sector", {sector: sector, state_count: data ? data.states.filter(matches).length : 0});
});

let timer;
$("find-q").addEventListener("input", e => {
  clearTimeout(timer);
  const value = e.target.value.trim();
  timer = setTimeout(() => { query = value; render(); }, 120);
  clearTimeout(searchTrackTimer);
  if (value.length >= 2) {
    searchTrackTimer = setTimeout(() => {
      if (!data) return;
      track("finder_search", {
        query_length: value.length,
        sector: sector,
        result_count: data.states.filter(matches).length
      });
    }, 800);
  }
});

$("find-csv").addEventListener("click", csv);

start();

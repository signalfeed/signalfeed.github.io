import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  browserLocalPersistence, createUserWithEmailAndPassword, getAuth, getIdToken,
  linkWithPopup, onAuthStateChanged, reload, sendEmailVerification,
  sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword,
  signInWithPopup, signOut, GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const api = String(window.SIGNALFEED_DATA_API || "").replace(/\/$/, "");
const paymentLinks = window.SIGNALFEED_PAYMENT_LINKS || {};
const assetId = String(window.SIGNALFEED_ASSET_ID || "title-ii-pdf-backlog-national");
const googleAuthEnabled = window.SIGNALFEED_GOOGLE_AUTH_ENABLED === true;
const firebaseConfig = window.SIGNALFEED_FIREBASE_CONFIG;
const firebaseReady = Boolean(firebaseConfig?.apiKey && firebaseConfig?.authDomain && firebaseConfig?.projectId && firebaseConfig?.appId);
const auth = firebaseReady ? getAuth(initializeApp(firebaseConfig)) : null;
const googleProvider = new GoogleAuthProvider();
const body = document.getElementById("rows");
const search = document.getElementById("search");
const state = document.getElementById("state");
const minSample = document.getElementById("min-sample");
const count = document.getElementById("count");
const banner = document.getElementById("access-state");
const retry = document.getElementById("retry-access");
const pager = document.getElementById("pager");
const pageLabel = document.getElementById("page-label");
const previousPage = document.getElementById("page-prev");
const nextPage = document.getElementById("page-next");
const csvButton = document.getElementById("csv");
const xlsxButton = document.getElementById("xlsx");
const pdfCsvButton = document.getElementById("pdf-csv");
const accountForm = document.getElementById("account-form");
const accountActions = document.getElementById("account-actions");
const signedOutActions = document.getElementById("signed-out-actions");
const accountMessage = document.getElementById("account-message");
const emailInput = document.getElementById("account-email");
const passwordInput = document.getElementById("account-password");
const emailDisplay = document.getElementById("account-email-display");
const verificationActions = document.getElementById("verification-actions");
const googleButton = document.getElementById("google-sign-in");
const googleLinkButton = document.getElementById("google-link-account");
const buyButton = document.getElementById("buy-link");
const packPicker = document.getElementById("pack-picker");
const packLocation = document.getElementById("pack-location");
const cityField = document.getElementById("city-field");
const packState = document.getElementById("state-select");
const packCity = document.getElementById("city-select");
const packHelp = document.getElementById("pack-help");
const accessSummary = document.getElementById("access-summary");
const packInputs = [...document.querySelectorAll('input[name="pack"]')];
const researchCostInput = document.getElementById("research-cost");
const breakEvenResult = document.getElementById("break-even-result");
const pageSize = 50;
const PACKS = {
  city: { name: "City Pack", price: 19 },
  state: { name: "State Pack", price: 49 },
  national: { name: "National Pack", price: 199 }
};
let records = [];
let visible = [];
let asset = null;
let mode = "sample";
let page = 0;
let currentUser = null;
let purchaseChecking = false;
let catalogCities = [];
let pdfRowsCache = null;
let samplePayload = null;

const track = (name, params) => { if (window.sfTrack) window.sfTrack(name, params || {}); };
let filterTrackTimer;
const number = value => value == null || value === "" ? "—" : new Intl.NumberFormat("en-US").format(value);
const percent = value => value == null || value === "" ? "—" : `${(Number(value) * 100).toFixed(1)}%`;
const flag = value => value == null || value === "" ? "—" : Number(value) ? "Yes" : "No";
const packSlug = () => String(asset?.scope_label || (mode === "paid" ? "pack" : "sample"))
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function setStatus(message, isError = false) {
  banner.textContent = message;
  banner.style.borderLeftColor = isError ? "#a8433f" : "var(--teal)";
  retry.hidden = !isError;
}

function setAccountMessage(message, isError = false) {
  accountMessage.textContent = message;
  accountMessage.style.color = isError ? "#9b3936" : "";
}

function friendlyAuthError(error) {
  const messages = {
    "auth/email-already-in-use": "An account already exists for this email. Sign in instead.",
    "auth/invalid-credential": "The email or password wasn’t recognized. Try again or reset the password.",
    "auth/weak-password": "Choose a longer password. We recommend at least 12 characters.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/popup-closed-by-user": "The Google sign-in window was closed before it finished.",
    "auth/account-exists-with-different-credential": "An account already uses this email with another sign-in method. Sign in with that method, then link Google from your account.",
    "auth/credential-already-in-use": "That Google account is already connected to a different SignalFeed account. Sign in to the account it is connected to."
  };
  return messages[error?.code] || "We couldn’t complete that account action. Please try again.";
}

function normalizeSample(row) {
  return {
    city: row.city, state: row.state, population: row.population,
    complianceDate: null, daysToComplianceDate: null, website: row.website,
    mainIssue: "", pdfLinksFound: row.pdfLinksFound, pdfsAnalyzed: row.pdfsAnalyzed,
    pdfsEstimated: row.pdfsEstimated, taggedShare: row.taggedShare,
    languageShare: row.languageShare, scannedShare: row.scannedShare,
    modified2024Share: null, veraPdfTested: null, veraPdfPassed: null,
    pagesFlagged: row.pagesFlagged, marketSizeLow: null, marketSizeHigh: null,
    measuredOn: row.measuredOn
  };
}

function normalizeAsset(row) {
  return {
    city: row.city, state: row.state, population: row.population,
    complianceDate: row.complianceDate, daysToComplianceDate: row.daysToComplianceDate,
    website: row.website, mainIssue: row.mainIssue, pdfLinksFound: row.pdfLinksFound,
    pdfsAnalyzed: row.pdfsAnalyzed, pdfsEstimated: row.pdfsEstimated,
    taggedShare: row.taggedShare, languageShare: row.languageShare,
    scannedShare: row.scannedShare, modified2024Share: row.modified2024Share,
    veraPdfTested: row.veraPdfTested, veraPdfPassed: row.veraPdfPassed,
    pagesFlagged: row.pagesFlagged, marketSizeLow: row.marketSizeLow,
    marketSizeHigh: row.marketSizeHigh, measuredOn: row.measuredOn
  };
}

function fillStates() {
  const selected = state.value;
  state.replaceChildren(new Option("All states", ""));
  [...new Set(records.map(row => row.state).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
    .forEach(value => state.add(new Option(value, value)));
  if ([...state.options].some(option => option.value === selected)) state.value = selected;
}

function matches(row) {
  const term = search.value.trim().toLocaleLowerCase();
  const minimum = Number(minSample.value);
  return (!term || `${row.city} ${row.state} ${row.mainIssue || ""}`.toLocaleLowerCase().includes(term)) &&
    (!state.value || row.state === state.value) && Number(row.pdfsAnalyzed || 0) >= minimum;
}

function render() {
  visible = records.filter(matches).sort((a, b) => a.state.localeCompare(b.state) || a.city.localeCompare(b.city));
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  page = Math.min(page, pages - 1);
  const displayed = visible.slice(page * pageSize, (page + 1) * pageSize);
  body.replaceChildren();
  if (!displayed.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 8; td.className = "empty";
    td.textContent = "No city records match these filters. Clear a filter or search another city.";
    tr.append(td); body.append(tr);
  }
  for (const row of displayed) {
    const tr = document.createElement("tr");
    const cells = [row.city, row.state, number(row.pdfsAnalyzed), number(row.pagesFlagged), percent(row.taggedShare), percent(row.scannedShare), row.measuredOn || "—"];
    cells.forEach((value, index) => {
      const td = document.createElement("td"); td.textContent = value;
      if (index >= 2) td.className = "num";
      tr.append(td);
    });
    const td = document.createElement("td");
    if (row.website && /^https:\/\//i.test(row.website)) {
      const link = document.createElement("a");
      link.className = "site-link"; link.href = row.website; link.target = "_blank";
      link.rel = "noopener noreferrer"; link.textContent = "Open site";
      link.setAttribute("aria-label", `Open ${row.city}, ${row.state} website`); td.append(link);
    } else td.textContent = "—";
    tr.append(td); body.append(tr);
  }
  const label = mode === "paid" ? `${number(visible.length)} matching cities` : `${number(visible.length)} of ${number(records.length)} sample records`;
  count.textContent = `${label}${visible.length > pageSize ? ` · page ${page + 1} of ${pages}` : ""}`;
  pager.hidden = visible.length <= pageSize;
  pageLabel.textContent = `Page ${page + 1} of ${pages}`;
  previousPage.disabled = page === 0;
  nextPage.disabled = page >= pages - 1;
  csvButton.disabled = visible.length === 0;
  xlsxButton.disabled = records.length === 0;
  if (pdfCsvButton) pdfCsvButton.hidden = mode !== "paid";
}

function trackFilters(extra = {}) {
  track("data_filter", {
    search_length: search.value.trim().length,
    state_filter: state.value || "all",
    min_sample: Number(minSample.value) || 0,
    result_count: visible.length,
    mode,
    ...extra
  });
}

function trackPack(extra = {}) {
  const pack = selectedPack();
  track("data_pack", {
    pack,
    price: PACKS[pack]?.price || 0,
    state_filter: packState.value || "all",
    city_filter: pack === "city" ? packCity.value : "",
    ready: !buyButton.disabled,
    ...extra
  });
}

function cityRows(rows) {
  return rows.map(row => ({
    City: row.city, State: row.state, Population: row.population,
    "Compliance date": row.complianceDate, "Days to compliance date": row.daysToComplianceDate,
    "Website measured": row.website, "Main issue / status": row.mainIssue,
    "PDF links found": row.pdfLinksFound, "PDFs analyzed": row.pdfsAnalyzed,
    "PDFs estimated (total)": row.pdfsEstimated, "% tagged": row.taggedShare,
    "% with document language": row.languageShare, "% scanned (image-only)": row.scannedShare,
    "% modified 2024 or later": row.modified2024Share, "PDF/UA tested": row.veraPdfTested,
    "PDF/UA passed": row.veraPdfPassed,
    "Estimated pages failing basic checks": row.pagesFlagged,
    "Rough market size low ($)": row.marketSizeLow,
    "Rough market size high ($)": row.marketSizeHigh,
    "Measured on": row.measuredOn
  }));
}

function pdfRules(value) {
  if (!value) return "";
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.join("; ") : String(parsed);
  } catch { return String(value); }
}

function pdfRows(rows) {
  return rows.map(row => ({
    City: row.city, State: row.state, "Source page": row.foundOn || "",
    "PDF URL": row.url, "Final URL": row.finalUrl || "", Pages: row.pages,
    Tagged: flag(row.tagged), "Document language": row.language || "",
    Title: row.title || "", "Modified date": row.pdfModified || "",
    "Text extractable": flag(row.textExtractable), Scanned: flag(row.scanned),
    Bytes: row.bytes,
    "PDF/UA result": row.veraPdfCompliant == null ? "Not tested" : Number(row.veraPdfCompliant) ? "Pass" : "Fail",
    "Failed checks": row.veraPdfFailedChecks,
    "Failed rules": pdfRules(row.veraPdfFailedRules), "Measured on": row.measuredOn
  }));
}

function csvCell(value) {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csv(rows, filename) {
  const headers = Object.keys(rows[0] || {});
  if (!headers.length) return;
  const content = [headers.map(csvCell).join(","), ...rows.map(row => headers.map(key => csvCell(row[key])).join(","))].join("\r\n");
  download(new Blob(["\ufeff", content], { type: "text/csv;charset=utf-8" }), filename);
}

function exportCsv() {
  const rows = cityRows(visible);
  if (!rows.length) return;
  track("data_export", {format: "csv", row_count: rows.length, mode, scope: packSlug()});
  csv(rows, `signalfeed-title-ii-${packSlug()}-visible.csv`);
}

async function requestJson(path, token, options = {}) {
  const response = await fetch(`${api}${path}`, {
    ...options, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer",
    headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` }
  });
  let result;
  try { result = await response.json(); } catch { throw new Error("The data service returned an unreadable response."); }
  if (!response.ok) { const error = new Error(result.error || "The request failed."); error.status = response.status; throw error; }
  return result;
}

async function fetchPdfRows() {
  if (pdfRowsCache) return pdfRowsCache;
  if (!api || !currentUser) return [];
  const token = await getIdToken(currentUser);
  const data = await requestJson(`/api/pdf-records?asset_id=${encodeURIComponent(assetId)}`, token);
  pdfRowsCache = Array.isArray(data.records) ? data.records : [];
  return pdfRowsCache;
}

async function exportExcel() {
  if (!window.XLSX) { setStatus("Excel export is loading. Please try again shortly.", true); return; }
  const rows = cityRows(records);
  if (!rows.length) return;
  const sheet = XLSX.utils.json_to_sheet(rows);
  sheet["!autofilter"] = { ref: sheet["!ref"] };
  sheet["!cols"] = Object.keys(rows[0]).map((key, index) => ({ wch: index < 2 ? 24 : key.includes("Website") ? 44 : 20 }));
  const range = XLSX.utils.decode_range(sheet["!ref"]);
  for (let row = 1; row <= range.e.r; row++) {
    for (const col of [10, 11, 12, 13]) {
      const cell = XLSX.utils.encode_cell({ r: row, c: col });
      if (sheet[cell] && typeof sheet[cell].v === "number") sheet[cell].z = "0.0%";
    }
  }
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "City summary");
  let pdfCount = 0;
  if (mode === "paid") {
    xlsxButton.disabled = true;
    xlsxButton.textContent = "Building the full pack…";
    try {
      const source = await fetchPdfRows();
      const inventory = pdfRows(source);
      pdfCount = inventory.length;
      if (inventory.length) {
        const pdfSheet = XLSX.utils.json_to_sheet(inventory);
        pdfSheet["!autofilter"] = { ref: pdfSheet["!ref"] };
        pdfSheet["!cols"] = [{ wch: 20 }, { wch: 14 }, { wch: 44 }, { wch: 64 }, { wch: 64 }, { wch: 8 }, { wch: 8 }, { wch: 16 }, { wch: 34 }, { wch: 14 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 20 }, { wch: 20 }, { wch: 36 }, { wch: 14 }];
        XLSX.utils.book_append_sheet(workbook, pdfSheet, "PDF inventory");
      }
    } catch (error) {
      setAccountMessage(error.message, true);
      xlsxButton.disabled = false;
      xlsxButton.textContent = "Download full pack · Excel";
      return;
    } finally {
      xlsxButton.disabled = false;
      xlsxButton.textContent = "Download full pack · Excel";
    }
  }
  const aboutRows = [
    ["SignalFeed · National Title II PDF Backlog Index"],
    ["Asset ID", asset?.asset_id || assetId],
    ["Pack", asset?.scope_label || (mode === "paid" ? "Paid pack" : "Free 12-row sample")],
    ["Version", asset?.version || "Public sample"],
    ["Data as of", asset?.data_as_of || asset?.dataAsOf || "2026-11-26"],
    ["City rows", rows.length], ["Sampled PDF rows", pdfCount || "Included in the paid Excel pack"],
    ["Source", asset?.source_url || "https://signalfeed.dev/title-ii-pdf-backlog-index.html"],
    ["Methodology", asset?.methodology_url || "https://signalfeed.dev/title-ii-pdf-backlog-index.html"],
    ["Interpretation", "Estimated PDF page totals are extrapolations from a sample and basic structure checks. They do not establish budget, active procurement, a qualified buyer, or intent to purchase."],
    ["License", "One organization, internal use. No resale or bulk redistribution. Underlying public records remain public."],
    ["Coverage", `${asset?.usable_measurements ?? 303} usable city measurements of ${asset?.record_count ?? 657} city rows; ${asset?.pdf_record_count ?? 13721} analyzed sampled PDFs.`],
    ["PDF inventory scope", "The PDF inventory includes the sampled PDFs for city rows with a usable sample. City rows marked insufficient sample stay in the city summary but are not part of the PDF inventory."]
  ];
  const about = XLSX.utils.aoa_to_sheet(aboutRows);
  about["!cols"] = [{ wch: 28 }, { wch: 120 }];
  XLSX.utils.book_append_sheet(workbook, about, "Read me");
  const dictionary = XLSX.utils.aoa_to_sheet([
    ["Field", "Sheet", "Meaning"],
    ["City", "Both", "City name from the crawl target."],
    ["State", "Both", "State or territory name."],
    ["Population", "City summary", "Most recent decennial Census population used for the 50,000+ target."],
    ["PDFs analyzed", "City summary", "PDFs in the random sample with a usable page count."],
    ["PDF/UA tested", "City summary", "Number of sampled PDFs checked against PDF/UA-1, up to three per city."],
    ["PDF/UA passed", "City summary", "Number of those PDFs that passed the automated checks."],
    ["Estimated pages failing basic checks", "City summary", "Sample-based page estimate for untagged, missing-language or scanned PDFs."],
    ["Tagged", "PDF inventory", "The file has a structure tree at the basic check level."],
    ["Scanned", "PDF inventory", "The file has no usable text layer by the sampler's check."],
    ["PDF/UA result", "PDF inventory", "Not tested, pass or fail for PDF/UA-1 structure only."],
    ["Failed checks", "PDF inventory", "Number of individual checks that failed in a tested PDF."],
    ["Failed rules", "PDF inventory", "Identifiers of PDF/UA-1 rules that failed the automated check."]
  ]);
  dictionary["!cols"] = [{ wch: 34 }, { wch: 18 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(workbook, dictionary, "Data dictionary");
  XLSX.writeFile(workbook, `signalfeed-title-ii-${packSlug()}.xlsx`);
  track("data_export", {format: "xlsx", row_count: rows.length, pdf_row_count: pdfCount, mode, scope: packSlug()});
}

async function exportPdfCsv() {
  if (mode !== "paid") return;
  try {
    pdfCsvButton.disabled = true;
    pdfCsvButton.textContent = "Loading PDF rows…";
    const rows = pdfRows(await fetchPdfRows());
    if (!rows.length) return;
    track("data_export", {format: "pdf_csv", row_count: rows.length, mode, scope: packSlug()});
    csv(rows, `signalfeed-title-ii-${packSlug()}-pdfs.csv`);
  } catch (error) {
    setAccountMessage(error.message, true);
  } finally {
    pdfCsvButton.disabled = false;
    pdfCsvButton.textContent = "Download PDF rows · CSV";
  }
}

function selectedPack() {
  return packInputs.find(input => input.checked)?.value || "city";
}

function populatePackStates() {
  const previous = packState.value;
  const measured = new Set(catalogCities.filter(city => city.usable).map(city => city.state));
  const states = [...new Set(catalogCities.map(city => city.state))].sort((a, b) => a.localeCompare(b));
  packState.replaceChildren(new Option("Choose a state", ""));
  for (const name of states) {
    const option = new Option(name, name);
    option.disabled = !measured.has(name);
    packState.add(option);
  }
  if ([...packState.options].some(option => option.value === previous && !option.disabled)) packState.value = previous;
}

function populatePackCities() {
  const selectedState = packState.value;
  packCity.replaceChildren(new Option(selectedState ? "Choose a city" : "Choose a state first", ""));
  if (!selectedState) return;
  const cities = catalogCities
    .filter(city => city.state === selectedState && city.usable)
    .sort((a, b) => a.city.localeCompare(b.city));
  for (const city of cities) packCity.add(new Option(city.city, city.city));
}

function refreshPackPicker() {
  if (!buyButton) return;
  const pack = selectedPack();
  const meta = PACKS[pack];
  packLocation.hidden = pack === "national";
  cityField.hidden = pack !== "city";
  buyButton.textContent = `Buy ${meta.name} · $${meta.price}`;
  let ready = Boolean(currentUser?.emailVerified && api && paymentLinks[pack]);
  if (pack === "state") ready = ready && Boolean(packState.value);
  if (pack === "city") ready = ready && Boolean(packState.value && packCity.value);
  buyButton.disabled = !ready;
  if (!currentUser?.emailVerified) {
    packHelp.textContent = "Sign in with a verified account to buy a pack.";
  } else if (!api) {
    packHelp.textContent = "Checkout is not configured in this browser. The free preview remains available.";
  } else if (pack === "national") {
    packHelp.textContent = "One payment for all 657 city rows and 13,721 sampled PDFs.";
  } else if (!packState.value) {
    packHelp.textContent = "Choose a state to continue.";
  } else if (pack === "city" && !packCity.value) {
    packHelp.textContent = "Choose a city to continue.";
  } else if (pack === "city") {
    packHelp.textContent = `One payment for ${packCity.value}, ${packState.value}.`;
  } else {
    packHelp.textContent = `One payment for every targeted city in ${packState.value}.`;
  }
}

async function loadPaidData(user) {
  if (!api || !user || purchaseChecking) return false;
  purchaseChecking = true;
  try {
    const token = await getIdToken(user);
    const data = await requestJson(`/api/records?asset_id=${encodeURIComponent(assetId)}`, token);
    if (!Array.isArray(data.records) || !data.asset) throw new Error("The data asset response is incomplete.");
    records = data.records.map(normalizeAsset); asset = data.asset; mode = "paid"; page = 0; pdfRowsCache = null;
    fillStates(); render();
    setStatus(`${asset.title} · ${data.scope} · ${number(asset.record_count)} city rows · ${number(asset.usable_measurements)} usable · ${number(asset.pdf_record_count)} sampled PDFs · data as of ${asset.data_as_of}.`);
    accessSummary.hidden = false;
    accessSummary.textContent = `Your access: ${data.scope}. ${number(asset.record_count)} city rows and ${number(asset.pdf_record_count)} sampled PDFs.`;
    packPicker.hidden = true;
    xlsxButton.textContent = "Download full pack · Excel";
    if (pdfCsvButton) pdfCsvButton.hidden = false;
    setAccountMessage(`Purchase connected. Your ${data.scope} access is available whenever you sign in.`);
    return true;
  } catch (error) {
    if (error.status === 403) {
      accessSummary.hidden = true;
      packPicker.hidden = false;
      refreshPackPicker();
      setAccountMessage("Signed in. Choose a pack to open paid rows.");
      setStatus("Showing the public sample. Sign in with the account used at checkout to open a paid pack.", true);
      return false;
    }
    setAccountMessage(error.message, true);
    setStatus("We couldn’t verify account access right now. The public sample remains available.", true);
    return false;
  } finally { purchaseChecking = false; }
}

async function connectCheckout(user, sessionId) {
  if (!api || !user || !user.emailVerified || !sessionId) return false;
  try {
    setAccountMessage("Confirming the Stripe purchase and connecting it to this account…");
    const token = await getIdToken(user);
    await requestJson("/api/access", token, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId })
    });
    sessionStorage.removeItem("signalfeed:pending-checkout");
    return await loadPaidData(user);
  } catch (error) {
    setAccountMessage(error.status === 403
      ? "Stripe has not confirmed a completed purchase for this account yet. Wait a moment and retry."
      : error.message, true);
    if (error.status === 403) retry.hidden = false;
    return false;
  }
}

function renderSignedOut() {
  currentUser = null;
  accountForm.hidden = !firebaseReady;
  accountActions.hidden = true;
  signedOutActions.hidden = !firebaseReady;
  googleButton.hidden = !firebaseReady || !googleAuthEnabled;
  googleLinkButton.hidden = true;
  packPicker.hidden = true;
  buyButton.hidden = true;
  accessSummary.hidden = true;
  accessSummary.textContent = "";
  pdfRowsCache = null;
  if (samplePayload) {
    initializeSample(samplePayload);
    xlsxButton.textContent = "Download 12-row preview · Excel";
  } else if (mode === "paid") {
    records = []; visible = []; mode = "sample"; render();
  }
  if (!firebaseReady) setAccountMessage("Secure account registration is being configured. The free preview is available below.");
  else setAccountMessage("Create or sign in with email and password or Google. Email/password accounts must verify their address before checkout; Google accounts can continue after sign-in.");
}

async function handleUser(user) {
  currentUser = user;
  if (!user) { renderSignedOut(); return; }
  accountForm.hidden = true;
  accountActions.hidden = false;
  signedOutActions.hidden = true;
  emailDisplay.textContent = user.email || "Account";
  verificationActions.hidden = Boolean(user.emailVerified);
  googleLinkButton.hidden = !googleAuthEnabled || !user.emailVerified || !user.providerData.some(provider => provider.providerId === "password");
  packPicker.hidden = false;
  buyButton.hidden = false;
  refreshPackPicker();
  if (!user.emailVerified) {
    setAccountMessage("Verify your email before checkout or opening paid data. Use the link Firebase sent, then return and select “I verified my email.”");
    return;
  }
  await user.getIdToken(true);
  const pendingSession = sessionStorage.getItem("signalfeed:pending-checkout");
  if (pendingSession) {
    await connectCheckout(user, pendingSession);
    return;
  }
  if (!api) {
    packPicker.hidden = true;
    buyButton.hidden = true;
    setAccountMessage("Account sign-in is ready. Paid checkout is not configured in this browser.");
    return;
  }
  await loadPaidData(user);
}

function initializeSample(data) {
  asset = {
    asset_id: assetId, title: "National Title II PDF Backlog Index",
    version: "Public sample", data_as_of: data.dataAsOf, record_count: data.targetedCities,
    usable_measurements: data.usableMeasurements, state_count: data.measuredStates,
    pdf_record_count: 13721,
    source_url: "https://signalfeed.dev/title-ii-pdf-backlog-index.html",
    methodology_url: "https://signalfeed.dev/title-ii-pdf-backlog-index.html"
  };
  records = data.sampleRows.map(normalizeSample); mode = "sample"; fillStates(); render();
  setStatus(`Public preview · ${number(records.length)} selected rows · dataset coverage ${number(data.usableMeasurements)} of ${number(data.targetedCities)} cities across ${number(data.measuredStates)} states · data as of ${data.dataAsOf}.`);
}

async function loadCatalog() {
  try {
    const response = await fetch("./catalog.json", { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error("catalog unavailable");
    const data = await response.json();
    catalogCities = Array.isArray(data.cities) ? data.cities : [];
    populatePackStates();
    populatePackCities();
    refreshPackPicker();
  } catch {
    packHelp.textContent = "The city list could not load. Refresh the page to choose a pack.";
    buyButton.disabled = true;
  }
}

function preselectFromQuery(params) {
  const pack = params.get("pack");
  if (PACKS[pack]) {
    for (const input of packInputs) input.checked = input.value === pack;
  }
  const requestedState = params.get("state");
  if (requestedState && [...packState.options].some(option => option.value === requestedState && !option.disabled)) {
    packState.value = requestedState;
    populatePackCities();
  }
  const requestedCity = params.get("city");
  if (requestedCity && [...packCity.options].some(option => option.value === requestedCity)) packCity.value = requestedCity;
  refreshPackPicker();
}

async function start() {
  const params = new URLSearchParams(window.location.search);
  const querySession = params.get("session_id");
  if (querySession) sessionStorage.setItem("signalfeed:pending-checkout", querySession);
  if (params.has("session_id")) {
    params.delete("session_id");
    const query = params.toString();
    history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }
  try {
    const response = await fetch("./sample.json", { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error("The public sample could not be loaded.");
    samplePayload = await response.json();
    initializeSample(samplePayload);
  } catch {
    setStatus("The public sample could not be loaded. Please refresh this page or contact SignalFeed.", true);
  }
  await loadCatalog();
  preselectFromQuery(params);

  if (!firebaseReady) { renderSignedOut(); return; }
  try {
    await setPersistence(auth, browserLocalPersistence);
    onAuthStateChanged(auth, user => { handleUser(user).catch(() => setAccountMessage("We couldn’t load this account. Please sign in again.", true)); });
  } catch {
    renderSignedOut();
    setAccountMessage("Secure sign-in couldn’t start in this browser. Please try another browser or contact SignalFeed.", true);
  }
}

document.getElementById("reset").addEventListener("click", () => { clearTimeout(filterTrackTimer); search.value = ""; state.value = ""; minSample.value = "0"; page = 0; render(); trackFilters({reset: true}); search.focus(); });
for (const control of [search, state, minSample]) control.addEventListener("input", () => {
  page = 0; render();
  clearTimeout(filterTrackTimer);
  filterTrackTimer = setTimeout(() => trackFilters(), 600);
});
previousPage.addEventListener("click", () => { page = Math.max(0, page - 1); render(); });
nextPage.addEventListener("click", () => { page += 1; render(); });
csvButton.addEventListener("click", exportCsv);
xlsxButton.addEventListener("click", () => exportExcel().catch(error => setAccountMessage(error.message, true)));
pdfCsvButton?.addEventListener("click", () => exportPdfCsv().catch(error => setAccountMessage(error.message, true)));
for (const input of packInputs) input.addEventListener("change", () => { refreshPackPicker(); trackPack(); });
for (const card of document.querySelectorAll(".pack-card[data-pack]")) {
  const hit = card.querySelector(".pack-card-hit");
  if (!hit) continue;
  hit.addEventListener("click", () => {
    const input = packInputs.find(item => item.value === card.dataset.pack);
    if (!input) return;
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
packState.addEventListener("change", () => { populatePackCities(); refreshPackPicker(); trackPack(); });
packCity.addEventListener("change", () => { refreshPackPicker(); trackPack(); });

accountForm.addEventListener("submit", async event => {
  event.preventDefault();
  try { await signInWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value); passwordInput.value = ""; track("data_account", {action: "sign_in"}); }
  catch (error) { setAccountMessage(friendlyAuthError(error), true); }
});
document.getElementById("register").addEventListener("click", async () => {
  if (!accountForm.reportValidity()) return;
  if (passwordInput.value.length < 12) { setAccountMessage("Choose a password with at least 12 characters for a new account.", true); passwordInput.focus(); return; }
  try {
    const credential = await createUserWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
    passwordInput.value = "";
    await sendEmailVerification(credential.user, { url: `${window.location.origin}/data/` });
    track("data_account", {action: "create_account"});
    setAccountMessage("Account created. Open the verification email from Firebase, then return here and refresh verification status.");
  } catch (error) { setAccountMessage(friendlyAuthError(error), true); }
});
googleButton.addEventListener("click", async () => {
  try { await signInWithPopup(auth, googleProvider); track("data_account", {action: "google_sign_in"}); }
  catch (error) { setAccountMessage(friendlyAuthError(error), true); }
});
googleLinkButton.addEventListener("click", async () => {
  try { await linkWithPopup(auth.currentUser, googleProvider); setAccountMessage("Google sign-in is now linked to this account."); }
  catch (error) { setAccountMessage(friendlyAuthError(error), true); }
});
document.getElementById("verify-email").addEventListener("click", async () => {
  try { await sendEmailVerification(auth.currentUser, { url: `${window.location.origin}/data/` }); setAccountMessage("Verification email sent. Check your inbox and spam folder."); }
  catch (error) { setAccountMessage(friendlyAuthError(error), true); }
});
document.getElementById("refresh-verification").addEventListener("click", async () => {
  try { await reload(auth.currentUser); await handleUser(auth.currentUser); }
  catch (error) { setAccountMessage(friendlyAuthError(error), true); }
});
document.getElementById("reset-password").addEventListener("click", async () => {
  try { await sendPasswordResetEmail(auth, auth.currentUser.email); track("data_account", {action: "password_reset"}); setAccountMessage("Password reset email sent. Check your inbox."); }
  catch (error) { setAccountMessage(friendlyAuthError(error), true); }
});
document.getElementById("forgot-password").addEventListener("click", async () => {
  if (!emailInput.value.trim()) { emailInput.focus(); setAccountMessage("Enter your email address first, then select Forgot password."); return; }
  try { await sendPasswordResetEmail(auth, emailInput.value.trim()); setAccountMessage("If an account exists for that address, Firebase sent a password reset email."); }
  catch (error) { setAccountMessage(friendlyAuthError(error), true); }
});
document.getElementById("sign-out").addEventListener("click", () => signOut(auth).then(() => track("data_account", {action: "sign_out"})));
buyButton.addEventListener("click", () => {
  const pack = selectedPack();
  const link = paymentLinks[pack];
  if (!currentUser?.emailVerified || !link) return;
  if (pack !== "national" && !packState.value) return;
  if (pack === "city" && !packCity.value) return;
  track("data_buy", {pack, price: PACKS[pack]?.price || 0, state_filter: packState.value || "all", city_filter: pack === "city" ? packCity.value : ""});
  const url = new URL(link);
  let reference = currentUser.uid;
  if (pack === "state") reference += `|state|${packState.value}`;
  if (pack === "city") reference += `|city|${packState.value}|${packCity.value}`;
  url.searchParams.set("client_reference_id", reference);
  window.location.assign(url.toString());
});
retry.addEventListener("click", async () => {
  const sessionId = sessionStorage.getItem("signalfeed:pending-checkout");
  if (sessionId && currentUser?.emailVerified) await connectCheckout(currentUser, sessionId);
  else if (currentUser?.emailVerified) await loadPaidData(currentUser);
  else setStatus("Sign in with your verified SignalFeed account to check purchase access.", true);
});

researchCostInput?.addEventListener("input", () => {
  const hourlyCost = Number(researchCostInput.value);
  if (!researchCostInput.value || !Number.isFinite(hourlyCost) || hourlyCost < 1 || hourlyCost > 10000) {
    breakEvenResult.textContent = "Enter an hourly cost from $1 to $10,000.";
    return;
  }
  breakEvenResult.textContent = `${(199 / hourlyCost).toFixed(2)} research hours to equal $199`;
});

start();

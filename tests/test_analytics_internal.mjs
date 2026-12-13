// E1: a browser marked with sf_internal=1 must send nothing to GA4 or Cloudflare.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(path.join(root, "analytics.js"), "utf8");

function run(internal, route = "/", session = new Map(), referrer = "", html = "") {
  const sent = [];
  const listeners = {};
  const head = [];
  const store = internal ? { sf_internal: "1" } : {};
  const document = {
    cookie: "",
    referrer,
    title: "SignalFeed",
    readyState: "complete",
    documentElement: {
      dataset: {},
      hasAttribute(name) {
        return name === "data-private-request" && /<html\b[^>]*\bdata-private-request\b/.test(html);
      },
      getAttribute() { return null; },
      setAttribute(k, v) { this.dataset[k] = v; }
    },
    querySelector: () => null,
    createElement: () => ({ setAttribute() {}, async: false, src: "", type: "" }),
    head: { appendChild: (el) => { if (el.src) sent.push("script:" + el.src); head.push(el); } },
    addEventListener: (type, fn) => { listeners["doc:" + type] = fn; },
    getElementById: () => null,
  };
  const window = {
    dataLayer: [],
    addEventListener: (type, fn) => { listeners[type] = fn; },
    requestIdleCallback: (fn) => fn(),
    requestAnimationFrame: undefined,
    location: new URL(route, "https://signalfeed.dev/"),
  };
  const ctx = {
    window,
    document,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    sessionStorage: {
      getItem: k => session.get(k) ?? null,
      setItem: (k,v) => session.set(k,String(v)),
      removeItem: k => session.delete(k),
    },
    location: window.location,
    navigator: {
      sendBeacon: (url) => { sent.push("beacon:" + url); return true; },
    },
    fetch: (url) => { sent.push("fetch:" + (typeof url === "string" ? url : url.url)); return { catch() {} }; },
    requestIdleCallback: (fn) => fn(),
    requestAnimationFrame: undefined,
    URLSearchParams,
    URL,
    setTimeout,
    console,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const { fetch, navigator: { sendBeacon } } = ctx;
  window.fetch = fetch;
  window.navigator = ctx.navigator;
  vm.runInContext(src, ctx);
  assert.equal(ctx.fetch, fetch);
  assert.equal(ctx.navigator.sendBeacon, sendBeacon);
  assert.equal(window.fetch, fetch);
  return { sent, window, document, listeners };
}

test("a marked browser sends no analytics beacon, fetch or tag", () => {
  const { sent, window, document } = run(true);
  assert.deepEqual(sent, []);
  assert.equal(window.dataLayer.length, 0);
  assert.equal(document.documentElement.dataset["data-sf-internal"], "1");
  assert.equal(typeof window.sfTrack, "function");
  window.sfTrack("generate_lead", { lead_type: "preflight" });
  assert.deepEqual(sent, []);
  assert.equal(window.dataLayer.length, 0);
});

test("an unmarked browser loads the tag and the beacon", () => {
  const { sent, window } = run(false);
  assert.ok(sent.some((s) => s.startsWith("script:https://static.cloudflareinsights.com/beacon.min.js")), sent.join(","));
  assert.equal(window.dataLayer.length >= 2, true);
  assert.ok(sent.some((s) => s.includes("googletagmanager")), "gtag loads after load/idle");
});

test("agency quote opens the prefilled service form without recording a lead", () => {
  const html = readFileSync(path.join(root, "remediation-partners.html"), "utf8");
  const contact = readFileSync(path.join(root, "contact.html"), "utf8");
  const tag = html.match(/<a [^>]*>Request a written quote<\/a>/)[0];
  const href = tag.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
  const url = new URL(href, "https://signalfeed.dev");
  assert.equal(url.origin, "https://signalfeed.dev");
  assert.equal(url.pathname, "/request.html");
  assert.equal(url.searchParams.get("service"), "pdf");
  assert.equal(url.searchParams.get("topic"), "partner");
  assert.ok(contact.includes('href="request.html"'));
  assert.ok(html.includes("public PDF link") && html.includes("deadline"));
  assert.ok(html.includes("no personal, student or health information"));
  for (const term of ["paper size", "pages", "subcontract", "final accessibility testing", "approves the order"]) {
    assert.ok(html.includes(term));
  }
  for (const internal of [true, false]) {
    const {window, listeners} = run(internal);
    const anchor = {getAttribute: name => name === "href" ? href : tag.match(new RegExp(name+'="([^"]+)"'))?.[1]};
    listeners["doc:click"]?.({target:{closest:()=>anchor}});
    const events = window.dataLayer.filter(a=>a[0]==="event").map(a=>a[1]);
    assert.deepEqual(events, internal ? [] : ["project_request_open"]);
  }
});

const receipt = "/preflight-received.html";
const intake = "/preflight-intake.html";
function leads(tab, route = receipt) {
  return run(false, route, tab).window.dataLayer
    .filter(a => a[0] === "event" && a[1] === "generate_lead").map(a => a[2]);
}

test("only accepted intakes produce a one-time signal in their tab", () => {
  const tab = new Map();
  assert.equal(leads(tab, receipt + "?utm_source=direct").length, 0);
  const page = run(false, intake, tab);
  assert.equal(leads(tab).length, 0);
  page.window.sfPreflightAccepted();
  assert.equal(leads(new Map()).length, 0);
  assert.equal(leads(tab).length, 1);
  assert.equal(tab.has("sf_preflight_accepted"), false);
  assert.equal(leads(tab).length, 0);
  page.window.sfPreflightAccepted();
  assert.equal(leads(tab).length, 0);
  assert.equal(run(true, intake).window.sfPreflightAccepted, undefined);
});

test("invalid, expired and unavailable storage cannot generate leads", () => {
  for (const stamp of ["x", Date.now() - 121000, Date.now() + 60000]) {
    assert.equal(leads(new Map([["sf_preflight_accepted", stamp]])).length, 0);
  }
  const blocked = { get() { throw Error("blocked"); }, set() { throw Error("blocked"); } };
  run(false, intake, blocked).window.sfPreflightAccepted();
  assert.equal(leads(blocked).length, 0);
});

test("last tagged source stays in this tab, expires and never mixes campaigns", () => {
  const tab = new Map();
  run(false, "/?utm_source=reddit&utm_medium=post", tab);
  run(false, "/?utm_source=linkedin&utm_campaign=agencies", tab);
  run(false, intake + "?utm_content=partial", tab).window.sfPreflightAccepted();
  const [lead] = leads(tab, receipt + "?utm_source=unrelated");
  assert.equal(lead.campaign_source, "linkedin");
  assert.equal(lead.campaign_medium, "(not set)");
  assert.equal(lead.campaign_content, "(not set)");
  assert.equal(lead.campaign_name, "agencies");
  const stale = new Map([["sf_campaign_v2", JSON.stringify({
    at: Date.now() - 1801000, utm_source: "reddit"})]]);
  run(false, intake, stale).window.sfPreflightAccepted();
  assert.equal(leads(stale)[0].campaign_source, "(not set)");
});

test("delivery URLs do not load trackers or generate purchases", () => {
  for (const route of ["/d/example/", "/d/example/index.html", "/d/" + "a".repeat(32)]) {
    const h = run(false, route);
    assert.deepEqual(h.sent, []);
    assert.equal(h.window.dataLayer.length, 0);
    assert.equal(h.listeners.pagehide, undefined);
  }
});

const campaignRoute = "/?utm_source=agency&utm_medium=email&utm_campaign=pdf_quote"
  + "&utm_term=private%40example.org&client_reference_id=order123"
  + "&email=private%40example.org&session_id=cs_TEST&checkout_session_id=cs_OTHER#notes";
test("each public load configures a single automatic view without assigning visit IDs", () => {
  const tab = new Map();
  for (const route of [campaignRoute, "/offerings.html", "/preflight.html"]) {
    const { sent, window, listeners } = run(false, route, tab);
    const configs = window.dataLayer.filter(a => a[0] === "config");
    assert.equal(configs.length, 1);
    const options = configs[0][2];
    assert.equal("session_id" in options, false);
    assert.equal("client_id" in options, false);
    assert.notEqual(options.send_page_view, false);
    assert.equal(options.allow_google_signals, false);
    assert.equal(options.allow_ad_personalization_signals, false);
    assert.equal(window.dataLayer.some(a => a[0] === "event" && a[1] === "page_view"), false);
    assert.equal(listeners.pagehide, undefined);
    assert.equal(sent.filter(s => s.includes("googletagmanager")).length, 1);
    assert.equal(sent.some(s => /^(beacon|fetch):/.test(s)), false);
  }
});

test("only recognized campaign values survive in page locations and referrers stay clean", () => {
  for (const [referrer, expected] of [
    ["https://signalfeed.dev/order.html?session_id=cs_TEST#notes", "https://signalfeed.dev/order.html"],
    ["https://example.org/docs/private?email=private@example.org", "https://example.org/"],
    ["invalid reference", ""],
  ]) {
    const tab = new Map();
    const { window } = run(false, campaignRoute, tab, referrer);
    const config = window.dataLayer.find(a => a[0] === "config")[2];
    assert.equal(config.page_location, "https://signalfeed.dev/?utm_source=agency&utm_medium=email&utm_campaign=pdf_quote");
    assert.equal(config.page_referrer, expected);
    assert.doesNotMatch(JSON.stringify([window.dataLayer, [...tab]]), /cs_TEST|cs_OTHER|order123|private|notes/);
    assert.equal(window.location.hash, "#notes");
    assert.equal(window.location.searchParams.get("session_id"), "cs_TEST");
  }
});

test("general intake stays free of vendor scripts, events and saved traffic tags", () => {
  const html = readFileSync(path.join(root, "request.html"), "utf8");
  assert.match(html, /<html\b[^>]*\bdata-private-request\b/);
  const store = new Map();
  const res = run(false, "/request.html?mode=services&utm_source=agency", store, "", html);
  assert.deepEqual(res.sent, []);
  assert.equal(res.window.dataLayer.length, 0);
  assert.equal(res.window.sfTrack, undefined);
  assert.deepEqual(Object.keys(res.listeners), []);
  assert.equal(store.size, 0);
});

test("the original PDF report addresses do not count an extra visit", () => {
  const reports = [
    "autotag-demo/before-veraPDF-report.html",
    "autotag-demo/after-veraPDF-report.html",
    "meeting-agenda.verapdf-ua1.html",
    ...[1, 2, 3].map(n => "samples/sample-" + n + "-final.verapdf-ua1.html"),
  ];
  for (const file of reports) {
    const html = readFileSync(path.join(root, "downloads", file), "utf8");
    const store = new Map();
    const result = run(false, "/downloads/" + file + "?utm_source=search", store, "", html);
    assert.deepEqual(result.sent, [], file);
    assert.equal(result.window.dataLayer.length, 0, file);
    assert.deepEqual(Object.keys(result.listeners), [], file);
    assert.equal(store.size, 0, file);
  }
});

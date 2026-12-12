// E1: a browser marked with sf_internal=1 must send nothing to GA4 or Cloudflare.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(path.join(root, "analytics.js"), "utf8");

function run(internal) {
  const sent = [];
  const listeners = {};
  const head = [];
  const store = internal ? { sf_internal: "1" } : {};
  const document = {
    cookie: "",
    title: "SignalFeed",
    readyState: "complete",
    documentElement: { dataset: {}, getAttribute() { return null; }, setAttribute(k, v) { this.dataset[k] = v; } },
    querySelector: () => null,
    createElement: () => ({ setAttribute() {}, async: false, src: "", type: "" }),
    head: { appendChild: (el) => { if (el.src) sent.push("script:" + el.src); head.push(el); } },
    addEventListener: () => {},
    getElementById: () => null,
  };
  const window = {
    dataLayer: [],
    addEventListener: (type, fn) => { listeners[type] = fn; },
    requestIdleCallback: (fn) => fn(),
    requestAnimationFrame: undefined,
    location: { href: "https://signalfeed.dev/", origin: "https://signalfeed.dev", pathname: "/", search: "" },
  };
  const ctx = {
    window,
    document,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    sessionStorage: { getItem: () => null, setItem: () => {} },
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
  vm.runInContext(src, ctx);
  return { sent, window, document };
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

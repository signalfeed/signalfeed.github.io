#!/usr/bin/env node
// Read-only release gate for the live $149 sizing path.
// It never creates a Stripe session and never charges a card.
const pageUrl = "https://signalfeed.dev/pdf-backlog-sizing.html";
const intakeUrl = "https://signalfeed.dev/sizing-intake.html";
const apiUrl = "https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/sizing-intake?session_id=cs_live_smoke";
const liveLink = "https://buy.stripe.com/28E4gzfpx9qidfe2Qs3ks07";
const configUrl = "https://signalfeed.dev/data/sizing-checkout.json";

const checks = [];
function record(name, ok, detail) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
}

async function get(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  return { response, body: await response.text() };
}

try {
  const page = await get(pageUrl);
  record("live sizing page status", page.response.status === 200, String(page.response.status));
  record("live sizing page has one-click control", /Pay \$149 for/.test(page.body), "expected 'Pay $149 for <city>'");
} catch (error) {
  record("live sizing page", false, error.message);
}

try {
  const config = await get(configUrl);
  const parsed = config.response.ok ? JSON.parse(config.body) : {};
  record("live sizing config status", config.response.status === 200, String(config.response.status));
  record("live sizing config uses the live link", parsed.checkout_url === liveLink, String(parsed.checkout_url));
  record("live sizing config is live mode", parsed.mode === "live", String(parsed.mode));
} catch (error) {
  record("live sizing config", false, error.message);
}

try {
  const intake = await get(intakeUrl);
  record("live intake page status", intake.response.status === 200, String(intake.response.status));
  record("live intake page is the sizing intake", /PDF backlog sizing intake/.test(intake.body), "expected intake heading");
} catch (error) {
  record("live intake page", false, error.message);
}

try {
  const api = await get(apiUrl, { headers: { Origin: "https://signalfeed.dev" } });
  record("live intake API is routed", api.response.status !== 404, String(api.response.status));
  record("live intake API rejects an unpaid session", api.response.status === 403, String(api.response.status));
  record("live intake API has CORS", api.response.headers.get("access-control-allow-origin") === "https://signalfeed.dev",
    api.response.headers.get("access-control-allow-origin") || "missing");
} catch (error) {
  record("live intake API", false, error.message);
}

const failed = checks.filter(check => !check.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} live checks passed.`);
if (failed.length) {
  console.error("The live $149 path is not ready. Do not send traffic to the live link.");
  process.exitCode = 1;
}

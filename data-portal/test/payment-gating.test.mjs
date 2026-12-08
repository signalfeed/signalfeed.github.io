import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import worker from "../src/index.js";

globalThis.crypto ??= webcrypto;

const projectId = "signalfeed-be573";
const userId = "verified-user-123";
const otherUserId = "different-user-456";
const sessionId = "cs_live_session123";
const paymentIntentId = "pi_payment123";
const webhookSecret = "whsec_local_fixture_only";
const testOrigin = "https://signalfeed.dev";
const asset = {
  asset_id: "title-ii-pdf-backlog-national",
  title: "National Title II PDF Backlog Index",
  version: "1.0",
  data_as_of: "2026-11-26",
  source_name: "SignalFeed",
  source_url: "https://signalfeed.dev/title-ii-pdf-backlog-index.html",
  methodology_url: "https://signalfeed.dev/title-ii-pdf-backlog-index.html",
  record_count: 1,
  usable_measurements: 1,
  state_count: 1,
  schema_version: 1,
  price_cents: 19900,
  stripe_payment_link_id: "plink_live_test123",
  stripe_product_id: "prod_live_test123",
  stripe_price_id: "price_live_test123",
  status: "active",
  access_tier: "paid"
};
const row = {
  city: "Example City", state: "TX", population: 1000, compliance_date: "2027-04-26",
  days_to_compliance_date: 139, website_measured: "https://example.gov", main_issue_status: "needs review",
  pdf_links_found: 4, pdfs_analyzed: 4, pdfs_estimated_total: 4, tagged_share: 0.5,
  document_language_share: 1, scanned_share: 0.25, modified_2024_or_later_share: 0.5,
  verapdf_tested: 0, verapdf_passed: 0, estimated_pages_failing_basic_checks: 100,
  rough_market_size_low_usd: 300, rough_market_size_high_usd: 600, measured_on: "2026-11-26"
};

const keyPair = await crypto.subtle.generateKey({
  name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256"
}, true, ["sign", "verify"]);
const publicJwk = { ...await crypto.subtle.exportKey("jwk", keyPair.publicKey), kid: "fixture-key", alg: "RS256", use: "sig" };
const encode = value => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");

async function token(uid = userId, overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "RS256", typ: "JWT", kid: publicJwk.kid });
  const claims = encode({
    iss: `https://securetoken.google.com/${projectId}`, aud: projectId, sub: uid,
    email_verified: true, iat: now, exp: now + 3600, ...overrides
  });
  const bytes = new TextEncoder().encode(`${header}.${claims}`);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", keyPair.privateKey, bytes);
  return `${header}.${claims}.${Buffer.from(signature).toString("base64url")}`;
}

function setup({ charge = {}, session = {}, lineItem = {}, stripeFailure = false } = {}) {
  const state = { entitlements: new Map(), events: new Set(), stripeCalls: [] };
  const dbAsset = { ...asset };
  const db = {
    prepare(sql) {
      let values = [];
      const statement = {
        bind(...args) { values = args; return statement; },
        async first() {
          if (sql.includes("FROM dataset_assets WHERE stripe_payment_link_id")) {
            return dbAsset.stripe_payment_link_id === values[0] && dbAsset.status === "active" && dbAsset.access_tier === "paid" ? { ...dbAsset } : null;
          }
          if (sql.includes("FROM dataset_assets WHERE asset_id")) return values[0] === dbAsset.asset_id && dbAsset.status === "active" ? { ...dbAsset } : null;
          if (sql.includes("FROM purchase_entitlements WHERE stripe_session_id")) {
            const entitlement = state.entitlements.get(values[0]);
            return entitlement ? { user_id: entitlement.user_id } : null;
          }
          if (sql.includes("FROM processed_stripe_events")) return state.events.has(values[0]) ? { event_id: values[0] } : null;
          throw new Error(`Unexpected D1 first(): ${sql}`);
        },
        async run() {
          if (sql.includes("INSERT OR IGNORE INTO purchase_entitlements")) {
            if (!state.entitlements.has(values[0])) state.entitlements.set(values[0], { stripe_session_id: values[0], user_id: values[1], asset_id: values[2], status: "active" });
            return { success: true };
          }
          if (sql.includes("UPDATE purchase_entitlements SET status = 'revoked'")) {
            const entitlement = state.entitlements.get(values[0]);
            if (entitlement?.user_id === values[1]) entitlement.status = "revoked";
            return { success: true };
          }
          if (sql.includes("INSERT OR IGNORE INTO processed_stripe_events")) { state.events.add(values[0]); return { success: true }; }
          throw new Error(`Unexpected D1 run(): ${sql}`);
        },
        async all() {
          if (sql.includes("FROM purchase_entitlements WHERE user_id")) {
            return { results: [...state.entitlements.values()].filter(item => item.user_id === values[0] && item.asset_id === values[1] && item.status === "active") };
          }
          if (sql.includes("FROM city_index WHERE asset_id")) return { results: [row] };
          throw new Error(`Unexpected D1 all(): ${sql}`);
        }
      };
      return statement;
    }
  };

  const checkout = {
    id: sessionId, client_reference_id: userId, status: "complete", payment_status: "paid",
    mode: "payment", currency: "usd", payment_link: asset.stripe_payment_link_id,
    payment_intent: paymentIntentId, amount_total: 19900, amount_subtotal: 19900,
    created: 1795700000, ...session
  };
  const intent = {
    id: paymentIntentId, status: "succeeded",
    latest_charge: { id: "ch_charge123", paid: true, refunded: false, disputed: false, amount_refunded: 0, ...charge }
  };
  const item = {
    price: { id: asset.stripe_price_id, product: asset.stripe_product_id, type: "one_time", currency: "usd", unit_amount: 19900 },
    quantity: 1, amount_subtotal: 19900, ...lineItem
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    if (url.href.startsWith("https://www.googleapis.com/service_accounts/")) {
      return Response.json({ keys: [publicJwk] }, { headers: { "cache-control": "public, max-age=3600" } });
    }
    if (url.origin === "https://api.stripe.com") {
      state.stripeCalls.push(url.pathname + url.search);
      if (stripeFailure) return new Response("Stripe unavailable", { status: typeof stripeFailure === "number" ? stripeFailure : 500 });
      if (url.pathname === `/v1/checkout/sessions/${sessionId}`) return Response.json(checkout);
      if (url.pathname === `/v1/payment_intents/${paymentIntentId}`) return Response.json(intent);
      if (url.pathname === `/v1/checkout/sessions/${sessionId}/line_items`) return Response.json({ data: [item] });
    }
    throw new Error(`Unexpected fetch: ${url.href}`);
  };

  return {
    state, restoreFetch: () => { globalThis.fetch = originalFetch; },
    env: {
      FIREBASE_PROJECT_ID: projectId, ALLOWED_ORIGIN: testOrigin,
      STRIPE_SECRET_KEY: "rk_live_test_key", STRIPE_WEBHOOK_SECRET: webhookSecret, DB: db
    }
  };
}

async function call(env, path, { method = "GET", bearer, origin = testOrigin, body, headers = {} } = {}) {
  const requestHeaders = new Headers(headers);
  if (origin) requestHeaders.set("Origin", origin);
  if (bearer) requestHeaders.set("Authorization", `Bearer ${bearer}`);
  if (body !== undefined) requestHeaders.set("content-type", "application/json");
  return worker.fetch(new Request(`https://portal.test${path}`, {
    method, headers: requestHeaders, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
  }), env);
}

test("paid records require a verified Firebase identity", async () => {
  const fixture = setup();
  try {
    const response = await call(fixture.env, "/api/records");
    assert.equal(response.status, 401);
    assert.equal(fixture.state.stripeCalls.length, 0);
  } finally { fixture.restoreFetch(); }
});

test("unapproved origins cannot use account or data endpoints", async () => {
  const fixture = setup();
  try {
    const response = await call(fixture.env, "/api/records", { bearer: await token(), origin: "https://attacker.example" });
    assert.equal(response.status, 403);
    assert.equal(fixture.state.stripeCalls.length, 0);
  } finally { fixture.restoreFetch(); }
});

test("email-unverified Firebase identities cannot connect checkout", async () => {
  const fixture = setup();
  try {
    const response = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(userId, { email_verified: false }), body: { sessionId } });
    assert.equal(response.status, 401);
    assert.equal(fixture.state.entitlements.size, 0);
  } finally { fixture.restoreFetch(); }
});

test("a matching paid checkout grants exactly the catalogued asset and its rows", async () => {
  const fixture = setup();
  try {
    const access = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(), body: { sessionId } });
    assert.equal(access.status, 200);
    assert.deepEqual(await access.json(), { connected: true, assetId: asset.asset_id });
    const response = await call(fixture.env, `/api/records?asset_id=${asset.asset_id}`, { bearer: await token() });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.access, "paid");
    assert.equal(data.records.length, 1);
    assert.equal(data.records[0].city, row.city);
  } finally { fixture.restoreFetch(); }
});

test("another account cannot claim a checkout session", async () => {
  const fixture = setup();
  try {
    const response = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(otherUserId), body: { sessionId } });
    assert.equal(response.status, 403);
    assert.equal(fixture.state.entitlements.size, 0);
  } finally { fixture.restoreFetch(); }
});

for (const [label, overrides] of [
  ["refunded", { charge: { amount_refunded: 19900, refunded: true } }],
  ["partially refunded", { charge: { amount_refunded: 100, refunded: false } }],
  ["disputed", { charge: { disputed: true } }],
  ["wrong price", { lineItem: { price: { id: "price_wrong" } } }],
  ["wrong amount", { session: { amount_subtotal: 19899 } }],
  ["unpaid", { session: { payment_status: "unpaid" } }]
]) {
  test(`checkout connection is denied when payment is ${label}`, async () => {
    const fixture = setup(overrides);
    try {
      const response = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(), body: { sessionId } });
      assert.equal(response.status, 403);
      assert.equal(fixture.state.entitlements.size, 0);
    } finally { fixture.restoreFetch(); }
  });
}

async function signedWebhook(body) {
  const raw = JSON.stringify(body);
  const timestamp = Math.floor(Date.now() / 1000);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(webhookSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${raw}`));
  return { raw, header: `t=${timestamp},v1=${Buffer.from(signature).toString("hex")}` };
}

test("Stripe webhook rejects missing or invalid signatures", async () => {
  const fixture = setup();
  try {
    const response = await call(fixture.env, "/api/stripe-webhook", { method: "POST", body: { test: true } });
    assert.equal(response.status, 400);
    assert.equal(fixture.state.entitlements.size, 0);
  } finally { fixture.restoreFetch(); }
});

test("valid Stripe webhook is idempotent and grants the matching account", async () => {
  const fixture = setup();
  try {
    const event = { id: "evt_fixture123", type: "checkout.session.completed", livemode: true,
      data: { object: { id: sessionId, client_reference_id: userId } } };
    const signed = await signedWebhook(event);
    const first = await call(fixture.env, "/api/stripe-webhook", { method: "POST", body: signed.raw, headers: { "Stripe-Signature": signed.header } });
    const second = await call(fixture.env, "/api/stripe-webhook", { method: "POST", body: signed.raw, headers: { "Stripe-Signature": signed.header } });
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(fixture.state.entitlements.size, 1);
    assert.equal(fixture.state.events.size, 1);
  } finally { fixture.restoreFetch(); }
});

test("Stripe permission failures are retried instead of acknowledged as completed events", async () => {
  const fixture = setup({ stripeFailure: 403 });
  try {
    const event = { id: "evt_scope_failure123", type: "checkout.session.completed", livemode: true,
      data: { object: { id: sessionId, client_reference_id: userId } } };
    const signed = await signedWebhook(event);
    const response = await call(fixture.env, "/api/stripe-webhook", { method: "POST", body: signed.raw, headers: { "Stripe-Signature": signed.header } });
    assert.equal(response.status, 500);
    assert.equal(fixture.state.entitlements.size, 0);
    assert.equal(fixture.state.events.size, 0);
  } finally { fixture.restoreFetch(); }
});

test("Stripe API failures fail closed with a retryable response", async () => {
  const fixture = setup({ stripeFailure: true });
  try {
    const response = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(), body: { sessionId } });
    assert.equal(response.status, 503);
    assert.equal(fixture.state.entitlements.size, 0);
  } finally { fixture.restoreFetch(); }
});

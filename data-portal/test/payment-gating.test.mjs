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
  schema_version: 1,
  status: "active",
  access_tier: "paid"
};
const nationalTier = {
  tier_id: "national", asset_id: asset.asset_id, name: "National Pack", scope_type: "national",
  stripe_payment_link_id: "plink_national", stripe_product_id: "prod_national",
  stripe_price_id: "price_national", price_cents: 19900
};
const stateTier = {
  tier_id: "state", asset_id: asset.asset_id, name: "State Pack", scope_type: "state",
  stripe_payment_link_id: "plink_state", stripe_product_id: "prod_state",
  stripe_price_id: "price_state", price_cents: 4900
};
const cityTier = {
  tier_id: "city", asset_id: asset.asset_id, name: "City Pack", scope_type: "city",
  stripe_payment_link_id: "plink_city", stripe_product_id: "prod_city",
  stripe_price_id: "price_city", price_cents: 1900
};
const row = {
  city: "Example City", state: "Texas", population: 1000, compliance_date: "2027-04-26",
  days_to_compliance_date: 139, website_measured: "https://example.gov", main_issue_status: "untagged",
  pdf_links_found: 4, pdfs_analyzed: 4, pdfs_estimated_total: 4, tagged_share: 0.5,
  document_language_share: 1, scanned_share: 0.25, modified_2024_or_later_share: 0.5,
  verapdf_tested: 1, verapdf_passed: 0, estimated_pages_failing_basic_checks: 100,
  rough_market_size_low_usd: 300, rough_market_size_high_usd: 600, measured_on: "2026-11-26"
};
const pdf = {
  city: "Example City", state: "Texas", url: "https://example.gov/agenda.pdf",
  found_on: "https://example.gov/agendas", final_url: null, pages: 12, tagged: 0,
  document_language: "en-US", title: "Agenda", pdf_modified: "2026-01-01",
  text_extractable: 1, scanned: 0, bytes: 10000, verapdf_compliant: 0,
  verapdf_failed_checks: 20, verapdf_failed_rules: "[\"7.1-10\"]", measured_on: "2026-11-26"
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

function setup({ charge = {}, session = {}, lineItem = {}, stripeFailure = false,
  tier = nationalTier, reference = userId, extraScopes = [] } = {}) {
  const state = { entitlements: new Map(), events: new Set(), stripeCalls: [], captures: [], captureTable:false };
  const dbAsset = { ...asset };
  const db = {
    prepare(sql) {
      let values = [];
      const statement = {
        bind(...args) { values = args; return statement; },
        async first() {
          if (sql.includes("FROM data_tiers WHERE stripe_payment_link_id")) {
            return tier.stripe_payment_link_id === values[0] ? { ...tier } : null;
          }
          if (sql.includes("FROM city_index WHERE asset_id = ? AND state = ? AND city = ?")) {
            return row.state === values[1] && row.city === values[2] ? { 1: 1 } : null;
          }
          if (sql.includes("FROM city_index WHERE asset_id = ? AND state = ?")) {
            return row.state === values[1] ? { 1: 1 } : null;
          }
          if (sql.includes("FROM dataset_assets WHERE asset_id")) return values[0] === dbAsset.asset_id ? { ...dbAsset } : null;
          if (sql.includes("FROM purchase_entitlements WHERE stripe_session_id")) {
            const entitlement = state.entitlements.get(values[0]);
            return entitlement ? { user_id: entitlement.user_id } : null;
          }
          if (sql.includes("FROM processed_stripe_events")) return state.events.has(values[0]) ? { event_id: values[0] } : null;
          if (sql.includes("SELECT COUNT(*) AS count FROM pdf_records")) return { count: 1 };
          throw new Error(`Unexpected D1 first(): ${sql}`);
        },
        async run() {
          if (sql.includes("CREATE TABLE IF NOT EXISTS webhook_capture")) {
            state.captureTable=true;
            return {success:true};
          }
          if (sql.includes("INSERT INTO webhook_capture")) {
            assert(state.captureTable);
            state.captures.push({received_at:values[0],signature:values[1],body:values[2]});
            return {success:true};
          }
          if (sql.includes("INSERT OR IGNORE INTO purchase_entitlements")) {
            if (!state.entitlements.has(values[0])) state.entitlements.set(values[0], {
              stripe_session_id: values[0], user_id: values[1], asset_id: values[2],
              status: "active", tier_id: values[4], scope_type: values[5], scope_value: values[6]
            });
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
            return { results: [...state.entitlements.values()].filter(item =>
              item.user_id === values[0] && item.asset_id === values[1] && item.status === "active") };
          }
          if (sql.includes("FROM city_index")) {
            return { results: [row] };
          }
          if (sql.includes("FROM pdf_records")) return { results: [pdf] };
          throw new Error(`Unexpected D1 all(): ${sql}`);
        }
      };
      return statement;
    }
  };

  const checkout = {
    id: sessionId, client_reference_id: reference, status: "complete", payment_status: "paid",
    mode: "payment", currency: "usd", payment_link: tier.stripe_payment_link_id,
    payment_intent: paymentIntentId, amount_total: tier.price_cents,
    amount_subtotal: tier.price_cents, created: 1795700000, ...session
  };
  const intent = {
    id: paymentIntentId, status: "succeeded",
    latest_charge: { id: "ch_charge123", paid: true, refunded: false, disputed: false, amount_refunded: 0, ...charge }
  };
  const item = {
    price: { id: tier.stripe_price_id, product: tier.stripe_product_id, type: "one_time", currency: "usd", unit_amount: tier.price_cents },
    quantity: 1, amount_subtotal: tier.price_cents, ...lineItem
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

test("a matching national checkout grants the national asset and its rows", async () => {
  const fixture = setup();
  try {
    const access = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(), body: { sessionId } });
    assert.equal(access.status, 200);
    const connected = await access.json();
    assert.equal(connected.assetId, asset.asset_id);
    assert.equal(connected.tierId, "national");
    assert.equal(connected.scopeType, "national");
    const response = await call(fixture.env, `/api/records?asset_id=${asset.asset_id}`, { bearer: await token() });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.access, "paid");
    assert.equal(data.records.length, 1);
    assert.equal(data.records[0].city, row.city);
    assert.equal(data.scope, "National Pack");
  } finally { fixture.restoreFetch(); }
});

test("a state checkout only returns the selected state and its PDF rows", async () => {
  const fixture = setup({ tier: stateTier, reference: `${userId}|state|Texas` });
  try {
    const access = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(), body: { sessionId } });
    assert.equal(access.status, 200);
    const connected = await access.json();
    assert.equal(connected.scopeType, "state");
    assert.equal(connected.scopeLabel, "Texas State Pack");
    const response = await call(fixture.env, `/api/records?asset_id=${asset.asset_id}`, { bearer: await token() });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.scope, "Texas State Pack");
    assert.equal(data.pdfRecordCount, 1);
    const pdfResponse = await call(fixture.env, `/api/pdf-records?asset_id=${asset.asset_id}`, { bearer: await token() });
    assert.equal(pdfResponse.status, 200);
    const pdfData = await pdfResponse.json();
    assert.equal(pdfData.count, 1);
    assert.equal(pdfData.records[0].url, pdf.url);
  } finally { fixture.restoreFetch(); }
});

test("a city checkout only returns the selected city", async () => {
  const fixture = setup({ tier: cityTier, reference: `${userId}|city|Texas|Example City` });
  try {
    const access = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(), body: { sessionId } });
    assert.equal(access.status, 200);
    const connected = await access.json();
    assert.equal(connected.scopeType, "city");
    assert.equal(connected.scopeLabel, "Example City, Texas City Pack");
    const response = await call(fixture.env, `/api/records?asset_id=${asset.asset_id}`, { bearer: await token() });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).scope, "Example City, Texas City Pack");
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

for (const [tier,reference] of [
  [nationalTier,userId],
  [stateTier,`${userId}|state|Texas`],
  [cityTier,`${userId}|city|Texas|Example City`]
]) for (const paymentStatus of ["no_payment_required","paid"]) {
  test(`production full-discount ${tier.tier_id} checkout stays active with ${paymentStatus} and no intent`,async()=>{
    const fixture=setup({tier,reference,session:{payment_status:paymentStatus,payment_intent:null,
      amount_total:0,total_details:{amount_discount:tier.price_cents}}});
    try {
      const access=await call(fixture.env,"/api/access",{method:"POST",bearer:await token(),body:{sessionId}});
      assert.equal(access.status,200);
      assert.equal((await access.json()).tierId,tier.tier_id);
      const records=await call(fixture.env,"/api/records",{bearer:await token()});
      assert.equal(records.status,200,'A live recheck must not revoke an existing fully discounted purchase');
      assert.equal(fixture.state.entitlements.get(sessionId).status,"active");
      assert(!fixture.state.stripeCalls.some(path=>path.startsWith('/v1/payment_intents/')));
    } finally {fixture.restoreFetch();}
  });
}

for (const [label,session,lineItem] of [
  ['partial discount',{amount_total:9900,total_details:{amount_discount:10000}},{}],
  ['incorrect full discount',{amount_total:0,total_details:{amount_discount:19899}},{}],
  ['missing discount',{amount_total:0,total_details:{}},{}],
  ['incorrect subtotal',{amount_total:0,amount_subtotal:19899,total_details:{amount_discount:19900}},{}],
  ['unpaid discounted session',{amount_total:0,payment_status:'unpaid',total_details:{amount_discount:19900}},{}],
  ['wrong discounted product',{amount_total:0,total_details:{amount_discount:19900}},{price:{id:'price_wrong',product:'prod_wrong'}}],
  ['full-price session without intent',{amount_total:19900,payment_status:'paid',total_details:{amount_discount:0}},{}]
]) {
  test(`production discount gate rejects ${label}`,async()=>{
    const fixture=setup({session:{payment_status:'no_payment_required',payment_intent:null,...session},lineItem});
    try {
      const response=await call(fixture.env,'/api/access',{method:'POST',bearer:await token(),body:{sessionId}});
      assert.equal(response.status,403);
      assert.equal(fixture.state.entitlements.size,0);
    } finally {fixture.restoreFetch();}
  });
}

test('production webhook capture retains the exact raw body and signature without granting access',async()=>{
  const fixture=setup();
  try {
    const raw='{ "type": "internal.capture.fixture", "literal": "\\n & café" }';
    const signature='t=1797180000,v1=local-capture-fixture';
    const captured=await call(fixture.env,'/api/webhook-capture',{method:'POST',origin:null,body:raw,
      headers:{'Stripe-Signature':signature}});
    assert.equal(captured.status,200);
    assert.equal(await captured.text(),'');
    assert.equal(fixture.state.captures.length,1);
    assert.equal(fixture.state.captures[0].body,raw);
    assert.equal(fixture.state.captures[0].signature,signature);
    assert(Number.isFinite(Date.parse(fixture.state.captures[0].received_at)));
    assert.equal(fixture.state.entitlements.size,0);
    assert.equal(fixture.state.events.size,0);
    assert.equal(fixture.state.stripeCalls.length,0);
    assert.equal((await call(fixture.env,'/api/webhook-capture')).status,404);
  } finally {fixture.restoreFetch();}
});

test("a city scope must match the tier", async () => {
  const fixture = setup({ tier: stateTier, reference: `${userId}|city|Texas|Example City` });
  try {
    const response = await call(fixture.env, "/api/access", { method: "POST", bearer: await token(), body: { sessionId } });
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

test("valid state webhook records the state scope", async () => {
  const fixture = setup({ tier: stateTier, reference: `${userId}|state|Texas` });
  try {
    const event = { id: "evt_state_fixture", type: "checkout.session.completed", livemode: true,
      data: { object: { id: sessionId, client_reference_id: `${userId}|state|Texas` } } };
    const signed = await signedWebhook(event);
    const response = await call(fixture.env, "/api/stripe-webhook", { method: "POST", body: signed.raw, headers: { "Stripe-Signature": signed.header } });
    assert.equal(response.status, 200);
    assert.equal(fixture.state.entitlements.get(sessionId).scope_type, "state");
    assert.equal(fixture.state.entitlements.get(sessionId).scope_value, "Texas");
  } finally { fixture.restoreFetch(); }
});

test('a signed production full-discount webhook grants the matching account without an intent',async()=>{
  const fixture=setup({session:{amount_total:0,payment_status:'no_payment_required',payment_intent:null,
    total_details:{amount_discount:nationalTier.price_cents}}});
  try {
    const event={id:'evt_full_discount_fixture',type:'checkout.session.completed',livemode:true,
      data:{object:{id:sessionId,client_reference_id:userId}}};
    const signed=await signedWebhook(event);
    const response=await call(fixture.env,'/api/stripe-webhook',{method:'POST',body:signed.raw,
      headers:{'Stripe-Signature':signed.header}});
    assert.equal(response.status,200);
    assert.equal(fixture.state.entitlements.get(sessionId).status,'active');
    assert.equal(fixture.state.events.size,1);
    assert(!fixture.state.stripeCalls.some(path=>path.startsWith('/v1/payment_intents/')));
  } finally {fixture.restoreFetch();}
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

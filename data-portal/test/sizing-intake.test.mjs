import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import worker from "../src/index.js";
import { recordFromParams, SIZING_CITIES, SIZING_PRICE_CENTS } from "../src/sizing-intake-core.js";

const origin = "https://signalfeed.dev";
const sessionId = "cs_live_sizing123";
const session = {
  id: sessionId,
  object: "checkout.session",
  livemode: true,
  mode: "payment",
  status: "complete",
  payment_status: "paid",
  currency: "usd",
  amount_total: SIZING_PRICE_CENTS,
  amount_subtotal: SIZING_PRICE_CENTS,
  payment_link: "plink_1UlJhXFBxz2CHWOCURabZQPw",
  client_reference_id: "tucson-q18575",
  created: 1796957000
};
const lineItems = {
  object: "list",
  data: [{
    id: "li_sizing123",
    quantity: 1,
    amount_subtotal: SIZING_PRICE_CENTS,
    amount_total: SIZING_PRICE_CENTS,
    price: {
      id: "price_1UlJhXFBxz2CHWOCYCrWQWyf",
      type: "one_time",
      currency: "usd",
      unit_amount: SIZING_PRICE_CENTS,
      product: "prod_VmtUuRVKC5VhA3"
    }
  }]
};

function database() {
  const rows = new Map();
  const events = new Set();
  return {
    rows,
    events,
    prepare(sql) {
      const statement = {
        values: [],
        bind(...values) { statement.values = values; return statement; },
        async run() {
          if (sql.includes("INSERT OR IGNORE INTO sizing_intake")) {
            const [order_reference, stripe_session_id, city_slug, city, amount_cents, currency, mode, status, created_at] = statement.values;
            if (![...rows.values()].some(row => row.stripe_session_id === stripe_session_id)) {
              rows.set(order_reference, { order_reference, stripe_session_id, city_slug, city, amount_cents, currency, mode, status, created_at });
            }
            return { success: true };
          }
          if (sql.includes("INSERT OR IGNORE INTO processed_stripe_events")) {
            events.add(statement.values[0]);
            return { success: true };
          }
          throw new Error(`Unexpected D1 run: ${sql}`);
        },
        async first() {
          if (sql.includes("FROM sizing_intake WHERE stripe_session_id")) {
            return [...rows.values()].find(row => row.stripe_session_id === statement.values[0]) || null;
          }
          if (sql.includes("FROM processed_stripe_events")) {
            return events.has(statement.values[0]) ? { event_id: statement.values[0] } : null;
          }
          throw new Error(`Unexpected D1 first: ${sql}`);
        }
      };
      return statement;
    }
  };
}

function makeFixture({ sessionOverrides = {}, lineItemOverrides = {} } = {}) {
  const db = database();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    if (url.origin !== "https://api.stripe.com") throw new Error(`Unexpected fetch: ${url.href}`);
    if (url.pathname === `/v1/checkout/sessions/${sessionId}`) return Response.json({ ...session, ...sessionOverrides });
    if (url.pathname === `/v1/checkout/sessions/${sessionId}/line_items`) return Response.json({ ...lineItems, data: [{ ...lineItems.data[0], ...lineItemOverrides }] });
    throw new Error(`Unexpected Stripe fetch: ${url.pathname}`);
  };
  return {
    db,
    restoreFetch: () => { globalThis.fetch = originalFetch; },
    env: { ALLOWED_ORIGIN: origin, STRIPE_SECRET_KEY: "rk_live_test_key", STRIPE_WEBHOOK_SECRET: "whsec_sizing_fixture", DB: db }
  };
}

async function call(env, path) {
  return worker.fetch(new Request(`https://portal.test${path}`, {
    headers: { Origin: origin }
  }), env);
}

test("the stand-in accepts only a qualified city, $149.00 and a paid session", () => {
  const good = recordFromParams(new URLSearchParams({
    session_id: "cs_test_sizing123",
    payment_status: "paid",
    amount_total: "14900",
    client_reference_id: "tucson-q18575"
  }));
  assert.equal(good.record.city, "Tucson");
  assert.equal(good.record.amount_display, "$149.00");
  assert.match(good.record.order_reference, /^SF149-\d{8}-[A-Z0-9]{6}$/);

  assert.equal(recordFromParams(new URLSearchParams({
    session_id: "cs_test_sizing124", payment_status: "paid", amount_total: "14900", client_reference_id: "not-a-city"
  })).error, "client_reference_id is not a checked city.");
  assert.equal(recordFromParams(new URLSearchParams({
    session_id: "cs_test_sizing124", payment_status: "unpaid", amount_total: "14900", client_reference_id: "tucson-q18575"
  })).error, "payment_status must be paid.");
  assert.equal(recordFromParams(new URLSearchParams({
    session_id: "cs_test_sizing124", payment_status: "paid", amount_total: "4900", client_reference_id: "tucson-q18575"
  })).error, "amount_total must be 14900.");
});

test("the live intake verifies the Stripe session and writes the record", async () => {
  const fixture = makeFixture();
  try {
    const response = await call(fixture.env, `/api/sizing-intake?session_id=${sessionId}`);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.record.city, "Tucson");
    assert.equal(data.record.amount_display, "$149.00");
    assert.equal(data.record.currency, "usd");
    assert.match(data.record.order_reference, /^SF149-\d{8}-[A-Z0-9]{6}$/);
    assert.equal(fixture.db.rows.size, 1);
    const second = await call(fixture.env, `/api/sizing-intake?session_id=${sessionId}`);
    assert.equal(second.status, 200);
    assert.equal((await second.json()).record.order_reference, data.record.order_reference);
    assert.equal(fixture.db.rows.size, 1);
  } finally { fixture.restoreFetch(); }
});

test("the live intake rejects unqualified, unpaid and mismatched payments", async () => {
  for (const [label, options, expected] of [
    ["unqualified city", { sessionOverrides: { client_reference_id: "not-a-city" } }, 403],
    ["withdrawn city", { sessionOverrides: { client_reference_id: "casa-grande-q79889" } }, 403],
    ["wrong amount", { sessionOverrides: { amount_total: 4900, amount_subtotal: 4900 } }, 403],
    ["unpaid", { sessionOverrides: { payment_status: "unpaid" } }, 403],
    ["unfinished checkout", { sessionOverrides: { status: "open" } }, 403],
    ["expired checkout", { sessionOverrides: { status: "expired" } }, 403],
    ["wrong payment link", { sessionOverrides: { payment_link: "plink_unrelated" } }, 403],
    ["wrong currency", { sessionOverrides: { currency: "eur" } }, 403],
    ["wrong quantity", { lineItemOverrides: { quantity: 2 } }, 403],
    ["wrong product", { lineItemOverrides: { price: { ...lineItems.data[0].price, product: "prod_unrelated" } } }, 403],
    ["wrong price", { lineItemOverrides: { price: { ...lineItems.data[0].price, id: "price_unrelated" } } }, 403],
    ["subscription", { lineItemOverrides: { price: { ...lineItems.data[0].price, type: "recurring" } } }, 403]
  ]) {
    const fixture = makeFixture(options);
    try {
      const response = await call(fixture.env, `/api/sizing-intake?session_id=${sessionId}`);
      assert.equal(response.status, expected, label);
      assert.equal(fixture.db.rows.size, 0, label);
    } finally { fixture.restoreFetch(); }
  }
});

test("the live intake accepts only a live session id", async () => {
  const fixture = makeFixture();
  try {
    const response = await call(fixture.env, "/api/sizing-intake?session_id=cs_test_notlive");
    assert.equal(response.status, 403);
    assert.equal(fixture.db.rows.size, 0);
  } finally { fixture.restoreFetch(); }
});

test("the shared city list matches the public gate exactly", () => {
  const gate = JSON.parse(fs.readFileSync(new URL("../../data/sizing-qualified.json", import.meta.url), "utf8"));
  const expected = Object.fromEntries(gate.cities.filter(city => city.qualified === true && city.crawl_status === "ok" &&
    Number(city.pdf_links_found) >= 20 && city.address_on_city_domain === true).map(city => [city.slug, city.city]));
  assert.deepEqual(SIZING_CITIES, expected);
  assert(!Object.hasOwn(SIZING_CITIES, "casa-grande-q79889"), "A withdrawn eligibility flag must disable paid intake too");
});

test("every city offered checkout records its verified payment once", async () => {
  const gate = JSON.parse(fs.readFileSync(new URL("../../data/sizing-qualified.json", import.meta.url), "utf8"));
  const offered = gate.cities.filter(city => city.qualified === true && city.crawl_status === "ok" &&
    Number(city.pdf_links_found) >= 20 && city.address_on_city_domain === true);
  assert(offered.length > 23, "Exercise the expanded eligibility source, not the former copied list");
  for (const city of offered) {
    const fixture = makeFixture({ sessionOverrides: { client_reference_id: city.slug } });
    try {
      const response = await call(fixture.env, `/api/sizing-intake?session_id=${sessionId}`);
      assert.equal(response.status, 200, city.slug);
      const data = await response.json();
      assert.equal(data.record.city, city.city);
      assert.equal(data.record.city_slug, city.slug);
      assert.equal(data.record.amount_cents, 14900);
      assert.equal(data.record.status, "paid_live");
      const again = await call(fixture.env, `/api/sizing-intake?session_id=${sessionId}`);
      assert.equal((await again.json()).record.order_reference, data.record.order_reference);
      assert.equal(fixture.db.rows.size, 1, city.slug);
    } finally { fixture.restoreFetch(); }
  }
});

test("generated-style session ids with dashes and underscores are valid", () => {
  const result = recordFromParams(new URLSearchParams({
    session_id: "cs_test_abc-def_123",
    payment_status: "paid",
    amount_total: "14900",
    client_reference_id: "tucson-q18575"
  }));
  assert.equal(result.record.city, "Tucson");
  assert.equal(result.record.mode, "test");
});

test("the live checkout config points at the live link and Worker intake", () => {
  const config = JSON.parse(fs.readFileSync(new URL("../../data/sizing-checkout.json", import.meta.url), "utf8"));
  assert.equal(config.checkout_url, "https://buy.stripe.com/28E4gzfpx9qidfe2Qs3ks07");
  assert.equal(config.mode, "live");
  assert.equal(config.intake_url, "https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/sizing-intake");
});

async function signedWebhook(body) {
  const raw = JSON.stringify(body);
  const timestamp = Math.floor(Date.now() / 1000);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("whsec_sizing_fixture"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${raw}`));
  return { raw, header: `t=${timestamp},v1=${Buffer.from(signature).toString("hex")}` };
}

test("a paid sizing webhook writes the intake record even without the redirect", async () => {
  const fixture = makeFixture();
  try {
    const event = {
      id: "evt_sizing_fixture123",
      type: "checkout.session.completed",
      livemode: true,
      data: { object: { id: sessionId, client_reference_id: "tucson-q18575", metadata: { intake: "sizing_intake" } } }
    };
    const signed = await signedWebhook(event);
    const first = await worker.fetch(new Request("https://portal.test/api/stripe-webhook", {
      method: "POST",
      headers: { "Stripe-Signature": signed.header },
      body: signed.raw
    }), fixture.env);
    const second = await worker.fetch(new Request("https://portal.test/api/stripe-webhook", {
      method: "POST",
      headers: { "Stripe-Signature": signed.header },
      body: signed.raw
    }), fixture.env);
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(fixture.db.rows.size, 1);
    assert.equal(fixture.db.events.size, 1);
  } finally { fixture.restoreFetch(); }
});

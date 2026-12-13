import { recordFromSession, SIZING_PAYMENT_LINK_ID } from "./sizing-intake-core.js";
import { handleProjectRequest, handleProjectRequestForm, retryProjectNotifications } from "./project-intake.js";

const ASSET_ID = "title-ii-pdf-backlog-national";
const FIREBASE_JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const FIELDS = [
  "city", "state", "population", "compliance_date", "days_to_compliance_date",
  "website_measured", "main_issue_status", "pdf_links_found", "pdfs_analyzed",
  "pdfs_estimated_total", "tagged_share", "document_language_share", "scanned_share",
  "modified_2024_or_later_share", "verapdf_tested", "verapdf_passed",
  "estimated_pages_failing_basic_checks", "rough_market_size_low_usd",
  "rough_market_size_high_usd", "measured_on"
];
const PDF_FIELDS = [
  "city", "state", "url", "found_on", "final_url", "pages", "tagged",
  "document_language", "title", "pdf_modified", "text_extractable", "scanned",
  "bytes", "verapdf_compliant", "verapdf_failed_checks", "verapdf_failed_rules",
  "measured_on"
];

let firebaseJwks = null;
let firebaseJwksExpiresAt = 0;

function json(body, status, origin, extra = {}) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "private, no-store, max-age=0",
    "vary": "Origin",
    ...extra
  });
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
    headers.set("access-control-allow-headers", "authorization, content-type");
    headers.set("access-control-max-age", "600");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function corsOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (origin === env.ALLOWED_ORIGIN || origin === "https://www.signalfeed.dev") return origin;
  if (env.ENVIRONMENT === "development" && /^https?:\/\/localhost(:\d+)?$/.test(origin || "")) return origin;
  return null;
}

function fromB64url(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function fromHex(value) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) return null;
  return Uint8Array.from(value.match(/.{2}/g), pair => Number.parseInt(pair, 16));
}

async function signingKeys(forceRefresh = false) {
  if (!forceRefresh && firebaseJwks && Date.now() < firebaseJwksExpiresAt) return firebaseJwks;
  const response = await fetch(FIREBASE_JWKS_URL, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Identity verification is temporarily unavailable");
  const body = await response.json();
  if (!Array.isArray(body.keys) || body.keys.length === 0) throw new Error("Identity verification is temporarily unavailable");
  const maxAge = Number(response.headers.get("cache-control")?.match(/max-age=(\d+)/i)?.[1] || 3600);
  firebaseJwks = body.keys;
  firebaseJwksExpiresAt = Date.now() + Math.max(60, Math.min(maxAge, 3600)) * 1000;
  return firebaseJwks;
}

async function authenticate(request, env) {
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || token.length > 8192) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(fromB64url(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
    if (header.alg !== "RS256" || header.typ !== "JWT" || typeof header.kid !== "string") return null;
    let keys = await signingKeys();
    let jwk = keys.find(key => key.kid === header.kid && key.kty === "RSA" && key.alg === "RS256");
    if (!jwk) {
      keys = await signingKeys(true);
      jwk = keys.find(key => key.kid === header.kid && key.kty === "RSA" && key.alg === "RS256");
    }
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const validSignature = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromB64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    const now = Math.floor(Date.now() / 1000);
    if (!validSignature || claims.iss !== `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}` ||
        claims.aud !== env.FIREBASE_PROJECT_ID || typeof claims.sub !== "string" ||
        !/^[A-Za-z0-9_-]{1,128}$/.test(claims.sub) || claims.email_verified !== true ||
        !Number.isInteger(claims.exp) || claims.exp <= now || !Number.isInteger(claims.iat) || claims.iat > now + 60) return null;
    return { uid: claims.sub };
  } catch {
    return null;
  }
}

async function stripeJson(path, env) {
  if (!env.STRIPE_SECRET_KEY || !/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY)) throw new Error("Live Stripe read-only access is not configured");
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, accept: "application/json" },
    signal: AbortSignal.timeout(5000)
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Payment verification is temporarily unavailable");
  return response.json();
}

function parseClientReference(reference) {
  if (typeof reference !== "string" || reference.length > 240) return null;
  const parts = reference.split("|");
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(parts[0])) return null;
  if (parts.length === 1) return { uid: parts[0], type: "national" };
  if (parts[1] === "state" && parts.length === 3 && parts[2]) {
    return { uid: parts[0], type: "state", state: parts[2] };
  }
  if (parts[1] === "city" && parts.length === 4 && parts[2] && parts[3]) {
    return { uid: parts[0], type: "city", state: parts[2], city: parts[3] };
  }
  return null;
}

async function scopeExists(scope, env) {
  if (scope.type === "national") return true;
  if (scope.type === "state") {
    return Boolean(await env.DB.prepare("SELECT 1 FROM city_index WHERE asset_id = ? AND state = ? LIMIT 1")
      .bind(ASSET_ID, scope.state).first());
  }
  if (scope.type === "city") {
    return Boolean(await env.DB.prepare("SELECT 1 FROM city_index WHERE asset_id = ? AND state = ? AND city = ? LIMIT 1")
      .bind(ASSET_ID, scope.state, scope.city).first());
  }
  return false;
}

async function getPaidSession(sessionId, expectedUid, env) {
  if (!/^cs_live_[A-Za-z0-9]+$/.test(sessionId)) return null;
  const session = await stripeJson(`checkout/sessions/${encodeURIComponent(sessionId)}`, env);
  if (!session || session.id !== sessionId || session.status !== "complete" ||
      session.mode !== "payment" || session.currency !== "usd" || !session.payment_link) return null;

  const scope = parseClientReference(session.client_reference_id);
  if (!scope || scope.uid !== expectedUid || !await scopeExists(scope, env)) return null;

  const tier = await env.DB.prepare(`SELECT tier_id, asset_id, name, scope_type,
      stripe_payment_link_id, stripe_product_id, stripe_price_id, price_cents
    FROM data_tiers WHERE stripe_payment_link_id = ? AND active = 1`)
    .bind(session.payment_link).first();
  if (!tier || tier.asset_id !== ASSET_ID || tier.scope_type !== scope.type ||
      !Number.isInteger(tier.price_cents) || !Number.isInteger(session.amount_total) ||
      !Number.isInteger(session.amount_subtotal)) return null;

  const discount = Number(session.total_details?.amount_discount || 0);
  const fullyDiscounted = session.amount_total === 0 && session.amount_subtotal === tier.price_cents && discount === tier.price_cents;
  const paymentComplete = session.payment_status === "paid" || session.payment_status === "no_payment_required" && fullyDiscounted;
  if (!paymentComplete || session.amount_total !== tier.price_cents && !fullyDiscounted) return null;
  if (!fullyDiscounted) {
    if (session.amount_total !== tier.price_cents || session.amount_subtotal !== tier.price_cents || !session.payment_intent) return null;
    const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent.id;
    const intent = await stripeJson(`payment_intents/${encodeURIComponent(paymentIntentId)}?expand[]=latest_charge`, env);
    const charge = intent?.latest_charge;
    if (!intent || intent.id !== paymentIntentId || intent.status !== "succeeded" || !charge ||
        charge.paid !== true || charge.refunded || charge.disputed || Number(charge.amount_refunded || 0) > 0) return null;
  }

  const items = await stripeJson(`checkout/sessions/${encodeURIComponent(sessionId)}/line_items?limit=10`, env);
  const item = items?.data?.length === 1 ? items.data[0] : null;
  const productId = typeof item?.price?.product === "string" ? item.price.product : item?.price?.product?.id;
  if (!item || productId !== tier.stripe_product_id || item.price?.id !== tier.stripe_price_id ||
      item.price?.type !== "one_time" || item.price?.currency !== "usd" ||
      item.price?.unit_amount !== tier.price_cents || item.quantity !== 1 ||
      item.amount_subtotal !== tier.price_cents) return null;
  return { session, tier, scope };
}

async function getSizingIntake(sessionId, env) {
  if (!/^cs_live_[A-Za-z0-9_-]+$/.test(sessionId)) return { error: "Invalid live Stripe session." };
  const session = await stripeJson(`checkout/sessions/${encodeURIComponent(sessionId)}`, env);
  if (!session) return { error: "Stripe session not found." };
  const lineItems = await stripeJson(`checkout/sessions/${encodeURIComponent(sessionId)}/line_items?limit=10`, env);
  return recordFromSession(session, lineItems);
}

async function saveSizingIntake(record, env) {
  await env.DB.prepare(`INSERT OR IGNORE INTO sizing_intake
    (order_reference, stripe_session_id, city_slug, city, amount_cents, currency, mode, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(record.order_reference, record.stripe_session_id, record.city_slug, record.city,
      record.amount_cents, record.currency, record.mode, record.status, record.created_at).run();
  return env.DB.prepare(`SELECT order_reference, city, city_slug, amount_cents, currency, mode, status, created_at
    FROM sizing_intake WHERE stripe_session_id = ?`).bind(record.stripe_session_id).first();
}

async function handleSizingIntake(request, env, origin) {
  const sessionId = new URL(request.url).searchParams.get("session_id") || "";
  try {
    const validated = await getSizingIntake(sessionId, env);
    if (!validated.record) return json({ error: validated.error || "No paid sizing session was found." }, 403, origin);
    const saved = await saveSizingIntake(validated.record, env);
    if (!saved) return json({ error: "The sizing intake record could not be saved." }, 503, origin);
    return json({ record: { ...validated.record, ...saved } }, 200, origin);
  } catch {
    return json({ error: "The sizing intake is temporarily unavailable. Please retry." }, 503, origin);
  }
}

function scopeValue(scope) {
  if (scope.type === "state") return scope.state;
  if (scope.type === "city") return `${scope.state}|${scope.city}`;
  return null;
}

async function saveEntitlement(purchase, uid, env) {
  const { session, tier, scope } = purchase;
  const existingSession = await env.DB.prepare("SELECT user_id FROM purchase_entitlements WHERE stripe_session_id = ?").bind(session.id).first();
  if (existingSession && existingSession.user_id !== uid) return false;
  await env.DB.prepare(`INSERT OR IGNORE INTO purchase_entitlements
      (stripe_session_id, user_id, asset_id, purchased_at, status, tier_id, scope_type, scope_value)
    VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`)
    .bind(session.id, uid, tier.asset_id,
      new Date((session.created || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      tier.tier_id, scope.type, scopeValue(scope)).run();
  const confirmed = await env.DB.prepare("SELECT user_id FROM purchase_entitlements WHERE stripe_session_id = ?").bind(session.id).first();
  if (!confirmed || confirmed.user_id !== uid) return false;
  return true;
}

function combineScopes(scopes) {
  if (scopes.some(scope => scope.type === "national")) return { type: "national" };
  const states = [...new Set(scopes.filter(scope => scope.type === "state").map(scope => scope.state))];
  const cities = scopes.filter(scope => scope.type === "city" &&
    !states.includes(scope.state));
  if (states.length) return { type: "states", states, cities };
  return { type: "cities", cities };
}

function scopeWhere(scope) {
  if (scope.type === "national") return { sql: "1=1", values: [] };
  const clauses = [];
  const values = [];
  for (const state of scope.states || []) {
    clauses.push("state = ?");
    values.push(state);
  }
  for (const city of scope.cities || []) {
    clauses.push("(state = ? AND city = ?)");
    values.push(city.state, city.city);
  }
  return clauses.length ? { sql: `(${clauses.join(" OR ")})`, values } : { sql: "0=1", values: [] };
}

function scopeLabel(scope) {
  if (scope.type === "national") return "National Pack";
  if (scope.type === "state" && scope.state) return `${scope.state} State Pack`;
  if (scope.type === "city" && scope.city) return `${scope.city}, ${scope.state} City Pack`;
  const states = scope.states || [];
  const cities = scope.cities || [];
  if (states.length === 1 && !cities.length) return `${states[0]} State Pack`;
  if (states.length) return `${states.length + cities.length} packs`;
  if (cities.length === 1) return `${cities[0].city}, ${cities[0].state} City Pack`;
  return `${cities.length} city packs`;
}

async function resolveScopes(uid, env) {
  const entitlements = await env.DB.prepare(`SELECT stripe_session_id, asset_id, tier_id, scope_type, scope_value
    FROM purchase_entitlements WHERE user_id = ? AND asset_id = ? AND status = 'active'
    ORDER BY purchased_at DESC LIMIT 50`).bind(uid, ASSET_ID).all();
  if (!entitlements.results?.length) return null;
  const valid = [];
  for (const entitlement of entitlements.results) {
    const purchase = await getPaidSession(entitlement.stripe_session_id, uid, env);
    if (purchase) valid.push(purchase);
    else await env.DB.prepare("UPDATE purchase_entitlements SET status = 'revoked' WHERE stripe_session_id = ? AND user_id = ?")
      .bind(entitlement.stripe_session_id, uid).run();
  }
  if (!valid.length) return null;
  return combineScopes(valid.map(purchase => purchase.scope));
}

function convertRow(row) {
  return {
    city: row.city, state: row.state, population: row.population,
    complianceDate: row.compliance_date, daysToComplianceDate: row.days_to_compliance_date,
    website: row.website_measured, mainIssue: row.main_issue_status,
    pdfLinksFound: row.pdf_links_found, pdfsAnalyzed: row.pdfs_analyzed,
    pdfsEstimated: row.pdfs_estimated_total, taggedShare: row.tagged_share,
    languageShare: row.document_language_share, scannedShare: row.scanned_share,
    modified2024Share: row.modified_2024_or_later_share,
    veraPdfTested: row.verapdf_tested, veraPdfPassed: row.verapdf_passed,
    pagesFlagged: row.estimated_pages_failing_basic_checks,
    marketSizeLow: row.rough_market_size_low_usd, marketSizeHigh: row.rough_market_size_high_usd,
    measuredOn: row.measured_on
  };
}

function convertPdf(row) {
  return {
    city: row.city, state: row.state, url: row.url, foundOn: row.found_on,
    finalUrl: row.final_url, pages: row.pages, tagged: row.tagged,
    language: row.document_language, title: row.title, pdfModified: row.pdf_modified,
    textExtractable: row.text_extractable, scanned: row.scanned, bytes: row.bytes,
    veraPdfCompliant: row.verapdf_compliant,
    veraPdfFailedChecks: row.verapdf_failed_checks,
    veraPdfFailedRules: row.verapdf_failed_rules,
    measuredOn: row.measured_on
  };
}

async function webhookSignatureValid(rawBody, header, secret) {
  if (!secret || !header) return false;
  const values = Object.fromEntries(header.split(",").map(part => {
    const [key, ...rest] = part.trim().split("=");
    return key ? [key, rest.join("=")] : ["", ""];
  }).filter(([key]) => key));
  const timestamp = Number(values.t);
  if (!Number.isInteger(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const signedPayload = new TextEncoder().encode(`${timestamp}.${rawBody}`);
  const signatures = header.split(",").map(part => part.trim())
    .filter(part => part.startsWith("v1="))
    .map(part => part.slice(3))
    .filter(value => /^[0-9a-f]{64}$/i.test(value));
  for (const signature of signatures) {
    const bytes = fromHex(signature);
    if (bytes && await crypto.subtle.verify("HMAC", key, bytes, signedPayload)) return true;
  }
  return false;
}

async function handleWebhook(request, env) {
  const rawBody = await request.text();
  if (rawBody.length > 1024 * 1024 || !await webhookSignatureValid(rawBody, request.headers.get("Stripe-Signature"), env.STRIPE_WEBHOOK_SECRET)) {
    return new Response("Invalid webhook signature", { status: 400 });
  }
  let event;
  try { event = JSON.parse(rawBody); } catch { return new Response("Invalid event body", { status: 400 }); }
  if (!event.id || !event.type || event.livemode !== true) return new Response("Unexpected event", { status: 400 });
  if (!new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded"]).has(event.type)) return new Response(null, { status: 200 });
  const sessionId = event.data?.object?.id;
  const reference = parseClientReference(event.data?.object?.client_reference_id);
  if (typeof sessionId !== "string" || !reference) return new Response("Invalid checkout reference", { status: 400 });
  const eventObject = event.data?.object || {};
  const isSizing = eventObject.metadata?.intake === "sizing_intake" || eventObject.payment_link === SIZING_PAYMENT_LINK_ID;
  try {
    const priorEvent = await env.DB.prepare("SELECT event_id FROM processed_stripe_events WHERE event_id = ?").bind(event.id).first();
    if (priorEvent) return new Response(null, { status: 200 });
    if (isSizing) {
      const validated = await getSizingIntake(sessionId, env);
      if (!validated.record) return new Response("Sizing checkout could not be verified", { status: 400 });
      if (!await saveSizingIntake(validated.record, env)) return new Response("Sizing intake could not be saved", { status: 500 });
      await env.DB.prepare("INSERT OR IGNORE INTO processed_stripe_events (event_id, event_type, processed_at) VALUES (?, ?, ?)")
        .bind(event.id, event.type, new Date().toISOString()).run();
      return new Response(null, { status: 200 });
    }
    const purchase = await getPaidSession(sessionId, reference.uid, env);
    if (purchase && !await saveEntitlement(purchase, reference.uid, env)) return new Response("Checkout reference already belongs to another account", { status: 409 });
    await env.DB.prepare("INSERT OR IGNORE INTO processed_stripe_events (event_id, event_type, processed_at) VALUES (?, ?, ?)")
      .bind(event.id, event.type, new Date().toISOString()).run();
    return new Response(null, { status: 200 });
  } catch {
    return new Response("Webhook processing failed; Stripe should retry", { status: 500 });
  }
}

async function route(request, env, context) {
  const url = new URL(request.url);
  if (url.pathname === "/api/project-request") return handleProjectRequest(request, env, context);
  if (url.pathname === "/api/project-request-form") return handleProjectRequestForm(request, env, context);
  if (url.pathname === "/api/stripe-webhook" && request.method === "POST") return handleWebhook(request, env);
  if (url.pathname === "/api/webhook-capture" && request.method === "POST") {
    const rawBody = await request.text();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS webhook_capture (
      id INTEGER PRIMARY KEY AUTOINCREMENT, received_at TEXT NOT NULL,
      signature TEXT NOT NULL, body TEXT NOT NULL)`).run();
    await env.DB.prepare("INSERT INTO webhook_capture (received_at, signature, body) VALUES (?, ?, ?)")
      .bind(new Date().toISOString(), request.headers.get("Stripe-Signature") || "", rawBody).run();
    return new Response(null, { status: 200 });
  }

  const origin = corsOrigin(request, env);
  if (request.method === "OPTIONS") return new Response(null, { status: origin ? 204 : 403, headers: origin ? {
    "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "600", "vary": "Origin"
  } : {} });
  if (!origin) return json({ error: "Origin not allowed" }, 403, null);

  if (url.pathname === "/api/sizing-intake" && request.method === "GET") {
    return handleSizingIntake(request, env, origin);
  }

  if (url.pathname === "/api/access" && request.method === "POST") {
    const identity = await authenticate(request, env);
    if (!identity) return json({ error: "Sign in with a verified SignalFeed account to connect your purchase." }, 401, origin);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Send a checkout session ID." }, 400, origin); }
    const sessionId = String(body?.sessionId || "");
    try {
      const purchase = await getPaidSession(sessionId, identity.uid, env);
      if (!purchase) return json({ error: "No completed purchase for this account was found." }, 403, origin);
      if (!await saveEntitlement(purchase, identity.uid, env)) return json({ error: "This purchase is already connected to a different account." }, 403, origin);
      return json({
        connected: true, assetId: purchase.tier.asset_id, tierId: purchase.tier.tier_id,
        scopeType: purchase.scope.type, scopeLabel: scopeLabel(purchase.scope)
      }, 200, origin);
    } catch {
      return json({ error: "We could not verify the payment right now. Please retry in a moment." }, 503, origin);
    }
  }

  if ((url.pathname === "/api/records" || url.pathname === "/api/pdf-records") && request.method === "GET") {
    const identity = await authenticate(request, env);
    if (!identity) return json({ error: "Sign in with a verified SignalFeed account to view this data." }, 401, origin);
    const assetId = url.searchParams.get("asset_id") || ASSET_ID;
    if (assetId !== ASSET_ID) return json({ error: "Invalid data asset identifier." }, 400, origin);
    try {
      const scope = await resolveScopes(identity.uid, env);
      if (!scope) return json({ error: "No active purchase for this data asset was found." }, 403, origin);
      const where = scopeWhere(scope);
      if (url.pathname === "/api/pdf-records") {
        const result = await env.DB.prepare(`SELECT ${PDF_FIELDS.join(", ")} FROM pdf_records
          WHERE asset_id = ? AND ${where.sql}
          ORDER BY state COLLATE NOCASE, city COLLATE NOCASE, pages DESC`).bind(assetId, ...where.values).all();
        const records = (result.results || []).map(convertPdf);
        return json({ records, count: records.length, scope: scopeLabel(scope) }, 200, origin);
      }
      const asset = await env.DB.prepare(`SELECT asset_id, title, version, data_as_of, source_name, source_url, methodology_url, schema_version
        FROM dataset_assets WHERE asset_id = ? AND status = 'active' AND access_tier = 'paid'`)
        .bind(assetId).first();
      if (!asset) throw new Error("Dataset asset metadata is unavailable");
      const result = await env.DB.prepare(`SELECT ${FIELDS.join(", ")} FROM city_index
        WHERE asset_id = ? AND ${where.sql}
        ORDER BY state COLLATE NOCASE, city COLLATE NOCASE`).bind(assetId, ...where.values).all();
      const records = (result.results || []).map(convertRow);
      const usable = records.filter(row => row.mainIssue !== "insufficient sample").length;
      const states = [...new Set(records.map(row => row.state).filter(Boolean))].length;
      const pdfCount = await env.DB.prepare(`SELECT COUNT(*) AS count FROM pdf_records
        WHERE asset_id = ? AND ${where.sql}`).bind(assetId, ...where.values).first();
      const scopedAsset = {
        ...asset, record_count: records.length, usable_measurements: usable,
        state_count: states, pdf_record_count: Number(pdfCount?.count || 0)
      };
      return json({ asset: { ...scopedAsset, scope_label: scopeLabel(scope) },
        dataAsOf: asset.data_as_of, targetedCities: records.length,
        usableMeasurements: usable, measuredStates: states,
        pdfRecordCount: scopedAsset.pdf_record_count, records,
        access: "paid", entitlement: "active", scope: scopeLabel(scope) }, 200, origin);
    } catch {
      return json({ error: "The data portal is temporarily unavailable. Please retry in a moment." }, 503, origin);
    }
  }
  return json({ error: "Not found" }, 404, origin);
}

export default {
  async fetch(request, env, context) {
    try { return await route(request, env, context); }
    catch { return json({ error: "The data portal is temporarily unavailable." }, 500, corsOrigin(request, env)); }
  },
  async scheduled(controller, env, context) {
    const delivery = retryProjectNotifications(env);
    if (typeof context?.waitUntil === "function") context.waitUntil(delivery);
    else await delivery;
  }
};

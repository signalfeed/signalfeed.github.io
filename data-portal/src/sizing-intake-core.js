// Shared $149 sizing intake rules. The Worker and the local test harness use
// this file so the tested path and the live path use the same validation.
export const SIZING_PRICE_CENTS = 14900;
export const SIZING_CREDIT_TOWARD_CENTS = 149500;
export const SIZING_PAYMENT_LINK_ID = "plink_1UlJhXFBxz2CHWOCURabZQPw";
export const SIZING_PRICE_ID = "price_1UlJhXFBxz2CHWOCYCrWQWyf";
export const SIZING_PRODUCT_ID = "prod_VmtUuRVKC5VhA3";

// Public only: the qualified slugs from data/sizing-qualified.json.
export const SIZING_CITIES = Object.freeze({
  "tucson-q18575": "Tucson",
  "oakland-q17042": "Oakland",
  "lincoln-q28260": "Lincoln",
  "glendale-q51682": "Glendale",
  "grand-prairie-q51694": "Grand Prairie",
  "gainesville-q487999": "Gainesville",
  "miramar-q745168": "Miramar",
  "coral-springs-q505557": "Coral Springs",
  "ann-arbor-q485172": "Ann Arbor",
  "lakeland-q639452": "Lakeland",
  "renton-q679952": "Renton",
  "albany-q24861": "Albany",
  "o-fallon-q959924": "O'Fallon",
  "cheektowaga-q1068849": "Cheektowaga",
  "lakewood-q838757": "Lakewood",
  "doral-q1784180": "Doral",
  "broomfield-q492819": "Broomfield",
  "kalamazoo-q167155": "Kalamazoo",
  "margate-q989468": "Margate",
  "casa-grande-q79889": "Casa Grande",
  "la-crosse-q936780": "La Crosse",
  "marana-q762743": "Marana",
  "enid-q984361": "Enid"
});

const SESSION_RE = /^cs_(test|live)_[A-Za-z0-9_-]+$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,80}$/;

function value(params, key) {
  if (!params) return "";
  if (typeof params.get === "function") return String(params.get(key) || "");
  return String(params[key] || "");
}

export function cityForSlug(slug) {
  const key = String(slug || "").trim().toLowerCase();
  return SLUG_RE.test(key) && Object.hasOwn(SIZING_CITIES, key) ? { slug: key, city: SIZING_CITIES[key] } : null;
}

export function orderReferenceFor(sessionId, createdAt) {
  const date = Number.isFinite(createdAt) && createdAt > 0 ? new Date(createdAt * 1000) : new Date();
  const day = date.toISOString().slice(0, 10).replaceAll("-", "");
  const suffix = String(sessionId).replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase() || "000000";
  return `SF149-${day}-${suffix}`;
}

function recordFor(sessionId, city, mode, createdAt) {
  return {
    order_reference: orderReferenceFor(sessionId, createdAt),
    city: city.city,
    city_slug: city.slug,
    amount_cents: SIZING_PRICE_CENTS,
    amount_display: "$149.00",
    currency: "usd",
    one_time: true,
    mode,
    status: mode === "test" ? "paid_test" : "paid_live",
    product: "pdf-backlog-sizing",
    credit_toward_cents: SIZING_CREDIT_TOWARD_CENTS,
    credit_toward_display: "$1,495",
    source: "pdf-backlog-sizing.html",
    checkout: "stripe-payment-link",
    stripe_session_id: sessionId,
    created_at: new Date((Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now() / 1000) * 1000).toISOString()
  };
}

export function recordFromSession(session, lineItems) {
  const id = String(session?.id || "");
  if (!SESSION_RE.test(id)) return { error: "Invalid Stripe session." };
  if (session?.mode !== "payment" || session?.status !== "complete" || session?.payment_status !== "paid") {
    return { error: "Payment is not complete." };
  }
  if (session?.currency !== "usd" || session?.amount_total !== SIZING_PRICE_CENTS || session?.amount_subtotal !== SIZING_PRICE_CENTS) {
    return { error: "Amount does not match the $149 sizing offer." };
  }
  const link = typeof session?.payment_link === "string" ? session.payment_link : session?.payment_link?.id;
  if (link !== SIZING_PAYMENT_LINK_ID) return { error: "Payment does not belong to the sizing link." };
  const city = cityForSlug(session?.client_reference_id);
  if (!city) return { error: "City is not in the checked list." };

  const item = Array.isArray(lineItems?.data) && lineItems.data.length === 1 ? lineItems.data[0] : null;
  const price = item?.price;
  const productId = typeof price?.product === "string" ? price.product : price?.product?.id;
  if (!item || item.quantity !== 1 || item.amount_subtotal !== SIZING_PRICE_CENTS || item.amount_total !== SIZING_PRICE_CENTS ||
      price?.id !== SIZING_PRICE_ID || productId !== SIZING_PRODUCT_ID || price?.type !== "one_time" ||
      price?.currency !== "usd" || price?.unit_amount !== SIZING_PRICE_CENTS) {
    return { error: "Line item does not match the $149 sizing offer." };
  }
  return { record: recordFor(id, city, session.livemode === true ? "live" : "test", session.created) };
}

// Test-mode stand-in: accepts the exact query parameters the redirect sends.
// It validates the same amount and city gate; the Worker additionally checks
// the Stripe session and line item before writing a live record.
export function recordFromParams(params) {
  const sessionId = value(params, "session_id").trim();
  if (!SESSION_RE.test(sessionId)) return { error: "Invalid session_id." };
  if (value(params, "payment_status") !== "paid") return { error: "payment_status must be paid." };
  if (Number(value(params, "amount_total")) !== SIZING_PRICE_CENTS) return { error: "amount_total must be 14900." };
  const city = cityForSlug(value(params, "client_reference_id"));
  if (!city) return { error: "client_reference_id is not a checked city." };
  return { record: recordFor(sessionId, city, sessionId.startsWith("cs_test_") ? "test" : "live") };
}

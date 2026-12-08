# SignalFeed paid data portal

First-party access for the National Title II PDF Backlog Index. Cloudflare Worker validates Firebase ID tokens and live Stripe Checkout sessions, checks the purchased product, price, payment and refund status, then records entitlements in D1. Paid rows are returned only after a live Stripe recheck. The browser filters records and exports CSV or Excel; it never receives a database credential or Stripe secret.

## Current deployment

- Cloudflare Worker: `signalfeed-data-portal` (`workers.dev`)
- D1 database: `signalfeed-title-ii-data`
- Firebase project: `signalfeed-be573`; email/password auth with email verification is enabled. Google sign-in is not enabled or shown in the portal until a suitable business support email is available in Firebase settings.
- Stripe: one-time $199 National Title II PDF Backlog Index, with redirect back to `/data/` and Firebase account ID passed as the Checkout client reference.
- Production D1 contains 657 city rows; 303 have usable measurements across 42 states.
- The public GitHub repository publishes aggregate files under CC BY 4.0, not the per-city rows. The purchase is for a prepared workbook and first-party portal access; it does not claim exclusivity or promise future updates.
- The live Stripe webhook still needs to be created and its signing secret stored as `STRIPE_WEBHOOK_SECRET`. Until that is completed, the return redirect can verify and connect a purchase, but webhook-based entitlement recovery is unavailable.

## API

- `POST /api/access` — requires a verified Firebase ID token and a paid live Checkout session whose `client_reference_id` matches the Firebase UID.
- `GET /api/records?asset_id=title-ii-pdf-backlog-national` — requires a verified Firebase ID token and an active, matching purchase. Revalidates the live Stripe session before returning records.
- `POST /api/stripe-webhook` — verifies Stripe's timestamped HMAC signature and accepts only `checkout.session.completed` and `checkout.session.async_payment_succeeded` live events. It re-reads the Checkout session and line item from Stripe before recording access. Event IDs and entitlements are idempotent.

## Local operations

Use `npm ci`, then `npx wrangler dev` from this directory for local Worker development. Production secrets are managed with Wrangler and must never be committed. `STRIPE_SECRET_KEY` is a restricted read-only key; `STRIPE_WEBHOOK_SECRET` is the signing secret for the configured live endpoint. Do not print either value or place them in browser code, Git, logs, or chat.

The source workbook and generated SQL import are private local inputs and intentionally excluded from Git. Import changes only through a reviewed migration/import procedure. There is no customer-facing API, recurring product, or automatic data refresh in this release.

# SignalFeed paid data portal

First-party access for the National Title II PDF Backlog Index. Cloudflare Worker validates Firebase ID tokens and live Stripe Checkout sessions, checks the purchased product, price, payment and refund status, then records entitlements in D1. Paid rows are returned only after a live Stripe recheck. The browser filters records and exports CSV or Excel; it never receives a database credential or Stripe secret.

## Current deployment

- Cloudflare Worker: `signalfeed-data-portal` (`workers.dev`)
- D1 database: `signalfeed-title-ii-data`
- Firebase project: `signalfeed-be573`; email/password auth with email verification and Google sign-in are enabled. The portal displays Google sign-in through the `SIGNALFEED_GOOGLE_AUTH_ENABLED` flag in `data/firebase-config.js`. Google OAuth currently uses the owner's personal Gmail as the support/contact address because no business support email was available. Users can still use email/password. A successful live Google login has not yet been verified.
- Stripe: one-time $199 National Title II PDF Backlog Index, with redirect back to `/data/` and Firebase account ID passed as the Checkout client reference.
- Production D1 contains 657 city rows; 303 have usable measurements across 42 states.
- The public GitHub repository publishes aggregate files under CC BY 4.0, not the per-city rows. The purchase is for a prepared workbook and first-party portal access; it does not claim exclusivity or promise future updates.
- A live Stripe webhook is configured at `https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/stripe-webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Production Worker secrets `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are present. The endpoint verifies signatures and re-reads the Checkout session before granting access. No real paid checkout or end-to-end signed Stripe event has been run, so delivery and entitlement recovery remain unverified in production.

## API

- `POST /api/access` — requires a verified Firebase ID token and a paid live Checkout session whose `client_reference_id` matches the Firebase UID.
- `GET /api/records?asset_id=title-ii-pdf-backlog-national` — requires a verified Firebase ID token and an active, matching purchase. Revalidates the live Stripe session before returning records.
- `POST /api/stripe-webhook` — verifies Stripe's timestamped HMAC signature and accepts only `checkout.session.completed` and `checkout.session.async_payment_succeeded` live events. It re-reads the Checkout session and line item from Stripe before recording access. Event IDs and entitlements are idempotent.

## Verification

Run `npm run test:payment-gating` from this directory for the worker's mocked Stripe/D1 contract tests. They cover verified identity, origin checks, exact purchase matching, refunds, disputes, webhook signatures, idempotency, and retry behavior on Stripe API failures. These tests do not replace a real Stripe checkout and signed production webhook; no purchase has yet exercised that full live path.

## Local operations

Use `npm ci`, then `npx wrangler dev` from this directory for local Worker development. Production secrets are managed with Wrangler and must never be committed. `STRIPE_SECRET_KEY` is a restricted read-only key; `STRIPE_WEBHOOK_SECRET` is the signing secret for the configured live endpoint. Do not print either value or place them in browser code, Git, logs, or chat.

The source workbook and generated SQL import are private local inputs and intentionally excluded from Git. Import changes only through a reviewed migration/import procedure. There is no customer-facing API, recurring product, or automatic data refresh in this release.

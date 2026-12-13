# SignalFeed paid data portal

First-party access for the National Title II PDF Backlog Index. Cloudflare Worker validates Firebase ID tokens and live Stripe Checkout sessions, checks the purchased product, price, payment and refund status, then records entitlements in D1. Paid rows are returned only after a live Stripe recheck. The browser filters records and exports CSV or Excel; it never receives a database credential or Stripe secret.

## Current deployment

- Cloudflare Worker: `signalfeed-data-portal` (`workers.dev`)
- D1 database: `signalfeed-title-ii-data`
- Firebase project: `signalfeed-be573`; email/password auth with email verification and Google sign-in are enabled. The portal displays Google sign-in through the `SIGNALFEED_GOOGLE_AUTH_ENABLED` flag in `data/firebase-config.js`. Google OAuth currently uses the owner's personal Gmail as the support/contact address because no business support email was available. Users can still use email/password. A successful live Google login has not yet been verified.
- Stripe: one-time $199 National Title II PDF Backlog Index, with redirect back to `/data/` and Firebase account ID passed as the Checkout client reference.
- Production D1 contains 657 city rows; 303 have usable measurements across 42 states.
- The public GitHub repository publishes aggregate files under CC BY 4.0, not the per-city rows. The purchase is for a prepared workbook and first-party portal access; it does not claim exclusivity or promise future updates.
- A live Stripe webhook is configured at `https://signalfeed-data-portal.<account>.workers.dev/api/stripe-webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Production Worker secrets `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are present. The endpoint verifies signatures and re-reads the Checkout session before granting access. No real paid checkout or end-to-end signed Stripe event has been run, so delivery and entitlement recovery remain unverified in production.

## API

- `POST /api/project-request` — accepts a bounded project brief with a UUID v4 from the SignalFeed site. A successful JSON receipt contains the same UUID, stored timestamp, SHA-256 and complete saved brief. It is returned only after the complete request is durable in D1.
- `POST /api/project-request-form` — the branded HTML receipt path for native forms, including when JavaScript is unavailable. Both paths use the same validation, storage and notification outbox.
- `POST /api/access` — requires a verified Firebase ID token and a paid live Checkout session whose `client_reference_id` matches the Firebase UID.
- `GET /api/records?asset_id=title-ii-pdf-backlog-national` — requires a verified Firebase ID token and an active, matching purchase. Revalidates the live Stripe session before returning records.
- `POST /api/stripe-webhook` — verifies Stripe's timestamped HMAC signature and accepts only `checkout.session.completed` and `checkout.session.async_payment_succeeded` live events. It re-reads the Checkout session and line item from Stripe before recording access. Event IDs and entitlements are idempotent.

## Verification

Run `npm run test:payment-gating` from this directory for the worker's mocked Stripe/D1 contract tests. They cover verified identity, origin checks, exact purchase matching, refunds, disputes, webhook signatures, idempotency, and retry behavior on Stripe API failures. These tests do not replace a real Stripe checkout and signed production webhook; no purchase has yet exercised that full live path.

Run `npm run test:project-intake` with Node 22.13 or newer for project intake tests. They use real in-memory SQLite through a D1 adapter and mock only the notification provider. Coverage includes complete receipts, idempotent and concurrent retries, uncertain writes, provider failures, bounded outbox recovery, native form escaping, maximum Unicode fields and stable hashes across JSON/native newline encodings. These tests do not establish inbox delivery.

Run `npm run test:project-intake-runtime` as a release gate as well. It bundles the production Worker and runs it in actual `workerd` with local D1 at the configured compatibility date. Only the external email provider boundary is intercepted, so unsupported runtime fetch options fail the test before a notification can be falsely assumed to work. It verifies the complete outbound brief, native retry identity, and provider redirect/HTTP failure handling without sending email. Notification fetches use `redirect: 'manual'` and reject non-success statuses; `redirect: 'error'` is not supported by the configured Workers compatibility date without an extra flag.

## Project intake deployment and recovery

Apply `migrations/0008_project_requests.sql` to the target D1 database before deploying the new Worker. Keep the existing `DB` binding and payment/Firebase variables and secrets. The additive migration does not change payment or dataset tables. Deploy and verify the Worker before publishing frontend code that uses these endpoints.

`wrangler.jsonc` schedules the notification outbox every five minutes (`*/5 * * * *`). When deploying through the Cloudflare editor, configure the same cron trigger there; exporting a scheduled handler does not create a trigger. Each run handles up to ten due notifications serially with backoff. The complete request stays in D1 while its email notification is delayed.

Each outbound notification has a 20-second deadline and a 60-second claim lease. The longer lease prevents another invocation from sending the same notification while its request or storage acknowledgement is still in flight. Browser receipts return after durable D1 storage without waiting for the email provider. The real-runtime test includes a 10-second provider response to check both delayed delivery and immediate receipt behavior.

Production intake accepts only `https://signalfeed.dev` and `https://www.signalfeed.dev`. A staging Worker can additionally allow one exact browser preview origin by setting both `ENVIRONMENT=staging` and `PROJECT_INTAKE_ALLOWED_ORIGIN=http://127.0.0.1:4173`. Use the staging database binding for staging and omit both preview variables in production; the existing data portal's `ALLOWED_ORIGIN` remains unchanged.

A customer retry must retain its UUID and unchanged complete payload. Identical retries return the original receipt; a different payload with the same UUID returns HTTP 409. Native forms without a UUID deduplicate an identical normalized brief for 30 minutes. Newline encoding differences between JSON and native forms do not change the stored identity.

To review delayed notifications in the target D1 console, query metadata without exporting customer details:

```sql
SELECT request_id, received_at, notification_status, notification_attempts,
       notification_last_error,
       datetime(notification_next_attempt_at / 1000, 'unixepoch') AS retry_at_utc
FROM project_requests
WHERE notification_status != 'accepted'
ORDER BY notification_next_attempt_at
LIMIT 20;
```

`pending` or an expired `sending` lease is retried by the scheduled handler. `accepted` means the notification provider acknowledged the request; it is not proof of inbox delivery. For a particular support request, its `brief_text` and `payload_json` under the receipt UUID are the complete durable record. Preserve those rows while investigating; do not ask the customer to create a fresh request merely because an email is delayed. If the customer sees HTTP 503, retry the same UUID because a write may have completed before its acknowledgement was lost.

Thrown transport errors include a bounded diagnostic in `notification_last_error`, such as `network:TypeError:Network connection lost:elapsed_ms=8`. It records the exception name, up to 160 sanitized message characters and elapsed milliseconds. URLs, credentials and known request values are redacted; stacks and provider response bodies are not recorded. Stored-payload parser failures use the opaque `payload_invalid` code. These diagnostics stay in D1 and are never returned in customer receipts.

For provider HTTP 429 or 503, `Retry-After` accepts either integer seconds or an HTTP date. Delivery waits at least that long, capped at 24 hours, and never shortens the normal exponential backoff (one minute up to one hour). Missing, invalid or past values use the normal backoff. The stored diagnostic includes the actual chosen delay, for example `http_429:retry_ms=300000`, without the response body. Pending outbox rows share this provider pause, so cron stops its batch and newly accepted briefs wait without consuming additional provider attempts. Durable intake and receipts remain available during the pause.

### Optional MailApp notification transport

FormSubmit remains the default. The isolated fixed-recipient mail relay in `../ops/intake-mailer/` is used only when `PROJECT_NOTIFICATION_TRANSPORT=mailapp` is explicitly configured alongside `MAILAPP_RELAY_URL` and the secret `MAILAPP_RELAY_HMAC_KEY`. Relay URL/key settings alone do not change the transport. No credential or enabled transport flag is committed in Wrangler configuration. Authorize, configure and verify the relay in staging before selecting it for production; its deployment and recovery instructions are in that directory.

Each notification attempt uses one selected transport. Relay failures never trigger an automatic FormSubmit send. The relay adapter signs the complete durable record and accepts only a signed receipt matching its UUID, canonical payload hash and exact brief hash. It permits one response-only redirect from the approved Apps Script deployment URL to Google's `script.googleusercontent.com/macros/echo` endpoint, using GET without forwarding the signed body or credentials. The website and its customer receipts remain on SignalFeed.

Relay retryable failures use the same persisted outbox, with a provider-specific cooldown. A prior FormSubmit throttle does not block an explicitly selected relay. A relay outcome requiring review is stored as `notification_status=pending` with `notification_last_error=relay_review:<code>`; both immediate and scheduled delivery exclude those rows. Changing the transport setting does not silently resend them. In particular, `delivery_uncertain` must be investigated using the relay registry and owner inbox before any further send is authorized. Failed configuration or receipt verification never becomes a claimed notification success. The complete request remains available in D1 throughout.

## Local operations

Use `npm ci`, then `npx wrangler dev` from this directory for local Worker development. Production secrets are managed with Wrangler and must never be committed. `STRIPE_SECRET_KEY` is a restricted read-only key; `STRIPE_WEBHOOK_SECRET` is the signing secret for the configured live endpoint. Do not print either value or place them in browser code, Git, logs, or chat.

The source workbook and generated SQL import are private local inputs and intentionally excluded from Git. Import changes only through a reviewed migration/import procedure. There is no customer-facing API, recurring product, or automatic data refresh in this release.

## $149 sizing intake

The `$149` PDF backlog sizing uses its own live Payment Link:
`https://buy.stripe.com/28E4gzfpx9qidfe2Qs3ks07`.

- Its success redirect lands on `https://signalfeed.dev/sizing-intake.html` and sends
  `session_id`, `payment_status`, `amount_total=14900`, and the link's UTM values.
- `GET /api/sizing-intake?session_id=...` re-reads the live Checkout Session and its line
  item through the existing read-only Stripe key. It accepts only `$149.00` USD, the
  sizing Payment Link, a paid/complete session, and a qualified
  `client_reference_id`. It stores the order in the `sizing_intake` D1 table.
- Stripe does not forward `client_reference_id` to a Payment Link success redirect; the
  intake endpoint reads it from the Checkout Session. The page also sends the city as
  `utm_content`, which Stripe forwards.
- The existing Stripe webhook also records a paid sizing session when
  `metadata.intake=sizing_intake` or the payment link matches the sizing link. This is
  the fallback when the buyer closes the page before the redirect.
- Apply migration `0006_create_sizing_intake.sql`, then deploy the Worker. The public site
  publishes from the `main` branch through GitHub Pages.
- `npm run test:sizing-intake` covers the shared validation and the live-intake Worker
  contract with mocked Stripe and D1. `npm run test:sizing-live` is the read-only live
  release gate. See `DEPLOY.md` for the publish order and rollback.

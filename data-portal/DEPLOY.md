# Publish the $149 sizing path

The live link is active. The live site and Worker are not updated yet. Do not send
traffic to the link until every check below passes.

## 1. Publish the site

The repository is a GitHub Pages user site. GitHub Pages builds the `main` branch
automatically; there is no separate site deploy command.

```sh
git add pdf-backlog-sizing.html src/pdf-backlog-sizing.json sizing-intake.html \
  data/sizing-checkout.json data/sizing-qualified.json data-portal \
  scripts/sizing_checkout_test.mjs scripts/sizing_live_smoke.mjs
git commit -m "Publish the $149 sizing checkout and intake"
git push origin main
```

Wait for the Pages build to finish, then confirm the new files return 200.

## 2. Apply the D1 migration and deploy the Worker

From `data-portal`:

```sh
npm ci
npm run test:payment-gating
npm run test:sizing-intake
npm run db:migrate:remote
npm run deploy
```

The Worker already has `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. No new
secret is needed. The migration is additive: it creates `sizing_intake`.

## 3. Run the live gate

From `data-portal`:

```sh
npm run test:sizing-live
```

Expected: `8/8 live checks passed.` The gate checks:

- the live sizing page has the one-click control and the live link;
- the live intake page returns 200;
- the live intake API is routed, rejects an unpaid session, and returns CORS.

If the gate fails, do not send traffic. Fix the failing check first.

## 4. Verify one paid session

Open a qualified city on the live sizing page. Confirm Stripe shows `$149.00 USD`,
one-time, with the `$1,495` credit term. Complete a real purchase only when the owner
approves the charge. The success redirect must show the order reference, city and
`$149.00`.

The Stripe webhook is a fallback: a paid `checkout.session.completed` event with
`metadata.intake=sizing_intake` writes the same intake record even if the buyer closes
the page before the redirect.

## Rollback

- Site: revert the publish commit and push `main` again.
- Worker: deploy the previous Worker version with Wrangler rollback.
- D1: leave `sizing_intake` in place. It is additive and does not change existing
  tables. Do not drop it while a paid order may exist.

## Published status

Published on 2026-12-11. GitHub Pages built commit `9468bfe7`; Cloudflare Worker
version `624cc9ed-535d-4fb1-ba3b-60c5ab0f74b8` is live. The read-only live gate
passes 10/10. No real card has been charged. Do not send traffic until the owner
approves the campaign send.

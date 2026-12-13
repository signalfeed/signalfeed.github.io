# Project intake release QA — 2026-12-13

**QA checkpoint: FROZEN.** Candidate source, artifact identity and completed test evidence below are frozen for handoff. OAuth permission, live inbox proof and production publication remain pending.

## Status and scope

The primary scope is the homepage's first-screen **Start a project** and **Choose services** journeys: complete submissions, durable receipts and delivery to the business inbox. Shared-form, checkout, native-fallback and ancillary checks support that goal.

**Release status: staging only; production remains unchanged.** Five staging QA requests have complete stored receipts, but **no new matching inbox delivery has been observed**. Automatic retries ran and FormSubmit attempts recorded timeouts/HTTP 429. The owner has now deliberately **paused staging cron**, with an API read confirming `schedules: []`, to stop repeated internal-QA provider retries while OAuth permission is pending. No rows were changed or deleted. Staging `32f22df9` and production `19ab5950` remain active at 100%, with no MailApp transport flag set.

A frozen private Google MailApp notification draft has passed isolated tests and the optional combined integration gate. It is **not deployed or enabled**. Its new send-mail OAuth permission is awaiting the user's response to the release owner's asynchronous question. Successful live inbox delivery remains the release gate; the homepage goal is not declared complete.

Offline gates and live evidence are recorded separately below. A passing simulated transport test does not prove a production database write or receipt of a notification email.

The matrices are deliberately reported separately because they overlap. They must not be added together as a count of unique end-to-end browser submissions. The offline browser-script fixtures execute the production JavaScript with a simulated DOM and intercepted transport; they are not a cross-browser automation suite.

## What the revision addresses

The previous project sender posted directly from the browser to an external notification service and used that service's reply as its delivery acknowledgement. A network failure or delayed reply left the browser unable to distinguish an accepted request from a failed delivery. A retry did not carry a stable request reference. The previous success branch also reset the form.

The revision gives each canonical request a secure UUID, persists an accepted request before returning a first-party receipt, and retries the same content with the same UUID. The browser accepts a receipt only when its reference, timestamp, hash shape, status, and complete formatted brief agree with the request it sent. Notification attempts run from a durable outbox; receipt of the request and delivery of its notification are separate states.

The basic-form fallback sends the same structured fields and UUID to the first-party native endpoint. It does not ask the visitor to paste a potentially long aggregate brief into a 4,000-character message field. Browser-native CRLF conversion is normalized to LF before field limits and idempotency checks. The larger native transport body allowance accounts for percent-encoded UTF-8 without raising the decoded field limits.

Implementation references: [client](../intake-client.js), [main sender](../request-send.js), [request page](../request.html), [studio state](../studio-entry.js), [intake API](../data-portal/src/project-intake.js), and [migration](../data-portal/migrations/0008_project_requests.sql).

## Offline gate ledger

All commands in this section use local files and mocked intake/notification transport. Build verification explicitly skips the live Stripe check. Internal-link validation checks local targets and does not verify external websites.

| Gate | Command | Result | Evidence |
| --- | --- | --- | --- |
| Complete Python discovery, including browser-script journeys | `SIGNALFEED_SKIP_STRIPE_CHECK=1 python3 -m unittest discover -s tests -v` | **Completed: 136 tests in 700.060 seconds; 7 failures, 1 error, 5 skips.** All eight failures/errors were preflight/analytics assertions loaded before the migration finished; resolved by the focused run below | Scratch log `signalfeed-full-unit-qa.log`; details below |
| Initial durable intake backend gate | `cd data-portal && npm run test:project-intake` | **PASS: 25 tests**, 0 failed/skipped, before later runtime/diagnostic cases were added | Scratch log `signalfeed-project-intake-qa.log`; 6.7 seconds |
| Staged FormSubmit backend gate | `node --test data-portal/test/payment-gating.test.mjs data-portal/test/sizing-intake.test.mjs tests/test_sizing_paths.mjs data-portal/test/project-intake.test.mjs data-portal/test/project-intake-runtime.test.mjs` | **PASS: 88 tests, zero failures**, for the staged `32f22df9` bundle | Includes real local workerd fetch/scheduled/D1, slow-provider acknowledgement, cooldown/retry, sizing and production payment/webhook compatibility. |
| Frozen optional MailApp candidate combined gate | `node --test data-portal/test/payment-gating.test.mjs data-portal/test/sizing-intake.test.mjs tests/test_sizing_paths.mjs data-portal/test/project-intake.test.mjs data-portal/test/project-intake-runtime.test.mjs ops/intake-mailer/relay.test.mjs` | **PASS: 238 tests, zero failures/skips**, 34.193 seconds | Scratch log `signalfeed-mailapp-release-gate.log`. Contains **104 backend/payment/sizing tests plus 134 isolated relay tests**; includes and supersedes earlier candidate gates, not an additional 238 unique cases. No live relay deployment or send. |
| Main project form/client regression | `node tests/project_request.mjs` | **PASS inside complete discovery:** 22 catalog entries, 512 output masks, routes, validation, transport/recovery and receipt cases | [fixture](../tests/project_request.mjs), full discovery log |
| Integrated service basket regression | `node tests/request_integration.mjs` | **PASS inside complete discovery:** 255 basket configurations and additional handoff/recovery cases | [fixture](../tests/request_integration.mjs), full discovery log |
| Ancillary form regression | `node tests/ancillary_intake.mjs` | **PASS** in discovery and the final focused run | [fixture](../tests/ancillary_intake.mjs) |
| Focused final preflight/analytics gates | Reproduction: `PYTHONPATH=tests python3 -m unittest test_preflight_intake test_preflight_contract test_analytics test_ancillary_intake test_bug_report test_preflight_offer` | **PASS: 47 tests**, 27.194 seconds; reported by the ancillary form owner after final source/test edits | Exec session `50409`, exit 0; all migration-era failures/errors and the replaced optional-contract checks are covered |
| Paid preflight interaction | `node tests/test_preflight_intake.mjs` | **PASS:** every page count from 1 to 200, plus native/enhanced/recovery cases | Reported by the ancillary form owner after final edits |
| Site build | `SIGNALFEED_SKIP_STRIPE_CHECK=1 python3 build.py` | **PASS:** 228 article sources built; all emitted QA guards passed | Scratch log `signalfeed-build-qa.log` |
| Local link guard | `python3 scripts/check_links.py` | **PASS: 309 pages checked, 0 broken internal links** | Scratch log `signalfeed-links-qa.log` |
| Actual basket/checkout matrix | `node tests/checkout_matrix.mjs` | **PASS: 258 configurations**; no checkout sessions or charges created | [matrix](../tests/checkout_matrix.mjs), owner-reported focused run |
| Checkout Python contract | `python3 -m unittest tests.test_checkout_contract` | **PASS: 3 tests in 7.989 seconds**, including the new matrix | Owner-reported focused run after the checkout audit; no saved log |
| Sizing checkout and paid-session integration | `node --test data-portal/test/sizing-intake.test.mjs tests/test_sizing_paths.mjs` | **PASS: 12 tests in 5.458 seconds**, including all 84 eligible cities and rejection of withdrawn eligibility | [sizing tests](../data-portal/test/sizing-intake.test.mjs), [page paths](../tests/test_sizing_paths.mjs); owner-reported final run |

Scratch logs are execution evidence for this working session, not repository artifacts. The outcomes and remaining issues in this document are the durable record. No production submission payloads or personal information are included here.

## Main form and client coverage

The main fixture loads the real request, studio, intake-client, and sender scripts. Mock HTTP receipts are generated using the backend's actual pure validator and formatter. This checks that the client and server agree on serialized fields and complete brief text while ensuring no test submits to the production service.

| Area | Verified cases and assertions |
| --- | --- |
| Service catalog | All **22 catalog entries**, expected service groups, quote/price metadata, and required supporting content. |
| Request routes | All **27 supported base/topic configurations**: six base services and 21 specialty topics. Includes **11 written-quote topics**, site/PDF URL-only requests, checkout-detail routes, invalid and mismatched query fallback, and known entry attribution. |
| Output selection | All **512 combinations of nine output options**, including no selection, exercised sequentially to detect stale selections after changes. |
| Optional fields | Timing, budget, organization, public link, starting materials, requirements, catalog items, reference, outputs, and entry attribution survive serialization and local copies. Hidden, irrelevant route fields are omitted. |
| Validation | Empty required goal, malformed email, invalid public URL schemes, embedded URL credentials, control characters, forbidden newlines, unsupported service, honeypot, maximum lengths, and over-limit values. URL-only specialty requests are accepted when their required URL is present. |
| UUID and retries | Secure UUIDv4, secure byte fallback, no predictable random fallback, stable reference across canonical field order/outer whitespace/line-ending changes, same reference after network ambiguity, and new reference for edited content. |
| Receipt validation | HTTP failure despite a success-looking body, malformed/non-JSON replies, string `ok`, absent/mismatched reference, invalid timestamp/hash, wrong status, wrong brief, and null/string reply objects cannot show success. |
| Network and errors | Network rejection, explicit timeout, storage-unavailable response, conflict, rate limiting, safe error copy, and no injection of server error HTML. |
| Pending and success | Repeated submit is blocked while active; verified success prevents another send. Inputs are retained. Copy and Save remain available while waiting. Completion/error clears active timers. |
| Downloads | Before sending, saved/copied brief matches current answers. After verified acknowledgement, receipt download contains the exact accepted server brief, reference, and timestamp. |
| Recovery | Same-tab session recovery after Back/reload, all fields/outputs and studio state, stable retry reference, 30-minute expiry, exact route matching, malformed/future/wrong-version records, invalid stored service, unavailable storage, and no automatic send on restore. A fresh normal navigation does not revive an old request. |
| Native basic fallback | Exact first-party POST action, UTF-8 form encoding, hidden structured inputs, matching canonical payload and UUID, no answers in the URL, pending/success guards, synchronous-error recovery, temporary-form cleanup on Back, and edits creating a new reference. |
| Large native payload | Maximum bounded Unicode inputs exceed the old 65,536-byte encoded transport limit and remain within the separate 196,608-byte native allowance. Multiline 4,000-character input remains valid after native CRLF serialization and backend LF normalization. |
| Dependencies and privacy | Project request UI and client have no Google Forms destination or direct browser notification-provider endpoint. Analytics isolation and absence of form reset are asserted. |

## Integrated basket coverage

The integration fixture parses the real request HTML and executes the catalog, checkout options, basket, request, studio, client, and sender scripts together.

It covers **255 basket configurations**: an empty basket, each of the 22 single services, every one of the 231 distinct service pairs, and the basket containing all 22 services. Each configuration is exercised through an uncertain JSON attempt, native basic fallback, Back recovery, and a successful JSON receipt using the same reference and canonical data. These are intercepted offline attempts, not real network sends.

Additional cases cover 11 URL auto-carry routes, aliases, category changes, basket edits/removal, reference removal, specialty handoffs, maximum payloads, all optional answers, complete saved copies, native hidden basket/reference/entry fields, all-output restoration, and invalid-input blocking. Draft expiry, mismatched routes, corrupted records, and blocked storage cannot trigger an unsolicited submission.

## Durable backend coverage

The staged backend passed **88 tests with zero failures**, covering intake, the real local runtime, payment gating, sizing intake and page routes. The later optional MailApp candidate passed the separate combined gate recorded above. Earlier 25-, 42- and 58-test runs overlap these gates and must not be added together. Intake coverage includes:

- Durable storage before acknowledgement; complete canonical stored brief and notification payload.
- Idempotent replay, conflict on changed content under an existing UUID, concurrent repeats, and recovery from uncertain writes.
- Notification timeout, error, and unconfirmed replies without loss of an accepted request; bounded scheduled outbox draining, expired-lease recovery, and lease protection against concurrent notification attempts.
- Bounded `Retry-After` seconds/date handling for provider 429/503 responses, safe fallback delays, shared provider cooldown that pauses other notification attempts while new requests remain durable, and resumption after the cooldown. Runtime diagnostic messages exclude request data, URLs and credentials.
- A 20-second notification timeout and 60-second lease, with a real workerd test simulating a 10-second provider delay. The durable request acknowledgement arrives before eight seconds and the later provider attempt reaches accepted status in that local test.
- Production origin restrictions, explicitly configured staging origin, malformed/oversized/unsupported input rejection, rate limiting for new requests, and retries of already received requests.
- URL-only specialty requests and maximum bounded Unicode text.
- Escaped branded native receipts, foreign-origin and invalid native rejection, generated-reference replay protection when JavaScript is unavailable, and preservation of that reference through uncertain storage.
- JSON/native replay in both directions after LF/CRLF normalization, including field-limit boundaries, plus complete percent-encoded maximum Unicode payloads above 64 KiB.

The initial unit tests use mocked database and notification bindings. The added runtime integration bundles the production Worker and runs it in real local workerd with local D1; only the external notification service is intercepted. It verifies the outgoing request reaches the provider boundary, native replay uses one stored record, redirects and unavailable-provider replies remain pending, and an actual scheduled event retries pending records. This is stronger runtime coverage, but still does not establish delivery by the real external provider or inbox.

### Staged bundle and production compatibility

The captured production baseline is revision `19ab5950`. The final revision preserves its fully discounted **$0 payment** behavior, including the valid case without a PaymentIntent, and the existing `/api/webhook-capture` route. The backend owner's compatibility audit matched 28 normalized legacy helper bodies; the route comparison excludes only the two additive intake routes and execution-context parameter. Payment/webhook regression cases are included in the final 88 passing tests.

The staged artifact is `worker.mjs`, **78,029 bytes**, with SHA-256:

```text
2fab39957adaa1ea4bf112b761fd7824b027d2354217a78f2b9ccd4998d1cbfc
```

This QA update independently rechecked the staged artifact's byte count and hash and read `compatibility-review.json`. The audit records no external imports and the `fetch`/`scheduled` exports. The release owner confirmed this bundle active in **staging** as `32f22df9` at approximately 18:47 UTC; a subsequent Cloudflare API read confirmed 100% traffic on that revision. Production `19ab5950` remains active at 100%, unchanged since December 11. The optional MailApp candidate is separate from this deployed staging artifact.

### Optional private MailApp notification draft

The private draft under [ops/intake-mailer](../ops/intake-mailer/README.md) is frozen for review. The visitor continues using SignalFeed's first-party forms. The draft's manifest requests only `https://www.googleapis.com/auth/script.send_mail`; granting that new permission is **awaiting the user's answer**. No grant, relay deployment, live mail send or transport switch is claimed.

`node --test ops/intake-mailer/relay.test.mjs` passed **134/134 tests**, zero failures/skips, in 10.305 seconds; the saved log is `intake-mailer-offline-test.log`. Those same 134 relay tests are included in the final **238-test combined gate**, alongside 104 backend/payment/sizing tests, including 56 intake and two real-workerd tests. Coverage includes all 22 catalog titles, complete Unicode/maximum-field briefs, HMAC authentication, strict identifiers/timestamps, durable deduplication, cold retries, lost acknowledgements, quotas, uncertain mail outcomes, redirect proofs and bounded provider cooldowns. The final Unicode fix rejects lone high/low surrogates in every accepted text field before storage; valid emoji remains accepted, including real-workerd validation. All external transport was simulated.

The reviewed files' SHA-256 hashes were rechecked: `Code.gs` = `d1830cfed231e2fff0a9ee83a6444d07942dbffcddb87d5c5283eebad3539b9c`; `appsscript.json` = `c4a098ac34649ffc97c60042e64f50ad0dab74a82b4180f4a594f499f789b97a`. The default FormSubmit transport remains in place unless `PROJECT_NOTIFICATION_TRANSPORT` explicitly selects `mailapp`; the fresh staging API read confirmed that flag is absent. Approval, deployment/configuration and complete live inbox verification remain separate steps.

The **frozen optional candidate** is `/workspace/shared/signalfeed-deploy/worker-mailapp-candidate.mjs`, **88,984 bytes**, SHA-256 `0c7f1b0976d3b63ea59bed9addef128c6ca69722440e2be28be24e2a603b7c91`. This QA update independently verified its size/hash and the final 238-pass log. It is separate from the earlier 78,029-byte staged FormSubmit bundle and has **not** been deployed or used for a live relay send.

## Ancillary forms

The current ancillary fixture reports **100 feedback combinations, 15 support categories, and five standalone native/enhanced topics**. It tests receipt/download content, validation, duplicate/timeout handling, accepted-but-unconfirmed cold retries with one mock server record, bounded recovery, and stable request references.

The separate paid preflight migration was still in progress when full discovery started. After it finished, the form owner verified every supported page count from 1 through 200, all supported fields across native/shared transports, consent and payment-unverified wording, optional/maximum fields, invalid inputs, exact receipt text/download, duplicate/timeout retry, and cold recovery after an uncertain response. The combined focused Python run passed all 47 tests in the six modules listed above. All eight failures/errors tied to the old transport in the earlier discovery snapshot are covered by that successful rerun.

## Checkout/basket audit and resolved sizing defect

The later checkout audit covers **258 actual basket/checkout configurations**: empty, all 22 singles, all 231 pairs, all 22 services, all 21 scoped services, all six fixed-price services, and all 16 custom services. It checks exact subtotals, complete quote handoff, the $49-only immediate payment path, consent gating/reset, mixed-basket disclosure, and answer preservation. The existing checkout-options suite also passed.

The earlier sizing defect was reproduced before the fix: the Worker contained 23 hard-coded cities while public gate data contained 85 rows. The user then requested broader checkout verification and the release owner authorized the fix. The Worker now imports the same public data and applies the eligibility rules used by the page. **84 cities qualify; the withdrawn Casa Grande entry does not.** Page routing and verified paid-session tests now agree for every eligible city and reject the withdrawn entry. The original failing baseline is therefore **resolved**, rather than merely excluded from reporting. Its historical 7-pass/1-fail log is retained as `signalfeed-sizing-baseline-qa.log`.

The checkout owner also checked live Stripe configuration through **read-only API GET operations**. [The recorded evidence](stripe-checkout-readonly-2026-12-13.json) confirms the $49 PDF report and $149 sizing links are active, live, one-time USD links with their expected amounts, quantity and return destinations, and records the separate template links. This read-only audit created no checkout session, payment intent, charge or order. The release owner subsequently opened the actual hosted Stripe checkout in the browser and verified **SignalFeed.dev / PDF Pre-Flight Check / $49 one-time**, then closed it without payment. Paid completion and cancellation/return navigation have not been established by that inspection.

## Full Python discovery reconciliation

The complete discovery run finished with **136 tests, 7 failures, 1 error and 5 skips in 700.060 seconds**. It started while the preflight source and tests were being replaced, so Python retained the old imported test definitions for that process. The failures/errors were limited to:

- `test_analytics`: two assertions about the previous inline preflight implementation.
- `test_preflight_contract`: three assertions about direct FormSubmit delivery and the old recovery/success implementation.
- `test_preflight_intake`: three assertions about the old FormSubmit implementation and inline page-count check.

The five skips were old optional contract-file checks requiring `delivery/49-intake-fields.json`/`SIGNALFEED_CONTRACT`. The final explicit first-party contract tests replaced those checks. The owner's subsequent **47-test focused run passed**, covering all three affected modules and ancillary/offer tests. Main project journeys, the 255-basket integration, paper audits and the remaining completed discovery checks passed in the original run.

The slow full discovery was not rerun merely to change its summary line. Changed checkout and sizing paths have their separate focused passing gates above. Accordingly, the historical full run is reported honestly as failed during migration, alongside the successful final focused verification; it is not mislabeled as an all-green discovery run on the final source snapshot.

## Live staging evidence and remaining release gates

These observations were reported by the release owner from the staging browser, database and Gmail checks. This QA agent did not make live requests. Only shortened request references are listed; complete payloads and real addresses are excluded from this document.

| Live check | Required observation | Status/evidence |
| --- | --- | --- |
| Backend installation | Correct Worker revision and durable database storage | **88-test bundle active in staging**, revision `32f22df9`; fresh Cloudflare API read confirms **100%** traffic. Production `19ab5950` is also confirmed active at **100%**, unchanged since December 11. Staging variables are correct and no MailApp transport flag is set. |
| Homepage entry points and JSON storage | Start a project and Choose services lead to complete first-party receipts | **Staging passed for stored receipts.** Start-project reference `3996d29c…`; all-22-services reference `8bc50517…`. |
| Mixed-basket submission | Selected services and all submitted answers survive the actual browser submission | **Staging complete receipt passed**, reference `7050dcbe…`, received **2026-12-13T18:30:17.088Z**. The owner verified the full payload was preserved. |
| Receipt artifacts | Complete stored receipt matches the submitted answers | Owner saved `staging-quote-receipt.txt` and `staging-services-receipt.txt` in the deployment evidence folder. Offline inspection confirms valid reference/time sections and all **22 current catalog titles** in the services receipt. |
| Maximum Unicode/multiline payload | Real browser maximum-boundary request is stored without truncation | Offline boundary tests passed. No separate maximum-length live submission is asserted here. |
| Native recovery | After a deliberately uncertain JSON response, Send with the basic form gives the same stored reference and no second request row | Pending |
| Back and reload | Cold Back/reload restores complete answers and basket; retry reuses reference and accepted content | Pending |
| No-JavaScript path | Native first-party form stores complete answers and confirms receipt | **Staging complete native receipt passed**, reference `a5b8bea0…`; the owner verified the full receipt. Notification delivery remains unverified. |
| Actual notification delivery | Matching complete notifications arrive in the business Gmail inbox | **OPEN / UNVERIFIED.** Five complete QA records are stored, but no new matching inbox delivery has been observed. FormSubmit attempts recorded **`http_429`** and timeouts. Passing storage and scheduled execution do not establish notification delivery. |
| Optional private mailer | New notification route is authorized, deployed and verified end to end | Frozen draft and simulated **134/134 isolated / 238/238 combined** gates passed; the isolated suite is included in the combined count. New send-mail OAuth permission is awaiting the user's asynchronous response. No deployment, enablement or live send is claimed. |
| Scheduled retries | Automatic execution is proven and the current operating state is explicit | **Currently paused deliberately by the owner; API GET verified `schedules: []`.** No rows changed/deleted. Earlier persisted `*/5 * * * *` and its **automatic 18:45:41 UTC run** on `656ee3ed` remain proven: **ok**, **17.176 seconds**, no exceptions, all five attempt counts advanced, but mail timed out/returned 429. Restore the five-minute schedule after the authorized MailApp switch for the final automatic inbox gate. Production remains unchanged. |
| Mobile mixed basket | Basket subtotal, limited immediate payment and consent remain correct after editing | **Observed in the mobile browser:** the mixed basket totaled **$124**, immediate payment remained limited to the **$49 PDF report**, and editing the basket reset consent. |
| Keyboard and remaining mobile actions | Status, recovery actions, receipt and saved copy are usable with the checked input mode | No broader keyboard/mobile completion claim is made here; remaining checks pending. |
| Post-checkout preflight intake | All submitted fields survive in a complete first-party receipt | **Staging complete receipt passed**, reference `50f36bd6…`, received **2026-12-13T18:41:24.089Z**. This verifies storage of the submitted intake details; it does not establish a real payment or successful email delivery. Other ancillary live paths remain pending. |
| Stripe checkout UI | Hosted checkout shows the correct merchant, product and one-time amount | **Actual browser inspection passed:** SignalFeed.dev, PDF Pre-Flight Check, **$49 one-time**. The owner closed checkout without payment. The latest bounded connector inquiry still exposed only the live account context; no sandbox context was found, and a signed-in dashboard check is pending. Paid completion and cancellation/return navigation remain unverified. |
| Published frontend | Live asset versions and page links match the tested candidate; no stale direct transport remains in the affected UI | **Not published. Production remains unchanged.** |

## Interpretation and limits

The final Stripe access check exposed only the live account through the connector; its tool contract does not permit changing that context to test mode. A separate browser attempt used the authorized SignalFeed Google account and reached Stripe's passkey-based two-step verification. That step requires the owner's authentication. No sandbox was accessed, no card details were entered, and no payment was completed. The real hosted-checkout amount/product inspection remains valid; a completed sandbox payment is still an open gate.

The exhaustive claims apply to the finite output mask and basket-pair matrices above. They do not cover every possible text string, every larger basket subset, every browser, or every provider outage. Separate boundary, normalization, transport-failure, and server-concurrency cases cover the failure mechanisms that those finite matrices cannot enumerate.

A durable first-party receipt means that SignalFeed stored the request. It does not by itself mean an external mail system delivered the notification to the final inbox. The release evidence must verify both states where the user's workflow depends on email. Future notification delays remain operationally recoverable from the stored request/outbox instead of requiring the visitor to reconstruct the submission.

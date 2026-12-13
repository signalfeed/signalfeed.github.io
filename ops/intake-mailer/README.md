# SignalFeed intake notification relay

Prepared on 2026-12-13. This directory contains the optional Google Apps Script MailApp notification transport, its isolated Worker adapter, and offline tests. Preparing or importing these files does not deploy a script or send email. The existing SignalFeed forms, first-party receipt, and D1 record remain the intake system; customers never visit this relay.

## Files and permissions

| File | Purpose |
| --- | --- |
| `Code.gs` | Authenticated Apps Script relay with a fixed owner recipient, canonical-content verification, durable dedupe, and safe JSON responses |
| `appsscript.json` | V8 runtime, existing Stackdriver exception logging, and only `https://www.googleapis.com/auth/script.send_mail` |
| `worker-relay.mjs` | Optional server-only envelope signer, restricted redirect handling, and signed-receipt verification; no side effects on import |
| `relay.test.mjs` | Offline Apps Script/HTTP fixtures using the actual intake validator and brief formatter |

MailApp can send email and read its remaining send quota. It cannot read the Gmail inbox. Its `sendEmail` method returns no message ID. The deployed owner must authorize the send-mail scope; the fixed recipient is `aaron.signalfeed@gmail.com`. No Gmail-read, Drive, Sheets, external-request, or broad Gmail scope is included. [MailApp reference](https://developers.google.com/apps-script/reference/mail/mail-app), [explicit OAuth scopes](https://developers.google.com/apps-script/concepts/scopes).

## Browser deployment and authorization

1. Open the private **SignalFeed Intake Mailer** project in the intended business Google account. Replace the default `Code.gs` with this file. Make `appsscript.json` visible in Project Settings and replace it with the supplied manifest. Save both files.
2. Select `authorizeMailer` in the editor's function dropdown and click **Run**. It calls only `MailApp.getRemainingDailyQuota()` and logs the fixed recipient, required scope, and remaining quota. It sends nothing and does not read Script Properties or the inbox.
3. At the actual OAuth permission screen, obtain the account owner's approval for this new action-time grant. Review that the requested capability is sending mail as the account. Existing sign-in permission is not a substitute for this grant. If another capability is requested or the account blocks authorization, stop and resolve that specific issue; do not widen the manifest.
4. Once authorized, the execution log should show a numeric `quota_remaining`. This establishes permission and quota lookup only. It is not an email-delivery test.
5. In **Project Settings → Script Properties**, have the authorized operator configure the names below using the same private HMAC key that will be stored as a Worker secret. No key is provided, generated, embedded in a URL, or checked into this repository. Leave sending disabled during preparation.
6. Use **Deploy → New deployment → Web app**, **Execute as: Me**, **Who has access: Anyone**. The owner identity is intentional: the Worker authenticates with HMAC, and customers do not authorize the script. Use the deployed `/exec` URL, not the editor-only `/dev` URL. If the account does not allow anonymous web apps, this design is blocked under that account policy; do not substitute customer sign-in.
7. Configure the optional Worker transport explicitly, then enable the script only for the agreed live verification. First verify a clearly labelled synthetic submission through the first-party intake, the durable D1 record, the signed relay receipt, and the complete owner email. Retry its same UUID and content and verify there is only one notification. Confirm the live automatic outbox path as well as the immediate path before publication.
8. For code revisions use **Deploy → Manage deployments → Edit → New version** on the same project/deployment. Retain its Script Properties. Recreating the project or deleting the dedupe registry removes the protection against resending old request IDs.

Google documents owner execution, deployment, and the editor-only `/dev` endpoint in [Web apps](https://developers.google.com/apps-script/guides/web). The supplied manifest corresponds to `USER_DEPLOYING` / `ANYONE_ANONYMOUS` in [Web app manifest configuration](https://developers.google.com/apps-script/manifest/web-app-api-executable).

| Location | Name | Meaning |
| --- | --- | --- |
| Script Properties | `INTAKE_MAILER_HMAC_KEY` | Shared private key: 43–128 base64url characters; operator should supply at least 32 bytes of random entropy. Both sides use the exact stored text as the UTF-8 HMAC key, without base64-decoding it. |
| Script Properties | `INTAKE_MAILER_ENABLED` | Exact value `true` enables sending; absent/any other value disables it. |
| Worker secret | `MAILAPP_RELAY_HMAC_KEY` | Same private value, never included in browser code, URL parameters, logs, or responses. |
| Worker configuration | `MAILAPP_RELAY_URL` | Exact deployed `https://script.google.com/macros/s/DEPLOYMENT_ID/exec` URL. |
| Worker configuration | `PROJECT_NOTIFICATION_TRANSPORT` | Explicit `mailapp` selection when the separately reviewed core integration is enabled. This directory itself does not change the active transport. |

The project owner and anyone granted editor access can access Script Properties. Restrict editor access accordingly. Script Properties are shared within the project and are not shared between different scripts. [Properties service](https://developers.google.com/apps-script/guides/properties).

## Worker contract

The reviewed core imports this adapter but leaves it inactive unless `PROJECT_NOTIFICATION_TRANSPORT` explicitly selects `mailapp`. Merely setting the URL or key does not change the default FormSubmit transport. The adapter receives one already-durable D1 record:

```js
{
  request_id,                  // canonical lower-case UUIDv4
  received_at,                 // original D1 ISO UTC timestamp, never regenerated
  payload: JSON.parse(payload_json),
  brief_text,                  // original complete D1 brief
  payload_sha256               // optional original hash; checked if provided
}
```

It exports `makeRelayEnvelope(record, secret, timestamp)`, `verifyRelayReceipt(receipt, envelope, secret)`, and `sendRelayNotification({endpoint, secret, record, signal, fetchImpl, now})`. The last two optional injection parameters support offline testing. No adapter function changes D1. The core Worker must apply its outbox lease, deadline, acceptance, cooldown, and held-review behavior separately.

The request body has exactly these fields, in the signing order shown:

```js
{
  version: 1,
  timestamp,                   // integer Unix milliseconds, fresh for each retry
  request_id,
  received_at,
  content_sha256,              // SHA-256 of UTF-8 JSON.stringify(canonical payload)
  brief_sha256,                // SHA-256 of the exact UTF-8 brief
  payload,
  brief,
  signature                   // lower-case hexadecimal HMAC-SHA256
}
```

The HMAC input is `SignalFeed intake mailer v1\n` followed by `JSON.stringify` of the eight fields preceding `signature`. Canonical payload field order is `service`, `email`, `message`, `public_link`, `timing`, `budget`, `materials`, `requirements`, `organization`, `basket`, `outputs`, `reference`, `entry`; omitted optional fields stay omitted. Values must already match the intake's trim/LF normalization. The relay rebuilds the entire brief with the same labels and order as `formatProjectBrief`, verifies exact equality, and verifies both hashes. Payload and brief mutation therefore cannot be hidden by merely recomputing one hash. HMAC uses Google's UTF-8 Utilities implementation. [Utilities reference](https://developers.google.com/apps-script/reference/utilities/utilities).

The signature timestamp may be at most five minutes old or thirty seconds ahead. The original `received_at` may be older because a durable outbox item can need a later retry. The body is limited to 131,072 UTF-8 bytes, the brief to 18,000 UTF-16 code units, and each payload field to its existing backend limit. Tests verify every field at its maximum with three-byte Unicode characters, plus emoji and combining sequences. Malformed Unicode, control characters, noncanonical values, extra fields, and non-v4 references are rejected.

The email has one fixed `to`, fixed sender display name, a fixed-prefix subject containing only the validated UUID, and the exact complete brief as a plain-text body. Callers cannot supply recipients, CC/BCC, subject text, HTML, attachments, or arbitrary headers. A conservative single-address ASCII validator controls `replyTo`; addresses with unsupported header syntax remain fully preserved in the brief but are not used as headers.

### Responses and redirects

Apps Script ContentService returns its content through a one-time URL on `script.googleusercontent.com`. The adapter manually follows only one 302/303 to that exact HTTPS host at `/macros/echo`, using GET and no original body or credential headers. Login pages, other locations, nested redirects, non-JSON responses, and oversized responses are not accepted. [ContentService redirect behavior](https://developers.google.com/apps-script/guides/content).

A positive JSON receipt is accepted only if its HMAC verifies and it binds the same UUID and both hashes:

```js
{
  version: 1, ok: true, accepted: true, retryable: false,
  request_id, content_sha256, brief_sha256,
  accepted_at, duplicate,
  receipt_signature
}
```

Its HMAC input uses `SignalFeed intake mailer receipt v1\n` and the preceding nine fields in that order. `accepted` means MailApp returned successfully and a `sent` registry entry was saved and read back. It does not assert inbox placement. HTTP 200 by itself is never acceptance. Exception text, customer data, and credentials are excluded from negative responses.

| Result | Meaning and core Worker action |
| --- | --- |
| `ok:true, accepted:true` with verified signature | Mark that exact D1 notification accepted. `duplicate:true` is recovery of an existing sent receipt. |
| `quota_exhausted`, `quota_unavailable`, `busy`, `timestamp_out_of_window`, pre-send storage/transport errors | Keep unaccepted and retry the same UUID/content after the bounded delay. Generate a fresh signature timestamp. |
| `relay_http_429`, `relay_http_503` | Keep unaccepted; apply the selected provider's bounded `Retry-After` delay, 1–86,400 seconds. Invalid/missing header falls back to 60 seconds. |
| `delivery_uncertain`, registry conflict/corruption/full, or another nonretryable/review result | Keep the original submission durable and hold notification for operator review. Never mark accepted or automatically send it again. |

Do not automatically switch notification providers after a timeout: the former provider may already have accepted a request. This relay's registry cannot dedupe an email sent by a different provider. Any controlled migration of old pending notifications needs that uncertainty assessed separately.

## Dedupe and uncertain sends

`LockService.getScriptLock()` protects the complete registry/read/send/write sequence. If another execution holds it, the relay returns retryable `busy`. A new delivery first persists and reads back a `sending` reservation. Only then does it call MailApp. After MailApp returns, it persists and reads back `sent` before returning a signed acceptance. Same UUID plus different payload or brief hash is always a conflict. [Script locks](https://developers.google.com/apps-script/reference/lock/lock-service).

There is no atomic transaction spanning MailApp and Script Properties. A process can stop after the email has been sent but before `sent` is durable. A MailApp exception likewise cannot prove whether a side effect occurred. Those cases retain `sending` or `uncertain`, return no accepted receipt, and block automatic resends. This deliberately avoids promising exactly-once email delivery. A write that committed before its response failed can still recover a `sent` receipt on the next same-ID request.

For a held record, review the D1 brief/reference, Apps Script execution, and the owner mailbox. Search by the exact fixed subject/reference and compare the complete brief. If there is positive evidence that the message was received, an authorized operator can reconcile that exact record to `sent`, preserving both hashes and using a valid UTC `at`, then let the same-ID request retrieve its signed receipt. If no message is found, absence alone does not prove that a delayed send cannot arrive. Do not delete or reset the reservation automatically; resolve any deliberate resend as an explicit operator decision. The code contains no public endpoint for this reconciliation and cannot read the mailbox.

Records store only version, both hashes, state, and timestamp under `sf_mail_v1:<uuid>`. They do not store the brief or reply email. They have no automatic TTL, eviction, or cleanup. The relay stops new sends at 1,500 records or 400,000 estimated UTF-8 property bytes, whichever comes first, while existing sent records still dedupe. Monitor `checkConfiguration()` for nonsecret registry/quota counts. Do not clear records to regain space; migrate retention deliberately before reaching this bounded fallback capacity.

Google currently lists 100 MailApp recipients/day for consumer Gmail and 1,500/day for Workspace, with per-user quotas resetting 24 hours after the first request. It lists 500 KB total Script Properties storage, 9 KB per value, and a six-minute execution limit. Limits may change. The owner-only quota check prevents a known exhausted quota from reserving a request; if a send call itself throws after that check, it is conservatively held as uncertain. [Current Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas).

## Offline verification

Run from the repository root:

```bash
node --test ops/intake-mailer/relay.test.mjs
```

The prepared source passed **134 tests, zero failures or skips** on 2026-12-13. These use a public fixture key, Node crypto as the independent primitive, mocked Apps Script services, and explicit fake HTTP. No live account, credential, inbox, deployment, checkout, or sending service is contacted.

Coverage includes known SHA/HMAC vectors; all 22 catalogue titles; complete Unicode and all field limits; optional and URL-only submissions; strict schema and UUIDv4; signed mutation and truncation rejection; timing bounds; recipient/header restriction; one-sender locking; cold-context dedupe and conflict; quota exhaustion; storage failures before and after commits; MailApp ambiguity; finite registry capacity; allowed redirects; invalid/forged receipts; accepted-response loss; and 429/503 cooldown propagation.

The tests establish protocol and recovery behavior under mocks. The live Apps Script deployment, real OAuth grant, actual MailApp acceptance, full inbox delivery, and scheduled Worker integration still need observed verification before the fallback can be declared operational.

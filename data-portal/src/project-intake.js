import { sendRelayNotification } from '../../ops/intake-mailer/worker-relay.mjs';

const INTAKE_ORIGINS = new Set(['https://signalfeed.dev', 'https://www.signalfeed.dev']);
const NOTIFY_URL = 'https://formsubmit.co/ajax/1454ef10ae5c317041bde90277e8f747';
const MAX_BODY_BYTES = 65536;
// Native forms percent-encode UTF-8 bytes, so the same bounded text can take
// three times as many transport bytes as a JSON request.
const MAX_NATIVE_BODY_BYTES = 196608;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT = 10;
const NOTIFICATION_TIMEOUT_MS = 20000;
const NOTIFICATION_LEASE_MS = 60000;
const MAX_PROVIDER_RETRY_MS = 24 * 60 * 60 * 1000;
const FIELD_LIMITS = Object.freeze({
  service: 160, email: 254, message: 4000, public_link: 1000,
  timing: 140, budget: 100, materials: 1000, requirements: 1000,
  organization: 120, basket: 4000, outputs: 1000, reference: 500, entry: 200
});
const MULTILINE_FIELDS = new Set(['message', 'materials', 'requirements', 'basket', 'outputs']);
const BRIEF_LABELS = Object.freeze({
  service: 'Project', basket: 'Requested items (USD)', reference: 'Example reference',
  message: 'Goal', outputs: 'Ideas to explore', public_link: 'Public link',
  timing: 'Timing', budget: 'Budget', materials: 'Starting materials and volume',
  requirements: 'Success criteria and requirements', organization: 'Organization',
  email: 'Reply email', entry: 'Entry point'
});

function intakeOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (INTAKE_ORIGINS.has(origin)) return origin;
  // Preview access is an explicit staging-only setting. Production stays on
  // the two public SignalFeed origins even if a preview variable is miscopied.
  if (env.ENVIRONMENT !== 'staging' || !env.PROJECT_INTAKE_ALLOWED_ORIGIN ||
      origin !== env.PROJECT_INTAKE_ALLOWED_ORIGIN) return null;
  try {
    const allowed = new URL(env.PROJECT_INTAKE_ALLOWED_ORIGIN);
    return ['http:', 'https:'].includes(allowed.protocol) && allowed.origin === env.PROJECT_INTAKE_ALLOWED_ORIGIN ? origin : null;
  } catch { return null; }
}

function response(body, status, origin, extra = {}) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'private, no-store, max-age=0',
    vary: 'Origin',
    ...extra
  };
  if (origin) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-methods'] = 'POST, OPTIONS';
    headers['access-control-allow-headers'] = 'content-type';
    headers['access-control-expose-headers'] = 'retry-after';
    headers['access-control-max-age'] = '600';
  }
  return new Response(body === null ? null : JSON.stringify(body), {status, headers});
}

async function sha256(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readText(request, maxBytes = MAX_BODY_BYTES) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Invalid JSON');
  const chunks = [];
  let length = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      throw new RangeError('Request too large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8', {fatal:true, ignoreBOM:false}).decode(bytes);
}

function wellFormedText(value) {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(++index);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (code >= 0xdc00 && code <= 0xdfff) return false;
  }
  return true;
}

export function validateProjectRequest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {error:'Send a project request as a JSON object.'};
  if (typeof input.request_id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.request_id)) {
    return {error:'A valid request reference is required.', field:'request_id'};
  }
  for (const key of Object.keys(input)) {
    if (key !== 'request_id' && key !== 'website' && !Object.hasOwn(FIELD_LIMITS, key)) {
      return {error:'The request contains an unsupported field.'};
    }
  }
  if (input.website !== undefined && input.website !== '') return {error:'The request could not be accepted.'};
  const payload = {};
  for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
    if (input[field] === undefined) continue;
    if (typeof input[field] !== 'string') {
      return {error:`Check the ${field.replaceAll('_', ' ')} field.`, field};
    }
    // HTML form serialization converts line breaks to CRLF. Canonical LF
    // keeps native and JSON retries identical and counts the displayed text.
    const normalized = input[field].replace(/\r\n?/g, '\n');
    if (normalized.length > limit || !wellFormedText(normalized)) {
      return {error:`Check the ${field.replaceAll('_', ' ')} field.`, field};
    }
    const value = normalized.trim();
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) ||
        (!MULTILINE_FIELDS.has(field) && /[\r\n]/.test(value))) {
      return {error:`Check the ${field.replaceAll('_', ' ')} field.`, field};
    }
    if (value) payload[field] = value;
  }
  if (!payload.service) return {error:'Choose a service or describe an open project.', field:'service'};
  if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    return {error:'Enter a valid reply email address.', field:'email'};
  }
  if (payload.public_link) {
    try {
      const link = new URL(payload.public_link);
      if (!/^https?:\/\//i.test(payload.public_link) || !['https:', 'http:'].includes(link.protocol) ||
          !link.hostname || link.username || link.password) throw new Error('Invalid link');
    } catch {
      return {error:'Enter a public http or https link without sign-in details.', field:'public_link'};
    }
  }
  // Public-PDF and website-estimate requests may contain only their required link.
  if (!payload.message && !payload.public_link) {
    return {error:'Describe the result you need or include the public document or website link.', field:'message'};
  }
  return {request_id:input.request_id.toLowerCase(), payload};
}

export function formatProjectBrief(requestId, receivedAt, payload) {
  const sections = Object.entries(BRIEF_LABELS).filter(([field]) => payload[field])
    .map(([field, label]) => `${label}\n${payload[field]}`);
  return ['SignalFeed.dev — Project request', `Request reference\n${requestId}`,
    `Received (UTC)\n${receivedAt}`, ...sections].join('\n\n');
}

async function findRequest(env, requestId) {
  return env.DB.prepare(`/* project-intake:get */
    SELECT request_id, payload_sha256, payload_json, brief_text, received_at,
      notification_status FROM project_requests WHERE request_id = ?`)
    .bind(requestId).first();
}

function receipt(row, status, origin) {
  return response({ok:true, status:'received', request_id:row.request_id,
    received_at:row.received_at, content_sha256:row.payload_sha256, brief:row.brief_text,
    notification_status:row.notification_status === 'accepted' ? 'accepted' : 'pending'}, status, origin);
}

async function rateAllowed(request, env, payload, now) {
  const windowStart = Math.floor(now / RATE_WINDOW_MS) * RATE_WINDOW_MS;
  const clientIp = request.headers.get('CF-Connecting-IP');
  const identity = clientIp ? `ip:${clientIp}` : `email:${payload.email.toLowerCase()}`;
  const rateKey = await sha256(`${windowStart}|${identity}`);
  const counter = await env.DB.prepare(`/* project-intake:rate */
    INSERT INTO project_request_rate_limits (rate_key, request_count, expires_at)
    VALUES (?, 1, ?) ON CONFLICT(rate_key)
    DO UPDATE SET request_count = request_count + 1 RETURNING request_count`)
    .bind(rateKey, windowStart + RATE_WINDOW_MS).first();
  if (!counter || !Number.isInteger(counter.request_count)) throw new Error('Rate counter unavailable');
  return {allowed:counter.request_count <= RATE_LIMIT,
    retryAfter:Math.max(1, Math.ceil((windowStart + RATE_WINDOW_MS - now) / 1000))};
}

function queueNotification(env, requestId, context) {
  // Production Workers provide waitUntil. Without it, the persisted outbox is
  // still safe and the scheduled handler can deliver it later.
  if (typeof context?.waitUntil !== 'function') return;
  context.waitUntil(deliverProjectNotification(env, requestId).catch(() => false));
}

export async function handleProjectRequest(request, env, context) {
  const origin = intakeOrigin(request,env);
  if (!origin) return response({ok:false, error:'Origin not allowed.'}, 403, null);
  if (request.method === 'OPTIONS') return response(null, 204, origin);
  if (request.method !== 'POST') return response({ok:false, error:'Use POST for a project request.'}, 405, origin, {allow:'POST, OPTIONS'});
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return response({ok:false, error:'Send the request as JSON.'}, 415, origin);
  }
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY_BYTES) {
    return response({ok:false, error:'The request is too large.'}, 413, origin);
  }
  let input;
  try { input = JSON.parse(await readText(request)); }
  catch (error) {
    return response({ok:false, error:error instanceof RangeError ? 'The request is too large.' : 'The request could not be read.'},
      error instanceof RangeError ? 413 : 400, origin);
  }
  return acceptProjectInput(request, env, context, input, origin);
}

async function acceptProjectInput(request, env, context, input, origin, nativeFingerprint = null) {
  const validated = validateProjectRequest(input);
  if (validated.error) return response({ok:false, ...validated}, 400, origin);
  const {payload} = validated;
  let requestId = validated.request_id;
  const payloadJson = JSON.stringify(payload);
  const payloadHash = await sha256(payloadJson);
  try {
    let stored = await findRequest(env, requestId);
    if (stored) {
      if (stored.payload_sha256 !== payloadHash) return response({ok:false,
        error:'This request reference is already attached to different details. Send the changed request with a new reference.',
        code:'request_id_conflict'}, 409, origin);
      queueNotification(env, requestId, context);
      return receipt(stored, 200, origin);
    }
    const now = Date.now();
    const rate = await rateAllowed(request, env, payload, now);
    if (!rate.allowed) return response({ok:false,
      error:'Too many new requests. Please wait before trying again. A retry of an existing request can still be checked.'},
      429, origin, {'retry-after':String(rate.retryAfter)});
    if (nativeFingerprint) {
      const nativeId = await env.DB.prepare(`/* project-intake:native-id */
        INSERT INTO project_native_request_ids (fingerprint, request_id, expires_at) VALUES (?, ?, ?)
        ON CONFLICT(fingerprint) DO UPDATE SET
          request_id = CASE WHEN expires_at <= ? THEN excluded.request_id ELSE request_id END,
          expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END
        RETURNING request_id`).bind(nativeFingerprint,requestId,now + 30 * 60 * 1000,now,now).first();
      if (!nativeId?.request_id) throw new Error('Native reference unavailable');
      requestId = nativeId.request_id;
      stored = await findRequest(env,requestId);
      if (stored) {
        if (stored.payload_sha256 !== payloadHash) throw new Error('Native reference conflict');
        queueNotification(env,requestId,context);
        return receipt(stored,200,origin);
      }
    }
    const receivedAt = new Date(now).toISOString();
    const brief = formatProjectBrief(requestId, receivedAt, payload);
    const result = await env.DB.prepare(`/* project-intake:insert */
      INSERT OR IGNORE INTO project_requests
        (request_id, payload_sha256, payload_json, brief_text, received_at, notification_next_attempt_at)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(requestId, payloadHash, payloadJson, brief, receivedAt, now).run();
    if (result?.success === false) throw new Error('Write failed');
    stored = await findRequest(env, requestId);
    if (!stored) throw new Error('Receipt unavailable');
    if (stored.payload_sha256 !== payloadHash) return response({ok:false,
      error:'This request reference is already attached to different details. Send the changed request with a new reference.',
      code:'request_id_conflict'}, 409, origin);
    queueNotification(env, requestId, context);
    return receipt(stored, Number(result?.meta?.changes) === 1 ? 201 : 200, origin);
  } catch {
    return response({ok:false, error:'We could not confirm that your request was saved. Keep your details and retry with the same request reference.',
      code:'storage_unavailable'}, 503, origin, {'retry-after':'10'});
  }
}

const NATIVE_SERVICES = Object.freeze({
  other:'Custom project or question', dashboard:'Excel sales dashboard ($75)', pricing:'Pricing analysis ($95)',
  research:'Market research brief ($125)', infographic:'Data infographic ($65)', pdf:'PDF accessibility',
  sizing:'PDF backlog estimate ($149)', pdfinventory:'PDF inventory and priority plan ($1,495)',
  sizingdetails:'PDF estimate order details ($149)', pdfinventorydetails:'PDF inventory order details ($1,495)',
  snapshot:'Free PDF backlog snapshot', partner:'Partner pilot or batch quote', report:'Free PDF/UA-1 report',
  preflight:'PDF pre-flight question', jobs:'Job postings spreadsheet', deck:'PowerPoint slide deck',
  variance:'Budget vs. actuals', mix:'Sales mix analysis', scenario:'Break-even analysis',
  competitors:'Competitor comparison', reporting:'Monthly Excel reporting', inventory:'Inventory reorder report',
  excel:'Excel automation feasibility', invoices:'Invoice reconciliation', prices:'Price list comparison',
  benchmark:'Benchmarking brief ($149)', permit:'Permit-fee comparison ($79)'
});

function htmlReceipt(result, status, origin, retryAfter) {
  const escape = value => String(value).replace(/[&<>"']/g, character =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[character]);
  const accepted = result.ok === true;
  const heading = accepted ? 'Your request is received.' : 'Your request needs another try.';
  const content = accepted
    ? `<p>We saved your complete request. We’ll reply by email within two business days. No payment was taken.</p>
      <p class="reference">Request reference<br><strong>${escape(result.request_id)}</strong></p>
      <h2>Your receipt</h2><pre>${escape(result.brief)}</pre>
      <p>You can keep this page as your receipt. To change your request, use your browser’s Back button and send the updated details.</p>`
    : `<p role="alert">${escape(result.error || 'We could not confirm your request.')}</p>
      <p>Use your browser’s Back button to return to your answers, then try again. Keep the same request reference when retrying.</p>`;
  const headers = {
    'content-type':'text/html; charset=utf-8', 'cache-control':'private, no-store, max-age=0',
    'x-robots-tag':'noindex, nofollow, noarchive', 'referrer-policy':'no-referrer',
    'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
    vary:'Origin'
  };
  if (origin) headers['access-control-allow-origin'] = origin;
  if (retryAfter) headers['retry-after'] = retryAfter;
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow">
    <title>${heading} | SignalFeed.dev</title><style>
    *{box-sizing:border-box}body{margin:0;background:#f4f1e6;color:#0a1b2a;font:17px/1.6 system-ui,sans-serif}
    main{max-width:780px;margin:0 auto;padding:32px 24px 64px}a{color:#06594e;text-underline-offset:4px}
    .brand{display:inline-block;color:#0a1b2a;font-weight:750;text-decoration:none;margin-bottom:32px;font-size:24px}
    h1{font-size:clamp(30px,6vw,48px);line-height:1.12;margin:16px 0 24px}h2{font-size:22px;margin-top:32px}
    .reference{background:#e5efe9;border-left:4px solid #076861;padding:16px;overflow-wrap:anywhere}
    pre{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;background:white;padding:20px;border-radius:12px;font:15px/1.6 system-ui,sans-serif}
    nav{display:flex;gap:24px;flex-wrap:wrap;margin-top:32px}a:focus-visible{outline:3px solid #1257a0;outline-offset:4px}
    </style></head><body><main><a class="brand" href="https://signalfeed.dev/">SignalFeed.dev</a>
    <h1>${heading}</h1>${content}<nav aria-label="Next steps"><a href="https://signalfeed.dev/">Back to SignalFeed</a>
    <a href="https://signalfeed.dev/request.html">Start a new request</a><a href="https://signalfeed.dev/privacy.html">Privacy</a></nav>
    </main></body></html>`, {status, headers});
}

export async function handleProjectRequestForm(request, env, context) {
  const origin = intakeOrigin(request,env);
  if (!origin) return htmlReceipt({error:'Please send your request from SignalFeed.dev.'},403,null);
  if (request.method !== 'POST') return htmlReceipt({error:'Open the project form on SignalFeed.dev to send a request.'},405,origin);
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return htmlReceipt({error:'The form could not be read. Please return to the SignalFeed project form.'},415,origin);
  }
  let form;
  try { form = new URLSearchParams(await readText(request,MAX_NATIVE_BODY_BYTES)); }
  catch (error) { return htmlReceipt({error:error instanceof RangeError ? 'The request is too large.' : 'The form could not be read.'},
    error instanceof RangeError ? 413 : 400,origin); }
  const input = {};
  const aliases = {source:'public_link',deadline:'timing'};
  for (const name of new Set(form.keys())) {
    const target = aliases[name] || name;
    if (target === 'output') continue;
    if ((target !== 'request_id' && target !== 'website' && !Object.hasOwn(FIELD_LIMITS,target)) ||
        form.getAll(name).length !== 1 || Object.hasOwn(input,target)) {
      return htmlReceipt({error:'The form contains an unsupported or repeated field.'},400,origin);
    }
    input[target] = form.get(name);
  }
  if (form.has('output')) {
    if (Object.hasOwn(input,'outputs')) return htmlReceipt({error:'The requested outputs were supplied twice.'},400,origin);
    input.outputs = form.getAll('output').join(', ');
  }
  if (Object.hasOwn(NATIVE_SERVICES,input.service)) input.service = NATIVE_SERVICES[input.service];
  let fingerprint = null;
  if (!input.request_id) {
    input.request_id = crypto.randomUUID();
    const validated = validateProjectRequest(input);
    if (validated.error) return htmlReceipt(validated,400,origin);
    fingerprint = await sha256(JSON.stringify(validated.payload));
    try {
      const prior = await env.DB.prepare(`/* project-intake:native-get */
        SELECT request_id FROM project_native_request_ids WHERE fingerprint = ? AND expires_at > ?`)
        .bind(fingerprint,Date.now()).first();
      if (prior) input.request_id = prior.request_id;
    } catch {
      return htmlReceipt({error:'We could not confirm that your request was saved. Use Back and try again with the same details.'},503,origin,'10');
    }
  }
  const result = await acceptProjectInput(request,env,context,input,origin,fingerprint);
  return htmlReceipt(await result.json(),result.status,origin,result.headers.get('retry-after'));
}

function transportDiagnostic(error, elapsed, privateValues) {
  const name = typeof error?.name === 'string' && /^[A-Za-z]{1,32}$/.test(error.name) ? error.name : 'Error';
  let detail = typeof error?.message === 'string' ? error.message : '';
  // Never copy request fields, provider URLs, credentials or stack traces into
  // diagnostics. This bounded detail stays in private D1, never in a receipt.
  for (const value of privateValues) {
    if (typeof value === 'string' && value.length >= 3) detail = detail.replaceAll(value, '[request data]');
  }
  detail = detail
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>]+/gi, '[url]')
    .replace(/\bwww\.[^\s"'<>]+/gi, '[url]')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]')
    .replace(/\b(?:bearer|basic)\s+[^\s,;]+/gi, '[credential]')
    .replace(/\b(?:authorization|cookie|api[-_ ]?key|token|secret|password)\s*[:=]\s*[^\s,;]+/gi, '[credential]')
    .replace(/\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]+\b/g, '[credential]')
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, '[identifier]')
    .replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0,160);
  const category = ['AbortError','TimeoutError'].includes(name) ||
    /\b(?:timed out|ETIMEDOUT|operation (?:was|has been) aborted|request aborted)\b/i.test(detail) ? 'timeout' : 'network';
  return `${category}:${name}:${detail || 'No detail'}:elapsed_ms=${Math.max(0,Math.min(999999,Math.round(elapsed)))}`;
}

function retryAfterDelay(value, now) {
  if (typeof value !== 'string' || value.length > 128) return null;
  const text = value.trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Math.min(Number(text) * 1000,MAX_PROVIDER_RETRY_MS);
  const date = Date.parse(text);
  return Number.isFinite(date) ? Math.max(0,Math.min(date-now,MAX_PROVIDER_RETRY_MS)) : null;
}

async function providerCooldownUntil(env, now) {
  // A throttle/service delay applies to this shared provider endpoint, not
  // just one customer's brief. Existing outbox rows carry that pause so a
  // newly accepted request cannot immediately bypass it; no extra table.
  const transport = notificationTransport(env);
  if (transport === 'invalid') return 0;
  const reason = transport === 'mailapp'
    ? "notification_last_error GLOB 'mailapp:*:retry_ms=*'"
    : "substr(notification_last_error,1,8) IN ('http_429','http_503')";
  const row = await env.DB.prepare(`/* project-intake:provider-cooldown */
    SELECT COALESCE(MAX(notification_next_attempt_at),0) AS retry_until
    FROM project_requests WHERE notification_status != 'accepted'
      AND notification_next_attempt_at > ?
      AND ${reason}`).bind(now).first();
  return Number(row?.retry_until || 0);
}

function notificationTransport(env) {
  const configured = env.PROJECT_NOTIFICATION_TRANSPORT;
  if (configured === undefined || configured === '' || configured === 'formsubmit') return 'formsubmit';
  return configured === 'mailapp' ? 'mailapp' : 'invalid';
}

export async function deliverProjectNotification(env, requestId) {
  const now = Date.now();
  if (await providerCooldownUntil(env,now) > now) return false;
  const claimed = await env.DB.prepare(`/* project-intake:claim */
    UPDATE project_requests SET notification_status = 'sending',
      notification_attempts = notification_attempts + 1, notification_lease_until = ?
    WHERE request_id = ? AND notification_status != 'accepted'
      AND notification_next_attempt_at <= ? AND notification_lease_until <= ?
      AND COALESCE(notification_last_error,'') NOT LIKE 'relay_review:%'
    RETURNING request_id, payload_sha256, payload_json, brief_text, received_at, notification_attempts`)
    .bind(now + NOTIFICATION_LEASE_MS, requestId, now, now).first();
  if (!claimed) return false;
  let errorCode = 'unconfirmed';
  let accepted = false;
  let acceptedAt, held = false;
  let serverDelay = null;
  let payload, preparingPayload = true, fetchStarted = Date.now();
  try {
    payload = JSON.parse(claimed.payload_json);
    preparingPayload = false;
    fetchStarted = Date.now();
    const transport = notificationTransport(env);
    if (transport === 'invalid') {
      errorCode = 'relay_review:invalid_transport';
      held = true;
    } else if (transport === 'mailapp') {
      // A configured relay is the only transport for this attempt. Never send
      // through FormSubmit after an uncertain relay response or failed config.
      const result = await sendRelayNotification({
        endpoint:env.MAILAPP_RELAY_URL, secret:env.MAILAPP_RELAY_HMAC_KEY,
        record:{request_id:requestId,received_at:claimed.received_at,payload,
          brief_text:claimed.brief_text,payload_sha256:claimed.payload_sha256},
        signal:AbortSignal.timeout(NOTIFICATION_TIMEOUT_MS)
      });
      accepted = result.ok === true && result.accepted === true && result.request_id === requestId &&
        result.content_sha256 === claimed.payload_sha256;
      if (accepted) acceptedAt = result.accepted_at;
      else {
        const code = typeof result.code === 'string' && /^[a-z0-9_]{1,64}$/.test(result.code)
          ? result.code : 'unverified_receipt';
        held = result.retryable === false || result.needs_review === true;
        errorCode = `${held ? 'relay_review' : 'mailapp'}:${code}`;
        if (!held && Number.isInteger(result.retry_after_seconds) && result.retry_after_seconds > 0) {
          serverDelay = Math.min(result.retry_after_seconds*1000,MAX_PROVIDER_RETRY_MS);
        }
      }
    } else {
      const result = await fetch(NOTIFY_URL, {
        // "error" needs a newer Workers compatibility flag. Manual keeps the
        // request on this fixed provider and lets the !ok check reject redirects.
        method:'POST', redirect:'manual',
        headers:{accept:'application/json'}, signal:AbortSignal.timeout(NOTIFICATION_TIMEOUT_MS),
        body:new URLSearchParams({
          _subject:`SignalFeed request ${requestId} — ${payload.service}`,
          _template:'table', _url:'https://signalfeed.dev/request.html',
          source:'project-inquiry', request_id:requestId, received_at:claimed.received_at,
          ...payload, message:claimed.brief_text
        })
      });
      if (!result.ok) {
        errorCode = `http_${result.status}`;
        if ([429,503].includes(result.status)) serverDelay = retryAfterDelay(result.headers.get('Retry-After'),Date.now());
      }
      else {
        let reply;
        try { reply = await result.json(); } catch { errorCode = 'invalid_json'; }
        if (reply) {
          accepted = [true, 'true'].includes(reply.success) &&
            !/activat|confirm your email|captcha/i.test(reply.message || '');
          if (!accepted) errorCode = 'unconfirmed';
        }
      }
    }
  } catch (error) {
    // JSON parser errors can include an excerpt of the stored payload. Keep
    // those opaque; transport exceptions are separately sanitized and bounded.
    errorCode = preparingPayload ? 'payload_invalid' : transportDiagnostic(error,Date.now()-fetchStarted,
      [requestId,claimed.brief_text,env.MAILAPP_RELAY_HMAC_KEY,env.MAILAPP_RELAY_URL,...Object.values(payload || {})]);
  }
  if (accepted) {
    const saved = await env.DB.prepare(`/* project-intake:accepted */
      UPDATE project_requests SET notification_status = 'accepted', notification_lease_until = 0,
        notification_last_error = NULL, notification_accepted_at = ?
      WHERE request_id = ? AND notification_status = 'sending' AND notification_attempts = ?`)
      .bind(acceptedAt || new Date().toISOString(), requestId, claimed.notification_attempts).run();
    if (saved?.success === false) throw new Error('Notification acknowledgement unavailable');
    return true;
  }
  const backoffMs = Math.min(60 * 60 * 1000, 60000 * (2 ** Math.min(claimed.notification_attempts - 1, 6)));
  const retryMs = held ? 0 : Math.max(backoffMs,serverDelay || 0);
  if (['http_429','http_503'].includes(errorCode) || errorCode.startsWith('mailapp:')) errorCode += `:retry_ms=${retryMs}`;
  await env.DB.prepare(`/* project-intake:retry */
    UPDATE project_requests SET notification_status = 'pending', notification_lease_until = 0,
      notification_next_attempt_at = ?, notification_last_error = ?
    WHERE request_id = ? AND notification_status = 'sending' AND notification_attempts = ?`)
    .bind(Date.now() + retryMs, errorCode, requestId, claimed.notification_attempts).run();
  return false;
}

export async function retryProjectNotifications(env) {
  const now = Date.now();
  const due = await env.DB.prepare(`/* project-intake:due */
    SELECT request_id FROM project_requests WHERE notification_status != 'accepted'
      AND notification_next_attempt_at <= ? AND notification_lease_until <= ?
      AND COALESCE(notification_last_error,'') NOT LIKE 'relay_review:%'
    ORDER BY notification_next_attempt_at, received_at LIMIT 10`).bind(now, now).all();
  const ids = (due.results || []).map(row => row.request_id);
  // Keep cron delivery serial. Stop this batch as soon as the provider asks
  // for a pause instead of sending other customers' notifications into it.
  let attempted = 0;
  for (const id of ids) {
    if (await providerCooldownUntil(env,Date.now()) > Date.now()) break;
    attempted++;
    try { await deliverProjectNotification(env,id); } catch { /* An expired lease is recoverable on the next run. */ }
  }
  await env.DB.prepare('/* project-intake:clean-rate */ DELETE FROM project_request_rate_limits WHERE expires_at < ?')
    .bind(now).run();
  await env.DB.prepare('/* project-intake:clean-native */ DELETE FROM project_native_request_ids WHERE expires_at < ?')
    .bind(now).run();
  return {attempted};
}

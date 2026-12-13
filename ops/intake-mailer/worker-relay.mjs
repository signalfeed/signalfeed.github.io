// Optional Worker adapter, inactive unless the core explicitly selects mailapp.
// Importing it performs no network requests. All credentials are caller-supplied.
const FIELDS = ['service', 'email', 'message', 'public_link', 'timing', 'budget', 'materials',
  'requirements', 'organization', 'basket', 'outputs', 'reference', 'entry'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH = /^[0-9a-f]{64}$/;
const KEY = /^[A-Za-z0-9_-]{43,128}$/;
const encoder = new TextEncoder();

const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
async function hmac(text, secret) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}
function sameHex(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || !HASH.test(left) || !HASH.test(right)) return false;
  let difference = 0;
  for (let index = 0; index < 64; index++) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

export async function makeRelayEnvelope(record, secret, timestamp = Date.now()) {
  if (!KEY.test(secret || '') || !UUID.test(record?.request_id || '') ||
      !Number.isSafeInteger(timestamp) || typeof record?.received_at !== 'string' ||
      typeof record?.brief_text !== 'string' || !record?.payload || typeof record.payload !== 'object' ||
      Array.isArray(record.payload) || Object.keys(record.payload).some(key => !FIELDS.includes(key))) {
    throw new TypeError('Invalid relay configuration or durable record.');
  }
  const payload = {};
  for (const field of FIELDS) if (Object.hasOwn(record.payload, field)) payload[field] = record.payload[field];
  const contentHash = await sha256(JSON.stringify(payload));
  if (record.payload_sha256 !== undefined && !sameHex(record.payload_sha256, contentHash)) {
    throw new TypeError('Durable payload hash mismatch.');
  }
  const envelope = {
    version: 1, timestamp, request_id: record.request_id, received_at: record.received_at,
    content_sha256: contentHash, brief_sha256: await sha256(record.brief_text), payload, brief: record.brief_text
  };
  envelope.signature = await hmac('SignalFeed intake mailer v1\n' + JSON.stringify(envelope), secret);
  return envelope;
}

export async function verifyRelayReceipt(receipt, envelope, secret) {
  const keys = ['version', 'ok', 'accepted', 'retryable', 'request_id', 'content_sha256', 'brief_sha256',
    'accepted_at', 'duplicate', 'receipt_signature'];
  if (!KEY.test(secret || '') || !receipt || typeof receipt !== 'object' || Array.isArray(receipt) ||
      Object.keys(receipt).length !== keys.length || !keys.every(key => Object.hasOwn(receipt, key)) ||
      receipt.version !== 1 || receipt.ok !== true || receipt.accepted !== true || receipt.retryable !== false ||
      receipt.request_id !== envelope.request_id || receipt.content_sha256 !== envelope.content_sha256 ||
      receipt.brief_sha256 !== envelope.brief_sha256 || typeof receipt.duplicate !== 'boolean' ||
      typeof receipt.accepted_at !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(receipt.accepted_at) ||
      !Number.isFinite(Date.parse(receipt.accepted_at)) || new Date(receipt.accepted_at).toISOString() !== receipt.accepted_at) return false;
  const signed = {
    version: 1, ok: true, accepted: true, retryable: false, request_id: receipt.request_id,
    content_sha256: receipt.content_sha256, brief_sha256: receipt.brief_sha256,
    accepted_at: receipt.accepted_at, duplicate: receipt.duplicate
  };
  return sameHex(receipt.receipt_signature, await hmac('SignalFeed intake mailer receipt v1\n' + JSON.stringify(signed), secret));
}

function reject(code, retryable = true, retryAfter = 60, needsReview = false) {
  return {ok:false, accepted:false, retryable, code, retry_after_seconds:retryAfter, needs_review:needsReview};
}

function boundedRetryAfter(value, now) {
  if (typeof value !== 'string' || !value.trim()) return 60;
  const text = value.trim();
  if (/^\d+$/.test(text)) return Math.max(1, Math.min(86400, Number(text)));
  if (!/^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(text)) return 60;
  const parsed = Date.parse(text);
  if (!Number.isFinite(parsed) || new Date(parsed).toUTCString() !== text) return 60;
  return Math.max(1, Math.min(86400, Math.ceil((parsed - now) / 1000)));
}

export async function sendRelayNotification({endpoint, secret, record, signal, fetchImpl = fetch, now = Date.now()}) {
  let url;
  try { url = new URL(endpoint); } catch { return reject('invalid_endpoint', false, 0, true); }
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com' || url.port || url.username ||
      url.password || url.search || url.hash || !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)) {
    return reject('invalid_endpoint', false, 0, true);
  }
  let envelope;
  try { envelope = await makeRelayEnvelope(record, secret, now); }
  catch { return reject('invalid_configuration_or_record', false, 0, true); }
  const body = JSON.stringify(envelope);
  if (encoder.encode(body).length > 131072) return reject('invalid_record_size', false, 0, true);
  let response;
  try {
    response = await fetchImpl(url.href, {method:'POST', redirect:'manual', signal,
      headers:{'content-type':'application/json', accept:'application/json'}, body});
    if ([302, 303].includes(response.status)) {
      const location = new URL(response.headers.get('location') || '', url);
      if (location.protocol !== 'https:' || location.hostname !== 'script.googleusercontent.com' ||
          location.port || location.username || location.password || location.hash || location.pathname !== '/macros/echo') {
        return reject('unexpected_redirect', false, 0, true);
      }
      // ContentService's response redirect is a GET. Never forward the signed
      // body, secret, cookies, or Authorization header to a redirect target.
      response = await fetchImpl(location.href, {method:'GET', redirect:'manual', signal,
        headers:{accept:'application/json'}});
    }
    if ([429,503].includes(response.status)) {
      return reject('relay_http_' + response.status, true, boundedRetryAfter(response.headers.get('retry-after'), now));
    }
    if (response.status !== 200) return reject('relay_http_failure');
    if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) {
      return reject('relay_invalid_response', false, 0, true);
    }
    const reader = response.body?.getReader();
    if (!reader) return reject('relay_invalid_response');
    const chunks = [];
    let length = 0;
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) { await reader.cancel(); return reject('relay_invalid_response', false, 0, true); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const result = JSON.parse(new TextDecoder('utf-8', {fatal:true,ignoreBOM:false}).decode(bytes));
    if (await verifyRelayReceipt(result, envelope, secret)) return result;
    const codes = new Set(['invalid_request', 'not_configured', 'authentication_failed', 'timestamp_out_of_window',
      'content_mismatch', 'busy', 'registry_invalid', 'reference_conflict', 'delivery_uncertain',
      'quota_unavailable', 'quota_exhausted', 'registry_full', 'storage_unavailable', 'service_unavailable']);
    if (result?.version === 1 && result.ok === false && result.accepted === false &&
        typeof result.retryable === 'boolean' && codes.has(result.code) &&
        (!result.retryable || (Number.isInteger(result.retry_after_seconds) && result.retry_after_seconds >= 1 && result.retry_after_seconds <= 86400))) {
      return reject(result.code, result.retryable, result.retry_after_seconds || 0, result.needs_review === true);
    }
    return reject('relay_unverified_receipt', false, 0, true);
  } catch {
    // An interrupted POST can already have sent. Retry the SAME UUID/content;
    // the relay's durable reservation/receipt decides whether it is safe.
    return reject('relay_transport_uncertain');
  }
}

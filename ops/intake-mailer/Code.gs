/* SignalFeed's optional server-to-server mail relay. No browser intake lives here.
 * Deployment/configuration and uncertain-send recovery are documented in README.md.
 * Never paste a key into this file. The only OAuth scope is script.send_mail.
 */
const SF_MAILER = Object.freeze({
  recipient: 'aaron.signalfeed@gmail.com',
  keyProperty: 'INTAKE_MAILER_HMAC_KEY',
  enabledProperty: 'INTAKE_MAILER_ENABLED',
  recordPrefix: 'sf_mail_v1:',
  maxBodyBytes: 131072,
  maxBriefCharacters: 18000,
  maxAgeMs: 300000,
  maxFutureMs: 30000,
  maxRecords: 1500,
  maxStoreBytes: 400000,
  lockWaitMs: 1000
});
const SF_FIELDS = Object.freeze({
  service: 160, email: 254, message: 4000, public_link: 1000,
  timing: 140, budget: 100, materials: 1000, requirements: 1000,
  organization: 120, basket: 4000, outputs: 1000, reference: 500, entry: 200
});
const SF_LABELS = Object.freeze({
  service: 'Project', basket: 'Requested items (USD)', reference: 'Example reference',
  message: 'Goal', outputs: 'Ideas to explore', public_link: 'Public link',
  timing: 'Timing', budget: 'Budget', materials: 'Starting materials and volume',
  requirements: 'Success criteria and requirements', organization: 'Organization',
  email: 'Reply email', entry: 'Entry point'
});
const SF_MULTILINE = ['message', 'materials', 'requirements', 'basket', 'outputs'];
const SF_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SF_HASH = /^[0-9a-f]{64}$/;
const SF_KEY = /^[A-Za-z0-9_-]{43,128}$/;

function doGet() {
  return sfJson_(sfFailure_('post_required', false));
}

function doPost(event) {
  try {
    return sfJson_(sfHandle_(event));
  } catch (_) {
    // Never return an exception, request body, account detail, or key to a caller.
    return sfJson_(sfFailure_('service_unavailable', true, 60));
  }
}

function sfHandle_(event) {
  const data = event && event.postData;
  if (!data || typeof data.contents !== 'string' ||
      !/^application\/json(?:\s*;|$)/i.test(String(data.type || '')) ||
      data.contents.length > SF_MAILER.maxBodyBytes ||
      (Number.isFinite(event.contentLength) && event.contentLength > SF_MAILER.maxBodyBytes) ||
      (Number.isFinite(data.length) && data.length > SF_MAILER.maxBodyBytes) ||
      sfUtf8Length_(data.contents) > SF_MAILER.maxBodyBytes || event.queryString || event.pathInfo) {
    return sfFailure_('invalid_request', false);
  }
  let input;
  try { input = JSON.parse(data.contents); } catch (_) { return sfFailure_('invalid_request', false); }
  const checked = sfValidate_(input, Date.now());
  if (!checked) return sfFailure_('invalid_request', false);

  const properties = PropertiesService.getScriptProperties();
  const secret = properties.getProperty(SF_MAILER.keyProperty);
  if (!SF_KEY.test(secret || '') || properties.getProperty(SF_MAILER.enabledProperty) !== 'true') {
    return sfFailure_('not_configured', true, 3600);
  }
  if (!sfEqualHex_(input.signature, sfHmac_(sfSigningText_(checked), secret))) {
    return sfFailure_('authentication_failed', false);
  }
  const age = Date.now() - checked.timestamp;
  if (age > SF_MAILER.maxAgeMs || age < -SF_MAILER.maxFutureMs) {
    return sfFailure_('timestamp_out_of_window', true, 15);
  }
  if (!sfEqualHex_(checked.content_sha256, sfSha256_(JSON.stringify(checked.payload))) ||
      !sfEqualHex_(checked.brief_sha256, sfSha256_(checked.brief)) ||
      checked.brief !== sfFormatBrief_(checked.request_id, checked.received_at, checked.payload)) {
    return sfFailure_('content_mismatch', false);
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(SF_MAILER.lockWaitMs)) return sfFailure_('busy', true, 15);
  try {
    return sfDeliverLocked_(properties, checked, secret);
  } finally {
    lock.releaseLock();
  }
}

function sfDeliverLocked_(properties, request, secret) {
  const key = SF_MAILER.recordPrefix + request.request_id;
  const existingText = properties.getProperty(key);
  if (existingText !== null) {
    let existing;
    try { existing = JSON.parse(existingText); } catch (_) { return sfFailure_('registry_invalid', false, 0, true); }
    if (!sfValidRecord_(existing)) return sfFailure_('registry_invalid', false, 0, true);
    if (existing.content_sha256 !== request.content_sha256 || existing.brief_sha256 !== request.brief_sha256) {
      return sfFailure_('reference_conflict', false, 0, true);
    }
    if (existing.state === 'sent') return sfAccepted_(request, existing.at, true, secret);
    // A preceding execution released/forfeited the lock without a durable receipt.
    // MailApp may already have sent. Never retry this send automatically.
    sfMarkUncertain_(properties, key, existing);
    return sfFailure_('delivery_uncertain', false, 0, true);
  }

  let quota;
  try { quota = MailApp.getRemainingDailyQuota(); } catch (_) { return sfFailure_('quota_unavailable', true, 300); }
  if (!Number.isInteger(quota) || quota < 0) return sfFailure_('quota_unavailable', true, 300);
  if (quota < 1) return sfFailure_('quota_exhausted', true, 3600);

  const record = {
    version: 1, content_sha256: request.content_sha256, brief_sha256: request.brief_sha256,
    state: 'sending', at: new Date().toISOString()
  };
  const recordText = JSON.stringify(record);
  const snapshot = properties.getProperties();
  const stats = sfRegistryStats_(snapshot);
  if (stats.records >= SF_MAILER.maxRecords ||
      stats.bytes + sfUtf8Length_(key) + sfUtf8Length_(recordText) > SF_MAILER.maxStoreBytes) {
    return sfFailure_('registry_full', false, 0, true);
  }

  try {
    // Persist and read back BEFORE the side effect. No eviction/TTL can reopen an old UUID.
    properties.setProperty(key, recordText);
    if (properties.getProperty(key) !== recordText) return sfFailure_('storage_unavailable', true, 60);
  } catch (_) {
    return sfFailure_('storage_unavailable', true, 60);
  }

  const message = {
    to: SF_MAILER.recipient,
    subject: 'SignalFeed request ' + request.request_id,
    body: request.brief,
    name: 'SignalFeed'
  };
  // The full original email stays in the brief. Unsupported address syntax is
  // never promoted into a mail header or allowed to prevent the owner notification.
  if (sfSafeReplyTo_(request.payload.email)) message.replyTo = request.payload.email;
  try {
    MailApp.sendEmail(message);
  } catch (_) {
    sfMarkUncertain_(properties, key, record);
    return sfFailure_('delivery_uncertain', false, 0, true);
  }

  record.state = 'sent';
  record.at = new Date().toISOString();
  const sentText = JSON.stringify(record);
  try {
    properties.setProperty(key, sentText);
    if (properties.getProperty(key) !== sentText) return sfFailure_('delivery_uncertain', false, 0, true);
  } catch (_) {
    // A write could have committed before its response failed. A later request
    // can recover a durable sent record, but this execution cannot claim success.
    return sfFailure_('delivery_uncertain', false, 0, true);
  }
  return sfAccepted_(request, record.at, false, secret);
}

function sfValidate_(input, now) {
  const keys = ['version', 'timestamp', 'request_id', 'received_at', 'content_sha256', 'brief_sha256', 'payload', 'brief', 'signature'];
  if (!sfExactKeys_(input, keys) || input.version !== 1 || !Number.isSafeInteger(input.timestamp) ||
      input.timestamp < 0 || typeof input.request_id !== 'string' || !SF_UUID.test(input.request_id) ||
      !sfIsoDate_(input.received_at) || Date.parse(input.received_at) > now + SF_MAILER.maxFutureMs ||
      typeof input.content_sha256 !== 'string' || !SF_HASH.test(input.content_sha256) ||
      typeof input.brief_sha256 !== 'string' || !SF_HASH.test(input.brief_sha256) ||
      typeof input.signature !== 'string' || !SF_HASH.test(input.signature) || typeof input.brief !== 'string' ||
      !input.brief || input.brief.length > SF_MAILER.maxBriefCharacters || !sfWellFormed_(input.brief) ||
      !input.payload || typeof input.payload !== 'object' || Array.isArray(input.payload) ||
      Object.keys(input.payload).some(function (key) { return !Object.prototype.hasOwnProperty.call(SF_FIELDS, key); })) return null;
  const payload = {};
  for (const field of Object.keys(SF_FIELDS)) {
    if (!Object.prototype.hasOwnProperty.call(input.payload, field)) continue;
    const value = input.payload[field];
    if (typeof value !== 'string' || !value || value.length > SF_FIELDS[field] ||
        value !== value.trim() || !sfWellFormed_(value) ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\r]/.test(value) ||
        (SF_MULTILINE.indexOf(field) === -1 && /\n/.test(value))) return null;
    payload[field] = value;
  }
  if (!payload.service || !payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
      (!payload.message && !payload.public_link) ||
      (payload.public_link && !/^https?:\/\//i.test(payload.public_link))) return null;
  return {
    version: 1, timestamp: input.timestamp, request_id: input.request_id, received_at: input.received_at,
    content_sha256: input.content_sha256, brief_sha256: input.brief_sha256,
    payload: payload, brief: input.brief
  };
}

function sfFormatBrief_(requestId, receivedAt, payload) {
  const sections = Object.keys(SF_LABELS).filter(function (field) { return payload[field]; })
    .map(function (field) { return SF_LABELS[field] + '\n' + payload[field]; });
  return ['SignalFeed.dev — Project request', 'Request reference\n' + requestId,
    'Received (UTC)\n' + receivedAt].concat(sections).join('\n\n');
}

function sfSigningText_(request) {
  return 'SignalFeed intake mailer v1\n' + JSON.stringify(request);
}

function sfAccepted_(request, acceptedAt, duplicate, secret) {
  const result = {
    version: 1, ok: true, accepted: true, retryable: false,
    request_id: request.request_id, content_sha256: request.content_sha256,
    brief_sha256: request.brief_sha256, accepted_at: acceptedAt, duplicate: duplicate
  };
  result.receipt_signature = sfHmac_('SignalFeed intake mailer receipt v1\n' + JSON.stringify(result), secret);
  return result;
}

function sfFailure_(code, retryable, retryAfter, needsReview) {
  const result = {version: 1, ok: false, accepted: false, retryable: retryable, code: code};
  if (retryable) result.retry_after_seconds = retryAfter || 60;
  if (needsReview) result.needs_review = true;
  return result;
}

function sfJson_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function sfSha256_(text) {
  return sfHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
}

function sfHmac_(text, secret) {
  return sfHex_(Utilities.computeHmacSha256Signature(text, secret, Utilities.Charset.UTF_8));
}

function sfHex_(bytes) {
  return bytes.map(function (byte) { return ((byte + 256) % 256).toString(16).padStart(2, '0'); }).join('');
}

function sfEqualHex_(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || !SF_HASH.test(left) || !SF_HASH.test(right)) return false;
  let difference = 0;
  for (let index = 0; index < 64; index++) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

function sfExactKeys_(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(function (key) {
      return Object.prototype.hasOwnProperty.call(value, key);
    });
}

function sfIsoDate_(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

function sfSafeReplyTo_(value) {
  if (typeof value !== 'string' || value.length > 254 || /[^\x21-\x7e]/.test(value)) return false;
  const parts = value.split('@');
  if (parts.length !== 2 || !parts[0] || parts[0].length > 64 || parts[0][0] === '.' ||
      parts[0].slice(-1) === '.' || parts[0].indexOf('..') !== -1 ||
      !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(parts[0])) return false;
  const labels = parts[1].split('.');
  return labels.length >= 2 && labels.every(function (label) {
    return label.length >= 1 && label.length <= 63 && /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label);
  });
}

function sfWellFormed_(text) {
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(++index);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (code >= 0xdc00 && code <= 0xdfff) return false;
  }
  return true;
}

function sfUtf8Length_(text) {
  let bytes = 0;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    if (code < 0x80) bytes++;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(++index);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return Infinity;
      bytes += 4;
    } else if (code >= 0xdc00 && code <= 0xdfff) return Infinity;
    else bytes += 3;
  }
  return bytes;
}

function sfValidRecord_(record) {
  return sfExactKeys_(record, ['version', 'content_sha256', 'brief_sha256', 'state', 'at']) &&
    record.version === 1 && typeof record.content_sha256 === 'string' && SF_HASH.test(record.content_sha256) &&
    typeof record.brief_sha256 === 'string' && SF_HASH.test(record.brief_sha256) &&
    ['sending', 'sent', 'uncertain'].indexOf(record.state) !== -1 && sfIsoDate_(record.at);
}

function sfMarkUncertain_(properties, key, record) {
  try {
    record.state = 'uncertain';
    properties.setProperty(key, JSON.stringify(record));
  } catch (_) { /* The pre-send reservation still prevents automatic resending. */ }
}

function sfRegistryStats_(properties) {
  let bytes = 0;
  let records = 0;
  for (const key of Object.keys(properties)) {
    bytes += sfUtf8Length_(key) + sfUtf8Length_(properties[key]);
    if (key.indexOf(SF_MAILER.recordPrefix) === 0) records++;
  }
  return {bytes: bytes, records: records};
}

// Owner/editor-only readiness check. Calling this requests send_mail permission
// through the quota method, but DOES NOT send an email or expose configuration values.
function checkConfiguration() {
  const properties = PropertiesService.getScriptProperties().getProperties();
  const stats = sfRegistryStats_(properties);
  let remaining = null;
  try { remaining = MailApp.getRemainingDailyQuota(); } catch (_) { /* Authorization/quota unavailable. */ }
  const result = {
    key_configured: SF_KEY.test(properties[SF_MAILER.keyProperty] || ''),
    enabled: properties[SF_MAILER.enabledProperty] === 'true',
    quota_remaining: remaining, registry_records: stats.records, registry_bytes: stats.bytes
  };
  console.log(JSON.stringify(result));
  return result;
}

// Explicit editor entry point for the owner's OAuth grant. This only reads the
// send quota; it neither sends mail nor reads Script Properties or an inbox.
function authorizeMailer() {
  const result = {
    recipient: SF_MAILER.recipient,
    required_scope: 'https://www.googleapis.com/auth/script.send_mail',
    quota_remaining: MailApp.getRemainingDailyQuota()
  };
  console.log(JSON.stringify(result));
  return result;
}

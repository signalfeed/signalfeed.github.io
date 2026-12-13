(() => {
  'use strict';
  const endpoint = 'https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/project-request';
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  // Keep the canonical order and limits aligned with the durable intake contract.
  const limits = Object.freeze({
    service:160, email:254, message:4000, public_link:1000, timing:140, budget:100,
    materials:1000, requirements:1000, organization:120, basket:4000,
    outputs:1000, reference:500, entry:200
  });
  const multiline = new Set(['message','materials','requirements','basket','outputs']);
  const labels = Object.freeze({
    service:'Project', basket:'Requested items (USD)', reference:'Example reference',
    message:'Goal', outputs:'Ideas to explore', public_link:'Public link',
    timing:'Timing', budget:'Budget', materials:'Starting materials and volume',
    requirements:'Success criteria and requirements', organization:'Organization',
    email:'Reply email', entry:'Entry point'
  });
  function failure(message, code, field) {
    const error = new Error(message);
    error.code = code;
    if (field) error.field = field;
    return error;
  }
  function normalize(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw failure('Check your project details and try again.', 'invalid_request');
    }
    if (data.website !== undefined && data.website !== '') {
      throw failure('The request could not be accepted.', 'invalid_request');
    }
    const payload = {};
    for (const [field, limit] of Object.entries(limits)) {
      if (data[field] === undefined) continue;
      if (typeof data[field] !== 'string') {
        throw failure('Check the ' + field.replaceAll('_',' ') + ' field.', 'invalid_request', field);
      }
      // Native form encoding converts line breaks to CRLF. Canonical LF keeps
      // the same request identity and limits across JSON and basic-form retries.
      const normalized = data[field].replace(/\r\n?/g,'\n');
      if (normalized.length > limit) {
        throw failure('Check the ' + field.replaceAll('_',' ') + ' field.', 'invalid_request', field);
      }
      const value = normalized.trim();
      if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) ||
          (!multiline.has(field) && /[\r\n]/.test(value))) {
        throw failure('Check the ' + field.replaceAll('_',' ') + ' field.', 'invalid_request', field);
      }
      if (value) payload[field] = value;
    }
    if (!payload.service) throw failure('Choose a service or describe an open project.', 'invalid_request', 'service');
    if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      throw failure('Enter a valid reply email address.', 'invalid_request', 'email');
    }
    if (payload.public_link) {
      try {
        const link = new URL(payload.public_link);
        if (!/^https?:\/\//i.test(payload.public_link) || !['http:','https:'].includes(link.protocol) ||
            !link.hostname || link.username || link.password) throw new Error('Invalid link');
      } catch {
        throw failure('Enter a public http or https link without sign-in details.', 'invalid_request', 'public_link');
      }
    }
    if (!payload.message && !payload.public_link) {
      throw failure('Describe the result you need or include the public document or website link.', 'invalid_request', 'message');
    }
    return payload;
  }
  function newReference() {
    const random = window.crypto;
    if (typeof random?.randomUUID === 'function') {
      try {
        const id = random.randomUUID();
        if (uuidPattern.test(id)) return id.toLowerCase();
      } catch { /* Older browsers can still provide secure random bytes. */ }
    }
    if (typeof random?.getRandomValues !== 'function') {
      throw failure('Your browser could not create a request reference. Save a copy, then reload this page in a current browser.', 'reference_unavailable');
    }
    const bytes = new Uint8Array(16);
    random.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, value => value.toString(16).padStart(2,'0')).join('');
    return hex.slice(0,8) + '-' + hex.slice(8,12) + '-' + hex.slice(12,16) + '-' + hex.slice(16,20) + '-' + hex.slice(20);
  }
  function createAttempt(data, prior) {
    const fingerprint = JSON.stringify(normalize(data));
    const reusable = prior && prior.fingerprint === fingerprint &&
      typeof prior.request_id === 'string' && uuidPattern.test(prior.request_id);
    return {request_id:reusable ? prior.request_id.toLowerCase() : newReference(), fingerprint};
  }
  function formatBrief(requestId, receivedAt, payload) {
    const sections = Object.entries(labels).filter(([field]) => payload[field])
      .map(([field,label]) => label + '\n' + payload[field]);
    return ['SignalFeed.dev — Project request', 'Request reference\n' + requestId,
      'Received (UTC)\n' + receivedAt, ...sections].join('\n\n');
  }
  function unconfirmed() {
    return failure('We could not confirm receipt. Your answers are still here. Please try again.', 'unconfirmed');
  }
  async function send(data, requestId, options = {}) {
    const payload = normalize(data);
    if (typeof requestId !== 'string' || !uuidPattern.test(requestId)) {
      throw failure('The request reference is invalid. Save a copy, then reload this page.', 'invalid_reference');
    }
    const id = requestId.toLowerCase();
    let result;
    try {
      result = await fetch(endpoint, {
        method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'},
        credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
        body:JSON.stringify({request_id:id, ...payload}), signal:options.signal
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      throw failure('We could not connect to receive your request. Your answers are still here. Please try again.', 'network_error');
    }
    let reply;
    try { reply = await result.json(); } catch { throw unconfirmed(); }
    if (!result.ok) {
      if (result.status === 429) throw failure('Too many requests were sent recently. Keep your brief and try again in a few minutes.', 'rate_limited');
      if (result.status === 409) throw failure('This request reference is already in use. Your new request was not confirmed. Save a copy and contact SignalFeed if retrying does not resolve it.', 'request_id_conflict');
      if (result.status === 400 && reply && typeof reply.field === 'string' && Object.hasOwn(limits,reply.field)) {
        throw failure('Check the ' + reply.field.replaceAll('_',' ') + ' field and try again.', 'invalid_request', reply.field);
      }
      throw unconfirmed();
    }
    const validTime = typeof reply?.received_at === 'string' && Number.isFinite(Date.parse(reply.received_at)) &&
      new Date(reply.received_at).toISOString() === reply.received_at;
    if (!reply || Array.isArray(reply) || reply.ok !== true || reply.status !== 'received' ||
        reply.request_id !== id || !validTime || typeof reply.content_sha256 !== 'string' ||
        !/^[0-9a-f]{64}$/i.test(reply.content_sha256) ||
        reply.brief !== formatBrief(id,reply.received_at,payload)) throw unconfirmed();
    return Object.freeze({
      ok:true, status:'received', request_id:id, received_at:reply.received_at,
      content_sha256:reply.content_sha256, brief:reply.brief,
      notification_status:reply.notification_status === 'accepted' ? 'accepted' : 'pending'
    });
  }
  window.sfIntake = Object.freeze({createAttempt, send});
})();

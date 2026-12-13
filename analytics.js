(function () {
  // One small first-party layer over GA4 and Cloudflare. No GTM, heatmap,
  // session-recording or extra vendor request. The Cloudflare beacon loads
  // here immediately; GA4 waits for load and an idle slot. New handlers are
  // delegated, passive and capped so the page keeps its current load cost.
  var ID = 'G-LFZY0PMM7Q';
  // Our own browsers are marked once from /internal.html. Nothing is sent from
  // them: no GA4 page view, no Cloudflare beacon, no event. This keeps the
  // dashboard's visitor numbers to people we have not met.
  var INTERNAL = false;
  try { INTERNAL = localStorage.getItem('sf_internal') === '1'; } catch (e) {}
  if (INTERNAL) {
    window.sfTrack = function () {};
    window.gtag = function () {};
    document.documentElement.setAttribute('data-sf-internal', '1');
    return;
  }
  // Keep all vendors off the quote form, including form interaction tracking.
  if (document.documentElement.hasAttribute && document.documentElement.hasAttribute("data-private-request")) return;
  // A download URL establishes neither payment nor its amount. Keep it private.
  if (/^\/d(?:\/|$)/i.test(location.pathname)) return;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  // Most recent complete source in this tab, never a claim about discovery.
  var CAMP_KEY = 'sf_campaign_v2';
  var CAMP_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function rememberCampaign() {
    try {
      var q = new URLSearchParams(location.search);
      if (!q.get('utm_source')) return;
      var c = { at: Date.now() };
      CAMP_PARAMS.forEach(function (k) {
        var v = q.get(k);
        if (v && /^[a-z0-9 _.-]{1,100}$/i.test(v)) c[k] = v;
      });
      if (c.utm_source) sessionStorage.setItem(CAMP_KEY, JSON.stringify(c));
      else sessionStorage.removeItem(CAMP_KEY);
    } catch (e) {}
  }
  function campaign() {
    try {
      var c = JSON.parse(sessionStorage.getItem(CAMP_KEY));
      var age = Date.now() - c.at;
      if (age >= 0 && age < 1800000) return c;
    } catch (e) {}
    return {};
  }
  try { localStorage.removeItem('sf_campaign_v1'); } catch (e) {}
  var receipt = /^\/preflight-received(?:\.html)?$/.test(location.pathname);
  if (!receipt) rememberCampaign();
  var pageLocation = location.origin + location.pathname;
  try {
    var clean = new URL(location.href);
    ['session_id', 'checkout_session_id', 'client_reference_id'].forEach(function (key) {
      clean.searchParams.delete(key);
    });
    pageLocation = clean.toString();
  } catch (e) {}
  // Use the normal gtag page_view. If the page hides before the gtag hit is
  // sent, send one direct page_view so a fast exit does not lose it.
  var cid = (document.cookie.match(/(?:^|;\s*)_ga=GA1\.\d+\.(\d+\.\d+)/) || [])[1];
  if (!cid) cid = Math.floor(Math.random() * 1e10) + '.' + Math.floor(Date.now() / 1000);
  var sid = String(Math.floor(Date.now() / 1000));
  var pageViewHit = 'https://www.google-analytics.com/g/collect?v=2&tid=' + ID +
    '&cid=' + encodeURIComponent(cid) + '&sid=' + sid +
    '&en=page_view&dl=' + encodeURIComponent(pageLocation) +
    '&dt=' + encodeURIComponent(document.title) + '&_s=1&sct=1&seg=0';
  var pageViewSent = false;
  var origBeacon = navigator.sendBeacon;
  if (origBeacon) navigator.sendBeacon = function (url, data) {
    if (typeof url === 'string' && url.indexOf('/g/collect') !== -1 && url.indexOf('page_view') !== -1) pageViewSent = true;
    return origBeacon.apply(navigator, arguments);
  };
  var origFetch = window.fetch;
  if (origFetch) window.fetch = function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url);
    if (u && u.indexOf('/g/collect') !== -1 && u.indexOf('page_view') !== -1) pageViewSent = true;
    return origFetch.apply(this, arguments);
  };
  function sendPageViewFallback(e) {
    if (pageViewSent || (e && e.persisted)) return;
    pageViewSent = true;
    if (navigator.sendBeacon) navigator.sendBeacon(pageViewHit, '');
    else fetch(pageViewHit, { method: 'POST', keepalive: true, mode: 'no-cors' }).catch(function () {});
  }
  gtag('config', ID, { page_location: pageLocation, client_id: cid, session_id: sid, anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
  window.addEventListener('pagehide', sendPageViewFallback, { once: true });
  // Keep the large GA download off the first-paint path. Events queue in
  // dataLayer until the tag starts after load and an idle slot.
  function loadTag() {
    if (document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) return;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  function loadCloudflare() {
    if (document.querySelector('script[src*="cloudflareinsights.com/beacon.min.js"]')) return;
    var c = document.createElement('script');
    c.type = 'module';
    c.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    c.setAttribute('data-cf-beacon', '{"token":"2708d16146e24f04be8754759e05e1df"}');
    document.head.appendChild(c);
  }
  function idleLoad() {
    if (window.requestIdleCallback) requestIdleCallback(loadTag, { timeout: 2500 });
    else setTimeout(loadTag, 200);
  }
  loadCloudflare();
  if (document.readyState === 'complete') idleLoad();
  else window.addEventListener('load', idleLoad, { once: true });

  function ev(name, params) { try { gtag('event', name, params || {}); } catch (e) {} }
  window.sfTrack = ev;

  function formId(f) {
    var cls = String(f.className || '').trim().split(/\s+/)[0];
    return (f.id || f.getAttribute('name') || cls || 'unnamed-form').slice(0, 60);
  }
  function formDestination(f) {
    var action = f.getAttribute('action') || '';
    try { return action ? new URL(action, location.href).hostname : location.hostname; }
    catch (e) { return location.hostname; }
  }
  function formParams(f) {
    return { form_id: formId(f), form_destination: formDestination(f) };
  }
  function pathOnly(u) {
    return u.pathname.slice(0, 100);
  }

  // Clicks: keep the existing named events and add only events that GA4
  // enhanced measurement does not already cover by default.
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var a = t.closest('a');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/^\/?request\.html(?:[?#]|$)/.test(h)) { ev('project_request_open', {}); return; }
    var named = a.getAttribute('data-ga-event');
    if (named) { ev(named, { link_url: h }); return; }
    if (/^mailto:/i.test(h)) { ev('contact_click', { method: 'email' }); return; }
    if (/^tel:/i.test(h)) { ev('contact_click', { method: 'phone' }); return; }
    if (/buy\.stripe\.com|gumroad\.com/.test(h)) { ev('begin_checkout', { link_url: h }); return; }
    if (/docs\.google\.com\/forms/.test(h)) { ev('form_open', { link_url: h }); return; }
    if (/upwork\.com/.test(h)) { ev('upwork_click', {}); return; }
    if (/substack\.com/.test(h)) { ev('newsletter_click', {}); return; }
    var u;
    try { u = new URL(h, location.href); } catch (err) { return; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
    var ext = (u.pathname.match(/\.([a-z0-9]{2,5})$/i) || [])[1];
    if (ext && /^(pdf|xlsx?|csv|zip|docx?|pptx?|odt|ods|odp|rtf|txt)$/i.test(ext)) {
      var file = u.pathname.split('/').pop() || '';
      try { file = decodeURIComponent(file); } catch (err) {}
      ev('site_file_download', {
        file_extension: ext.toLowerCase(),
        file_name: file.slice(0, 100),
        link_path: pathOnly(u)
      });
      return;
    }
    if (u.hostname !== location.hostname) {
      ev('site_outbound_click', {
        link_domain: u.hostname.slice(0, 100),
        link_path: pathOnly(u)
      });
    }
  }, true);

  // Forms: count starts, submits and the first invalid field per form. Never
  // read a value, so answers and email addresses stay out of analytics.
  document.addEventListener('focusin', function (e) {
    var f = e.target && e.target.form;
    if (!f || f.getAttribute('data-sf-focus')) return;
    f.setAttribute('data-sf-focus', '1');
    ev('site_form_start', formParams(f));
  }, true);
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.tagName !== 'FORM') return;
    ev('site_form_submit', formParams(f));
  }, true);
  document.addEventListener('invalid', function (e) {
    var f = e.target && e.target.form;
    if (!f || f.getAttribute('data-sf-invalid')) return;
    f.setAttribute('data-sf-invalid', '1');
    ev('site_form_error', formParams(f));
  }, true);

  // Scroll depth: four marks per page, passive listener, one read per frame.
  var SCROLL_MARKS = [25, 50, 75, 90];
  var scrollSent = {};
  var scrollQueued = false;
  var raf = window.requestAnimationFrame || function (fn) { setTimeout(fn, 100); };
  function scrollTrack() {
    if (scrollQueued) return;
    scrollQueued = true;
    raf(function () {
      scrollQueued = false;
      var height = document.documentElement.scrollHeight - window.innerHeight;
      if (height <= 0) return;
      var pct = Math.round(((window.scrollY || document.documentElement.scrollTop || 0) / height) * 100);
      SCROLL_MARKS.forEach(function (mark) {
        if (pct >= mark && !scrollSent[mark]) {
          scrollSent[mark] = 1;
          ev('site_scroll', { percent_scrolled: mark });
        }
      });
    });
  }
  window.addEventListener('scroll', scrollTrack, { passive: true });

  // A short-lived, single-use marker contains no form data. Fail closed if
  // storage is unavailable. Form acceptance is not buyer or payment evidence.
  var marker = 'sf_preflight_accepted';
  if (/^\/preflight-intake(?:\.html)?$/.test(location.pathname)) {
    window.sfPreflightAccepted = function () {
      try { sessionStorage.setItem(marker, String(Date.now())); } catch (e) {}
    };
  }
  if (receipt) {
    var leadKey = 'sf_lead_preflight';
    try {
      var stamp = Number(sessionStorage.getItem(marker));
      sessionStorage.removeItem(marker);
      var age = Date.now() - stamp;
      if (!stamp || !(age >= 0 && age < 120000) || sessionStorage.getItem(leadKey)) return;
      sessionStorage.setItem(leadKey, '1');
    } catch (e) { return; }
    var lc = campaign();
    ev('generate_lead', {
      lead_type: 'preflight',
      campaign_source: lc.utm_source || '(not set)',
      campaign_medium: lc.utm_medium || '(not set)',
      campaign_name: lc.utm_campaign || '(not set)',
      campaign_content: lc.utm_content || '(not set)'
    });
  }
})();

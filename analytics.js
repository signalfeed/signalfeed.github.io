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
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  // The paid intake and the request form are off-site, so the link back can
  // drop the query string. Keep the first campaign the visitor arrived with,
  // and put it back on the lead page before GA4 reads the URL.
  var CAMP_KEY = 'sf_campaign_v1';
  var CAMP_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function readCampaign() {
    try { return JSON.parse(localStorage.getItem(CAMP_KEY) || 'null') || {}; } catch (e) { return {}; }
  }
  function rememberCampaign() {
    var found = {}, any = false;
    try {
      var q = new URLSearchParams(location.search);
      CAMP_PARAMS.forEach(function (k) { var v = q.get(k); if (v) { found[k] = v; any = true; } });
    } catch (e) {}
    if (!any) return;
    try { localStorage.setItem(CAMP_KEY, JSON.stringify(found)); } catch (e) {}
  }
  function campaign() {
    var c = readCampaign();
    try {
      var q = new URLSearchParams(location.search);
      CAMP_PARAMS.forEach(function (k) { var v = q.get(k); if (v) c[k] = v; });
    } catch (e) {}
    return c;
  }
  function resumeCampaign() {
    if (!/^\/preflight-received(?:\.html)?$/.test(location.pathname)) return;
    try {
      var u = new URL(location.href);
      if (u.searchParams.get('utm_source')) return;
      var c = readCampaign();
      if (!c.utm_source) return;
      CAMP_PARAMS.forEach(function (k) { if (c[k]) u.searchParams.set(k, c[k]); });
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  }
  rememberCampaign();
  resumeCampaign();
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

  // A confirmed pre-flight request lands on its received page. This is a
  // lead signal, not a claim about what happened in the external form. Send
  // it through gtag, once per session, so it joins the real session and the
  // campaign that resumeCampaign() restored above.
  if (/^\/preflight-received(?:\.html)?$/.test(location.pathname)) {
    var leadKey = 'sf_lead_preflight';
    var leadSent = false;
    try { leadSent = !!sessionStorage.getItem(leadKey); } catch (e) {}
    if (!leadSent) {
      try { sessionStorage.setItem(leadKey, '1'); } catch (e) {}
      var lc = campaign();
      ev('generate_lead', {
        lead_type: 'preflight',
        campaign_source: lc.utm_source || '(not set)',
        campaign_medium: lc.utm_medium || '(not set)',
        campaign_name: lc.utm_campaign || '(not set)',
        campaign_content: lc.utm_content || '(not set)'
      });
    }
  }

  // Purchase confirmation on a digital delivery page. Unchanged.
  var m = location.pathname.match(/^\/d\/([0-9a-f]{32})\/?$/);
  if (!m) return;
  var P = {
    '44955a8d014a2ecd83597f9607bcc288': ['qfybb', 'Full template pack', 24],
    'cc03783737fdd1d10c53dacf29e44e57': ['income-expense-tracker-excel', 'Income & Expense Tracker for Excel', 12],
    'e5924686d7b14ea27196b489c89747b0': ['pto-tracker-excel', 'PTO & Leave Tracker for Excel', 12]
  };
  var it = P[m[1]];
  if (!it) return;
  var key = 'sf_purchase_' + m[1];
  var done = false;
  try { done = !!localStorage.getItem(key); } catch (e) {}
  if (done) return;
  try { localStorage.setItem(key, '1'); } catch (e) {}
  ev('purchase', { transaction_id: key + '-' + Date.now(), value: it[2], currency: 'USD', items: [{ item_id: it[0], item_name: it[1], price: it[2], quantity: 1 }] });
})();

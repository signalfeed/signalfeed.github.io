(function () {
  var ID = 'G-LFZY0PMM7Q';
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', ID, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(s);
  function ev(name, params) { try { gtag('event', name, params || {}); } catch (e) {} }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var a = t.closest('a');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    var named = a.getAttribute('data-ga-event');
    if (named) ev(named, { link_url: h });
    else if (/buy\.stripe\.com|gumroad\.com/.test(h)) ev('begin_checkout', { link_url: h });
    else if (/docs\.google\.com\/forms/.test(h)) ev('form_open', { link_url: h });
    else if (/^mailto:/.test(h)) ev('contact_click', { method: 'email' });
    else if (/upwork\.com/.test(h)) ev('upwork_click', {});
    else if (/substack\.com/.test(h)) ev('newsletter_click', {});
  }, true);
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

(() => {
  'use strict';

  // Only the public PDF report can be paid for here. The other services need a written scope.
  const report = {
    price: 49, url: 'https://buy.stripe.com/dRm7sLfpx1XQ3EEcr23ks06'
  };
  const byQuote = new Set([
    'dashboard', 'pricing', 'research', 'infographic', 'motion', 'presentation', 'variance', 'mix',
    'analysis', 'strategy', 'process', 'scenario', 'competitors', 'inventory', 'cleanup', 'monthly', 'automation', 'customweb', 'editing',
    'consolidate', 'invoices', 'cleanrows', 'formulas', 'rebuild', 'pdfexcel', 'sizing'
  ]);

  function resolve(ids) {
    const catalog = window.sfCatalog;
    if (!Array.isArray(catalog) || !Array.isArray(ids) || new Set(ids).size !== ids.length) return null;
    let ready = false;
    for (const id of ids) {
      if (typeof id !== 'string' || !id.trim()) return null;
      const matches = catalog.filter(item => item && item.id === id);
      if (matches.length !== 1) return null;
      const item = matches[0], isReport = id === 'pdfcheck';
      if (typeof item.title !== 'string' || !item.title.trim() || item.ready !== isReport) return null;
      if (item.price !== null && (!Number.isSafeInteger(item.price) || item.price <= 0)) return null;
      if (!isReport) {
        if (!byQuote.has(id)) return null;
        continue;
      }
      if (item.price !== report.price) return null;
      ready = item.title;
    }
    return ready;
  }

  function add(parent, tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }

  function link(parent, href, label, className) {
    const anchor = add(parent, 'a', className, label);
    anchor.href = href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  }

  function option(parent, title) {
    const row = add(parent, 'div', 'sf-pay-row');
    add(row, 'strong', 'sf-pay-title', title);
    const pay = slot => {
      const label = 'Pay $' + report.price + ' USD by card on Stripe';
      const anchor = link(slot, report.url, label, 'sf-pay-link');
      anchor.setAttribute('aria-label', label + ' for ' + title + ' (opens in a new tab)');
      add(anchor, 'span', '', '↗').setAttribute('aria-hidden', 'true');
    };
    const copy = add(row, 'p', '', 'After payment, submit the public link and page count. Your automated report arrives within two business days after we receive payment and the link. Full refund on request, minus processing fees. ');
    const terms = link(copy, 'preflight.html#pf-fit-title', 'Scope and refund terms', 'sf-pay-terms');
    terms.setAttribute('aria-label', 'Scope and refund terms (opens in a new tab)');
    const resume = link(add(row, 'p'), 'preflight-intake.html', 'Already paid? Send your PDF details', 'sf-pay-terms');
    resume.setAttribute('aria-label', 'Already paid? Send your PDF details (opens in a new tab)');
    const label = add(row, 'label', 'sf-pay-confirm');
    const check = add(label, 'input');
    check.type = 'checkbox';
    check.autocomplete = 'off';
    add(label, 'span', '', 'I’m buying a report only for one public PDF (1–200 pages) with no personal, student, medical or confidential information.');
    const slot = add(row, 'div', 'sf-pay-action');
    slot.setAttribute('aria-live', 'polite');
    function update() {
      slot.replaceChildren();
      if (check.checked) pay(slot);
      else add(slot, 'span', 'sf-pay-hint', 'Check the box to open the $49 USD card payment option.');
    }
    check.addEventListener('change', update);
    update();
  }

  window.sfCheckout = function(container, ids) {
    container.replaceChildren();
    const ready = resolve(ids);
    if (ready === null) {
      add(container, 'p', 'sf-pay-error', 'Card checkout is unavailable for this selection. Request a written quote instead.');
      return;
    }
    if (!ready) return;
    const panel = add(container, 'div', 'sf-pay');
    let host = panel;
    if (ids.length > 1) {
      add(panel, 'p', 'sf-pay-note', 'Request one written quote for your full selection. The $49 card payment covers only the PDF report.');
      host = add(panel, 'details', 'sf-pay-options');
      add(host, 'summary', '', 'Pay for the PDF report separately');
    }
    option(host, ready);
  };
})();

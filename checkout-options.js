(() => {
  'use strict';

  // Existing one-item payment links only. No URL or quantity comes from the basket.
  const offers = new Map([
    ['income', {
      price: 12, url: 'https://buy.stripe.com/14AdR90uD8me4II1Mo3ks02',
      scope: 'Income and expense workbook with a dashboard and monthly totals.'
    }],
    ['leave', {
      price: 12, url: 'https://buy.stripe.com/28E6oHb9hfOG0ss8aM3ks04',
      scope: 'Leave tracker workbook with yearly balances and pending requests.'
    }],
    ['templates', {
      price: 24, url: 'https://buy.stripe.com/dRm3cv4KTfOGeji62E3ks03',
      scope: 'One ZIP with eight files for agendas, minutes, meeting notices and budgets.'
    }],
    ['pdfcheck', {
      price: 49, url: 'https://buy.stripe.com/dRm7sLfpx1XQ3EEcr23ks06'
    }]
  ]);

  function resolve(ids) {
    const catalog = window.sfCatalog;
    if (!Array.isArray(catalog) || !Array.isArray(ids) || new Set(ids).size !== ids.length) return null;
    const ready = [];
    for (const id of ids) {
      if (typeof id !== 'string' || !id.trim()) return null;
      const matches = catalog.filter(item => item && item.id === id);
      if (matches.length !== 1) return null;
      const item = matches[0], offer = offers.get(id);
      if (typeof item.title !== 'string' || !item.title.trim() || item.ready !== Boolean(offer)) return null;
      if (item.price !== null && (!Number.isSafeInteger(item.price) || item.price <= 0)) return null;
      if (!offer) continue;
      if (item.price !== offer.price) return null;
      ready.push({ title: item.title, offer });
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

  function option(parent, { title, offer }) {
    const row = add(parent, 'div', 'sf-pay-row');
    add(row, 'strong', 'sf-pay-title', title);
    const pay = slot => {
      const label = 'Pay $' + offer.price + ' USD by card on Stripe';
      const anchor = link(slot, offer.url, label, 'sf-pay-link');
      anchor.setAttribute('aria-label', label + ' for ' + title + ' (opens in a new tab)');
      add(anchor, 'span', '', '↗').setAttribute('aria-hidden', 'true');
    };
    if (offer.scope) {
      add(row, 'p', '', offer.scope + ' Download after payment clears.');
      pay(row);
      return;
    }

    const copy = add(row, 'p', '', 'After payment, submit the public link and page count. Your automated report arrives within two business days after we receive payment and the link. Full refund on request, minus processing fees. ');
    const terms = link(copy, 'preflight.html#pf-fit-title', 'Scope and refund terms', 'sf-pay-terms');
    terms.setAttribute('aria-label', 'Scope and refund terms (opens in a new tab)');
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
    if (!ready) {
      add(container, 'p', 'sf-pay-error', 'Card checkout is unavailable for this selection. Request a written quote instead.');
      return;
    }
    if (!ready.length) return;
    const panel = add(container, 'div', 'sf-pay');
    let host = panel;
    if (ids.length > 1) {
      add(panel, 'p', 'sf-pay-note', 'Request one written quote for your whole basket. Each card payment below covers only the named item.');
      host = add(panel, 'details', 'sf-pay-options');
      add(host, 'summary', '', ready.length === 1 ? 'Pay for one item separately' : 'Pay for individual items');
    }
    for (const item of ready) option(host, item);
  };
})();

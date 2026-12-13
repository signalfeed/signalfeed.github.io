(() => {
  'use strict';
  const mounts = new WeakMap();
  const captions = {
    dashboard:'Compare products by region', pricing:'Find the sales volume you’d need', research:'Compare figures across sources',
    infographic:'Turn one finding into a visual', monthly:'Compare this month with last', cleanup:'Make messy exports usable',
    presentation:'Build a case for a decision', customweb:'Put a calculator or guide online', automation:'Simplify a recurring task',
    pdfcheck:'One public file · up to 200 pages', income:'Track monthly cash flow', leave:'Plan staffing and coverage',
    templates:'Agendas, minutes and more'
  };
  const dollars = value => '$' + value.toLocaleString('en-US');
  const quantity = n => n === 1 ? '1 item' : n + ' items';

  function add(parent, tag, name, text) {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }
  function button(parent, name, label, action) {
    const node = add(parent, 'button', name);
    node.type = 'button';
    node.setAttribute('aria-label', label);
    node.addEventListener('click', action);
    return node;
  }

  window.sfBasket = function (root, onQuote) {
    if (mounts.has(root)) return mounts.get(root);
    const catalog = new Map();
    const groups = new Map();
    const choices = new Map();
    const selected = new Set();
    const items = () => Array.from(selected);
    const price = item => item.price === null ? 'By quote' : dollars(item.price);
    const panel = add(root, 'div', 'sf-basket');
    const guide = add(panel, 'p', 'sb-guide', 'Prices in USD. Select a title for scope and delivery.');
    const list = add(panel, 'div', 'sb-list');

    for (const item of window.sfCatalog || []) {
      if (catalog.has(item.id)) continue;
      catalog.set(item.id, item);
      if (!groups.has(item.group)) {
        const group = add(list, 'div', 'sb-group');
        add(group, 'h3', 'sb-heading', item.group);
        groups.set(item.group, group);
      }
      const row = add(groups.get(item.group), 'div', 'sb-row');
      const details = add(row, 'details', 'sb-details');
      const summary = add(details, 'summary', 'sb-head');
      const image = add(summary, 'img', 'sb-art');
      image.src = 'assets/studio/item-' + item.id + '.svg';
      image.alt = '';
      image.width = 72;
      image.height = 54;
      const copy = add(summary, 'span', 'sb-label');
      add(copy, 'strong', 'sb-title', item.title);
      add(copy, 'span', 'sb-caption', captions[item.id] || item.timing);
      add(details, 'p', '', item.detail);
      if (item.timing) add(details, 'p', 'sb-time', item.timing + (!item.ready && item.price ? ' after payment and receipt of agreed inputs. Includes one layout or label revision.' : ''));
      const pick = button(row, 'sb-pick', item.title, () => toggle(item.id));
      add(pick, 'span', 'sb-price', price(item));
      const icon = add(pick, 'span', 'sb-icon', '+');
      icon.setAttribute('aria-hidden', 'true');
      choices.set(item.id, {row, pick, icon});
    }
    if (!catalog.size) guide.textContent = 'Tell us what you have in mind for a custom quote.';

    const receipt = add(panel, 'div', 'sb-receipt');
    const heading = add(receipt, 'h3', 'sb-receipt-title', 'Your basket');
    heading.tabIndex = -1;
    const lines = add(receipt, 'ul', 'sb-lines');
    const totals = add(receipt, 'div', 'sb-totals');
    const checkout = add(panel, 'div', 'sb-checkout');
    const actions = add(panel, 'div', 'sb-actions');
    const empty = add(actions, 'span', 'sb-empty', 'Have another idea?');
    const review = button(actions, 'sb-review', 'Review basket', () => {
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    });
    const count = add(review, 'span', 'sb-count');
    const amount = add(review, 'span', 'sb-amount');
    const quote = button(actions, 'sb-quote', 'Request a quote', () => onQuote(items()));
    add(quote, 'span', '', 'Request a quote');
    add(quote, 'span', 'sb-arrow', '→').setAttribute('aria-hidden', 'true');
    const status = add(panel, 'span', 'sb-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-atomic', 'true');

    function toggle(id) {
      if (!catalog.has(id)) return;
      const removing = selected.has(id);
      if (removing) selected.delete(id);
      else selected.add(id);
      render(catalog.get(id).title + (removing ? ' removed. ' : ' added. '));
    }

    function render(message) {
      const ids = items();
      const n = ids.length;
      root.dataset.count = String(n);
      for (const [id, {row, pick, icon}] of choices) {
        const active = selected.has(id);
        const item = catalog.get(id);
        row.classList.toggle('sb-chosen', active);
        icon.textContent = active ? '✓' : '+';
        pick.setAttribute('aria-pressed', String(active));
        pick.setAttribute('aria-label', (active ? 'Remove ' : 'Add ') + item.title + ', ' + price(item));
      }
      empty.hidden = n > 0;
      receipt.hidden = review.hidden = n === 0;
      lines.replaceChildren();
      totals.replaceChildren();
      let subtotal = 0, custom = 0;
      ids.forEach((id, i) => {
        const item = catalog.get(id);
        if (item.price === null) custom++;
        else subtotal += item.price;
        const line = add(lines, 'li', 'sb-line');
        add(line, 'span', '', item.title);
        add(line, 'span', 'sb-price', price(item));
        const remove = button(line, 'sb-remove', 'Remove ' + item.title + ' from basket', () => {
          toggle(id);
          const remaining = lines.querySelectorAll('button');
          (remaining[i] || remaining[i - 1] || root.querySelector?.('.browse [aria-pressed="true"]') || choices.get(id).pick).focus();
        });
        add(remove, 'span', '', '×').setAttribute('aria-hidden', 'true');
      });

      const allCustom = n > 0 && n === custom;
      const summary = allCustom ? 'By quote' : dollars(subtotal) + (custom ? ' + quote' : '');
      const sum = add(totals, 'div', 'sb-sum');
      add(sum, 'span', '', custom ? (allCustom ? 'Custom work' : 'Standard subtotal') : 'Total');
      add(sum, 'strong', '', allCustom ? 'By quote' : dollars(subtotal) + ' USD');
      if (custom && !allCustom) {
        add(totals, 'p', '', 'This subtotal excludes ' + quantity(custom) + ' priced by quote.');
      }
      const payCount = ids.filter(id=>catalog.get(id).ready).length;
      count.textContent = payCount ? (n===1 ? 'Review & pay' : 'Review & payment options') : 'Review ' + quantity(n);
      amount.textContent = summary;
      review.setAttribute('aria-label', count.textContent + ' in your basket, ' + summary);
      if (message) status.textContent = message + (n ? quantity(n) + ', ' + summary : 'Your basket is empty.');

      // The checkout component alone decides what is available for this selection.
      checkout.replaceChildren();
      if (typeof window.sfCheckout === 'function') window.sfCheckout(checkout, ids);
    }

    const controller = {items, toggle};
    mounts.set(root, controller);
    render();
    return controller;
  };
})();

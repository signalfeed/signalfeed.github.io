(() => {
  'use strict';
  const mounts = new WeakMap();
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
    const guide = add(panel, 'p', 'sb-guide', 'Select a row to add it. Select again to remove it. Prices in USD.');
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
      const pick = button(row, 'sb-pick', item.title, () => toggle(item.id));
      const summary = add(pick, 'span', 'sb-head');
      const image = add(summary, 'img', 'sb-art');
      image.src = 'assets/studio/item-' + item.id + '.svg';
      image.alt = '';
      image.width = 72;
      image.height = 54;
      const copy = add(summary, 'span', 'sb-label');
      add(copy, 'strong', 'sb-title', item.title);
      const details=add(copy,'span','sb-details',item.detail);
      details.id='scope-'+item.id;
      pick.setAttribute('aria-describedby',details.id);
      if (item.price || item.id==='monthly') add(details,'span','sb-time',item.timing);
      const cost = add(pick, 'span', 'sb-cost');
      add(cost, 'span', 'sb-price', price(item));
      const icon = add(cost, 'span', 'sb-icon', '+ Add');
      icon.setAttribute('aria-hidden', 'true');
      choices.set(item.id, {row, pick, icon, details});
    }
    if (!catalog.size) guide.textContent = 'Tell us what you have in mind for a custom quote.';

    const receipt = add(panel, 'div', 'sb-receipt');
    const heading = add(receipt, 'h3', 'sb-receipt-title', 'Your selection');
    heading.tabIndex = -1;
    const lines = add(receipt, 'ul', 'sb-lines');
    const totals = add(receipt, 'div', 'sb-totals');
    const checkout = add(panel, 'div', 'sb-checkout');
    const actions = add(panel, 'div', 'sb-actions');
    const empty = add(actions, 'span', 'sb-empty', 'Have another idea?');
    const review = button(actions, 'sb-review', 'Review selection', () => {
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
      for (const [id, {row, pick, icon, details}] of choices) {
        const active = selected.has(id);
        const item = catalog.get(id);
        row.classList.toggle('sb-chosen', active);
        icon.textContent = active ? '✓ Added' : '+ Add';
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
        const remove = button(line, 'sb-remove', 'Remove ' + item.title + ' from selection', () => {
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
      if (ids.some(id => catalog.get(id).price && !catalog.get(id).ready)) {
        add(totals,'p','','For fixed-price studio work, timing starts after payment and receipt of agreed materials. One layout or label revision is included. We’ll confirm the schedule for the whole set by email.');
      }
      const payCount = ids.filter(id=>catalog.get(id).ready).length;
      count.textContent = payCount ? (n===1 ? 'Review & pay' : 'Review & payment options') : 'Review ' + quantity(n);
      amount.textContent = summary;
      review.setAttribute('aria-label', count.textContent + ' in your selection, ' + summary);
      if (message) status.textContent = message + (n ? quantity(n) + ', ' + summary : 'Your selection is empty.');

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

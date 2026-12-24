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
    const guide = add(panel, 'p', 'sb-guide', 'Choose what fits. Tell us what you’d change in your brief. Package prices are in USD.');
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
      pick.id = 'scope-' + item.id;
      add(pick, 'span', 'sb-title', item.title);
      add(pick, 'span', 'sb-price', price(item));
      const icon = add(pick, 'span', 'sb-icon', '+');
      icon.setAttribute('aria-hidden', 'true');
      choices.set(item.id, {row, pick, icon});
    }
    if (!catalog.size) guide.textContent = 'Tell us what you have in mind for a custom quote.';

    // Contact fields stay mounted even while a buyer edits or clears the list.
    const contact = add(panel, 'div', 'sb-contact');
    const field = (id, title, tag) => {
      const group=add(contact,'div','sb-field');
      const label=add(group,'label','',title);
      label.setAttribute('for',id);
      const input=add(group,tag);
      input.id=id;
      input.setAttribute('aria-describedby','selection-privacy');
      return input;
    };
    const message=field('selection-message','Project details and deadline','textarea');
    message.maxLength=4000;
    message.rows=2;
    message.placeholder='What would you like to accomplish, and when do you need it?';
    const email=field('selection-email','Reply email','input');
    email.type='email';
    email.maxLength=254;
    email.autocomplete='email';
    email.placeholder='you@example.com';
    const privacy=add(panel,'p','sb-contact-note');
    privacy.id='selection-privacy';
    const delivery=add(panel,'div','file-delivery');
    add(delivery,'p','','Private project storage. Delivery to approved recipients. We’ll agree access and retention with your quote.');
    const deliveryLabel=add(delivery,'label','delivery-option');
    deliveryLabel.setAttribute('for','selection-encrypted-delivery');
    const encrypted=add(deliveryLabel,'input','delivery-checkbox');
    encrypted.type='checkbox';encrypted.id='selection-encrypted-delivery';
    encrypted.setAttribute('aria-describedby','selection-delivery-help');
    add(deliveryLabel,'span','','Request encrypted delivery');
    const deliveryHelp=add(delivery,'p','delivery-help','We’ll confirm the package format and password handoff before delivery. Don’t enter a password here.');
    deliveryHelp.id='selection-delivery-help';
    encrypted.addEventListener('change',()=>render(encrypted.checked?'Encrypted delivery requested. ':'Encrypted delivery request removed. '));
    const receipt = add(panel, 'div', 'sb-receipt');
    const scope = add(receipt, 'div', 'sb-scope');
    scope.id = 'selection-scope';
    scope.hidden = true;
    const heading = add(scope, 'h3', 'sb-receipt-title');
    heading.tabIndex = -1;
    const lines = add(scope, 'ul', 'sb-lines');
    const totals = add(scope, 'div', 'sb-totals');
    const checkout = add(panel, 'div', 'sb-checkout');
    const actions = add(panel, 'div', 'sb-actions');
    const empty = add(actions, 'span', 'sb-empty', 'Prices in USD');
    const review = button(actions, 'sb-review', 'Scope and timing', () => {
      scope.hidden = !scope.hidden;
      updateReview();
      if (!scope.hidden) {
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:'nearest'});
      }
    });
    review.setAttribute('aria-controls', scope.id);
    const count = add(review, 'span', 'sb-count');
    const amount = add(review, 'span', 'sb-amount');
    const quote = button(actions, 'sb-quote', 'Request a quote', () => onQuote(items()));
    const quoteLabel=add(quote, 'span', '', 'Request a quote');
    add(quote, 'span', 'sb-arrow', '→').setAttribute('aria-hidden', 'true');
    const status = add(panel, 'span', 'sb-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-atomic', 'true');

    function updateReview() {
      count.textContent = scope.hidden ? quantity(selected.size) + ' · Details' : 'Hide details';
      review.setAttribute('aria-expanded', String(!scope.hidden));
      review.setAttribute('aria-label', count.textContent + ', ' + amount.textContent + ', scope and timing');
    }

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
      heading.textContent='Scope and timing · '+quantity(n);
      if (!n) scope.hidden = true;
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
        const linespec=add(line,'div','sb-spec');
        add(linespec,'strong','',item.title);
        add(linespec,'span','',item.detail);
        if (item.packageScope) {
          const packageInfo=add(linespec,'details','sb-package');
          add(packageInfo,'summary','',dollars(item.packagePrice)+' package details');
          add(packageInfo,'span','',item.packageScope);
          add(packageInfo,'span','',item.packageTiming);
        } else {
          add(linespec,'span','',item.timing+'.');
        }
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
      if (ids.some(id => catalog.get(id).price && !catalog.get(id).ready && id !== 'sizing')) {
        add(totals,'p','','Prices cover the packages shown. We’ll quote any changes to fit your project.');
      }
      const payCount = ids.filter(id=>catalog.get(id).ready).length;
      privacy.textContent='Public links only. Omit personal, medical and confidential details.'+
        (payCount && !encrypted.checked?' Card payment does not send this message. Add PDF notes with the file link after payment.':'');
      quoteLabel.textContent=n?'Review request':'Request a quote';
      quote.setAttribute('aria-label',quoteLabel.textContent);
      amount.textContent = summary;
      updateReview();
      if (message) status.textContent = message + (n ? quantity(n) + ', ' + summary : 'Your selection is empty.');

      // The checkout component alone decides what is available for this selection.
      checkout.replaceChildren();
      if (encrypted.checked && payCount) {
        add(checkout,'p','sb-delivery-agreement','Encrypted delivery needs a written agreement before payment. Review your request so we can confirm the format and password handoff.');
      } else if (typeof window.sfCheckout === 'function') window.sfCheckout(checkout, ids);
    }

    const controller = {items, toggle, refresh:()=>render()};
    mounts.set(root, controller);
    render();
    return controller;
  };
})();

// Each thumbnail and brief is a regular link. Only the local selection needs JS.
(() => {
  const gallery = document.querySelector('[data-gallery]');
  if (!gallery) return;
  const controls = gallery.querySelector('[data-filters]');
  const buttons = [...controls.querySelectorAll('button')];
  const items = [...gallery.querySelectorAll('[data-kind]')];
  const panel = gallery.querySelector('[data-projects]');
  const status = gallery.querySelector('[role=status]');
  const heading = gallery.querySelector('h2');
  const known = new Map(buttons.map(b => [b.dataset.filter, b]));
  const fromHash = () => location.hash.slice(1);
  const show = key => {
    const all = key === 'services';
    let count = 0;
    for (const tile of items) {
      tile.hidden = !all && tile.dataset.kind !== key;
      if (!tile.hidden) count++;
    }
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.filter === key));
    panel.classList.toggle('is-filtered', !all);
    status.textContent = count + ' examples shown';
  };
  const arrive = () => {
    const key = fromHash();
    if (!known.has(key)) {
      if (!key || key === 'top') show('services');
      return;
    }
    show(key);
    heading.focus({preventScroll:true});
    gallery.scrollIntoView({block:'start'});
  };
  // Without scripts each featured link jumps to its first case. With filtering,
  // give all three anchors the same position just above the heading and controls.
  for (const card of items) {
    if (!card.id) continue;
    const anchor = document.createElement('span');
    anchor.className = 'collection-anchor';
    anchor.id = card.id;
    card.removeAttribute('id');
    gallery.prepend(anchor);
  }
  controls.hidden = false;
  for (const b of buttons) {
    b.addEventListener('click', () => {
      const key = b.dataset.filter;
      show(key);
      // A return from the example should restore the chosen group and scroll position.
      if (fromHash() !== key) history.replaceState(history.state, '', '#' + key);
    });
  }
  addEventListener('hashchange', arrive);
  // Clicking the current fragment will not fire hashchange a second time.
  for (const a of document.querySelectorAll('a[href^="#"]')) {
    if (!known.has(a.hash.slice(1))) continue;
    a.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey ||
          event.altKey || event.button || a.hash !== location.hash) return;
      event.preventDefault();
      arrive();
    });
  }
  if (known.has(fromHash())) {
    if (performance.getEntriesByType?.('navigation')[0]?.type === 'back_forward') show(fromHash());
    else arrive();
  }
})();

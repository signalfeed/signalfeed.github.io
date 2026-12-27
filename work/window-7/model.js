(() => {
  const get = id => document.getElementById(id);
  const orders = get('order-count');
  const rolls = document.querySelectorAll('.bun-tray i');
  const presets = document.querySelectorAll('.window-game [data-demand]');
  const stock = 16, batch = 6, perSale = 3, cost = 9;

  function refresh() {
    const count = orders.valueAsNumber;
    const used = Math.min(batch, Math.max(0, count - stock));
    const extra = Math.max(0, count - stock - batch);
    const gain = used * perSale - cost;
    get('order-label').textContent = count;
    orders.setAttribute('aria-valuetext', count + ' orders');
    presets.forEach(el => {
      if (el.dataset.demand !== orders.defaultValue) el.setAttribute('aria-pressed', Number(el.dataset.demand) === count);
    });
    rolls.forEach((el, index) => el.classList.toggle('used', index < used));
    get('bun-count').textContent = used + ' used · ' + (batch - used) + ' left over';
    get('tray-sum').textContent = (gain > 0 ? '+' : gain < 0 ? '−' : '') + '$' + Math.abs(gain);
    get('tray-reason').textContent = gain > 0 ? 'Buy the tray' : gain < 0 ? 'Skip the tray' : 'Either way';
    get('tray-equation').textContent = used + ' extra ' + (used === 1 ? 'sale' : 'sales') + ' × $3 − $9 for the tray';
    let note;
    if (extra) {
      note = 'Even with the tray, ' + extra + (extra === 1 ? ' order goes' : ' orders go') + ' unfilled.';
    } else if (gain < 0) {
      note = used === 0 ? 'The 16 buns you have cover every order.' : 'You need three extra sales to cover the tray.';
    } else if (!gain) {
      note = 'The extra sales cover the cost exactly. Three buns go unused.';
    } else {
      note = used === 4 ? 'The first three sales pay for the tray. The fourth adds $3.' :
        'You can fill every order. Each sale beyond the first 19 adds $3.';
    }
    get('tray-impact').textContent = note;
  }
  orders.addEventListener('input', refresh);
  presets.forEach(el => el.addEventListener('click', () => {
    orders.value = el.dataset.demand;
    refresh();
  }));
  refresh();
  get('order-controls').hidden = false;
})();

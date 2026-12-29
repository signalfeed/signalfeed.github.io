(() => {
  const root = document.querySelector('.sideb');
  if (!root) return;
  const mode = root.querySelector('#sb-mode');
  const buttons = [...mode.querySelectorAll('button')];
  const money = n => '$' + n.toFixed(2);
  const spend = 50;
  const orders = [...root.querySelectorAll('tbody tr')].map(row => ({
    channel: row.cells[1].textContent,
    quantity: Number(row.cells[2].textContent),
    amount: Number(row.cells[3].textContent.slice(1))
  }));
  function compare(count) {
    const totals = {Search: 0, Social: 0};
    const byItem = count === 'item';
    for (const order of orders) {
      totals[order.channel] += order.amount * (byItem ? order.quantity : 1);
    }
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.count === count));
    const search = totals.Search / spend;
    const social = totals.Social / spend;
    root.querySelector('#sb-search').textContent = money(search);
    root.querySelector('#sb-social').textContent = money(social);
    // Keep a fixed $5 scale when changing views.
    root.querySelector('#sb-sbar').style.width = (search * 20) + '%';
    root.querySelector('#sb-mbar').style.width = (social * 20) + '%';
    const total = totals.Search + totals.Social;
    root.querySelector('#sb-total').textContent = byItem
      ? 'Search appears to lead by $' + (totals.Search - totals.Social) + '. The report shows $' + total + ', or $' + (total - 270) + ' more than checkout.'
      : 'Social leads by $' + (totals.Social - totals.Search) + '. The five receipts add up to $' + total + ' and match checkout.';
  }
  for (const button of buttons) button.addEventListener('click', () => compare(button.dataset.count));
  compare('receipt');
  mode.hidden = false;
})();

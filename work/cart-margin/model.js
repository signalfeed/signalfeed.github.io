// Compare two completed orders. The seller's base postage cancels out.
function cartChange(price, cost, larger) {
  const free = 140 + price >= 150;
  const lost = free ? 15 : 0;
  const freight = larger ? 4 : 0;
  const extra = price - lost;
  const delta = extra - cost - freight;
  return {free, lost, freight, extra, delta, total:155 + extra, breakeven:15 + cost + freight};
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const put = (id, value) => { get(id).textContent = value; };
  const change = n => (n < 0 ? '−' : n > 0 ? '+' : '') + '$' + Math.abs(n);
  function render() {
    const price = get('price').valueAsNumber;
    const cost = get('cost').valueAsNumber;
    const {free, lost, freight, extra, delta, total, breakeven} =
      cartChange(price, cost, get('oversize').checked);
    get('cart').dataset.free = String(free);
    get('cart').dataset.effect = delta < 0 ? 'loss' : delta > 0 ? 'gain' : 'even';
    for (const [id, n] of Object.entries({price,cost})) {
      put(id+'-label', '$'+n);
      get(id).setAttribute('aria-valuetext', '$'+n);
    }
    put('paid', '$'+total);
    const changes = {item:price, lost:-lost, extra, spend:extra, expense:-cost, postage:-freight, delta, kept:delta};
    for (const [key, value] of Object.entries(changes)) put(key, change(value));
    const rule = free ? 'The $15 shipping fee disappears.' : 'The customer still pays $15 for shipping.';
    const outcome = delta < 0 ? 'The shop keeps $'+(-delta)+' less.'
      : delta > 0 ? 'The shop keeps $'+delta+' more.' : 'The shop keeps the same amount.';
    const gap = extra > 0 && delta < 0 && !freight
      ? 'The extra $'+extra+' falls $'+(-delta)+' short of covering the item.' : outcome;
    put('why', rule+' '+gap);
    put('target', 'With free shipping, the break-even price is $'+breakeven+'.');
    get('balance').value = price === breakeven ? breakeven + 1 : breakeven;
    put('balance', 'Try $'+get('balance').value);
    put('cart-status', 'Checkout total $'+total+'. '+outcome+' '+get('target').textContent);
  }
  get('cart-controls').addEventListener('input', render);
  get('balance').addEventListener('click', () => {
    get('price').value = get('balance').value;
    render();
  });
  get('restore').addEventListener('click', () => {
    for (const id of ['price','cost']) get(id).value = get(id).defaultValue;
    get('oversize').checked = false;
    render();
  });
  render();
  get('cart-controls').hidden = get('cart-buttons').hidden = false;
}

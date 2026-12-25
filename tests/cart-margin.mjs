import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const page = readFileSync('work/cart-margin/index.html','utf8');
const model = readFileSync('work/cart-margin/model.js','utf8');
const controls = {};
for (const [, tag, id, rest] of page.matchAll(/<([\w-]+) [^>]*?\bid="([^"]+)"([^>]*)>/g)) {
  const def = rest.match(/\bvalue="(\d+)"/)?.[1];
  controls[id] = {
    tag, dataset:{}, checked:false, defaultValue:def, value:def, hidden:/\bhidden\b/.test(rest),
    get valueAsNumber() { return Number(this.value); },
    addEventListener(event,fn) { this[event] = fn; },
    setAttribute(k,v) { this[k] = v; }
  };
}
const c = controls;
assert(c['cart-controls'].hidden && c['cart-buttons'].hidden);
runInNewContext(model, {document:{getElementById:id => c[id]}});
assert(!c['cart-controls'].hidden && !c['cart-buttons'].hidden);
assert.equal(c.paid.textContent, '$160');
assert.equal(c.kept.textContent, '−$4');
const money = n => (n > 0 ? '+' : n < 0 ? '−' : '')+'$'+Math.abs(n);
for (let price=1; price<=45; price++) {
  for (let cost=0; cost<=20; cost++) {
    for (const big of [false,true]) {
      c.price.value = price;
      c.cost.value = cost;
      c.oversize.checked = big;
      c['cart-controls'].input();
      const subtotal = 140 + price;
      const charged = subtotal + (subtotal < 150 ? 15 : 0);
      const retained = charged - cost - (big ? 4 : 0);
      assert.equal(c.paid.textContent, '$'+charged);
      assert.equal(c.spend.textContent, money(charged-155));
      assert.equal(c.kept.textContent, money(retained-155));
      assert.equal(c.delta.textContent, c.kept.textContent);
      assert.equal(c.lost.textContent, subtotal < 150 ? '$0' : '−$15');
      assert.equal(c.cart.dataset.free, String(subtotal>=150));
      assert.equal(c.price['aria-valuetext'], '$'+price);
      assert.equal(c.cost['aria-valuetext'], '$'+cost);
      const threshold = 15 + cost + (big ? 4 : 0);
      assert(c.target.textContent.endsWith('$'+threshold+'.'));
      c.balance.click();
      assert.equal(c.kept.textContent, price===threshold ? '+$1' : '$0');
    }
  }
}
c.restore.click();
assert.equal(c.price.valueAsNumber,20);
assert.equal(c.cost.valueAsNumber,9);
assert.equal(c.oversize.checked,false);
assert.equal(c.kept.textContent,'−$4');
assert.match(c['cart-status'].textContent,/checkout total \$160/i);

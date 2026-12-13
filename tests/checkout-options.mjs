// Offline only. The checkout links are data to compare, never opened.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const contract = JSON.parse(read('scripts/checkout_contract.json')).offers;
const expected = new Map();
for (const [id, sku] of [['income','income-expense-tracker-excel'], ['leave','pto-tracker-excel'], ['templates','qfybb']]) {
  const { card, price, quantity, currency } = contract[sku];
  assert.equal(currency, 'usd');
  assert.equal(quantity, 1);
  const order = read('order/' + sku + '.html');
  assert(order.includes('href="' + card + '">Pay $' + price + ' on Stripe'));
  assert(order.includes('The download page opens when payment clears.'));
  expected.set(id, { card, price });
}
const published = read('preflight.html');
assert(published.includes('id="pf-fit-title"'));
const pdfLinks = [...published.matchAll(/href="(https:\/\/buy\.stripe\.com\/\w+)">Pay \$(\d+) on Stripe/g)];
assert(pdfLinks.length > 0);
for (const [,url,amount] of pdfLinks) {
  assert.equal(url, pdfLinks[0][1]);
  assert.equal(amount, '49');
}
expected.set('pdfcheck', { card: pdfLinks[0][1], price: 49 });

class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.handlers = {}; this.attrs = {}; }
  append(el) { this.children.push(el); }
  replaceChildren() { this.children = []; }
  setAttribute(name, value) { this.attrs[name] = value; }
  addEventListener(name, fn) { this.handlers[name] = fn; }
  get all() { return [this, ...this.children.flatMap(el => el.all)]; }
  get text() { return this.all.map(el => el.textContent || '').join(' '); }
  get links() { return this.all.filter(el => el.tag === 'a'); }
  get payments() { return this.links.filter(el => el.href.startsWith('https://buy.stripe.com/')); }
  get checkbox() { return this.all.find(el => el.type === 'checkbox'); }
  confirm(value) { this.checkbox.checked = value; this.checkbox.handlers.change(); }
}
const window = {};
const source = read('checkout-options.js');
assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML|sfTrack|gtag|location)\b/);
const context = vm.createContext({ window, document: { createElement: tag => new Node(tag) } });
vm.runInContext(read('catalog.js'), context);
vm.runInContext(source, context);
const catalog = Array.from(window.sfCatalog);
assert.deepEqual(catalog.filter(el => el.ready).map(el => el.id).sort(), [...expected.keys()].sort());
const container = new Node('div');
const render = ids => window.sfCheckout(container, ids);
function verify(ids) {
  const anchors = container.payments;
  assert.equal(anchors.length, ids.length);
  for (const [i,id] of ids.entries()) {
    const item = catalog.find(el => el.id === id);
    const {card,price} = expected.get(id);
    assert.equal(item.price, price);
    assert.equal(anchors[i].href, card);
    assert(anchors[i].textContent.includes('$' + price + ' USD by card on Stripe'));
    assert(anchors[i].attrs['aria-label'].includes(item.title));
  }
  for (const link of container.links) {
    assert.equal(link.target, '_blank');
    assert.equal(link.rel, 'noopener noreferrer');
    assert(link.attrs['aria-label'].includes('opens in a new tab'));
  }
}
for (const id of expected.keys()) {
  render([id]);
  assert(!container.all.some(el => el.tag === 'details'));
  if (id === 'pdfcheck') {
    verify([]);
    assert.equal(container.links[0].href, 'preflight.html#pf-fit-title');
    assert(!container.checkbox.checked);
    for (const term of ['automated report','public link and page count','two business days','payment and the link',
      'minus processing fees','report only','one public PDF (1–200 pages)','personal, student, medical or confidential']) {
      assert(container.text.includes(term), term);
    }
    container.confirm(true);
    verify([id]);
    container.confirm(false);
    verify([]);
    container.confirm(true);
    render([id]);
    verify([]);
    container.confirm(true);
  } else {
    assert(container.text.includes('Download after payment clears.'));
  }
  verify([id]);
}
for (const ids of [['income','leave'], ['templates','customweb'], ['pdfcheck','dashboard','leave','templates']]) {
  render(ids);
  const details = container.all.find(el => el.tag === 'details');
  assert(details && !details.open && !('open' in details.attrs));
  assert(container.text.includes('whole basket'));
  assert(container.text.includes('only the named item'));
  assert.equal(details.payments.length, container.payments.length);
  verify(ids.filter(id => id !== 'pdfcheck' && expected.has(id)));
  if (ids.includes('pdfcheck')) {
    container.confirm(true);
    verify(ids.filter(id => expected.has(id)));
  }
}
for (const ids of [[],['dashboard'],['automation','customweb']]) {
  render(ids);
  assert.equal(container.children.length, 0);
}
for (const ids of [null, undefined, 'income', [''], ['income','income'], ['income','__proto__'], ['income',null]]) {
  render(['leave']);
  render(ids);
  assert.equal(container.links.length, 0);
  assert(!container.checkbox);
}
const income = catalog.find(el => el.id === 'income');
const exceptIncome = catalog.filter(el => el.id !== 'income');
for (const data of [undefined, [], exceptIncome, [...catalog, income],
  ...[{ price: 11 },{ price: '12' },{ price: null },{ title: '' },{ ready: false }].map(change =>
    [...exceptIncome, {...income,...change}])]) {
  window.sfCatalog = data;
  render(['leave','income']);
  assert.equal(container.links.length, 0);
}
window.sfCatalog = [...catalog, { id: 'new', title: 'Unverified', price: 12, ready: true }];
render(['income','new']);
assert.equal(container.links.length, 0);
console.log('4 published URLs and prices match. PDF gate, mixed baskets, quote-only items and invalid data passed.');

// Offline only. The checkout links are data to compare, never opened.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const published = read('preflight.html');
assert(published.includes('id="pf-fit-title"'));
const pdfLinks = [...published.matchAll(/href="(https:\/\/buy\.stripe\.com\/\w+)">Pay \$(\d+) on Stripe/g)];
assert(pdfLinks.length > 0);
for (const [,url,amount] of pdfLinks) {
  assert.equal(url, pdfLinks[0][1]);
  assert.equal(amount, '49');
}
const card = pdfLinks[0][1];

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
assert.deepEqual(catalog.filter(el => el.ready).map(el => el.id), ['pdfcheck']);
const report = catalog.find(el => el.id === 'pdfcheck');
assert.equal(report.price,49);
const quoteOnly = catalog.filter(el => !el.ready);
assert.equal(quoteOnly.length,21);
const container = new Node('div');
const render = ids => window.sfCheckout(container, ids);
function verify(confirmed = false) {
  const anchors = container.payments;
  assert.equal(anchors.length, confirmed ? 1 : 0);
  if (confirmed) {
    assert.equal(anchors[0].href, card);
    assert(anchors[0].textContent.includes('$49 USD by card on Stripe'));
    assert(anchors[0].attrs['aria-label'].includes(report.title));
  }
  for (const link of container.links) {
    assert.equal(link.target, '_blank');
    assert.equal(link.rel, 'noopener noreferrer');
    assert(link.attrs['aria-label'].includes('opens in a new tab'));
  }
}

render(['pdfcheck']);
assert(!container.all.some(el => el.tag === 'details'));
verify();
assert.equal(container.links[0].href, 'preflight.html#pf-fit-title');
assert.equal(container.links[1].href,'preflight-intake.html');
assert(!container.checkbox.checked);
for (const term of ['automated report','public link and page count','two business days','payment and the link',
  'minus processing fees','report only','one public PDF (1–200 pages)','personal, student, medical or confidential']) {
  assert(container.text.includes(term), term);
}
container.confirm(true);
verify(true);
container.confirm(false);
verify();
container.confirm(true);
render(['pdfcheck']);
verify();

const quoteIds = quoteOnly.map(item => item.id);
for (const ids of [[], quoteIds, ...quoteIds.map(id => [id])]) {
  render(ids);
  assert.equal(container.children.length, 0);
}
for (const ids of [['pdfcheck','dashboard'], ['customweb','pdfcheck'], [...quoteIds,'pdfcheck']]) {
  render(ids);
  const details = container.all.find(el => el.tag === 'details');
  assert(details && !details.open && !('open' in details.attrs));
  assert(container.text.includes('full selection'));
  assert(container.text.includes('only the PDF report'));
  verify();
  container.confirm(true);
  verify(true);
  assert.equal(details.payments.length, 1);
}

function blocked(ids) {
  render(ids);
  assert.equal(container.links.length, 0);
  assert(!container.checkbox);
  assert(container.text.includes('written quote'));
}
for (const ids of [null, undefined, 'pdfcheck', [''], ['pdfcheck','pdfcheck'], ['pdfcheck','__proto__'], ['pdfcheck',null]]) {
  render(['pdfcheck']);
  container.confirm(true);
  blocked(ids);
}
for (const data of [undefined, [], quoteOnly, [...catalog, report],
  ...[{ price: 48 },{ price: '49' },{ price: null },{ title: '' },{ ready: false }].map(change =>
    [...quoteOnly, {...report,...change}])]) {
  window.sfCatalog = data;
  blocked(['dashboard','pdfcheck']);
}
// A stale catalog must not bring back retired checkouts, even in a mixed basket.
for (const id of ['income','leave','templates','unverified']) {
  assert(!catalog.some(item => item.id === id));
  for (const ready of [false,true]) {
    window.sfCatalog = [...catalog, {id, title:'Unavailable', price:12, ready}];
    blocked([id]);
    blocked(['pdfcheck',id]);
  }
}
console.log('Only the $49 PDF report can be paid for after confirmation. All 21 scoped services, mixed baskets and retired IDs tested.');

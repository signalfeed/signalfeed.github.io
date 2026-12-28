// Offline DOM fixture. The checkout mount is a spy and never starts a payment.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let active, scrolled;
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.dataset = {};
    this.handlers = {};
    this.classes = new Set();
    this.classList = {toggle: (name, enabled) => {
      if (enabled) this.classes.add(name);
      else this.classes.delete(name);
    }};
  }
  set className(name) { this.classes = new Set(name.split(' ')); }
  set textContent(text) { this.copy = String(text); }
  get textContent() { return (this.copy || '') + this.children.map(child => child.textContent).join(''); }
  append(node) { this.children.push(node); }
  replaceChildren() { this.children = []; }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  addEventListener(name, handler) {
    assert.equal(this.handlers[name], undefined);
    this.handlers[name] = handler;
  }
  click() { this.handlers.click(); }
  focus() { active = this; }
  scrollIntoView() { scrolled = this; }
  querySelectorAll(key) {
    return this.children.flatMap(child => {
      const match = key.startsWith('.') ? child.classes.has(key.slice(1)) : child.tag === key;
      return [...(match ? [child] : []), ...child.querySelectorAll(key)];
    });
  }
  one(key) {
    const matches = this.querySelectorAll('.' + key);
    assert.equal(matches.length, 1, key);
    return matches[0];
  }
}

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const source = read('basket.js');
assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|localStorage|sessionStorage|location|innerHTML|href|sendBeacon)\b/);
const payments = [], quotes = [];
const window = {sfCheckout(host, ids) {
  assert.ok(host.classes.has('sb-checkout'));
  assert.equal(host.children.length, 0);
  payments.push([...ids]);
  if (ids.length) host.append(new Element('mock'));
  ids.push('unexpected'); // collaborators cannot change basket state
}};
const context = {window, document:{createElement: tag => new Element(tag)}};
vm.runInNewContext(read('catalog.js'), context);
vm.runInNewContext(source, context);
const root = new Element('div');
const basket = window.sfBasket(root, ids => { quotes.push([...ids]); ids.length = 0; });
assert.equal(window.sfBasket(root, () => assert.fail()), basket);
const all = window.sfCatalog;
assert.equal(all.length, 27);
assert.deepEqual(Array.from(all).filter(item => item.ready).map(item => item.id), ['pdfcheck']);
const custom = ['analysis','strategy','process','motion','presentation','variance','mix','scenario','competitors','inventory','cleanup','monthly','automation','customweb','editing','invoices','consolidate','formulas','cleanrows','rebuild','pdfexcel'];
assert.deepEqual(Array.from(all).filter(item => item.price === null).map(item => item.id).sort(), custom.sort());
const rows = root.querySelectorAll('.sb-row');
assert.equal(rows.length, all.length);
assert.equal(root.querySelectorAll('.sb-group').length, new Set(all.map(item => item.group)).size);
assert.equal(root.querySelectorAll('.sb-quote').length, 1);
const rowById = new Map();
for (const item of all) {
  const row = rows.find(el => el.one('sb-title').textContent === item.title);
  rowById.set(item.id,row);
  const pick = row.one('sb-pick');
  assert.equal(pick.tag, 'button');
  assert.equal(row.querySelectorAll('button').length, 1);
  for (const name of ['sb-title','sb-price','sb-icon']) {
    assert.equal(pick.one(name), row.one(name));
  }
  assert.equal(pick.querySelectorAll('.sb-details').length,0);
  assert.equal(pick.querySelectorAll('.sb-art').length,0);
  assert.equal(pick.id,'scope-'+item.id);
  assert.ok(row.one('sb-pick').attrs['aria-label'].startsWith('Add ' + item.title));
}
const quote = root.one('sb-quote');
const review = root.one('sb-review');
function verify(...ids) {
  assert.deepEqual([...basket.items()], ids);
  assert.deepEqual(payments.at(-1), ids);
  assert.equal(root.dataset.count, String(ids.length));
  assert.equal(root.querySelectorAll('.sb-line').length, ids.length);
  assert.equal(root.querySelectorAll('.sb-chosen').length, ids.length);
  for (const id of ids) {
    const item=all.find(i=>i.id===id);
    const copy=root.one('sb-lines').textContent;
    assert(copy.includes(item.detail));
    if (item.packageScope) {
      assert(copy.includes('$'+item.packagePrice+' package details'));
      assert(copy.indexOf(item.detail)<copy.indexOf(item.packageScope));
      assert(copy.includes(item.packageTiming));
    }
  }
  const packages=root.querySelectorAll('.sb-package');
  assert.equal(packages.length,ids.filter(id=>all.find(i=>i.id===id).packageScope).length);
  assert(packages.every(el=>!el.open));
  for (const [id,row] of rowById) {
    const selected = ids.includes(id);
    assert.equal(row.one('sb-pick').attrs['aria-pressed'], String(selected), id);
    assert.equal(row.one('sb-icon').textContent, selected ? '✓' : '+');
  }
  assert.equal(review.hidden, !ids.length);
  assert.equal(root.one('sb-receipt').hidden, !ids.length);
  assert.equal(root.one('sb-empty').hidden, !!ids.length);
  assert.ok(root.querySelectorAll('button').every(el => el.type === 'button' && el.attrs['aria-label']));
  assert.ok(!quote.hidden);
}
verify();
const scope=root.one('sb-scope');
const contact=root.one('sb-contact');
const note=contact.querySelectorAll('textarea')[0];
const reply=contact.querySelectorAll('input')[0];
assert.equal(review.attrs['aria-controls'],scope.id);
assert.ok(!contact.hidden);
note.value='Dashboard from sales figures by Friday';
reply.value='buyer@example.invalid';
quote.click();
assert.deepEqual(quotes, [[]]);
for (const id of ['unknown','income','leave','templates']) basket.toggle(id);
verify();
assert.equal(payments.length, 1);
const first = rowById.get('dashboard').one('sb-pick');
first.click();
verify('dashboard');
assert.match(first.attrs['aria-label'], /^Remove Sales dashboard/);
assert.equal(root.one('sb-sum').textContent, 'Total$75 USD');
basket.toggle('pdfcheck');
verify('dashboard','pdfcheck');
assert.equal(root.one('sb-sum').textContent, 'Total$124 USD');
basket.toggle('customweb');
verify('dashboard','pdfcheck','customweb');
assert.equal(root.one('sb-sum').textContent, 'Standard subtotal$124 USD');
assert.equal(root.one('sb-amount').textContent, '$124 + quote');
assert.match(root.one('sb-totals').textContent, /excludes 1 item/);
assert.equal(scope.hidden,true);
assert.equal(review.attrs['aria-expanded'],'false');
review.click();
assert.equal(scope.hidden,false);
assert.equal(review.attrs['aria-expanded'],'true');
assert.equal(active, root.one('sb-receipt-title'));
assert.equal(scrolled, active);
quote.click();
assert.deepEqual(quotes.at(-1), ['dashboard','pdfcheck','customweb']);
basket.items().push('junk');
verify('dashboard','pdfcheck','customweb');
root.querySelectorAll('.sb-remove')[1].click();
verify('dashboard','customweb');
assert.equal(scope.hidden,false);
assert.equal(note.value,'Dashboard from sales figures by Friday');
assert.equal(reply.value,'buyer@example.invalid');
assert.equal(active, root.querySelectorAll('.sb-remove')[1]);
first.click();
verify('customweb');
assert.equal(root.one('sb-amount').textContent, 'By quote');
assert.doesNotMatch(root.one('sb-totals').textContent, /\$0/);
root.one('sb-remove').click();
verify();
assert.ok(active.attrs['aria-label'].startsWith('Add Website'));
assert.equal(scope.hidden,true);
assert.equal(note.value,'Dashboard from sales figures by Friday');
assert.equal(reply.value,'buyer@example.invalid');
assert.equal(quotes.length, 2);
for (const id of custom) basket.toggle(id);
verify(...custom);
assert.equal(root.one('sb-amount').textContent, 'By quote');
quote.click();
assert.deepEqual(quotes.at(-1), custom);
for (const id of custom) basket.toggle(id);
verify();
for (const item of all) basket.toggle(item.id);
verify(...all.map(item => item.id));
assert.equal(root.one('sb-sum').textContent, 'Standard subtotal$558 USD');
assert.match(root.one('sb-totals').textContent, new RegExp('excludes '+custom.length+' items'));
root.querySelectorAll('.sb-remove').at(-1).click();
assert.equal(active, root.querySelectorAll('.sb-remove').at(-1));
// Encrypted delivery needs agreement: preserve selection, do not offer instant checkout.
const encrypted=root.querySelectorAll('input').find(field=>field.id==='selection-encrypted-delivery');
assert(encrypted);
const beforeDelivery=[...basket.items()];
const paymentCount=payments.length;
encrypted.checked=true;
encrypted.handlers.change();
assert.equal(payments.length,paymentCount);
assert.deepEqual([...basket.items()],beforeDelivery);
assert.equal(root.querySelectorAll('mock').length,0);
assert.match(root.one('sb-delivery-agreement').textContent,/written agreement before payment/);
quote.click();
assert.deepEqual(quotes.at(-1),beforeDelivery);
encrypted.checked=false;
encrypted.handlers.change();
assert.equal(payments.length,paymentCount+1);
assert.equal(root.querySelectorAll('.sb-delivery-agreement').length,0);
basket.refresh();
assert.deepEqual([...basket.items()],beforeDelivery);
delete window.sfCheckout;
window.sfCatalog = [all[0], all[0]];
const fallback = new Element('div');
const second = window.sfBasket(fallback, ids => quotes.push([...ids]));
assert.equal(fallback.querySelectorAll('.sb-row').length, 1);
second.toggle(all[0].id);
fallback.one('sb-quote').click();
assert.deepEqual(quotes.at(-1), ['dashboard']);
assert.equal(fallback.one('sb-checkout').children.length, 0);
console.log('Basket passed. All catalog items, mixed totals, quote handoff, focus, deduplication and mock checkout.');

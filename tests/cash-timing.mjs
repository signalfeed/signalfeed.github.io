import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const page = readFileSync('work/cash-timing/index.html', 'utf8');
const model = readFileSync('work/cash-timing/model.js', 'utf8');
const nodes = Object.create(null);
for (const [,id,rest,value] of page.matchAll(/ id="([^"]+)"([^>]*)>([^<]*)/g)) {
  assert.ok(!(id in nodes), 'Duplicate ID: ' + id);
  nodes[id] = {
    hidden: /\bhidden\b/.test(rest), textContent: value, style: {},
    valueAsNumber: Number(rest.match(/\bvalue="(\d+)"/)?.[1]),
    setAttribute(k,v) { this[k] = v; },
    addEventListener(k,fn) { this[k] = fn; }
  };
}
const initial = Object.fromEntries(Object.entries(nodes).map(([id,n])=>[id,n.textContent]));
assert.ok(nodes['mix-control'].hidden);
runInNewContext(model, {document: {getElementById:id=>nodes[id]}});
assert.equal(nodes['mix-control'].hidden,false);
for (const id of ['in-bank','still-due','cash-1','cash-2','cash-3','due-1','due-2','due-3','mix-result']) {
  assert.equal(nodes[id].textContent,initial[id], 'Static example must match default. ' + id);
}
const money = n => '$'+n.toLocaleString('en-US');
for (let p=0;p<=100;p++) {
  nodes.later.valueAsNumber = p;
  nodes.later.input();
  assert.equal(nodes['later-value'].textContent, p+'%');
  assert.equal(nodes.later['aria-valuetext'],p+'% paid a month later');
  for (const [month,atBilling,invoices] of [[1,33200,13200],[2,27600,14400],[3,23200,15600]]) {
    const delayed = invoices*p/100, bank=atBilling-delayed;
    assert.equal(nodes['cash-'+month].textContent,money(bank));
    assert.equal(nodes['due-'+month].textContent,money(delayed));
    assert.ok(Math.abs(parseFloat(nodes['paid-'+month].style.width)*atBilling/100-bank)<1e-6);
    if (month===3) {
      assert.equal(nodes['in-bank'].textContent,money(bank));
      assert.equal(nodes['still-due'].textContent,money(delayed));
      assert.ok(nodes['mix-result'].textContent.includes(money(bank)));
      assert.ok(nodes['mix-result'].textContent.includes(p ? money(delayed) : '$43,200'));
    }
  }
}
console.log('101 payment schedules, each monthly cash and receivable balance, text, labels and bars agree.');

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const page = readFileSync('work/day-rates/index.html', 'utf8');
const model = readFileSync('work/day-rates/model.js', 'utf8');
const nodes = Object.create(null);
for (const [,id,rest,value] of page.matchAll(/ id="([^"]+)"([^>]*)>([^<]*)/g)) {
  assert.ok(!(id in nodes), 'Duplicate ID: ' + id);
  nodes[id] = {
    checked: rest.includes(" checked"), min: rest.match(/min="([0-9]+)"/)?.[1], max: rest.match(/max="([0-9]+)"/)?.[1],
    hidden: /\bhidden\b/.test(rest), textContent: value, style: {},
    valueAsNumber: Number(rest.match(/\bvalue="(\d+)"/)?.[1]),
    setAttribute(k,v) { this[k] = v; },
    addEventListener(k,fn) { this[k] = fn; }
  };
}
const initial = Object.fromEntries(Object.entries(nodes).map(([id,n])=>[id,n.textContent]));
const box = nodes['day-control'];
assert.ok(box.hidden);
runInNewContext(model, {document: {getElementById:id=>nodes[id]}});
assert.equal(box.hidden,false);
for (const id of ['cost-a','cost-b','units-a','units-b','day-result','hour-number']) {
  assert.equal(String(nodes[id].textContent),initial[id], 'Static fallback: ' + id);
}
const money = n => '£' + n.toLocaleString('en-GB',{minimumFractionDigits: Number.isInteger(n) ? 0 : 2});
nodes['hour-more'].click();
assert.equal(nodes.hours.valueAsNumber,121);
assert.equal(nodes['day-result'].textContent,'For 121 hours billed in whole days, the £1,080 rate saves £40.');
nodes['hour-less'].click();
assert.equal(nodes['day-result'].textContent,initial['day-result']);
for (const full of [false, true]) {
  nodes.full.checked = full;
  nodes.partial.checked = !full;
  (full ? nodes.full : nodes.partial).change();
  assert.ok(nodes['day-result'].textContent.includes(full ? 'in whole days' : 'by the hour'));
  for (let h=1;h<=240;h++) {
    nodes.hours.valueAsNumber = h;
    nodes.hours.input();
    assert.equal(nodes['hour-less'].disabled,h===1);
    assert.equal(nodes['hour-more'].disabled,h===240);
    const length = h===1 ? '1 hour' : h+' hours';
    assert.equal(nodes.hours['aria-valuetext'],length);
    const totals = [];
    for (const [key,slots,daily,rate] of [['a',15,1080,144],['b',16,1150,143.75]]) {
      const bought = Math.floor((h*2+slots-1)/slots);
      const cost = full ? bought*daily : h*rate;
      totals.push(cost);
      assert.equal(nodes['cost-'+key].textContent,money(cost));
      const units = full ? bought+(bought===1?' day':' days') : length;
      assert.equal(nodes['units-'+key].textContent, units+' × '+money(full ? daily : rate));
    }
    const [a,b] = totals;
    const savings = (a < b ? '£1,080' : '£1,150')+' rate saves '+money(Math.abs(a-b));
    assert.ok(nodes['day-result'].textContent.includes(savings));
  }
}
console.log('Both billing options passed across 240 workloads.');

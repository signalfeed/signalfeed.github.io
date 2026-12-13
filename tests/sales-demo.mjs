// Offline interaction fixture. Cross-check every filter against the shipped file.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const source = readFileSync(new URL('../sales-demo.js', import.meta.url), 'utf8');
assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|localStorage|sessionStorage|window\.open)\b/);
const window = {};
vm.runInNewContext(source, { window });

const workbook = fileURLToPath(new URL('../assets/studio/sales-example.xlsx', import.meta.url));
const xml = name => execFileSync('unzip', ['-p', workbook, 'xl/' + name + '.xml'], {encoding:'utf8'});
const strings = Array.from(xml('sharedStrings').matchAll(/<x:t\b[^>]*>(.*?)<\/x:t>/g), m => m[1]);
const rows = [];
for (const [, index, row] of xml('worksheets/sheet2').matchAll(/<x:row r="(\d+)"[^>]*>(.*?)<\/x:row>/g)) {
  if (index < 5 || index > 100) continue;
  const [date, product, region, units, price, revenue] =
    Array.from(row.matchAll(/<x:v>(.*?)<\/x:v>/g), match => Number(match[1]));
  assert.equal(price * units, revenue);
  const when = new Date(Date.UTC(1899, 11, 30 + date));
  assert.equal(when.getUTCFullYear(), 2026);
  rows.push({month:when.getUTCMonth(), product:strings[product], region:strings[region], units, revenue});
}
assert.equal(rows.length, 96);
assert.deepEqual([...new Set(rows.map(r => r.product))].sort(),
  ['Moon globe', 'Orbit print', 'Sky map', 'Star atlas']);
const shop = window.sfShopData;
assert.deepEqual([...shop.products], ['Moon globe', 'Star atlas', 'Sky map', 'Orbit print']);
assert.deepEqual([...shop.regions], ['East', 'West', 'North', 'South']);
assert.deepEqual([...shop.prices], [4900, 1250, 900, 2450]);
const exposed = [];
shop.sales.forEach((group, month) => {
  for (const [product, region, units] of group) {
    exposed.push({month, product:shop.products[product], region:shop.regions[region],
      units, revenue:units * shop.prices[product] / 100});
  }
});
assert.deepEqual(exposed, rows);

function control() {
  const style = {};
  return {
    value:'', style, classList:{toggle(key, yes) { this[key] = yes; }},
    addEventListener(key, fn) { this[key] = fn; },
    setAttribute(key, value) { this[key] = value; },
    querySelector(selector) { assert.equal(selector, 'i'); return {style}; }
  };
}
const month = control(), region = control(), bars = Array.from({length:12}, control);
const nodes = {};
const root = {
  querySelector(name) { return nodes[name] ??= {}; },
  querySelectorAll(name) {
    if (name === '.sf-sales select') return [month, region];
    assert.equal(name, '.sf-sales-bars button');
    return bars;
  }
};
window.sfSalesDemo(root);
assert.match(root.innerHTML, /href="assets\/studio\/sales-example\.xlsx\?v=3" download/);
assert.match(root.innerHTML, /Planetarium store sales/);
assert.equal((root.innerHTML.match(/Australian dollars/g) || []).length, 1);
assert.equal(root.innerHTML.match(/<button type="button">/g).length, 12);
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
assert.deepEqual([...shop.months], months);
const dollars = n => '$' + n.toLocaleString('en-AU', {minimumFractionDigits:2});
const sum = (data, key) => data.reduce((acc, row) => acc + row[key], 0);
assert.equal(sum(rows, 'units'), 536);
assert.equal(sum(rows, 'revenue'), 12497.5);

// Match the data studio example to the actual shipped workbook.
const change = product => [4,5].map(m => sum(rows.filter(r=>r.month===m && (!product || r.product===product)), 'revenue'));
const [may,june]=change();
const [mayGlobes,juneGlobes]=change('Moon globe');
assert.deepEqual([may,june,mayGlobes,juneGlobes],[888.5,925.5,294,686]);
const home=readFileSync(new URL('../data-studio.html',import.meta.url),'utf8');
for(const fact of ['+$'+(juneGlobes-mayGlobes),'−$'+(may-mayGlobes-june+juneGlobes),'+$'+(june-may),
 Math.round(100*mayGlobes/may)+'% of sales in May to '+Math.round(100*juneGlobes/june)+'% in June']) assert(home.includes(fact),fact);
function verify() {
  const year = rows.filter(r => !region.value || region.value === r.region);
  const subset = year.filter(r => !month.value || month.value === months[r.month]);
  const revenue = sum(subset,'revenue');
  const stats = nodes['.sf-sales-stats'].innerHTML;
  assert.ok(stats.includes('<strong>' + dollars(revenue) + '</strong>'));
  assert.ok(stats.includes('<strong>' + sum(subset, 'units') + '</strong>'));
  assert.ok(nodes['.sf-sales-foot span'].textContent.startsWith(subset.length + ' of 96'));
  const table = nodes['.sf-sales-products tbody'].innerHTML;
  for (const name of new Set(rows.map(row => row.product))) {
    const items = subset.filter(row => row.product === name);
    const value = sum(items,'revenue');
    const line = table.split('<tr>').find(tr => tr.includes(name));
    assert.ok(line.includes('<td>' + sum(items,'units') + '</td><td>' + dollars(value) + '</td>'));
    assert.ok(line.includes((100 * value / revenue).toFixed(1) + '%</div>'));
  }
  bars.forEach((button, i) => {
    const value = sum(year.filter(row => row.month === i), 'revenue');
    assert.equal(button['aria-label'], months[i] + ', ' + dollars(value));
    assert.equal(button['aria-pressed'], String(month.value === months[i]));
    assert.ok(parseFloat(button.style.height) > 0 && parseFloat(button.style.height) <= 100);
  });
}
verify();
for (const r of ['', 'North', 'South', 'East', 'West']) {
  region.value = r;
  region.change();
  verify();
  bars.forEach((bar, i) => {
    bar.focus();
    assert.ok(nodes['.sf-sales-title span'].textContent.startsWith(months[i]));
    bar.click();
    assert.equal(month.value, months[i]);
    verify();
    bar.click();
    assert.equal(month.value, '');
    bar.blur();
    verify();
    month.value = months[i];
    month.change();
    verify();
    month.value = '';
    month.change();
  });
}
console.log('Sales preview verified against 96 XLSX records. All 65 filter combinations and 60 chart toggles passed.');

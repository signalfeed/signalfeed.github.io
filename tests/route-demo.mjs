// Offline event fixture. Pass --html and zero-based route and stop to inspect a static frame.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../route-demo.js', import.meta.url), 'utf8');
assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|localStorage|sessionStorage|window\.open)\b/);
const window = {};
vm.runInNewContext(source, { window });

function buttons(html, kind) {
  return Array.from(html.matchAll(new RegExp('<button [^>]*data-' + kind + '="([0-9])"[^>]*>', 'g')), ([tag, index]) => ({
    tag, dataset: {[kind]:index},
    hasAttribute: key => key === 'data-' + kind,
    setAttribute(key, value) { this[key] = value; },
    closest() { return this; }
  }));
}
const nodes = {};
const panel = {
  style: { setProperty(name, value) { this[name] = value; } },
  querySelector(selector) { return nodes[selector] ??= { style: {}, dataset: {} }; },
  querySelectorAll(selector) {
    if (selector === '[data-route]') return this.choices;
    assert.equal(selector, '[data-stop]');
    const html = nodes['.sf-route-overlay'].innerHTML + nodes['.sf-route-list'].innerHTML;
    if (this.html !== html) {
      this.html = html;
      this.stops = buttons(html, 'stop');
    }
    return this.stops;
  },
  addEventListener(key, fn) { assert.equal(key,'click'); this.click = fn; },
  contains(el) { return this.choices.includes(el) || this.stops.includes(el); }
};
const root = { querySelector(selector) {
  assert.equal(selector, '.sf-route');
  panel.choices = buttons(this.innerHTML, 'route');
  return panel;
} };
window.sfRouteDemo(root);
const overlay = nodes['.sf-route-overlay'], list = nodes['.sf-route-list'];
const tip = nodes['.sf-route-callout'], status = nodes['[role="status"]'];
assert.equal(panel.choices.length, 3);
assert.equal(tip.textContent, 'Canal Press');
const selected = el => el['aria-pressed'] === 'true';
const click = target => panel.click({target});
const scenarios = [
  ['Crosstown','10.3 mi',63,13,'9:03 AM'],
  ['West End','8.5 mi',55,12,'9:05 AM'],
  ['East Bank','10.0 mi',64,12,'9:24 AM'],
];
scenarios.forEach(([name, total, minutes, parcels, finish], i) => {
  click(panel.choices[i]);
  assert.deepEqual(panel.choices.filter(selected), [panel.choices[i]]);
  assert.equal(panel.stops.length, 10);
  assert.equal(panel.stops.filter(selected).length, 2);
  for (const value of [name, total, minutes + ' min', parcels + ' parcels', finish]) {
    assert(list.innerHTML.includes(value), value);
  }
  const legs = [...list.innerHTML.matchAll(/<span>([\d.]+) mi · (\d+) parcel/g)];
  assert.equal(legs.length, 5);
  assert.equal(legs.reduce((sum, leg) => sum + Number(leg[1]), 0).toFixed(1) + ' mi', total);
  assert.equal(legs.reduce((sum, leg) => sum + Number(leg[2]), 0), parcels);
  panel.stops.forEach((el, j) => {
    click(el);
    const pair = panel.stops.filter(selected);
    assert.deepEqual(pair, [panel.stops[j % 5], panel.stops[j % 5 + 5]]);
    assert(pair[0].tag.includes(tip.textContent));
    assert(list.innerHTML.includes(tip.textContent));
    assert(status.textContent.includes(tip.textContent));
    assert(pair[0].tag.includes(tip.style.cssText));
  });
});

if (process.argv[2] === '--html') {
  click(panel.choices[Number(process.argv[3] || 0)]);
  click(panel.stops[Number(process.argv[4] || 0)]);
  let html = root.innerHTML
    .replace('class="sf-route"', `class="sf-route" style="--route-color:${panel.style['--route-color']};--route-tint:${panel.style['--route-tint']}"`)
    .replace('class="sf-route-overlay"></div>', `class="sf-route-overlay">${overlay.innerHTML}</div>`)
    .replace('class="sf-route-list"></div>', `class="sf-route-list">${list.innerHTML}</div>`)
    .replace('class="sf-route-callout" aria-hidden="true"></div>',
      `class="sf-route-callout" data-side="${tip.dataset.side}" data-edge="${tip.dataset.edge}" style="${tip.style.cssText}">${tip.textContent}</div>`);
  for (const el of [...panel.choices,...panel.stops]) {
    html = html.replace(el.tag, el.tag.slice(0, -1) + ' aria-pressed="' + selected(el) + '">');
  }
  process.stdout.write(html);
} else {
  console.log('3 route plans, 15 pins, 15 stop buttons, selection, mileage, times and parcel totals passed.');
}

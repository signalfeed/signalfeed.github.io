import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = name => fs.readFileSync('work/window-7/' + name, 'utf8');
const markup = read('index.html');
function element() {
  const classes = new Set();
  return {
    hidden: true,
    setAttribute(key, value) { this[key] = String(value); },
    addEventListener(name, fn) { this[name] = fn; },
    get valueAsNumber() { return Number(this.value); },
    classList: {
      toggle(key, on) { if (on) classes.add(key); else classes.delete(key); },
      contains(key) { return classes.has(key); }
    }
  };
}
const ids = Object.fromEntries([...markup.matchAll(/ id="([^"]+)"/g)].map(m => [m[1], element()]));
const amount = ids['order-count'];
const [,min,max,step,initial] = markup.match(/id="order-count" min="(\d+)" max="(\d+)" step="(\d+)" value="(\d+)"/);
assert.deepEqual([min,max,step,initial], ['16','24','1','20']);
amount.defaultValue = amount.value = initial;
const buns = [...markup.matchAll(/<i( class="used")?><\/i>/g)].map(() => element());
const choices = [...markup.matchAll(/data-demand="(\d+)"/g)].map(m => Object.assign(element(), {dataset:{demand:m[1]}}));
assert.equal(buns.length,6);
assert.equal(choices.length,4);
const document = {
  getElementById: id => ids[id],
  querySelectorAll: q => ({'.bun-tray i':buns, '.window-game [data-demand]':choices})[q]
};
vm.runInNewContext(read('model.js'), { document });
assert.equal(ids['order-controls'].hidden, false);
assert.equal(ids['tray-sum'].textContent, '+$3');
for (const [i,expected] of ['−$9','−$6','−$3','$0','+$3','+$6','+$9','+$9','+$9'].entries()) {
  const demand = i + 16;
  amount.value = String(demand);
  amount.input();
  assert.equal(ids['tray-sum'].textContent,expected);
  assert.equal(ids['tray-reason'].textContent, i < 3 ? 'Skip the tray' : i === 3 ? 'Either way' : 'Buy the tray');
  assert.equal(buns.filter(b => b.classList.contains('used')).length,Math.min(i,6));
  assert.equal(amount['aria-valuetext'], demand + ' orders');
  assert.equal(ids['tray-impact'].textContent.includes('unfilled'),demand > 22);
  if (demand===24) assert.ok(ids['tray-impact'].textContent.includes('2 orders'));
}
for (const c of choices) {
  c.click();
  assert.equal(amount.value,c.dataset.demand);
  if (c.dataset.demand!==initial) assert.equal(c['aria-pressed'],'true');
}
assert.equal(amount.valueAsNumber,20);
assert.equal(ids['bun-count'].textContent,'4 used · 2 left over');
assert.equal(ids['tray-sum'].textContent,'+$3');
console.log('Window 7 · 9 demand settings, 4 shortcuts and all 6 stock markers checked.');

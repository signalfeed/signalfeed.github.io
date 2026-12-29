import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const buttons = ['90','100','120'].map(minutes => ({
  dataset: {minutes},
  addEventListener(type, handler) { assert.equal(type, 'click'); this.click=handler; },
}));
const elements = Object.create(null);
const html = fs.readFileSync('scripts/ten-minute-gap.inc','utf8');
for (const [, id] of html.matchAll(/id="gap-([a-z]+)"/g)) {
  elements['gap-' + id] = {style:{}};
}
const read = key => elements['gap-' + key];
const slider = read('overtime');
slider.value = html.match(/ value="(\d+)"/)[1];
slider.max = html.match(/ max="(\d+)"/)[1];
slider.addEventListener=(name,fn)=>{assert.equal(name,'input');slider.input=fn;};
slider.setAttribute=(name,value)=>{slider[name]=value;};
read('controls').querySelectorAll=sel=>{assert.equal(sel,'button');return buttons;};
vm.runInNewContext(fs.readFileSync('work/ten-minute-gap/model.js','utf8'),{document:{getElementById:id=>elements[id]}});
const amount = n => 'S$'+n.toLocaleString('en-US');
function check(n) {
  const cost = 2400, avoided = 24*n, net = avoided-cost;
  assert.equal(slider['aria-valuetext'],n+(n===1?' minute':' minutes'));
  assert.equal(read('value').textContent,n+' min');
  assert.equal(read('paid').textContent,n+' min');
  assert.equal(read('free').textContent,(150-n)+' min');
  assert.equal(read('saved').textContent,amount(avoided));
  assert.equal(read('net').textContent,net===0?'Break-even':amount(Math.abs(net))+(net<0?' short':' ahead'));
  if (n>100) assert.ok(read('why').textContent.endsWith((n-100)+'%.'));
  if (n<100) assert.ok(read('why').textContent.includes((100-n)+(n===99?' minute ':' minutes ')));
  assert.ok(Math.abs(parseFloat(read('bar').style.width)-n/1.5)<1e-9);
}
assert.equal(read('controls').hidden,false);
check(90);
for (let n=0; n<=150; n++) {slider.value=String(n);slider.input();check(n);}
for (const b of buttons) {b.click();check(Number(b.dataset.minutes));}
console.log('All 151 minute settings, default and three presets passed.');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const folder = 'work/open-night/';
const html = fs.readFileSync(folder + 'index.html','utf8');
const el = () => ({
  style:{}, handlers:{},
  setAttribute(k,v){this[k]=v},
  addEventListener(k,v){this.handlers[k]=v}
});
const ids = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],el()]));
const cleaning = ids.cleaning;
Object.defineProperty(cleaning,'valueAsNumber',{get(){return Number(this.value)}});
const settings = /id="cleaning" min="(\d+)" max="(\d+)" step="1" value="(\d+)"/.exec(html);
assert.deepEqual(settings.slice(1),['0','80','54']);
cleaning.value = settings[3];
const presets = [...html.matchAll(/data-clean="(\d+)"/g)].map(m=>({...el(),dataset:{clean:m[1]}}));
const document = {
  getElementById: id => ids[id],
  querySelectorAll: selector => selector === '.night-presets button' ? presets : []
};
vm.runInNewContext(fs.readFileSync(folder + 'model.js','utf8'),{document});
assert.equal(ids['clean-control'].hidden,false);
assert.ok(html.includes(ids['stay-result'].textContent));
assert.ok(html.includes(ids['new-math'].textContent));
for (let n=0;n<=80;n++) {
  cleaning.value = String(n);
  cleaning.handlers.input();
  const net=110*0.85-9-n;
  assert.equal(ids['new-stay'].textContent,'€'+net.toFixed(2));
  assert.equal(ids['clean-value'].textContent,'€'+n);
  assert.ok(Math.abs(parseFloat(ids['new-bar'].style.width)-100*net/84.5)<1e-8);
  const phrase = ids['stay-result'].textContent;
  assert.ok(phrase.includes(n === 34 ? 'both options leave €50.50' : n < 34 ? 'a new booking' : 'extending the stay'));
  if(n!==34)assert.ok(phrase.includes('€'+Math.abs(net-50.5)+' more'));
}
assert.deepEqual(presets.map(b=>Number(b.dataset.clean)),[0,34,54]);
for (const b of presets) {
  b.handlers.click();
  assert.equal(cleaning.valueAsNumber,Number(b.dataset.clean));
  assert.equal(ids['clean-value'].textContent,'€'+b.dataset.clean);
}
assert.equal(ids['new-stay'].textContent,'€30.50');

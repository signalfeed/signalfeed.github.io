import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const make = () => ({ hidden:true, events:{}, addEventListener(k,fn){this.events[k]=fn}, setAttribute(k,v){this[k]=v} });
const nodes = {map:make(),delay:make(),mins:make(),preset:make(),count:make(),note:make(),controls:make()};
const pins = Array.from({length:15},()=>({...make(),querySelector:make}));
nodes.map.querySelectorAll = () => pins;
nodes.delay.value='30';
const window={}, document={getElementById(){return {querySelector:s=>nodes[s.slice(6,-1)]}}};
for(const js of ['route-demo.js','dispatch.js'])vm.runInNewContext(read(js),{window,document});
assert.equal(nodes.map.hidden,false);
assert.equal(nodes.controls.hidden,false);
assert.equal((nodes.map.innerHTML.match(/class="delivery"/g)||[]).length,15);
assert.match(nodes.note.textContent,/11 parcels/);
nodes.preset.events.click();
assert.equal(nodes.delay.value,'6');
assert.equal(nodes.count.textContent,'15 of 15 on time');
nodes.preset.events.click();
assert.equal(nodes.delay.value,'30');
for(let i=0;i<=45;i++){
  nodes.delay.value=String(i);
  nodes.delay.events.input();
  const count=[488,500,513,527,543,497,510,519,530,545,509,522,534,548,564].filter(t=>t+i<=570).length;
  assert.equal(nodes.count.textContent,count+' of 15 on time');
  assert.equal(pins.filter(p=>p.fill==='#ff9466').length,15-count);
}
console.log('All 46 dispatch delays, 15 markers and both presets checked.');

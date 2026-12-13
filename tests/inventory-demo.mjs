import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const window={};
vm.runInNewContext(readFileSync(new URL('../inventory-demo.js',import.meta.url),'utf8'), {window});
function mount() {
  const nodes={};
  const root={querySelector(key) {
    return nodes[key] ??= {addEventListener(event,fn){assert.equal(event,'input');this.change=fn;},
      value: (this.innerHTML.match(new RegExp('value="(\\d+)" step="1" '+key.slice(1,-1)))||[])[1]};
  }};
  window.sfInventoryDemo(root);
  return nodes;
}
const nodes=mount(), untouched=mount();
const answer=()=>nodes['.stock-answer'].innerHTML;
assert.match(answer(),/strong>48<\/strong> units · 4 cases/);
nodes['[data-stock-lead]'].value=9;
nodes['[data-stock-lead]'].change();
assert.match(answer(),/strong>84<\/strong> units · 7 cases/);
assert.match(answer(),/Short by 6 .*day 9/);
assert.match(untouched['.stock-answer'].innerHTML,/strong>48<\/strong>/);
for(let lead=1;lead<=12;lead++) {
  for(let rate=4;rate<=20;rate++) {
    nodes['[data-stock-demand]'].value=String(rate);
    nodes['[data-stock-lead]'].value=String(lead);
    nodes['[data-stock-demand]'].change();
    const [,units,cases]=answer().match(/<strong>(\d+)<\/strong> units · (\d+) case/);
    const left=84+Number(units)-(lead+7)*rate;
    assert.equal(Number(units),12*cases);
    assert(left>=0 && (left<12 || Number(units)===0));
    assert.equal(nodes['[data-stock-gap]'].hidden,lead*rate<=84);
    assert(nodes['.stock-balance'].textContent.includes('· '+left+' left'));
    assert.equal(nodes['.stock-chart'].innerHTML.match(/<rect /g).length,lead+9);
    assert.doesNotMatch(nodes['.stock-chart'].innerHTML,/NaN|Infinity/);
    if(lead*rate===84) assert.match(answer(),/reaches zero/);
    if(left>=12) assert.match(answer(),/No order needed/);
  }
}
console.log('Stock planner passed 204 combinations, exact depletion, case rounding, backorders and isolated mounts.');

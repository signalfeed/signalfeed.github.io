import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read = name=>fs.readFileSync(new URL('../'+name, import.meta.url),'utf8');
const window={};
vm.runInNewContext(read('interactive.js'),{window});
const {evaluate,compare,venue}=window.sfInteractive;
const rows=[[924,68],[468,94],[75,145],[303,48]];
const result=evaluate(rows,150000);
assert.equal(result.gross,132243);
assert.equal(result.tickets,1770);
assert.equal(result.full,178440);
assert.equal(result.gap,17757);
assert.match(result.line,/262 more Floor/);
assert.match(evaluate(rows,132243).line,/Right on/);
assert.match(evaluate(rows,178440).line,/Combine sections/);
assert.match(evaluate(rows,178441).line,/sellout falls \$1/);
assert.match(evaluate(rows,100000).line,/32,243 over target/);
assert.equal(evaluate([[1201,68],...rows.slice(1)],150000),null);
assert.equal(evaluate([[1200,0],...rows.slice(1)],150000),null);
assert.equal(evaluate(rows,NaN),null);
assert.equal((venue(rows).match(/h\.01/g)||[]).length,2400);
const points=[...venue(rows).matchAll(/M([0-9.]+),([0-9.]+)h/g)].map(m=>[Number(m[1]),Number(m[2])]);
assert.equal(points.length,2400);
for(let i=0;i<points.length;i++){
 const [x,y]=points[i];
 for(let j=0;j<i;j++){
   const [a,b]=points[j]; if (Math.abs(a-x)<3.1)assert(Math.hypot(x-a,y-b)>=3.09);
 }
}
for(const [i,rates] of [[0,[5,2,6,4]],[1,[4,3,7,5]]]) {
  rates.forEach((rate,mode)=>assert.equal(compare(i,mode).rate,rate));
}
const page=read('request.html');
for(const name of ['route-demo','interactive','dispatch']) assert(!page.includes('src="'+name+'.js'));
assert(!/refreshPairs|starter|lamp\b|city illustration|dispatch simulator/i.test(read('studio-entry.js')));
for(const f of ['inventory-demo.js','studio-entry.js','sales-demo.js','catalog.js','basket.js','checkout-options.js']) {
  assert(page.includes('src="'+f+'?v='));
  assert(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|sendBeacon)\b/.test(read(f)));
}
assert(read('studio-entry.js').includes('prefers-reduced-motion'));
assert(page.includes('data-private-request'));
assert(fs.existsSync(new URL('../assets/studio/show-planner.xlsx',import.meta.url)));
console.log('Revenue, capacity, ticket thresholds, 2400 plotted seats, four device comparisons and isolated demos checked.');
const guide=read('brief-guide.js');
assert(page.includes('id="mode-guide"') && page.includes('id="guide-pane"'));
assert(page.indexOf('src="brief-guide.js?') < page.indexOf('src="studio-entry.js?'));
assert(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|sendBeacon|innerHTML|requestSubmit|submit)\b/.test(guide));
assert(!page.slice(page.indexOf('id="guide-pane"'),page.indexOf('id="basket"')).includes('type="submit"'));

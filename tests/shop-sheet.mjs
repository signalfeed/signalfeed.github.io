import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const html=read('index.html');
assert(html.indexOf('sales-demo.js?')>=0 && html.indexOf('sales-demo.js?')<html.indexOf('shop-sheet.js?'));
assert(html.includes('id="signal-demo"'));
function node(){return {children:[],style:{setProperty(k,v){this[k]=v}},dataset:{},setAttribute(k,v){this[k]=v},addEventListener(k,fn){this[k]=fn},append(child){this.children.push(child)},focus(){this.focused=true}}}
const products=[];
const fields=Array.from({length:4},()=>({querySelector(){return {replaceChildren(b){products.push(b)}}},cells:[node(),node(),node()],querySelectorAll(){return this.cells}}));
const nodes={};
const host={classList:{add(){},remove(){}},contains(){return false},addEventListener(){},querySelectorAll(s){assert.equal(s,'tbody tr');return fields},querySelector(s){
  assert(html.includes(s.slice(1,-1)),s);
  return nodes[s]??=node();
}};
const restock=node();
const document={getElementById:id=>({'signal-demo':host,'june-sales':restock})[id]??null,createElement:node};
// Exercise the entrance animation. Reduced motion alone hides month changes on scroll.
let enter,finish;
class IntersectionObserver {
  constructor(callback){enter=()=>callback([{isIntersecting:true}])}
  observe(){}
  disconnect(){}
}
const window={matchMedia:()=>({matches:false}),IntersectionObserver};
const ctx=vm.createContext({window,document,IntersectionObserver,clearTimeout,setTimeout(fn){finish=fn}});
for (const f of ['sales-demo.js','shop-sheet.js'])vm.runInContext(read(f),ctx);
const chart=nodes['[data-chart]'].children;
assert.equal(chart.length,12);
function checkOpening(){
  assert.equal(nodes['[data-period]'].textContent,'Jun sales');
  assert.equal(nodes['[data-total]'].textContent,'$925.50');
  assert.equal(nodes['[data-change]'].textContent,'+$37.00 vs May');
  assert.equal(chart[5]['aria-pressed'],'true');
}
checkOpening();
enter();
checkOpening();
finish();
checkOpening();
assert.equal(fields[0].cells[2].textContent,'+$392.00');
chart[9].click();
products[2].click();
restock.click();
checkOpening();
assert.equal(products[0]['aria-pressed'],'true');
const data=window.sfShopData;
const cents=s=>Math.round(parseFloat(s.replace(/[$,+]/g,'').replace('−','-'))*100);
let annual=0;
for(let i=0;i<12;i++){
  chart[i].click();
  assert.equal(chart.filter(x=>x['aria-pressed']==='true').length,1);
  assert.equal(chart[i]['aria-pressed'],'true');
  const rows=data.sales[i];
  const sum=rows.reduce((s,[p,,q])=>s+data.prices[p]*q,0);
  assert.equal(cents(nodes['[data-total]'].textContent),sum);
  annual+=sum;
  for(let j=0;j<4;j++){
    products[j].click();
    assert.equal(nodes['[data-product]'].textContent,data.products[j]);
    assert.equal(products.filter(b=>b['aria-pressed']==='true').length,1);
    const qty=m=>data.sales[m].filter(x=>x[0]===j).reduce((s,r)=>s+r[2],0);
    assert.equal(nodes['[data-share]'].textContent,(qty(i)*data.prices[j]/sum*100).toFixed(1)+'%');
    const [units,money,change]=fields[j].cells;
    assert.equal(+units.textContent,qty(i));
    assert.equal(cents(money.textContent),qty(i)*data.prices[j]);
    if(i)assert.equal(change.textContent==='—'?0:cents(change.textContent),(qty(i)-qty(i-1))*data.prices[j]);
    else assert.equal(change.textContent,'—');
  }
  assert.equal(nodes['[data-brief]'].href,'request.html?service=dashboard#shop-'+data.months[i]);
}
assert.equal(annual,1249750);
chart[11].keydown({key:'ArrowRight',preventDefault(){}});
assert(chart[0].focused && chart[0]['aria-pressed']==='true');
console.log('12 months, 48 product totals and changes, keyboard wrap, selected month to brief, $12,497.50 annual sales.');

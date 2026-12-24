// Run the actual animation controller on a deterministic clock, without a
// renderer or a network connection. A separate browser check covers painting.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
function mount(still){
  let now=0,next=0,cb;
  const frames=new Map(), events={};
  const motion={matches:still,addEventListener(type,func){this[type]=func}};
  const element=()=>({
    style:{setProperty(k,v){this[k]=v}},dataset:{},classList:{add(v){this[v]=true}},
    setAttribute(k,v){this[k]=v},addEventListener(k,f){this[k]=f},
    querySelector(s){return this[s]??=element()}
  });
  const scene=element(), source=()=>scene;
  const nodes={};
  scene.querySelector=s=>nodes[s]??=element();
  const tabs=[element(),element(),element()], layers=Array.from({length:5},element);
  const el=k=>scene.querySelector('[data-'+k+']');
  el('beats').querySelectorAll=()=>tabs;
  el('art').querySelectorAll=()=>layers;
  el('art').querySelector('canvas').getContext=()=>null;
  class Observer {constructor(f){cb=f}observe(){}}
  const document={hidden:false,addEventListener(k,f){events[k]=f}};
  const window={matchMedia:()=>motion,IntersectionObserver:Observer};
  const ctx=vm.createContext({window, document, IntersectionObserver:Observer,
    requestAnimationFrame:f=>{frames.set(++next,f);return next},
    cancelAnimationFrame:id=>frames.delete(id)});
  for(const f of ['sales-demo.js','shop-art.js','shop-story.js'])vm.runInContext(read(f),ctx);
  const {prices,products,sales,months}=window.sfShopData;
  const rows=sales.map(lines=>{
    const units=[0,0,0,0];
    lines.forEach(([k,,q])=>units[k]+=q);
    const revenue=units.map((n,i)=>n*prices[i]);
    return {units,revenue,total:revenue.reduce((a,b)=>a+b),count:units.reduce((a,b)=>a+b)};
  });
  const render=window.sfShopStory(source(),{rows,months,products});
  const show=()=>cb([{intersectionRatio:.8}]);
  const tick=(n,ms=1000/60)=>{
    for(let i=0;i<n;i++){
      now+=ms;assert(frames.size<=1,'two simultaneous animation loops');
      const queue=[...frames.values()];frames.clear();queue.forEach(f=>f(now));
      layers.forEach(l=>assert(!/NaN|Infinity/.test(l.style.transform)));
    }
  };
  const visible=()=>layers.map((l,i)=>l.style.visibility==='visible'?i:-1).filter(i=>i>=0);
  return {focus:window.sfShopFocus,render,show,tick,visible,rows,el,tabs,frames,document,events,motion};
}
const cents=val=>Math.round(Number(val.replace(/[$,]/g,'').replace('−','-'))*100);
for(const still of [false,true]) {
  const {focus,render,show,tick,visible,rows,el,tabs,frames,document,events,motion}=mount(still);
  render(5,0);show();tick(65);
  assert.deepEqual(visible(),[0]);
  assert.equal(el('amount').textContent,'+$392');
  assert.equal(el('action').textContent,still?'Play':'Pause');
  if(!still){
    el('play').click();tick(360);
    assert.equal(frames.size,0);assert.deepEqual(visible(),[0]);
    el('play').click();
    document.hidden=true;events.visibilitychange();tick(300);
    assert.equal(frames.size,0);assert.deepEqual(visible(),[0]);
    document.hidden=false;events.visibilitychange();tick(280);
    assert.deepEqual(visible(),[1,2,3]);
    assert.equal(el('amount').textContent,'−$355');
    tick(360);assert.deepEqual(visible(),[4]);assert.equal(el('amount').textContent,'+$37');
    assert.equal(el('action').textContent,'Pause');assert.equal(frames.size,1);
    tick(150);assert.deepEqual(visible(),[0]);assert.equal(el('amount').textContent,'+$392');
    tick(780);assert.deepEqual(visible(),[0]);assert.equal(frames.size,1);
    render(7,focus(7));tick(45);assert.deepEqual(visible(),[3]);
    tick(290);assert.deepEqual(visible(),[0,1,2]);
    tabs[2].click();tick(44);assert.deepEqual(visible(),[4]);
    tick(310);assert.deepEqual(visible(),[3]);assert.equal(frames.size,1);
    motion.matches=true;motion.change();assert.equal(frames.size,0);
    motion.matches=false;
  } else {
    tick(960);assert.deepEqual(visible(),[0]);assert.equal(frames.size,0);
  }
  // This pins the fictional workbook facts behind all twelve editorial captions.
  const expected=[[7,8,5,9],[7,7,9,19],[12,12,12,18],[12,13,12,6],[6,12,14,13],[14,3,17,2],
    [8,12,20,2],[12,19,13,13],[12,12,4,9],[10,14,5,7],[16,12,19,8],[17,17,12,14]];
  const openings=new Set();
  for(let i=0;i<12;i++){
    assert.deepEqual(rows[i].units,expected[i]);
    assert.deepEqual(rows[i].revenue,expected[i].map((q,k)=>q*[4900,1250,900,2450][k]));
    if(i)assert.notEqual(focus(i),focus(i-1));
    render(i,focus(i));tick(43);
    assert.deepEqual(visible(),[focus(i)]);
    openings.add(el('detail').textContent);
  }
  assert.equal(openings.size,12);
  for(let i=0;i<12;i++)for(let j=0;j<4;j++) {
    render(i,j);tick(40);
    const a=rows[i],b=rows[i-1],delta=a.total-(b?.total??0),change=a.revenue[j]-(b?.revenue[j]??0);
    const values=tabs.map(t=>cents(t.querySelector('b').textContent));
    assert.deepEqual(values,[change,delta-change,delta]);
    assert.deepEqual(visible(),[j]);
    for(const k of [1,2,0]){
      tabs[k].click();tick(40);
      assert.equal(cents(el('amount').textContent),values[k]);
      assert.deepEqual(visible(),k===0?[j]:k===2?[4]:[0,1,2,3].filter(p=>p!==j));
      assert.equal(tabs.filter(t=>t['aria-pressed']==='true').length,1);
      assert.equal(frames.size,0);
    }
  }
  for(let i=0;i<10;i++){render(i,i%4);tick(2);}
  tick(40);assert.deepEqual(visible(),[1]);assert.equal(frames.size,0);
}
console.log('Sales story passed. 48 selections × 3 scenes, motion and still modes, 12 distinct findings, continuous autoplay, pause, resume, hidden tab, interrupted transitions and January baseline.');

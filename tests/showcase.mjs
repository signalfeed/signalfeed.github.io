import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import vm from 'node:vm';
const html = readFileSync('data-studio.html','utf8');
assert.doesNotMatch(html, /href="[^"]+\.(png|svg)"/);
assert.doesNotMatch(html, /\blamps?\b|example=(tickets|routes)|studio\/(mix|pricing|dashboard|infographic)\.png/i);
assert.match(html, /request\.html\?example=sales/);
assert.equal(html.split('https://signalfeed.dev/assets/og/orbit-studio.jpg').length,3);
assert.match(html,/Moon globes.*52\.1%.*24\.8%/);
for (const key of ['dashboard','pricing','mix','infographic']) {
  assert(html.includes('src="assets/studio/orbit-' + key + '.svg"'));
}
assert.match(html, /src="assets\/studio\/research\.png"/);
assert.match(html, /<script defer src="showcase.js\?v=3"/);
assert.match(html, /id="gallery-tools"/);
assert.match(html, /id="gallery-view"/);
assert.match(html, /href="assets\/studio\/sales-example.xlsx\?v=3" download/);
assert.match(html, /href="https:\/\/www.osti.gov\/biblio\/3374245"/);
assert.match(readFileSync('studio.css','utf8'), /prefers-reduced-motion:no-preference/);
class Stub {
  constructor() { this.children = []; this.handlers = {}; this.nodes = {}; this.dataset = {}; }
  querySelector(key) { return key==='figure' ? this.children[0] : (this.nodes[key] ??= new Stub()); }
  querySelectorAll(key) { return this.children; }
  closest() { return this; }
  cloneNode() { const child = new Stub();child.dataset = {...this.dataset};return child; }
  append(...args) { this.children.push(...args); }
  replaceChildren(...args) { this.children = args; }
  remove() { this.removed = true; }
  removeAttribute(k) { delete this[k]; }
  setAttribute(k,v) { this[k] = v; }
  addEventListener(k,callback) { this.handlers[k] = callback; }
  contains(target) { return this.children.includes(target); }
  focus() { this.focused = true; }
  showModal() { this.open = true; }
  close() { this.open = false;this.handlers.close(); }
}
const groups = [...html.matchAll(/<section id="(\w+)"[\s\S]*?<\/section>/g)].map(([body,id]) => {
  const group = new Stub();
  group.id = id;
  for (const [,title,path] of body.matchAll(/<figure data-example="([^"]+)">\s*<img src="([^"]+)"/g)) {
    assert(existsSync(path), 'Missing gallery image ' + path);
    const item = new Stub();
    item.dataset.example = title;
    group.append(item);
  }
  return group;
});
assert.equal(groups.length,4);
const dialog = new Stub();
const template = {content:{firstElementChild:new Stub()}};
const host = new Stub();
host.children = [...groups];
host.scrollIntoView=()=>{};
host.classList={add(){}};
const links = groups.map(g=>Object.assign(new Stub(),{search:'?service='+g.id}));
const document = Object.assign(new Stub(),{querySelectorAll:()=>links,createElement:()=>new Stub(),
  getElementById:id=>({'gallery-view':dialog,'studio-examples':host,'gallery-tools':template})[id]});
const motion = Object.assign(new Stub(),{matches:false});
const window = Object.assign(new Stub(),{matchMedia:()=>motion});
const location = {hash:'#pricing'};
function update(_,__,url){location.hash=url;}
let tick;
vm.runInNewContext(readFileSync('showcase.js','utf8'),{document,window,location,URLSearchParams,history:{pushState:update,replaceState:update},
  setInterval:fn=>{ tick=fn;return 7; },clearInterval:()=>{tick=null;}});
const gallery=host.children.at(-1);
const [bar,stage,rail] = gallery.children;
const current = () => stage.children[0].dataset.example;
function check(service) {
  assert.deepEqual(groups.filter(g=>!g.hidden).map(g=>g.id),[service]);
  assert.deepEqual(links.filter(link=>link['data-example-active']==='true').map(link=>new URLSearchParams(link.search).get('service')),[service]);
  assert.equal(rail.children.filter(b=>b['aria-pressed']==='true').length,1);
}
assert.equal(current(),'Discount analysis');
check('pricing');
assert(!tick);
const visited = new Set();
for (const service of ['pricing','research','infographic','dashboard','pricing']) {
  visited.add(current());
  bar.querySelector('[data-next]').handlers.click();
  check(service);
  if (visited.size===1) assert.equal(current(),'Product mix');
}
assert.equal(visited.size,5);
bar.querySelector('[data-back]').handlers.click();
check('dashboard');
host.handlers.keydown({key:'ArrowRight',preventDefault(){}});
check('pricing');
stage.handlers.touchstart({touches:[{clientX:140,clientY:50}]});
stage.handlers.touchend({changedTouches:[{clientX:40,clientY:45}]});
assert.equal(current(),'Product mix');
rail.children[3].handlers.click();
check('research');
bar.querySelector('[data-expand]').handlers.click();
assert(dialog.open);
assert.equal(dialog.querySelector('.showcase').children[0],gallery);
dialog.handlers.keydown({key:'ArrowRight',preventDefault(){}});
dialog.querySelector('[data-close]').handlers.click();
assert(!dialog.open);
check('infographic');
const play=bar.querySelector('[data-play]');
play.handlers.click();
assert(tick);
tick();check('dashboard');
host.handlers.focusin({target:rail.children[2]});
assert(!tick);
motion.matches=true;
motion.handlers.change();
assert(play.hidden);
play.handlers.click();
assert(!tick);
for (const group of groups) {
  const link = links.find(a => a.search === '?service=' + group.id);
  assert(!link.handlers.click);
  assert(html.includes('href="request.html' + link.search + '"'));
  location.hash='#'+group.id;
  window.handlers.hashchange();
  check(group.id);
}
console.log('One five-frame gallery synchronized with four service offers, hashes, playback, reduced motion, keyboard, swipe and enlarged views in a DOM stub.');

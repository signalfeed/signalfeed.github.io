// Exercise real gallery links, earlier proposal URLs and browser history offline.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('work/index.html', 'utf8');
const links = [...html.matchAll(/<a href="(#[\w-]+)" data-group="(\w+)">([^<]+)<\/a>/g)]
  .map(([,hash,group,title]) => ({
    hash, dataset: {group}, textContent: title.replaceAll('&amp;', '&'),
    setAttribute(k,v) { this[k] = v; },
    removeAttribute(k) { delete this[k]; },
    focus() { document.activeElement = this; }
  }));
assert.deepEqual(links.map(a => a.textContent),
  ['All work', 'Video editing', 'Design & motion', 'Analysis', 'Strategy & planning', 'Web & tools']);

const pieces = [...html.matchAll(/data-groups="([^"]+)"(?: data-formats="([^"]+)")?>\s*<a class="peek" href="\/work\/([\w-]+)\/"/g)]
  .map(([,groups,formats,id]) => ({id,dataset:{groups,formats}}));
const labels = [...html.matchAll(/data-format="(\w+)" hidden>([^<]+)<\/span>/g)]
  .map(([,format,textContent]) => ({dataset:{format},textContent}));
assert.match(html, /id="format-note" hidden>.*href="#design">Show all design &amp; motion/);
const broaden = {};
const nav = {hidden:true,querySelectorAll:()=>links};
const note = {querySelectorAll:()=>labels,contains:node=>node===broaden};
const status = {};
const document = {
  querySelector:()=>nav, querySelectorAll:()=>pieces,
  getElementById:id=>({'format-note':note,status})[id]
};
const handlers = {};
const window = {addEventListener:(name,fn)=>handlers[name]=fn};
const location = {hash:'#motion'};
vm.runInNewContext(readFileSync('work/browse.js','utf8'), {document,window,location});

const motion = 'a-roll-of-color drei-etagen three-finishes print-run foldmark giltleaf kite-season on-mic ligne-d-or window-seat et-derriere turn-to-shine pocket-check flow-test cabina-33 a-ton-tour elevation two-days-club quarter-turn follow-the-light fanfold pocket-post before-we-go quarter-light the-intern milwaukee-sunset bellwing-48 table-eleven first-light out-for-coffee front-row photo-finish pocket-star four-crossings light-bench time-in-space night-count demi-jour entracte buttonwood teeth pelagic upper-circle which-ticket sunnow lantern-quay two-wheels rent alder-row heron-song driftleaf pricefold loop-juniors';
const brand = 'nacre-court midnight-shift side-note ecume fanfold wrenfold pearfold sunnow heron-song driftleaf sunday-squeeze pricefold loop-juniors';
const print = 'nacre-court second-look alibi lost-hours night-porter fold fanfold bec-bain the-other-rush two-grams-short one-good-turn curva-do-farol graphic-stories wrenfold duck-pier extra-time sun-print first-refill getting-there row-b sixth-editor four-or-all kite-brook two-spoons first-shift narrows kitewake woodway';
const design = [...new Set([motion,brand,print].join(' ').split(' '))].join(' ');
const analysis = 'print-run flow-test four-rows side-b rollwerk comet-roll milwaukee-sunset table-eleven the-other-rush four-crossings light-bench time-in-space night-count spule duck-pier extra-time sun-print first-refill getting-there row-b sixth-editor four-or-all kite-brook which-ticket missing-400 pearfold ten-minute-gap window-7 open-night volume cart-margin cash-timing day-rates energy-scenarios inventory-plan rent missing-hour sales kitewake invoices';
const web = 'demi-jour side-b rollwerk ten-minute-gap window-7 open-night cart-margin cash-timing day-rates after-dark missing-hour sales inventory-plan packing invoices';
const all = [...new Set([design,analysis,web].join(' ').split(' '))].join(' ');

function expect(group, ids, format) {
  assert.equal(nav.hidden,false);
  assert.deepEqual(links.filter(a=>a['aria-current']==='true').map(a=>a.dataset.group),[group]);
  assert.equal(note.hidden,!format);
  assert.deepEqual(labels.filter(label=>!label.hidden).map(label=>label.textContent),format ? [format] : []);
  const shown = pieces.filter(p=>!p.hidden).map(p=>p.id);
  assert.deepEqual(shown.sort(),ids.split(' ').sort());
  const name = format || links.find(a=>a.dataset.group===group).textContent;
  assert.equal(status.textContent, name + ', ' + shown.length + ' examples');
}
function go(hash, event='hashchange') {
  location.hash = hash;
  handlers[event]();
}
expect('design',motion,'Motion');
document.activeElement = broaden;
go('#design');
expect('design',design);
assert.equal(document.activeElement.hash,'#design');
go('#brand','pageshow');
expect('design',brand,'Brand design');
go('#print');
expect('design',print,'Print');
go('#editing');
expect('editing','a-roll-of-color drei-etagen three-finishes print-run foldmark giltleaf kite-season on-mic ligne-d-or window-seat et-derriere turn-to-shine pocket-check flow-test the-intern a-ton-tour before-we-go table-eleven first-light front-row cabina-33 out-for-coffee elevation');
go('#analysis');
expect('analysis',analysis);
go('#planning');
expect('planning','spule missing-400 pearfold first-shift ten-minute-gap window-7 open-night volume cart-margin cash-timing day-rates rent inventory-plan');
go('#web');
expect('web',web);
for (const hash of ['#all','','#unknown','#constructor']) {
  go(hash);
  expect('all',all);
}

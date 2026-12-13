// Export checks for the free checker. No network, file picker or real clipboard.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../checker.js', import.meta.url), 'utf8');
function mount() {
  const elements = new Map();
  function getElementById(id) {
    if (!elements.has(id)) elements.set(id, {addEventListener() {}});
    return elements.get(id);
  }
  const checker = vm.runInNewContext(source + '\n({ renderSingle, renderBatch, summaryText, csvCell, csv: () => batchCSV(view.list) })',
    {document: {getElementById}});
  return {...checker, html: () => getElementById('results').innerHTML};
}
const partial = {name:'Archive.pdf', pages:301, checked:300, fails:1, reviews:0,
  rows:[['Structure tags','bad','No structure tags detected.']],
  fixes:[{label:'Structure tags',action:'Check the tag tree.',url:'automatic-pdf-accessibility-rebuild.html'}]};
const empty = {name:'Empty.pdf', error:'The file is empty.'};

test('Batch UI, summary and export agree on failed files and partial coverage', () => {
  const app = mount();
  app.renderBatch([partial,empty],[]);
  for (const s of [app.html(),app.summaryText()]) {
    assert.match(s, /2 selected · 1 checked · 1 not checked/);
    assert.match(s, /First 300 of 301 pages checked/);
    assert.match(s, /Empty\.pdf/);
  }
  assert.match(app.summaryText(), /https:\/\/signalfeed.dev\/automatic-pdf-accessibility-rebuild\.html/);
  assert.ok(app.csv().startsWith('\ufefffile,pages,problems,review,signal,result,details,pages_checked\r\n'));
  assert.match(app.csv(), /Archive\.pdf,301,1,0,Structure tags,Problem,No structure tags detected\.,300\r\n/);
  assert.match(app.csv(), /Empty\.pdf,,,,,Not checked,The file is empty\.,0\r\n/);
});
test('Unreadable batches have reasons and no false clean result', () => {
  const app = mount();
  app.renderBatch([empty,{name:'Broken.pdf',error:'Not a readable PDF.'}],[]);
  assert.match(app.html(), /None of these files could be checked/);
  assert.doesNotMatch(app.html(), /0 potential problems flagged|No structural problems|preflight_checker_result/);
  assert.match(app.summaryText(), /2 selected · 0 checked · 2 not checked/);
  assert.match(app.summaryText(), /Broken\.pdf\nNot checked\. Not a readable PDF\./);
  assert.equal(app.csv().match(/Not checked/g).length, 2);
});
test('Files past the limit are identifiable without processing extra PDFs', () => {
  const app = mount();
  app.renderBatch(Array(10).fill(partial),[{name:'Eleven.pdf'},{name:'Twelve.pdf'}]);
  assert.equal(app.html().match(/class='batch-item'/g).length,10);
  assert.match(app.summaryText(), /12 selected · 10 checked · 2 not checked/);
  for (const file of ['Eleven.pdf','Twelve.pdf']) {
    assert.ok(app.summaryText().includes(file));
    assert.ok(app.csv().includes(file+',,,,,Not checked,The batch limit is 10 files.'));
  }
});
test('Spreadsheet export preserves international text and quotes, and keeps file names as text', () => {
  const app = mount();
  assert.equal(app.csvCell('Été, "Budget".pdf'), '"Été, ""Budget"".pdf"');
  assert.equal(app.csvCell('Q1\rQ2.pdf'), '"Q1\rQ2.pdf"');
  for (const name of ['=June.pdf',' \t+July.pdf','@East.pdf','-West.pdf','＝Forecast.pdf']) {
    assert.equal(app.csvCell(name), "'"+name);
  }
  app.renderBatch([{...partial,name:'<b>Agenda</b>.pdf'}],[]);
  assert.doesNotMatch(app.html(), /<b>Agenda/);
  assert.ok(app.html().includes('&lt;b&gt;Agenda&lt;/b&gt;.pdf'));
});
test('Switching back to a single report clears batch rows and keeps the paid scope explicit', () => {
  const app=mount();
  app.renderBatch([empty,empty],[]);
  app.renderSingle(partial);
  assert.doesNotMatch(app.summaryText(), /Empty\.pdf/);
  assert.match(app.summaryText(), /First 300 of 301 pages checked/);
  assert.match(app.html(), /one public PDF up to 200 pages/);
  assert.match(app.html(), /https:\/\/signalfeed\.dev\/preflight\.html/);
  assert.match(app.html(), /\$49/);
});

test('Presentation avoids contradictory scan labels and empty disclosures', () => {
  const app=mount();
  const clear={...partial, pages:1, checked:1, fails:0, rows:[['Possible scanned pages','ok','No scans detected.']], fixes:[]};
  app.renderBatch([empty,clear],[]);
  assert.match(app.html(), /<div class='batch-item' id='batch-0'>/);
  assert.match(app.html(), /<details class='batch-item' id='batch-1' open>/);
  assert.doesNotMatch(app.html(), /Start with: No|swipe/i);
  assert.match(app.csv(), /Possible scanned pages,No flag,/);
  app.renderSingle(clear);
  assert.match(app.summaryText(), /Possible scanned pages — No flag — No scans detected\./);
  assert.doesNotMatch(app.html(), /swipe/i);
});

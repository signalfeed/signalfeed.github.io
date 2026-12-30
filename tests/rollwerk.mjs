import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

for (const lang of ['de','en']) {
  const html = readFileSync('work/rollwerk/' + (lang === 'de' ? 'de/' : '') + 'index.html', 'utf8');
  const rows = [...html.matchAll(/data-code="(.)" data-stock="(\d+)" data-rate="(\d+)"/g)]
    .map(([,code,stock,rate]) => ({dataset:{code,stock,rate}, left:{}, querySelector() {return this.left;}}));
  const buttons = [...html.matchAll(/data-min="(\d+)"/g)].map(([,min]) => ({
    dataset:{min}, addEventListener(_,fn) {this.run=fn;}, setAttribute(_,v) {this.active=v;}
  }));
  const fields = {'#rw-eta':{},'#rw-result':{},'#rw-picker':{hidden:true}};
  const panel = {querySelectorAll:s => s === '.rw-row' ? rows : buttons,
    querySelector:s => fields[s],style:{setProperty(_,x){this.eta=x;}}};
  const document = {documentElement:{lang},querySelector:() => panel};
  vm.runInNewContext(readFileSync('work/rollwerk/model.js','utf8'), {document});
  assert.equal(fields['#rw-picker'].hidden,false);
  const values = [[300,100,600],[180,0,450],[120,-50,375],[0,-150,225],[-60,-200,150]];
  assert.equal(rows.length,3);
  for (const i of [4,1,3,0,2]) {
    buttons[i].run();
    const minutes = buttons[i].dataset.min;
    const result = fields['#rw-result'].textContent;
    assert.equal(fields['#rw-eta'].textContent,'08:'+minutes);
    assert.ok(result.includes('08:'+minutes));
    assert.ok(Math.abs(parseFloat(panel.style.eta) * 0.6 - Number(minutes)) < 1e-8);
    assert.equal(buttons.filter(b=>b.active==='true').length,1);
    assert.equal(buttons[i].active,'true');
    values[i].forEach((n,j) => {
      assert.equal(rows[j].dataset.state,n===0?'exact':n<0?'short':'ok');
      if (n) assert.ok(rows[j].left.textContent.startsWith(Math.abs(n)+' m '));
      if (n<0) assert.ok(result.includes(Math.abs(n)+' m'));
      if (!n) assert.ok(result.includes(lang==='de'?'keinen Puffer':'no buffer'));
    });
  }
}

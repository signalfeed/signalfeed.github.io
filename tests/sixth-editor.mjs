import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('scripts/sixth-editor.inc', 'utf8');
const nodes = new Map([...html.matchAll(/id="(sx-[a-z]+)"/g)]
  .map(([, name]) => ['#' + name, {}]));
const count = nodes.get('#sx-count');
const keep = nodes.get('#sx-team');
const choice = {value: 'member'};
const options = {
  hidden: true,
  addEventListener(name, handler) {
    assert.equal(name, 'change');
    this.change = handler;
  }
};
nodes.set('.sx-options', options);
nodes.set('[name="sx-role"]:checked', choice);
count.value = html.match(/<option selected>(\d+)<\/option>/)[1];
const panel = {querySelector: selector => nodes.get(selector)};
const document = {querySelector(selector) {
  assert.equal(selector, '.sixth-editor .sx-panel');
  return panel;
}};
const window = {addEventListener(name, handler) {
  assert.equal(name, 'pageshow');
  this.onShow = handler;
}};
vm.runInNewContext(fs.readFileSync('work/sixth-editor/model.js', 'utf8'), {document, window});
const read = key => nodes.get('#sx-' + key).textContent;
assert.equal(options.hidden, false);
assert.equal(read('difference'), '$75 more a month');
for (const item of ['now', 'next', 'difference', 'why']) {
  assert.ok(html.includes('id="sx-' + item + '">' + read(item) + '<'), item);
}
const seats = [...html.matchAll(/<option(?: selected)?>(\d+)<\/option>/g)].map(m => Number(m[1]));
assert.deepEqual(seats, Array.from({length: 12}, (_, i) => i + 3));
for (const n of seats) {
  for (const team of [true, false]) {
    for (const member of [true, false]) {
      count.value = String(n);
      keep.checked = team;
      choice.value = member ? 'member' : 'reviewer';
      options.change();
      const next = n + Number(member);
      const expected = !member ? 0 : team || n > 5 ? 25 : n === 5 ? 75 : 15;
      assert.equal(read('difference'), expected ? '$' + expected + ' more a month' : '$0 extra a month');
      const rate = team || n >= 6 ? 25 : 15;
      assert.ok(read('now').endsWith('= $' + rate * n));
      assert.ok(read('next').endsWith('= $' + (rate * n + expected)));
      assert.equal(read('next').startsWith('Team · ' + next + ' ×'), team || next >= 6);
      if (!member) assert.match(read('why'), /Share link/);
      if (expected === 75) assert.match(read('why'), /\$50.*\$25/);
    }
  }
}
count.value = '4';
choice.value = 'member';
window.onShow();
assert.equal(read('difference'), '$15 more a month');

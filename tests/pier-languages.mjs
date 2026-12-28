import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = fs.readFileSync('work/lantern-quay/pier.js', 'utf8');
for (const lang of ['en','fr']) {
  const create = () => ({
    addEventListener(event, fn) { this[event] = fn; },
    setAttribute(name, value) { this[name] = value; }
  });
  const go = create(), watch = create(), status = create(), grace = {value:3};
  const field = {...create(), querySelector: () => grace};
  const canvas = {...create(), getContext:() => ({
    createImageData: (w,h) => ({data:new Uint8ClampedArray(w*h*4)}),
    putImageData() {}
  })};
  const elements = {'#go':go,'#watch':watch,'#jump-status':status,fieldset:field,canvas};
  const panel = {...create(),querySelector:k=>elements[k],hidden:true};
  const link = {hidden:true};
  const document = {...create(),documentElement:{lang},getElementById:k=>k==='play'?panel:link};
  let step;
  vm.runInNewContext(src,{document, performance:{now:()=>0},cancelAnimationFrame(){},
    requestAnimationFrame(fn) {step=fn;return 1;}});
  assert.equal(panel.hidden,false);
  assert.equal(link.hidden,false);
  go.click();
  assert.equal(go.textContent,lang==='fr'?'Sauter':'Jump');
  panel.keydown({key:'Escape'});
  assert.equal(go.textContent,lang==='fr'?'Courir':'Run');
  watch.click();
  step(8000);
  assert.match(status.textContent,lang==='fr'?/phare est allumé/:/lighthouse is lit/);
  grace.value=0;
  field.change();
  watch.click();
  step(8000);
  assert.match(status.textContent,lang==='fr'?/Ajoutez 50/:/50 ms of leeway/);
  assert.equal(canvas['aria-label'],status.textContent);
}

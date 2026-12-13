import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = path => fs.readFileSync(path,'utf8');
const html = read('request.html');
const services = [...html.matchAll(/<option value="(\w+)"/g)].map(m=>m[1]);
assert.deepEqual(services,['other','dashboard','pricing','research','infographic','pdf']);
assert(!/docs\.google|forms\.gle/.test(html+read('request.js')+read('request-send.js')));
const home = read('index.html');
assert(!home.includes('href="#request"'));
assert.equal((home.match(/href="request.html">Start a project/g)||[]).length,4);
for(const id of services) assert(home.includes('request.html?service='+id));
const studio = read('data-studio.html');
assert(!studio.includes('docs.google'));
for (const k of services.slice(1,5)) assert.equal(studio.split('href="request.html?service='+k+'"').length,3);
const topics = {pdf:['report','snapshot','partner','preflight'],other:['benchmark','permit','prices']};
function app(key, outcome) {
  const handlers={}, calls=[], nodes={};
  const node=id=>nodes[id]??={value:'',textContent:'',children:[],dataset:{},events:{},
    setCustomValidity(s){this.error=s},replaceChildren(){this.children=[]},append(...items){this.children.push(...items)},
    addEventListener(name,fn){this.events[name]=fn;handlers[name]=fn},focus(){this.focused=true},querySelector:node,
    setAttribute(key, value){this[key]=value},querySelectorAll:()=>[],scrollIntoView(){},
    showModal(){this.open=true},close(){this.open=false},click(){this.clicked=true}};
  const controls=Object.fromEntries(['service','message','email','website','organization','source','deadline','budget','materials','requirements'].map(k=>[k,node(k)]));
  controls.service.value='other';
  controls.message.value=' Test only ';controls.email.value='example@example.invalid';
  const boxes=[...html.matchAll(/name="output" value="([^"]+)"/g)].map(m=>({value:m[1]}));
  assert.equal(boxes.length,8);
  const form=node('project-request');
  Object.assign(form,{elements:controls,querySelectorAll:q=>q.endsWith(':checked')?boxes.filter(b=>b.checked):q.includes('output')?boxes:Object.values(controls),
    reportValidity:()=>!controls.message.error&&!controls.source.error&&(!controls.source.required||!!controls.source.value),
    reset(){controls.message.value=''}});
  const context=vm.createContext({document:{getElementById:node,createElement:node},window:node('window'),location:{search:key?'?service='+key:''},
    URLSearchParams,URL:class extends URL {
      static createObjectURL(blob){ node('a').downloadBlob=blob; return 'blob:offline'; }
      static revokeObjectURL(){}
    },Blob,AbortController,clearTimeout,setTimeout:fn=>setTimeout(fn,5),
    fetch:async(url,opts)=>{
      calls.push(JSON.parse(opts.body));
      assert.equal(opts.credentials,'omit');assert.equal(opts.method,'POST');assert(url.startsWith('https://formsubmit.co/ajax/'));
      if(outcome==='network')throw Error();
      if(outcome==='timeout')return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error())));
      return {ok:outcome!=='http',json:async()=>{if(outcome==='bad')throw Error();return {success:outcome==='http'?true:outcome}}};
    }});
  for (const path of ['request.js','studio-entry.js','request-send.js']) vm.runInContext(read(path),context);
  return {submit:()=>handlers.submit({preventDefault(){}}),controls,calls,handlers,node,form,boxes};
}
for (const key of ['', 'other', 'invalid', 'other&topic=partner']) {
  const a=app(key,true);
  assert(a.node('service-offer').hidden);
  assert(!a.node('project-terms').hidden && !a.node('budget-field').hidden);
  assert(!a.node('brief-hint').hidden);
  assert(a.controls.message.required && !a.controls.source.required);
  assert(!a.calls.length);
  await a.submit();
  assert.equal(a.calls[0].service,'Custom project or question');
  assert.equal(a.calls[0].email,'example@example.invalid');
  assert(!('timing' in a.calls[0]) && !('budget' in a.calls[0]));
}
{
  const a=app('',true);
  const optional={
    deadline:'Next quarter', budget:'USD 300–500', materials:'5 files weekly', requirements:'Opens on mobile',
    organization:'Example Co', source:'https://example.org/'
  };
  for (const [key,value] of Object.entries(optional)) a.controls[key].value=' '+value+' ';
  a.boxes[4].checked=true;
  a.boxes[5].checked=true;
  a.handlers.change({target:{name:'output'}});
  assert.match(a.node('combination-note').textContent,/tailored document/);
  a.node('save-brief').events.click();
  assert(!a.calls.length);
  const draft=await a.node('a').downloadBlob.text();
  assert.match(draft,/Budget\nUSD 300–500/);
  assert.match(draft,/Website or app, Automation/);
  await a.submit();
  for (const [key,value] of Object.entries(optional)) {
    assert(draft.includes(value));
    assert.equal(a.calls[0][({deadline:'timing',source:'public_link'})[key] || key],value);
  }
}
for (const key of services) {
  const a=app(key,key==='pdf'?true:'true');
  assert.equal(a.controls.service.value,key);
  a.node('open-samples').events.click();
  assert(a.node('samples').open);
  const slides=new Set();
  for(let i=0;i<6;i++){
    const slide=a.node('sample-art').src;
    assert(fs.existsSync(slide));slides.add(slide);a.node('sample-next').events.click();
  }
  a.node('sample-close').events.click();
  assert(!a.node('samples').open);
  assert.equal(slides.size,6);
  assert(slides.has('assets/studio/night-network.webp'));
  assert.equal(a.controls.service.value,key);
  if(key!=='other') assert(a.node('request-scope').children.length);
  a.node('save-brief').events.click();assert(a.node('a').clicked);assert(!a.calls.length);
  await Promise.all([a.submit(),a.submit()]);
  assert.equal(a.calls.length,1);assert.equal(a.calls[0].message,'Test only');
  assert.equal(a.calls[0].source,'project-inquiry');
  assert.equal(a.form.dataset.sent,'true');assert(a.node('request-status').focused);
}
for (const [service,keys] of Object.entries(topics)) for (const topic of keys) {
  const a=app(service+'&topic='+topic,true);
  assert.equal(a.controls.service.value,topic);
  assert(!a.node('service-offer').hidden);
  a.controls.deadline.value='This month';
  if (['snapshot','report'].includes(topic)) {
    a.controls.message.value='';await a.submit();assert.equal(a.calls.length,0);
    a.controls.source.value='https://example.org/';
  }
  await a.submit();assert.equal(a.calls.length,1);
  assert(!a.calls[0].service.startsWith('Custom'));
  assert.equal('timing' in a.calls[0],!['report','snapshot'].includes(topic));
}
for(let mask=1;mask<256;mask++){
  const a=app('other',true);
  a.boxes.forEach((box,i)=>box.checked=!!(mask&(1<<i)));
  a.handlers.change({target:{name:'output'}});
  const selected=a.boxes.filter(b=>b.checked);
  if(selected.length>1)assert(a.node('combination-note').textContent.includes('quote'));
  await a.submit();assert.equal(a.calls[0].outputs,selected.map(b=>b.value).join(', '));
}
for(const result of ['network','timeout','http','bad',false,'false',undefined]) {
  const a=app('pricing',result);await a.submit();
  assert.equal(a.controls.message.value,' Test only ');assert(!a.controls.message.disabled);
  assert(!a.form.dataset.sent);assert.match(a.node('request-status').textContent,/couldn’t confirm/);
  await a.submit();assert.equal(a.calls.length,2);
}
for(const [field,value] of [['source','javascript:test'],['source','https://a:b@host.test'],['message',' '],['website','spam'],['service','constructor']]){
  const a=app('dashboard',true);a.controls[field].value=value;await a.submit();assert.equal(a.calls.length,0);
}
const a=app('invalid',true);assert.equal(a.controls.service.value,'other');
a.boxes[0].checked=true;a.controls.budget.value='hidden budget';
a.controls.service.value='pricing';a.handlers.change({target:{name:'service'}});
assert.match(a.node('request-scope').children[0].textContent,/5 calendar days/);
assert.equal(a.controls.message.value,' Test only ');
await a.submit();assert(!('outputs' in a.calls[0]));assert(!('budget' in a.calls[0]));
const privateContext={document:{documentElement:{hasAttribute:k=>k==='data-private-request'}}};
assert(html.includes('data-private-request'));
vm.runInNewContext(read('analytics.js'),privateContext);assert(!privateContext.window);
console.log('Verified direct routes, all 255 output selections, specialty prompts, draft downloads, gallery, input checks, retry and analytics isolation.');

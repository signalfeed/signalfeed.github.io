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
const topics = {pdf:['report','snapshot','partner','preflight'],other:['benchmark','permit']};
function app(key, outcome) {
  const handlers={}, calls=[], nodes={};
  const node=id=>nodes[id]??={value:'',textContent:'',children:[],dataset:{},events:{},
    setCustomValidity(s){this.error=s},replaceChildren(){this.children=[]},append(...items){this.children.push(...items)},
    addEventListener(name,fn){this.events[name]=fn;handlers[name]=fn},focus(){this.focused=true},querySelector:node,
    showModal(){this.open=true},close(){this.open=false},click(){this.clicked=true}};
  const controls=Object.fromEntries(['service','message','email','website','organization','source'].map(k=>[k,node(k)]));
  controls.service.value='other';
  controls.message.value=' Test only ';controls.email.value='example@example.invalid';
  const boxes=[...html.matchAll(/name="output" value="([^"]+)"/g)].map(m=>({value:m[1]}));
  assert.equal(boxes.length,4);
  const form=node('project-request');
  Object.assign(form,{elements:controls,querySelectorAll:q=>q.endsWith(':checked')?boxes.filter(b=>b.checked):q.includes('output')?boxes:Object.values(controls),
    reportValidity:()=>!controls.message.error&&!controls.source.error&&(!controls.source.required||!!controls.source.value),
    reset(){controls.message.value=''}});
  const context=vm.createContext({document:{getElementById:node,createElement:node},window:node('window'),location:{search:'?service='+key},
    URLSearchParams,URL,Blob,AbortController,clearTimeout,setTimeout:fn=>setTimeout(fn,5),
    fetch:async(url,opts)=>{
      calls.push(JSON.parse(opts.body));
      assert.equal(opts.credentials,'omit');assert.equal(opts.method,'POST');assert(url.startsWith('https://formsubmit.co/ajax/'));
      if(outcome==='network')throw Error();
      if(outcome==='timeout')return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error())));
      return {ok:outcome!=='http',json:async()=>{if(outcome==='bad')throw Error();return {success:outcome==='http'?true:outcome}}};
    }});
  for (const path of ['request.js','request-send.js']) vm.runInContext(read(path),context);
  return {submit:()=>handlers.submit({preventDefault(){}}),controls,calls,handlers,node,form,boxes};
}
for (const key of services) {
  const a=app(key,key==='pdf'?true:'true');
  assert.equal(a.controls.service.value,key);
  a.node('open-samples').events.click();
  assert(a.node('samples').open);
  const slides=new Set();
  for(let i=0;i<5;i++){
    const slide=a.node('sample-art').src;
    assert(fs.existsSync(slide));slides.add(slide);a.node('sample-next').events.click();
  }
  a.node('sample-close').events.click();
  assert(!a.node('samples').open);
  assert.equal(slides.size,5);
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
  if (['snapshot','report'].includes(topic)) {
    a.controls.message.value='';await a.submit();assert.equal(a.calls.length,0);
    a.controls.source.value='https://example.org/';
  }
  await a.submit();assert.equal(a.calls.length,1);
  assert(!a.calls[0].service.startsWith('Custom'));
}
for(let mask=1;mask<16;mask++){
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
a.boxes[0].checked=true;
a.controls.service.value='pricing';a.handlers.change({target:{name:'service'}});
assert.match(a.node('request-scope').children[0].textContent,/5 calendar days/);
assert.equal(a.controls.message.value,' Test only ');
await a.submit();assert(!('outputs' in a.calls[0]));
const privateContext={document:{documentElement:{hasAttribute:k=>k==='data-private-request'}}};
assert(html.includes('data-private-request'));
vm.runInNewContext(read('analytics.js'),privateContext);assert(!privateContext.window);
console.log('Verified direct routes, all 15 output selections, specialty prompts, draft downloads, gallery, input checks, retry and analytics isolation.');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = path => fs.readFileSync(path,'utf8');
const html = read('request.html');
const services = [...html.matchAll(/name="service" value="(\w+)"/g)].map(m=>m[1]);
assert.equal(services.length,6);
assert.match(html,/<noscript>[\s\S]*?docs.google.com\/forms/);
const home = read('index.html').split('<section id="request"')[1].split('</section>')[0];
assert(!home.includes('docs.google.com'));
for(const id of ['pdf','other']) assert(home.includes('request.html?service='+id));
function app(key, outcome) {
  const handlers={}, calls=[], nodes={};
  const node=id=>nodes[id]??={value:'',textContent:'',children:[],dataset:{},
    setCustomValidity(s){this.error=s},replaceChildren(){this.children=[]},append(...items){this.children.push(...items)},
    addEventListener(name,fn){handlers[name]=fn},focus(){this.focused=true},querySelector:node};
  const controls=Object.fromEntries(['service','message','email','website','organization','source'].map(k=>[k,node(k)]));
  controls.message.value=' Test only ';controls.email.value='example@example.invalid';
  const form=node('project-request');
  Object.assign(form,{elements:controls,querySelectorAll:()=>Object.values(controls),
    reportValidity:()=>!controls.message.error&&!controls.source.error,reset(){controls.message.value=''}});
  const context=vm.createContext({document:{getElementById:node,createElement:node},window:node('window'),location:{search:'?service='+key},
    URLSearchParams,URL,AbortController,clearTimeout,setTimeout:fn=>setTimeout(fn,5),
    fetch:async(url,opts)=>{
      calls.push(JSON.parse(opts.body));
      assert.equal(opts.credentials,'omit');assert.equal(opts.method,'POST');assert(url.startsWith('https://formsubmit.co/ajax/'));
      if(outcome==='network')throw Error();
      if(outcome==='timeout')return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error())));
      return {ok:outcome!=='http',json:async()=>{if(outcome==='bad')throw Error();return {success:outcome==='http'?true:outcome}}};
    }});
  for (const path of ['request.js','request-send.js']) vm.runInContext(read(path),context);
  return {submit:()=>handlers.submit({preventDefault(){}}),controls,calls,handlers,node,form};
}
for (const key of services) {
  const a=app(key,key==='pdf'?true:'true');
  assert.equal(a.controls.service.value,key);
  const ex=a.node('request-example');ex.open=true;a.handlers.toggle();
  assert.equal(ex.hidden,['other','pdf'].includes(key));
  if(!ex.hidden){
    assert(fs.existsSync(a.node('img').src));
    const slides=new Set();
    for(let i=0;i<5;i++){slides.add(a.node('img').src);a.handlers.click()}
    assert.equal(slides.size,5);
    assert.equal(a.controls.service.value,key);
  }
  assert(a.node('request-scope').children.length);
  await Promise.all([a.submit(),a.submit()]);
  assert.equal(a.calls.length,1);assert.equal(a.calls[0].message,'Test only');
  assert.equal(a.calls[0].source,'project-inquiry');
  assert.equal(a.form.dataset.sent,'true');assert(a.node('request-status').focused);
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
const a=app('invalid',true);assert(!a.controls.service.value);
a.controls.service.value='pricing';a.handlers.change({target:{name:'service'}});
assert.match(a.node('request-scope').children[0].textContent,/95/);
assert.equal(a.controls.message.value,' Test only ');
const privateContext={document:{documentElement:{hasAttribute:k=>k==='data-private-request'}}};
assert(html.includes('data-private-request'));
vm.runInNewContext(read('analytics.js'),privateContext);assert(!privateContext.window);
console.log('Passed all six routes, sample selection, input checks, duplicate prevention, failure recovery and analytics isolation.');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash, webcrypto} from 'node:crypto';
import {validateProjectRequest, formatProjectBrief} from '../data-portal/src/project-intake.js';
const read = path => fs.readFileSync(path,'utf8');
const html = read('request.html');
const services = [...html.matchAll(/<option value="(\w+)"/g)].map(m=>m[1]);
assert.deepEqual(services,['other','dashboard','pricing','research','infographic','pdf']);
assert.doesNotMatch(read('request-send.js')+read('intake-client.js')+html, /docs\.google\.com\/forms|forms\.gle|formsubmit\.co/i);
assert.doesNotMatch(read('request-send.js'), /form\.reset\s*\(/);
assert.equal((read('request-send.js').match(/HTMLFormElement\.prototype\.submit/g)||[]).length,1,'Only the explicit basic fallback uses native submission.');
assert.match(html,/id="send-basic">Send with the basic form<\/button>/);
assert.doesNotMatch(read('request-send.js')+html,/Paste it into the standalone|save or copy your brief and use our standalone/i);
assert.match(html, /id="request-recovery"/);
assert.doesNotMatch(html, /Try direct send instead|Direct sending is having trouble/);
assert.match(html, /id="send-label"(?! hidden)/);
for(const id of ['request-receipt','receipt-reference','receipt-email','receipt-brief','receipt-save'])assert(html.includes('id="'+id+'"'),'Missing branded receipt '+id);
const home = read('index.html');
assert(!home.includes('href="#request"'));
assert.equal((home.match(/href="request.html">Start a project/g)||[]).length,2);
assert(!home.split('</header>')[0].includes('Start a project'));
assert(home.includes('href="checker.html">Free PDF accessibility check'));
for(const id of services) assert(home.includes('request.html?service='+id));
const studio = read('data-studio.html');
assert(!studio.includes('docs.google'));
for (const k of services.slice(1,5)) assert.equal(studio.split('href="request.html?service='+k+'"').length,3);
const writtenTopics = {
  deck: ['PowerPoint slide deck', /slide count/, /audience/],
  variance: ['Budget vs. actuals', /categories/, /row counts/],
  mix: ['Sales mix analysis', /returns and discounts/, /products and periods/],
  scenario: ['Break-even analysis', /doesn’t predict demand/, /fixed costs, cost per unit/],
  competitors: ['Competitor comparison', /dated public sources/, /number of items/],
  jobs: ['Job postings spreadsheet', /links to employer listings/, /roles, locations and dates/],
  reporting: ['Monthly Excel reporting', /no subscription/, /rows per month/],
  inventory: ['Inventory reorder report', /No automatic purchases/, /thresholds, exceptions/],
  excel: ['Excel automation feasibility', /tested in your required Excel version/, /platform and Excel version/],
  invoices: ['Invoice reconciliation', /invoice number and amount/, /row count/],
  prices: ['Price list comparison', /exact product code/, /duplicate rules/]
};
const topics = {pdf:['report','snapshot','partner','preflight','sizing','pdfinventory','sizingdetails','pdfinventorydetails'],other:['benchmark','permit',...Object.keys(writtenTopics)]};
{
  const window={};
  vm.runInNewContext(read('catalog.js'),{window});
  const catalog=Array.from(window.sfCatalog);
  assert.deepEqual(catalog.map(item=>item.id),[
    'dashboard','monthly','presentation','research','infographic','consolidate','scenario','variance','pricing','mix','competitors','invoices',
    'inventory','cleanup','automation','cleanrows','formulas','customweb','pdfcheck','rebuild','pdfexcel','sizing'
  ]);
  const prices={dashboard:75, pricing:95, research:125, infographic:65, pdfcheck:49, sizing:149};
  assert.equal(new Set(catalog.map(item=>item.group)).size,4);
  for(const item of catalog){
    assert.equal(item.price,prices[item.id]??null);
    assert.equal(item.ready,item.id==='pdfcheck');
    assert(item.detail && item.timing);
  }
  assert.match(catalog.find(item=>item.id==='automation').detail,/testing in your required Excel version/);
  assert.match(catalog.find(item=>item.id==='inventory').detail,/No automatic purchases/);
}
// This fixture executes the real browser scripts against the backend's pure
// validation/format contract. Every fetch is intercepted; no live request is sent.
const fieldNames = {
  service:'Project', basket:'Requested items (USD)', reference:'Example reference', message:'Goal',
  outputs:'Ideas to explore', public_link:'Public link', timing:'Timing', budget:'Budget',
  materials:'Starting materials and volume', requirements:'Success criteria and requirements',
  organization:'Organization', email:'Reply email', entry:'Entry point'
};
const deliveryUrl='https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/project-request';
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const localBrief=data=>['SignalFeed.dev — Project brief',...Object.entries(fieldNames).filter(([key])=>data[key]).map(([key,label])=>label+'\n'+data[key])].join('\n\n');
const requestScripts=['request.js','studio-entry.js','intake-client.js','request-send.js'].map(path=>new vm.Script(read(path),{filename:path}));
let nextUuid=0;
const newUuid=()=>`00000000-0000-4000-8000-${(++nextUuid).toString(16).padStart(12,'0')}`;
function app(key, outcome=true, initialMessage=' Test only ', options={}) {
  const calls=[],nativeCalls=[],nodes={},lastCreated={},timers=new Map(),pendingResponses=[],receipts=new Map();
  let timerId=0;
  function makeNode(tag='div') {
    return {tag,value:'',textContent:'',children:[],dataset:{},events:{},listeners:{},disabled:false,hidden:false,
      setCustomValidity(s){this.error=s},
      replaceChildren(...items){this.children=[];this.append(...items)},
      append(...items){this.children.push(...items);for(const item of items)if(typeof item==='object')item.parentNode=this},
      appendChild(item){this.append(item);return item},
      remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(child=>child!==this)},
      addEventListener(name,fn){
        (this.listeners[name]??=[]).push(fn);
        this.events[name]=event=>{let result;for(const listener of this.listeners[name])result=listener(event);return result};
      },
      dispatchEvent(event){event.target??=this;this.events[event.type]?.(event);if(event.bubbles&&this.parentNode?.dispatchEvent)this.parentNode.dispatchEvent(event);return true},
      focus(){this.focused=true},querySelector:node,setAttribute(key,value){this[key]=String(value)},removeAttribute(key){delete this[key]},
      querySelectorAll(){return []},scrollIntoView(){},
      showModal(){this.open=true},close(){this.open=false},click(){this.clicked=true;return this.events.click?.({preventDefault(){}})}
    };
  }
  function node(id){return nodes[id]??lastCreated[id]??(nodes[id]=Object.assign(makeNode(),{id}));}
  class NativeForm {
    submit(){
      assert.equal(this.action,deliveryUrl+'-form');
      assert.equal(this.method,'post');assert.equal(this.target,'_self');
      assert.equal(this.acceptCharset,'UTF-8');assert.equal(this.enctype,'application/x-www-form-urlencoded');
      assert.equal(new URL(this.action).search,'');assert(this.parentNode);
      const raw=Object.fromEntries(this.children.map(input=>{assert.equal(input.type,'hidden');return[input.name,input.value]}));
      assert.equal(Object.keys(raw).length,this.children.length,'Native payload keys must be unique.');
      assert.match(raw.request_id,uuidPattern);
      // Browsers convert native form line endings to CRLF before URL encoding.
      const wire=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,value.replace(/\r\n?|\n/g,'\r\n')]));
      const encoded=new URLSearchParams(wire).toString();
      const validated=validateProjectRequest(wire);
      assert(!validated.error,JSON.stringify(validated));
      assert(Buffer.byteLength(encoded)<=196608,'All supported native data must fit the dedicated body cap.');
      nativeCalls.push({action:this.action,raw,wire,encoded,payload:validated.payload,request_id:validated.request_id});
      if(options.nativeThrows)throw Error('Native navigation blocked');
    }
  }
  const body=makeNode('body');
  const createElement=tag=>{
    const element=Object.assign(tag==='form'?new NativeForm():{},makeNode(tag));
    lastCreated[tag]=element;
    return element;
  };
  const controls=Object.fromEntries(['service','message','email','website','organization','source','deadline','budget','materials','requirements'].map(k=>[k,node(k)]));
  controls.service.value='other';controls.message.value=initialMessage;controls.email.value='example@example.invalid';controls.email.required=true;
  const limits={message:4000,email:254,source:1000,deadline:140,budget:100,materials:1000,requirements:1000,organization:120};
  const boxes=[...html.matchAll(/name="output" value="([^"]+)"/g)].map(m=>({value:m[1]}));
  assert.equal(boxes.length,9);
  const form=node('project-request');
  for(const [name,control]of Object.entries(controls))Object.assign(control,{name,maxLength:limits[name]??-1,parentNode:form});
  function valid(){
    for(const [key,control]of Object.entries(controls)){
      if(control.disabled)continue;
      if(control.error||(control.required&&!control.value.trim())||(limits[key]&&control.value.length>limits[key]))return false;
    }
    return /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)*$/.test(controls.email.value.trim());
  }
  Object.assign(form,{elements:controls,
    querySelectorAll:q=>q.endsWith(':checked')?boxes.filter(b=>b.checked):q.includes('output')?boxes:
      [...Object.values(controls),node('request-submit'),node('save-brief'),node('copy-brief'),node('send-basic')],
    reportValidity:valid,reset(){assert.fail('Submission must preserve the original answers.')}});
  node('request-receipt').hidden=true;
  const window=node('window');
  if(options.storage)window.sessionStorage=options.storage;
  window.performance={getEntriesByType:()=>options.legacyNavigation===undefined?[{type:options.navigation||'navigate'}]:[],navigation:{type:options.legacyNavigation}};
  const browserCrypto={randomUUID:newUuid,subtle:webcrypto.subtle,getRandomValues:array=>webcrypto.getRandomValues(array)};
  window.crypto=browserCrypto;
  async function mockedFetch(url,opts){
    assert.equal(url,deliveryUrl);
    assert.equal(opts.method,'POST');
    assert.equal(opts.headers['Content-Type']||opts.headers['content-type'],'application/json');
    assert.equal(opts.credentials,'omit');
    assert.equal(new URL(url).search,'','Customer details must stay in the JSON body.');
    const raw=JSON.parse(opts.body);
    const validated=validateProjectRequest(raw);
    assert(!validated.error,JSON.stringify(validated));
    assert.match(raw.request_id,uuidPattern);
    const data=validated.payload;
    const call={...data,request_id:validated.request_id,raw,serialized:opts.body,draftText:localBrief(data)};
    calls.push(call);
    if(outcome==='network'||outcome==='throw')throw new TypeError('Network unavailable');
    if(outcome==='timeout')return new Promise((_,reject)=>{
      const aborted=()=>reject(new DOMException('Aborted','AbortError'));
      if(opts.signal.aborted)aborted();else opts.signal.addEventListener('abort',aborted,{once:true});
    });
    if(outcome==='hold')await new Promise(resolve=>pendingResponses.push(resolve));
    const previous=receipts.get(raw.request_id);
    if(previous)assert.equal(previous.payload,JSON.stringify(data),'A reused request ID must identify identical content.');
    const time='2026-12-13T18:00:00.000Z';
    const receipt=previous?.receipt||{
      ok:true,status:'received',request_id:validated.request_id,received_at:time,
      content_sha256:createHash('sha256').update(JSON.stringify(data)).digest('hex'),
      brief:formatProjectBrief(validated.request_id,time,data),notification_status:'pending'
    };
    receipts.set(raw.request_id,{payload:JSON.stringify(data),receipt});
    let reply={...receipt};
    let status=previous||outcome==='duplicate'?200:201;
    if(outcome==='http'){status=503;reply={ok:false,error:'Storage temporarily unavailable',code:'storage_unavailable'};}
    if(outcome==='http-success-body')status=503;
    if(outcome==='conflict'){status=409;reply={ok:false,error:'Reference already used',code:'request_id_conflict'};}
    if(outcome==='rate'){status=429;reply={ok:false,error:'Try again later'};}
    if(outcome==='false')reply.ok=false;
    if(outcome==='truthy-ok')reply.ok='true';
    if(outcome==='malicious'){status=400;reply={ok:false,field:'<img src=x onerror=alert(1)>',error:'<script>untrusted server text</script>'};}
    if(outcome==='mismatch')reply.request_id=newUuid();
    if(outcome==='missing')delete reply.request_id;
    if(outcome==='badtime')reply.received_at='not-a-date';
    if(outcome==='badhash')reply.content_sha256='broken';
    if(outcome==='brief-mismatch')reply.brief=reply.brief.slice(0,-1)+'CORRUPTED';
    if(outcome==='status')reply.status='queued';
    if(outcome==='null')reply=null;
    if(outcome==='string')reply='success';
    call.receipt=reply;
    return {ok:status>=200&&status<300,status,headers:{get:name=>name.toLowerCase()==='content-type'?'application/json':name.toLowerCase()==='retry-after'?'15':null},
      json:async()=>{if(outcome==='bad')throw new SyntaxError('Non-JSON provider response');return reply;},text:async()=>JSON.stringify(reply)};
  }
  window.fetch=mockedFetch;
  const context=vm.createContext({document:{getElementById:node,createElement,body},window,location:{pathname:'/request.html',search:key?'?service='+key:'',hash:options.hash||''},
    navigator:outcome==='clipboard'?{clipboard:{writeText:async text=>{node('copy-brief').copied=text}}}:{},
    HTMLFormElement:NativeForm,
    crypto:browserCrypto,TextEncoder,AbortController,DOMException,
    Event:class {constructor(type,options={}){this.type=type;this.bubbles=!!options.bubbles}},URLSearchParams,URL:class extends URL{
      static createObjectURL(blob){lastCreated.a.downloadBlob=blob;return'blob:offline';}static revokeObjectURL(){}
    },Blob,
    clearTimeout:id=>timers.delete(id),setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id},fetch:mockedFetch});
  for(const script of requestScripts)script.runInContext(context);
  return {submit:()=>form.events.submit({preventDefault(){}}),basic:()=>node('send-basic').events.click({preventDefault(){}}),controls,calls,nativeCalls,handlers:form.events,node,form,boxes,window,body,
    setOutcome:value=>{outcome=value;},finishPending:()=>pendingResponses.splice(0).forEach(resolve=>resolve()),
    pageshow:()=>window.events.pageshow?.({persisted:true}),
    runTimers(max=Infinity){for(const[id,{fn,ms}]of [...timers])if(ms<=max){timers.delete(id);fn()}}
  };
}
function assertReceipt(a,index=a.calls.length-1){
  const call=a.calls[index];
  assert.equal(a.form.dataset.sent,'true');assert.equal(a.form.hidden,true);
  assert.equal(a.node('request-receipt').hidden,false);
  assert.equal(a.node('receipt-reference').textContent,call.request_id);
  assert.equal(a.node('receipt-email').textContent,call.email);
  assert.equal(a.node('receipt-brief').textContent,call.receipt.brief);
}

{
  const a=app('other','network');
  const client=a.window.sfIntake;
  const data={service:'Custom project or question',email:'qa@example.invalid',message:'An example.',budget:'USD 300'};
  const first=client.createAttempt(data);
  assert.match(first.request_id,uuidPattern);
  assert.equal(a.calls.length,0,'Preparing an idempotency reference must never send.');
  const reordered=Object.fromEntries(Object.entries(data).reverse());
  assert.equal(client.createAttempt(reordered,first).request_id,first.request_id,'Field order must not create a duplicate request.');
  assert.equal(client.createAttempt({...data,message:'  An example.  '},first).request_id,first.request_id,'Outer whitespace must not change canonical content.');
  const lines={...data,message:'First line\nSecond line\nThird line'};
  const lineAttempt=client.createAttempt(lines);
  assert.equal(client.createAttempt({...lines,message:'First line\r\nSecond line\rThird line'},lineAttempt).request_id,lineAttempt.request_id,'Native line endings must preserve request identity.');
  assert.notEqual(client.createAttempt({...data,message:'A changed example.'},first).request_id,first.request_id);
  assert.notEqual(client.createAttempt(data,{...first,request_id:'not-a-uuid'}).request_id,first.request_id);
  assert.notEqual(client.createAttempt(data,{...first,fingerprint:'stale'}).request_id,first.request_id);
  a.window.crypto.randomUUID=undefined;
  assert.match(client.createAttempt(data).request_id,uuidPattern,'Secure byte fallback must create a proper UUIDv4.');
  a.window.crypto.getRandomValues=undefined;
  assert.throws(()=>client.createAttempt(data),/browser.*reference/i,'Never fall back to predictable random references.');
  for(const invalid of [
    {...data,email:'missing-at-sign'}, {...data,message:'',public_link:''},
    {...data,public_link:'javascript:alert(1)'}, {...data,public_link:'https://user:pass@example.org/'},
    {...data,message:'x'.repeat(4001)}, {...data,email:'qa@example.invalid\nBcc:other@example.invalid'},
    {...data,timing:'line one\nline two'}, {...data,organization:'bad\u0000value'}, {...data,website:'bot'}
  ])assert.throws(()=>client.createAttempt(invalid));
  assert.equal(a.calls.length,0);
}
{
  const guide = read('job-application-tracker-excel.html');
  const link = guide.match(/href="\/request\.html\?service=(other&amp;subject=[^"]+)"/);
  assert(link, 'The job tracker inquiry must open the contact form directly');
  const query = link[1].replaceAll('&amp;', '&');
  const ask = 'Is the $12 Excel job application tracker with a dashboard and follow-up reminders available?';
  const inquiry = app(query, true, '');
  assert.equal(inquiry.controls.message.value, ask);
  assert.equal(inquiry.calls.length, 0);
  inquiry.controls.message.value += ' I use a Mac.';
  await inquiry.submit();
  assert.equal(inquiry.calls.length, 1);
  assert.equal(inquiry.calls[0].service,'Custom project or question');
  assert.equal(inquiry.calls[0].message, ask + ' I use a Mac.');
  assert.equal(inquiry.calls[0].email,'example@example.invalid');
  assert.equal(app(query, true, 'My own request').controls.message.value, 'My own request');
}
for (const key of ['', 'other', 'invalid', 'other&topic=partner', 'other&topic=constructor', 'other&topic=missing']) {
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
for (const [query,entry] of [
  ['other&topic=jobs&from=jobs-guide','Job data guide'],
  ['other&topic=reporting&from=monthly-guide','Monthly Excel guide'],
  ['other&topic=invoices&from=invoice-example','Invoice comparison example'],
  ['other&topic=prices&from=invoice-example',undefined],
  ['other&topic=invoices&from=other',undefined],
  ['other&topic=jobs&from=private',undefined],
  ['other&topic=deck&from=jobs-guide',undefined]
]) {
  const a=app(query,true);
  await a.submit();
  assert.equal(a.calls.length,1);
  assert.equal(a.calls[0].entry,entry);
  assert.equal(a.calls[0].message,'Test only');
}
for (const key of services) {
  const a=app(key,key==='pdf'?true:'true');
  assert.equal(a.controls.service.value,key);
  a.node('open-samples').events.click();
  assert(a.node('samples').open);
  const slides=new Set();
  for(let i=0;i<4;i++){
    const slide=a.node('sample-art').src;
    assert(fs.existsSync(slide));slides.add(slide);a.node('sample-next').events.click();
  }
  a.node('sample-close').events.click();
  assert(!a.node('samples').open);
  assert.equal(slides.size,4);
  assert(slides.has('assets/studio/supplier-brief.png'));
  assert.equal(a.controls.service.value,key);
  if(key!=='other') assert(a.node('request-scope').children.length);
  a.node('save-brief').events.click();assert(a.node('a').clicked);assert(!a.calls.length);
  await Promise.all([a.submit(),a.submit()]);
  assert.equal(a.calls.length,1);assert.equal(a.calls[0].message,'Test only');
  assertReceipt(a);
  assert.equal(a.controls.message.value,' Test only ');
}
for (const [service,keys] of Object.entries(topics)) for (const topic of keys) {
  const a=app(service+'&topic='+topic,true);
  assert.equal(a.controls.service.value,topic);
  assert(!a.node('service-offer').hidden);
  a.controls.deadline.value='This month';
  if (Object.hasOwn(writtenTopics,topic)) {
    const [title,scopeCheck,hintCheck]=writtenTopics[topic];
    const [terms,description]=a.node('request-scope').children;
    assert.equal(terms.textContent,'Written quote');
    assert.match(description,scopeCheck);
    assert.doesNotMatch(description,/[$]|USD ?[0-9]/);
    assert.match(a.controls.message.placeholder,hintCheck);
    assert.match(a.controls.message.placeholder,/deadline/);
    assert.equal(a.node('send-label').textContent,'Request a quote');
    assert(!a.node('budget-field').hidden && !a.node('project-terms').hidden);
    assert(a.controls.message.required && !a.controls.source.required);
    assert(a.node('combinations').hidden);
    assert.equal(a.controls.service.children.at(-1).textContent,title);
    a.controls.budget.value='By agreement';
    a.node('save-brief').events.click();
    const draft=await a.node('a').downloadBlob.text();
    assert(draft.includes('Project\n'+title));
    assert(draft.includes('Timing\nThis month'));
    assert(draft.includes('Budget\nBy agreement'));
    assert.equal(a.calls.length,0);
    const mismatch=app('pdf&topic='+topic,true);
    assert.equal(mismatch.controls.service.value,'pdf');
    assert(!mismatch.calls.length);
  }
  const siteTopic = ['snapshot','sizing','pdfinventory','sizingdetails','pdfinventorydetails'].includes(topic);
  if (siteTopic) {
    assert.equal(a.node('link-label').textContent,'Public website address');
    if (topic.endsWith('details')) {
      assert(a.node('entry-mode').hidden && a.node('expectations').hidden);
      assert.match(a.node('page-title').textContent,/details/);
    }
    assert.equal(a.node('send-label').textContent,topic.endsWith('details') ? 'Send order details' : 'Send request');
    assert(!a.controls.message.required && a.controls.source.required);
  }
  if (siteTopic || topic==='report') {
    a.controls.message.value='';await a.submit();assert.equal(a.calls.length,0);
    a.controls.source.value='https://example.org/';
  }
  await a.submit();assert.equal(a.calls.length,1);
  assert(!a.calls[0].service.startsWith('Custom'));
  if (Object.hasOwn(writtenTopics,topic)) {
    assert.equal(a.calls[0].service,writtenTopics[topic][0]);
    assert.equal(a.calls[0].timing,'This month');
    assert.equal(a.calls[0].budget,'By agreement');
    assert(!('outputs' in a.calls[0]));
  }
  assert.equal('timing' in a.calls[0],!siteTopic && topic!=='report');
  if (siteTopic) {
    assert.equal(a.calls[0].public_link,'https://example.org/');
    if (topic.startsWith('sizing')) assert.match(a.calls[0].service,/\$149/);
    if (topic.startsWith('pdfinventory')) assert.match(a.calls[0].service,/\$1,495/);
    assert.equal(a.calls[0].service.includes('order details'),topic.endsWith('details'));
  }
}
assert.equal(app("other",true).boxes[8].value,"Excel spreadsheet");
{
  // Keep uncertain requests editable across every output state, exercising stale selections too.
  const a=app('other','network');
  for(let mask=0;mask<512;mask++){
    a.boxes.forEach((box,i)=>box.checked=!!(mask&(1<<i)));
    a.handlers.change({target:{name:'output'}});
    const selected=a.boxes.filter(b=>b.checked);
    if(selected.length>1)assert(a.node('combination-note').textContent.includes('quote'));
    await a.submit();
    assert.equal(a.calls.length,mask+1);
    assert.equal(a.calls.at(-1).outputs,selected.length?selected.map(b=>b.value).join(', '):undefined);
  }
}
{
  const a=app('other','clipboard','Fictional A & B + 20%');
  a.controls.deadline.value='Friday';
  await a.node('copy-brief').events.click();
  assert.match(a.node('copy-brief').copied,/Fictional A & B \+ 20%/);
  assert.match(a.node('copy-brief').copied,/Friday/);
  assert.match(a.node('copy-result').textContent,/Brief copied/);
  assert.equal(a.calls.length,0);
  assert(!a.form.dataset.sent);
}
{
  const a=app('pricing','throw');
  await a.submit();
  assert.equal(a.calls.length,1);
  assert.equal(a.controls.message.value,' Test only ');
  assert(!a.controls.message.disabled && !a.node('request-submit').disabled);
  assert(!a.form.dataset.sent);
  assert.equal(a.node('request-recovery').hidden,false);
  assert.match(a.node('request-status').textContent,/not|couldn’t|could not|unable/i);
  await a.node('copy-brief').events.click();
  assert.match(a.node('copy-result').textContent,/Save a copy/);
  await a.submit();assert.equal(a.calls.length,2);
}
{
  const a=app('other','hold','Preserve this request until its durable receipt arrives.');
  a.controls.organization.value='Fictional Studio';a.controls.deadline.value='Next Friday';
  const sending=a.submit();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(a.calls.length,1);
  assert(a.node('request-submit').disabled);
  assert(!a.node('copy-brief').disabled,'Copy remains usable during an unconfirmed request.');
  assert(!a.node('save-brief').disabled,'Save remains usable during an unconfirmed request.');
  assert(!a.form.dataset.sent,'Beginning fetch is not proof of durable acceptance.');
  assert(a.node('request-receipt').hidden);
  a.node('save-brief').events.click();
  assert.equal((await a.node('a').downloadBlob.text()).trimEnd(),a.calls[0].draftText);
  a.runTimers(8000);
  await a.submit();assert.equal(a.calls.length,1,'Prevent overlapping submissions.');
  a.setOutcome(true);a.finishPending();await sending;
  assertReceipt(a);
  assert.equal(a.controls.message.value,'Preserve this request until its durable receipt arrives.');
  a.node('receipt-save').events.click();
  assert.equal((await a.node('a').downloadBlob.text()).trimEnd(),a.calls[0].receipt.brief);
  await a.submit();assert.equal(a.calls.length,1,'A confirmed request must not silently submit again.');
}
for(const outcome of ['network','bad','http','http-success-body','conflict','rate','false','truthy-ok','malicious','mismatch','missing','badtime','badhash','brief-mismatch','status','null','string']) {
  const a=app('other',outcome,'Never claim an unconfirmed request was received.');
  await a.submit();
  assert.equal(a.calls.length,1,outcome);
  assert(!a.form.dataset.sent,outcome);
  assert(!a.form.hidden,outcome);
  assert(a.node('request-receipt').hidden,outcome);
  assert(!a.controls.message.disabled&&!a.node('request-submit').disabled,outcome);
  assert.equal(a.controls.message.value,'Never claim an unconfirmed request was received.');
  if(!['conflict','rate'].includes(outcome)) {
    a.setOutcome('duplicate');await a.submit();
    assert.equal(a.calls[1].request_id,a.calls[0].request_id,'Uncertain delivery must reuse its reference: '+outcome);
    assert.deepEqual(a.calls[1].raw,a.calls[0].raw,'Retry must retain the exact payload: '+outcome);
    assertReceipt(a);
  }
  assert.doesNotMatch(a.node('request-status').textContent,/<script>|<img/);
}
{
  const a=app('other','timeout','Keep my request after a timeout.');
  const sending=a.submit();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(a.calls.length,1);
  a.runTimers(60000);await sending;
  assert(!a.form.dataset.sent);
  assert.equal(a.controls.message.value,'Keep my request after a timeout.');
  assert(!a.node('request-submit').disabled);
  a.setOutcome('duplicate');await a.submit();
  assert.equal(a.calls[1].request_id,a.calls[0].request_id);
  assertReceipt(a);
}
{
  const a=app('other','network','Original content.');
  await a.submit();
  a.controls.message.value='Updated content.';
  await a.submit();
  assert.notEqual(a.calls[0].request_id,a.calls[1].request_id,'Edited content needs a new idempotency reference.');
  a.setOutcome(true);await a.submit();
  assert.equal(a.calls[1].request_id,a.calls[2].request_id,'The edited request must then keep its own reference on retry.');
  assertReceipt(a);
}
{
  const a=app('other',true,'A & B +20% — café 日本語\nSecond line with <b>literal</b> text.');
  Object.assign(a.controls.email,{value:'fictional+quotes@example.invalid'});
  a.controls.source.value='https://example.org/data?a=1&b=%2B2#table';
  a.controls.materials.value='CSV lines\nα,β,γ';
  a.controls.requirements.value='Keep € signs, apostrophes and emoji 🐾.';
  await a.submit();
  assert.equal(a.calls[0].message,a.controls.message.value);
  assert.equal(a.calls[0].materials,a.controls.materials.value);
  assert.equal(a.calls[0].requirements,a.controls.requirements.value);
  assert.equal(a.calls[0].public_link,a.controls.source.value);
  assert.equal(a.calls[0].email,a.controls.email.value);
}
{
  const a=app('other',true,'M'.repeat(4000));
  a.controls.email.value='a'.repeat(64)+'@'+'b'.repeat(63)+'.'+'c'.repeat(63)+'.'+'d'.repeat(61);
  assert.equal(a.controls.email.value.length,254);
  a.controls.source.value='https://example.org/'+ 'x'.repeat(980);
  assert.equal(a.controls.source.value.length,1000);
  a.controls.deadline.value='T'.repeat(140);
  a.controls.budget.value='B'.repeat(100);
  a.controls.materials.value='A'.repeat(1000);
  a.controls.requirements.value='R'.repeat(1000);
  a.controls.organization.value='O'.repeat(120);
  await a.submit();
  assert.equal(a.calls.length,1);
  for(const key of ['message','email','materials','requirements','organization'])assert.equal(a.calls[0][key],a.controls[key].value);
  assert.equal(a.calls[0].timing,a.controls.deadline.value);
  assert.equal(a.calls[0].budget,a.controls.budget.value);
}
// The explicit basic fallback sends structured fields rather than pasting an
// aggregate brief into a 4,000-character message, preserving every large input.
{
  const a=app('other','network','First line\nSecond line\nThird line');
  a.controls.materials.value='Source A\nSource B';
  a.controls.requirements.value='Deliver Excel\nKeep the source rows';
  a.boxes[1].checked=a.boxes[8].checked=true;
  await a.submit();
  assert.equal(a.calls.length,1);
  await a.basic();
  assert.equal(a.nativeCalls.length,1);
  assert.deepEqual(a.nativeCalls[0].raw,a.calls[0].raw,'Fallback must reuse the exact normalized JSON fields and UUID.');
  const {request_id,...payload}=a.calls[0].raw;
  assert.deepEqual(a.nativeCalls[0].payload,payload,'Native CRLF encoding must yield the same canonical payload.');
  assert(a.nativeCalls[0].wire.message.includes('\r\n'));
  assert.equal(a.controls.message.value,'First line\nSecond line\nThird line');
  assert(!a.form.dataset.sent,'Only the native server page can confirm this fallback.');
  assert(a.node('send-basic').disabled&&a.node('request-submit').disabled);
  assert(!a.node('copy-brief').disabled&&!a.node('save-brief').disabled);
  await a.basic();await a.submit();
  assert.equal(a.nativeCalls.length,1);assert.equal(a.calls.length,1,'Pending basic navigation must block overlapping sends.');
  a.runTimers(8000);assert(!a.form.dataset.sent);
  a.pageshow();
  assert(!a.node('request-submit').disabled&&!a.node('send-basic').disabled);
  assert.equal(a.body.children.filter(child=>child.tag==='form').length,0,'Returning from native fallback must remove its temporary form.');
  await a.basic();
  assert.equal(a.nativeCalls.length,2);
  assert.deepEqual(a.nativeCalls[1].raw,a.nativeCalls[0].raw);
  a.pageshow();a.controls.message.value='A changed request after returning.';
  await a.basic();assert.notEqual(a.nativeCalls[2].request_id,request_id);
}
{
  const a=app('other','network','界'.repeat(4000));
  a.controls.source.value='https://example.org/'+'路'.repeat(980);
  a.controls.deadline.value='期'.repeat(140);a.controls.budget.value='予'.repeat(100);
  a.controls.materials.value='材'.repeat(1000);a.controls.requirements.value='規'.repeat(1000);a.controls.organization.value='社'.repeat(120);
  a.boxes.forEach(box=>box.checked=true);
  await a.submit();await a.basic();
  assert.equal(a.nativeCalls.length,1);
  assert.deepEqual(a.nativeCalls[0].raw,a.calls[0].raw);
  assert(Buffer.byteLength(a.nativeCalls[0].encoded)>65536,'Regression must exceed the old 64KiB native cap.');
  assert.equal(a.nativeCalls[0].payload.message.length,4000);
  assert.equal(a.nativeCalls[0].payload.materials.length,1000);
  assert.equal(a.nativeCalls[0].payload.requirements.length,1000);
}
{
  const message='界\n'.repeat(1999)+'界界';
  const a=app('other','network',message);await a.submit();await a.basic();
  assert.equal(message.length,4000);
  assert(a.nativeCalls[0].wire.message.length>4000,'Native newline expansion must exceed the decoded field limit.');
  assert.equal(a.nativeCalls[0].payload.message,message,'Normalize line endings before enforcing field length.');
  assert.equal(a.nativeCalls[0].request_id,a.calls[0].request_id);
}
{
  const a=app('other',true);await a.submit();await a.basic();
  assertReceipt(a);assert.equal(a.nativeCalls.length,0,'Never fall back after a confirmed submission.');
  const pending=app('other','hold');const sending=pending.submit();
  await new Promise(resolve=>setImmediate(resolve));await pending.basic();assert.equal(pending.nativeCalls.length,0);
  pending.setOutcome(true);pending.finishPending();await sending;
  const failed=app('other','network','Keep every answer.',{nativeThrows:true});
  await failed.submit();await failed.basic();
  assert(!failed.form.dataset.sent);assert(!failed.node('send-basic').disabled);
  assert.equal(failed.controls.message.value,'Keep every answer.');
  assert.equal(failed.body.children.filter(child=>child.tag==='form').length,0);
}
for(const [name,value]of [['email','bad email'],['message',' '],['source','javascript:alert(1)'],['website','bot']]){
  const a=app('other','network');a.controls[name].value=value;await a.basic();assert.equal(a.nativeCalls.length,0);
}
const recoveryKey='sf_request_recovery_v1';
function memoryStorage(initial) {
  const store=new Map(initial===undefined?[]:[[recoveryKey,initial]]);
  return {store,getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
}
{
  const storage=memoryStorage();
  const a=app('other','network','A complete draft after an interrupted request.',{storage});
  Object.assign(a.controls.organization,{value:'Fictional Studio'});
  a.controls.materials.value='Two source tables';
  a.controls.requirements.value='Editable workbook';
  a.controls.source.value='https://example.org/data';
  a.controls.deadline.value='Next Friday';
  a.controls.budget.value='USD 500';
  a.boxes[1].checked=a.boxes[8].checked=true;
  assert.equal(storage.getItem(recoveryKey),null,'Do not store a draft before a valid submission.');
  await a.submit();
  const saved=storage.getItem(recoveryKey);
  const record=JSON.parse(saved);
  assert.equal(record.version,1);
  assert.equal(record.route,'/request.html?service=other');
  assert.equal(record.fields.email,'example@example.invalid');
  assert.deepEqual(record.outputs,['Dashboard','Excel spreadsheet']);
  assert.equal(record.fields.website,undefined,'Never restore a honeypot.');
  const sent=a.calls[0].draftText;
  for(const navigation of ['back_forward','reload']) {
    const backStore=memoryStorage(saved);
    const back=app('other',true,'',{storage:backStore,navigation});
    assert.equal(back.calls.length,0,'Loading a stored brief must never send it automatically.');
    assert.equal(back.controls.message.value,record.fields.message);
    assert.equal(back.controls.email.value,record.fields.email);
    assert(!back.node('request-submit').disabled);
    assert.match(back.node('request-status').textContent,/restor|brief.*here/i);
    for(const key of ['organization','materials','requirements','source','deadline','budget'])assert.equal(back.controls[key].value,a.controls[key].value);
    assert.deepEqual(back.boxes.filter(box=>box.checked).map(box=>box.value),record.outputs);
    back.node('save-brief').events.click();
    assert.equal((await back.node('a').downloadBlob.text()).trimEnd(),sent);
    await back.submit();
    assert.equal(back.calls[0].draftText,sent);
    assert.equal(back.calls[0].request_id,a.calls[0].request_id,'Cold recovery must preserve the idempotency reference.');
    assert.equal(backStore.getItem(recoveryKey),null,'Clear the draft only after confirmed acceptance.');
  }
  for(const legacyNavigation of [1,2]) {
    const back=app('other',true,'',{storage:memoryStorage(saved),legacyNavigation});
    assert.equal(back.controls.message.value,record.fields.message);
    assert.equal(back.calls.length,0);
  }
  const normal=app('other',true,'A new request',{storage,navigation:'navigate'});
  assert.equal(normal.controls.message.value,'A new request','A fresh navigation must not import an old request.');
  assert.equal(storage.getItem(recoveryKey),null);
  const hash=app('other',true,'',{storage:memoryStorage(saved),navigation:'back_forward',hash:'#different'});
  assert.equal(hash.controls.message.value,'','Recovery requires the exact originating route, including its hash.');
}
{
  const storage=memoryStorage();
  const invalid=app('other',true,' ',{storage});
  await invalid.submit();
  assert.equal(invalid.calls.length,0);
  assert.equal(storage.getItem(recoveryKey),null,'Invalid submissions must not store a draft.');
  const a=app('other','network','Valid draft',{storage});
  await a.submit();
  const valid=JSON.parse(storage.getItem(recoveryKey));
  const invalidDrafts=[
    '{not-json',
    JSON.stringify({...valid,version:2}),
    JSON.stringify({...valid,route:'/request.html?service=dashboard'}),
    JSON.stringify({...valid,savedAt:Date.now()-30*60*1000-1}),
    JSON.stringify({...valid,savedAt:Date.now()+60000}),
    JSON.stringify({...valid,savedAt:'yesterday'}),
    JSON.stringify({...valid,fields:null}),
    JSON.stringify({...valid,fields:{...valid.fields,service:'constructor'}})
  ];
  for(const raw of invalidDrafts) {
    const broken=memoryStorage(raw);
    const b=app('other',true,'Fresh text',{storage:broken,navigation:'back_forward'});
    assert.equal(b.controls.message.value,'Fresh text');
    assert.equal(broken.getItem(recoveryKey),null,'Discard invalid or expired stored records.');
    assert.equal(b.calls.length,0);
    await b.submit();assert.equal(b.calls.length,1,'Invalid storage must never break the form.');
  }
  const long=memoryStorage(JSON.stringify({...valid,fields:{...valid.fields,message:'x'.repeat(5000),email:'z'.repeat(500)},outputs:['Dashboard','unknown output']}));
  const restored=app('other',true,'',{storage:long,navigation:'reload'});
  assert.equal(restored.controls.message.value.length,4000);
  assert.equal(restored.controls.email.value.length,254);
  assert.deepEqual(restored.boxes.filter(box=>box.checked).map(box=>box.value),['Dashboard']);
  await restored.submit();
  assert.equal(restored.calls.length,0,'Recovered values must still pass normal input validation.');
}
for(const key of ['dashboard','pdf&topic=sizingdetails','other&topic=reporting&from=monthly-guide']) {
  const storage=memoryStorage();
  const a=app(key,'network',key.includes('sizingdetails')?'':'Restore the original service and details.',{storage});
  a.controls.source.value='https://example.org/';
  a.controls.deadline.value='Next week';
  await a.submit();
  assert.equal(a.calls.length,1);
  const back=app(key,true,'',{storage,navigation:'back_forward'});
  assert.equal(back.controls.service.value,a.controls.service.value);
  assert.equal(back.controls.message.required,a.controls.message.required);
  assert.equal(back.controls.source.required,a.controls.source.required);
  await back.submit();
  assert.equal(back.calls[0].draftText,a.calls[0].draftText);
  assert.equal(back.calls[0].request_id,a.calls[0].request_id);
}
for(const blockedMethod of ['getItem','setItem','removeItem']) {
  const storage=memoryStorage('invalid JSON');
  storage[blockedMethod]=()=>{throw Error('Browser storage unavailable')};
  const a=app('other',true,'Storage must remain optional.',{storage,navigation:'reload'});
  await a.submit();
  assert.equal(a.calls.length,1,blockedMethod);
  assert.equal(a.calls[0].message,'Storage must remain optional.');
}
for(const [field,value] of [['source','javascript:test'],['source','ftp://example.org/'],['source','https://a:b@host.test'],['source','not a URL'],['message',' '],['message',''],['email',''],['email',' '],['email','no-at-sign'],['email','a@@b.test'],['email','a b@example.org'],['website','spam'],['service','constructor']]){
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
console.log('Verified 22 catalog entries, ' + Object.keys(writtenTopics).length + ' written quote topics, direct routes, all 512 output selections, specialty prompts, first-party JSON and lossless basic intake, preserved copies, maximum input sizes, cold-document recovery, unavailable storage, idempotent retry, gallery, input checks and analytics isolation.');

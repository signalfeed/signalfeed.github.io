import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = path => fs.readFileSync(path,'utf8');
const html = read('request.html');
const services = [...html.matchAll(/<option value="(\w+)"/g)].map(m=>m[1]);
assert.deepEqual(services,['other','dashboard','pricing','research','infographic','pdf']);
assert(!/docs\.google|forms\.gle/.test(read('request.js')+read('request-send.js')));
assert.equal((html.match(/docs\.google/g)||[]).length,1);
assert.match(html,/<section id="request-recovery" aria-label="Another way to send your request">/);
assert.match(html,/<a href="https:\/\/docs.google.com\/forms\/[^"?]+viewform" target="_blank" rel="noopener noreferrer" id="request-fallback">/);
const home = read('index.html');
assert.match(html, /id="request-consent" required/);
assert(home.includes('href="request.html?mode=services">Choose services'));
const pricingPage = read('pricing.html');
// Prices are on a separate page. Both project buttons must open the form.
const header = home.split('</header>',1)[0];
const body = home.slice(header.length + '</header>'.length);
assert.equal((header.match(/href="pricing\.html">Project pricing/g) || []).length, 2);
assert(!body.includes('<section id="request"'));
assert(pricingPage.includes('<section id="request"'));
assert(!body.includes('class="service-price"'));
assert(!body.includes('href="#request"'));
assert.equal((home.match(/href="request.html">Start a project/g)||[]).length,2);
assert(!home.split('</header>')[0].includes('Start a project'));
assert(home.includes('href="checker.html">Free PDF accessibility check'));
for(const id of services) assert(pricingPage.includes('request.html?service='+id));
const studio = read('data-studio.html');
assert(!studio.includes('docs.google'));
for (const k of services.slice(1,5)) assert.equal(studio.split('href="request.html?service='+k+'"').length,3);
const writtenTopics = {
  analysis: ['Data analysis', /a clear explanation/i, /what would you like to understand/i],
  strategy: ['Business strategy and planning', /pricing options/i, /decision are you making/i],
  process: ['Business process improvement', /simplify handoffs/i, /what should happen/i],
  motion: ['Short animation', /what you want people to remember/, /viewers see or feel/],
  editing: ['Video and audio editing', /Podcast audio/, /Video or audio/],
  customweb: ['Website or custom tool', /interactive tool/, /Who will use it/],
  design: ['Report or visual design', /in print or on screen/, /who is it for/],
  deck: ['PowerPoint slide deck', /Help an audience/, /audience/],
  variance: ['Budget vs. actuals', /gaps between plans and results/, /What did you plan for/],
  mix: ['Sales mix analysis', /returns and discounts/, /sales patterns or groups/],
  scenario: ['Break-even analysis', /doesn’t predict demand/, /What target/],
  competitors: ['Competitor comparison', /dated public sources/, /what matters most/],
  jobs: ['Job postings spreadsheet', /links to employer listings/, /learn from job postings/],
  reporting: ['Monthly Excel reporting', /No subscription/, /how often/],
  inventory: ['Inventory reorder report', /No automatic purchases/, /keep in stock/],
  excel: ['Excel automation feasibility', /tested in your required Excel version/, /What do you repeat/],
  invoices: ['Invoice reconciliation', /invoice number and amount/, /What should match/],
  prices: ['Price list comparison', /exact product code/, /Which lists/]
};
const topics = {pdf:['report','snapshot','partner','preflight','sizing','pdfinventory','sizingdetails','pdfinventorydetails'],other:['benchmark','permit',...Object.keys(writtenTopics)]};
{
  const window={};
  vm.runInNewContext(read('catalog.js'),{window});
  const catalog=Array.from(window.sfCatalog);
  assert.deepEqual(catalog.map(item=>item.id),[
    'dashboard','monthly','motion','presentation','research','infographic','consolidate','analysis','strategy','process','scenario','variance','pricing','mix','competitors','invoices',
    'inventory','cleanup','automation','cleanrows','formulas','customweb','editing','pdfcheck','rebuild','pdfexcel','sizing'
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
function app(key, outcome, initialMessage=' Test only ') {
  const handlers={}, calls=[], nodes={};
  const node=id=>nodes[id]??={value:'',textContent:'',children:[],dataset:{},events:{},
    setCustomValidity(s){this.error=s},replaceChildren(){this.children=[]},append(...items){this.children.push(...items)},
    addEventListener(name,fn){this.events[name]=fn;handlers[name]=fn},focus(){this.focused=true},querySelector:node,
    setAttribute(key, value){this[key]=value},querySelectorAll:()=>[],scrollIntoView(){},
    showModal(){this.open=true},close(){this.open=false},click(){this.clicked=true}};
  const controls=Object.fromEntries(['service','message','email','website','organization','source','deadline','budget','materials','requirements','encrypted_delivery'].map(k=>[k,node(k)]));
  controls.service.value='other';
  controls.message.value=initialMessage;controls.email.value='example@example.invalid';
  const boxes=[...html.matchAll(/name="output" value="([^"]+)"/g)].map(m=>({value:m[1]}));
  assert.equal(boxes.length,9);
  const form=node('project-request');
  Object.assign(form,{elements:controls,querySelectorAll:q=>q.endsWith(':checked')?boxes.filter(b=>b.checked):q.includes('output')?boxes:Object.values(controls),
    reportValidity:()=>!controls.message.error&&!controls.source.error&&(!controls.source.required||!!controls.source.value),
    reset(){controls.message.value=''}});
  const context=vm.createContext({document:{getElementById:node,createElement:tag=>node(['option','details','summary','p'].includes(tag)?Symbol(tag):tag)},window:node('window'),location:{search:key?'?service='+key:''},
    navigator: outcome==='clipboard'?{clipboard:{writeText:async text=>{node('copy-brief').copied=text}}}:{},
    URLSearchParams,URL:class extends URL {
      static createObjectURL(blob){ node('a').downloadBlob=blob; return 'blob:offline'; }
      static revokeObjectURL(){}
    },Blob,AbortController,clearTimeout,setTimeout:fn=>setTimeout(fn,5),
    fetch:async(url,opts)=>{
      assert.equal(url,'https://api.hsforms.com/submissions/v3/integration/submit/248364436/b1ef5dee-e057-4fe8-836e-68f6f256f1af');
      assert.equal(opts.headers['Content-Type'],'application/json');
      assert.equal(opts.credentials,'omit');assert.equal(opts.method,'POST');
      const {fields,context}=JSON.parse(opts.body);
      assert.deepEqual(fields.map(f=>[f.objectTypeId,f.name]),[['0-1','email'],['0-1','message']]);
      assert.deepEqual(context,{pageUri:'https://signalfeed.dev/request.html',pageName:'Start a project'});
      const labels={'Project':'service','Entry point':'entry','Goal':'message','Ideas to explore':'outputs',
        'Public link':'public_link','Timing':'timing','Budget':'budget','Starting materials and volume':'materials',
        'Success criteria and requirements':'requirements','Encrypted delivery':'encrypted_delivery',
        'Organization':'organization','Reply email':'email'};
      assert(fields[1].value.endsWith('Permission to store and respond to this request granted.'));
      const details={};
      for (const part of fields[1].value.split('\n\n').slice(1,-1)) {
        const [title,...value]=part.split('\n');
        assert(Object.hasOwn(labels,title));
        details[labels[title]]=value.join('\n');
      }
      assert.equal(fields[0].value,details.email);
      calls.push(details);
      if(outcome==='network')throw Error();
      if(outcome==='timeout')return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error())));
      return {status:outcome==='http'?400:outcome==='rate'?429:200,text:async()=>{
        if(outcome==='bad')return '<html>Oops</html>';
        if(outcome==='errors')return JSON.stringify({errors:[{}],inlineMessage:'accepted'});
        if(outcome==='empty')return '';
        if(outcome==='no-copy')return '{}';
        if(outcome==='blank')return JSON.stringify({inlineMessage:'',errors:[]});
        return JSON.stringify([true,'true','http','rate'].includes(outcome)?{inlineMessage:'Thank you'}:{success:false});
      }};
    }});
  for (const path of ['catalog.js','film-editing/length.js','request.js','studio-entry.js','request-send.js']) vm.runInContext(read(path),context);
  return {submit:()=>handlers.submit({preventDefault(){}}),controls,calls,handlers,node,form,boxes};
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
  assert(!a.node('service-offer').hidden);
  assert.deepEqual(a.controls.service.children.map(x=>x.value),['analysis','strategy','process','scenario','deck','design','motion','editing','customweb','excel']);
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
  assert.equal(a.node('request-recovery').hidden,true);
  assert.equal(a.form.dataset.sent,'true');assert(a.node('request-status').focused);
}
// A standard package is one way to answer the buyer’s question. Its limits
// belong under the disclosure on the form and in the data studio.
for (const [id,price,days,scope] of [
  ['dashboard',75,5,/up to 300 rows/i],
  ['pricing',95,5,/up to three discounts on one product/],
  ['research',125,7,/up to five published figures/],
  ['infographic',65,4,/up to 50 values/]
]) {
  const a=app(id,true,'A different type of project');
  const [lead,packageInfo]=a.node('request-scope').children;
  assert.equal(typeof lead,'string');
  assert(!packageInfo.open && !a.node('request-scope').hidden);
  const [summary,contents,timing]=packageInfo.children;
  assert(summary.textContent.includes('US$'+price+' package'));
  assert.match(contents.textContent,scope);
  assert(timing.textContent.includes(days+' calendar days'));
  assert.match(timing.textContent,/one layout or label revision/);
  assert.doesNotMatch(lead+' '+a.controls.message.placeholder, /up to |one product|discounts|\$|clean table/i);
  assert(a.controls.message.placeholder.includes('?'));
  if(id==='pricing'){
    assert.match(lead,/rates.+revenue and margins/);
    assert.match(a.controls.message.placeholder,/What are you pricing/);
    assert.match(contents.textContent,/doesn’t forecast demand or calculate profit/);
  }
  assert.equal(a.controls.message.value,'A different type of project');
  a.node('save-brief').events.click();
  const brief=await a.node('a').downloadBlob.text();
  assert(brief.includes('A different type of project'));
  assert.doesNotMatch(brief,/\$\d/);
  assert.equal(a.calls.length,0);
  const description=studio.split('id="'+id+'-title">')[1].split('<a class="btn btn-primary"')[0];
  const [intro,details]=description.split('<details class="package">');
  assert.doesNotMatch(intro,/discounts|up to |one product/i);
  assert(details.includes('$'+price+' USD package') && details.includes(days+' calendar days'));
  assert.match(details.split('</details>')[0],scope);
}
for (const [edit,price] of [['short',25],['four',80],['creator',45],['podcast',75]]) {
  const query='other&topic=editing&edit='+edit;
  const a=app(query,true,'');
  assert.equal(a.controls.service.value,'editing');
  assert(a.controls.message.value.includes('($'+price));
  const audio = edit === 'podcast';
  assert.equal(a.node('request-scope').children.at(-1).href, '/film-editing/#' + (audio ? 'podcast' : 'rates'));
  if (audio) {
    assert.match(a.node('message-label').textContent, /listeners/);
    assert.match(a.node('request-privacy').textContent, /public links only/);
    assert.doesNotMatch(a.node('request-privacy').textContent, /columns/);
    assert.doesNotMatch(a.controls.message.placeholder, /footage|watch|video/i);
    assert.match(a.controls.message.value, /Podcast audio/);
  }
  assert.equal(a.calls.length,0);
  assert.equal(app(query,true,'Keep this draft').controls.message.value,'Keep this draft');
  const {service,message}=a.controls;
  message.value+='Here is my goal.';
  service.value='other';
  service.events.change();
  assert.equal(message.value,'Here is my goal.');
  service.value='editing';
  service.events.change();
  assert.equal(message.value,'Here is my goal.');
}
for (const [duration,price,finished,source] of [
  [1,45,'1 minute','30 minutes'],[6,45,'6 minutes','30 minutes'],
  [7,50,'7 minutes','30 minutes'],[15,90,'15 minutes','30 minutes'],
  [30,165,'30 minutes','1 hour'],[60,315,'1 hour','2 hours'],
  [61,320,'1 hour 1 minute','2 hours 2 minutes'],[120,615,'2 hours','4 hours'],
  [240,'1,215','4 hours','8 hours']
]) {
  const query='other&topic=editing&edit=video&minutes='+duration+'&price=0';
  const a=app(query,true,'');
  const {message,service}=a.controls;
  assert.equal(service.value,'editing');
  assert.equal(message.value,'Video edit ($'+price+' USD estimate) · '+finished+
    ' finished, up to '+source+' of camera and screen footage combined\n');
  assert.equal(a.node('request-scope').children.at(-1).href,'/film-editing/#long-form');
  assert.equal(a.calls.length,0);
  assert.equal(app(query,true,'Existing brief').controls.message.value,'Existing brief');
  message.value+='Keep this detail.';
  service.value='other'; service.events.change();
  assert.equal(message.value,'Keep this detail.');
  service.value='editing'; service.events.change();
  assert.equal(message.value,'Keep this detail.');
}
for (const bad of ['','0','-1','0.5','5e3','+15','15&minutes=60','3%3C','10000000000000000000']) {
  assert.equal(app('other&topic=editing&edit=video&minutes='+bad,true,'').controls.message.value,'');
}
assert.equal(app('pricing&edit=video&minutes=20',true,'').controls.message.value,'');
for (const query of ['other&topic=editing&edit=__proto__','other&topic=editing&edit=unknown','dashboard&edit=short','pdf&topic=editing&edit=creator']) {
  assert.equal(app(query,true,'').controls.message.value,'');
}
for (const [service,keys] of Object.entries(topics)) for (const topic of keys) {
  const a=app(service+'&topic='+topic,true);
  assert.equal(a.controls.service.value,topic);
  assert(!a.node('service-offer').hidden);
  a.controls.deadline.value='This month';
  if (Object.hasOwn(writtenTopics,topic)) {
    const [title,scopeCheck,hintCheck]=writtenTopics[topic];
    const [first,second]=a.node('request-scope').children;
    if (topic==='motion') {
      assert.match(first,scopeCheck);
      const [summary,contents,timing]=second.children;
      assert(!second.open);
      assert.equal(summary.textContent,'What the US$75 package includes');
      assert.match(contents.textContent,/up to 15 seconds/);
      assert.match(contents.textContent,/two silent MP4s .wide and vertical./);
      assert.match(contents.textContent,/cover still and one round of written changes/);
      assert.match(contents.textContent,/Custom illustration and interactive sites are quoted separately/);
      assert.match(timing.textContent,/week after payment/);
    } else {
      assert.equal(first.textContent,'Written quote');
      assert.match(second,scopeCheck);
      if (topic === 'editing') {
        assert.match(second,/\$25 or four for \$80/);
        assert.match(second,/videos cost \$45 for up to 6 finished minutes, then \$5 per additional minute/);
        assert.match(second,/Podcast audio starts at \$75/);
        assert.equal(a.node('request-scope').children.at(-1).href,'/film-editing/#rates');
      } else {
        assert.doesNotMatch(second,/[$]|USD ?[0-9]/);
      }
    }
    assert.match(a.controls.message.placeholder,hintCheck);
    assert.match(a.controls.message.placeholder,/\?/);
    assert(a.controls.message.placeholder.length < 110);
    assert.equal(a.node('send-label').textContent,'Request a quote');
    assert(!a.node('budget-field').hidden && !a.node('project-terms').hidden);
    assert(a.controls.message.required && !a.controls.source.required);
    assert(a.node('combinations').hidden);
    const matches=a.controls.service.children.filter(option=>option.value===topic);
    assert.equal(matches.length,1);
    assert.equal(matches[0].textContent,title);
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
    if (topic.endsWith('details')) assert.match(a.node('request-status').textContent,/checkout email/);
  }
}
assert.equal(app("other",true).boxes[8].value,"Excel spreadsheet");
for(let mask=1;mask<512;mask++){
  const a=app('other',true);
  a.boxes.forEach((box,i)=>box.checked=!!(mask&(1<<i)));
  a.handlers.change({target:{name:'output'}});
  const selected=a.boxes.filter(b=>b.checked);
  if(selected.length>1)assert(a.node('combination-note').textContent.includes('quote'));
  await a.submit();assert.equal(a.calls[0].outputs,selected.map(b=>b.value).join(', '));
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
// A delivery requirement must survive direct send, copied backup brief and download.
{
  assert.match(html,/name="encrypted_delivery"[^>]*type="checkbox"/);
  const a=app('other','clipboard');
  a.controls.encrypted_delivery.checked=true;
  await a.node('copy-brief').events.click();
  assert.match(a.node('copy-brief').copied,/Encrypted delivery\nRequested — confirm package format and password handoff before delivery/);
  a.node('save-brief').events.click();
  assert.match(await a.node('a').downloadBlob.text(),/Encrypted delivery\nRequested/);
  assert.equal(a.calls.length,0);
  const sent=app('dashboard',true);
  sent.controls.encrypted_delivery.checked=true;
  await sent.submit();
  assert.match(sent.calls[0].encrypted_delivery,/confirm package format and password handoff/);
  assert.match(sent.node('request-status').textContent,/Encrypted delivery was requested/);
  const plain=app('other',true);
  plain.controls.encrypted_delivery.checked=false;
  await plain.submit();
  assert(!Object.hasOwn(plain.calls[0],'encrypted_delivery'));
  const failed=app('other','network');
  failed.controls.encrypted_delivery.checked=true;
  await failed.submit();
  assert.equal(failed.controls.encrypted_delivery.checked,true);
  assert(!failed.form.dataset.sent);
}
for(const result of ['empty','no-copy','blank']){
  const a=app('other',result);
  await a.submit();await a.submit();
  assert.equal(a.calls.length,1);
  assert.equal(a.form.dataset.sent,'true');
  assert.equal(a.node('request-recovery').hidden,true);
}
for(const result of ['network','timeout','http','bad','rate','errors',false,'false',undefined]) {
  const a=app('pricing',result);await a.submit();
  assert.equal(a.controls.message.value,' Test only ');assert(!a.controls.message.disabled);
  assert(!a.form.dataset.sent);assert.match(a.node('request-status').textContent,/couldn’t confirm/);
  assert.equal(a.node('request-recovery').hidden,false);
  if(result==='timeout')assert.match(a.node('request-status').textContent,/18 seconds/);
  await a.node('copy-brief').events.click();assert.match(a.node('copy-result').textContent,/Save a copy/);
  await a.submit();assert.equal(a.calls.length,2);
}
for(const [field,value] of [['source','javascript:test'],['source','https://a:b@host.test'],['message',' '],['website','spam'],['service','constructor']]){
  const a=app('dashboard',true);a.controls[field].value=value;await a.submit();assert.equal(a.calls.length,0);
}
const a=app('invalid',true);assert.equal(a.controls.service.value,'other');
a.boxes[0].checked=true;a.controls.budget.value='hidden budget';
a.controls.service.value='pricing';a.handlers.change({target:{name:'service'}});
assert.match(a.node('request-scope').children[1].children[2].textContent,/5 calendar days/);
assert.equal(a.controls.message.value,' Test only ');
await a.submit();assert(!('outputs' in a.calls[0]));assert(!('budget' in a.calls[0]));
const privateContext={document:{documentElement:{hasAttribute:k=>k==='data-private-request'}}};
assert(html.includes('data-private-request'));
vm.runInNewContext(read('analytics.js'),privateContext);assert(!privateContext.window);
console.log('Verified 27 catalog entries, ' + Object.keys(writtenTopics).length + ' written quote topics, direct routes, all 511 output selections, specialty prompts, draft downloads, gallery, input checks, retry and analytics isolation.');

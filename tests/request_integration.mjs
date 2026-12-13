// Exercise the real request, basket and sender together against the backend's
// pure validation/receipt contract. Every fetch is intercepted; no live traffic.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {createHash,webcrypto} from 'node:crypto';
import {validateProjectRequest,formatProjectBrief} from '../data-portal/src/project-intake.js';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const scripts = ['catalog.js', 'checkout-options.js', 'basket.js', 'request.js', 'studio-entry.js', 'intake-client.js', 'request-send.js'];
const sources = Object.fromEntries(scripts.map(name => [name, read(name)]));
const compiled=scripts.map(file=>new vm.Script(sources[file],{filename:file}));
const html = read('request.html');
const endpoint='https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/project-request';
let requestNumber=0;
const requestUuid=()=>`10000000-0000-4000-8000-${(++requestNumber).toString(16).padStart(12,'0')}`;
const briefLabels={service:'Project',basket:'Requested items (USD)',reference:'Example reference',message:'Goal',outputs:'Ideas to explore',public_link:'Public link',timing:'Timing',budget:'Budget',materials:'Starting materials and volume',requirements:'Success criteria and requirements',organization:'Organization',email:'Reply email',entry:'Entry point'};
const localBrief=data=>['SignalFeed.dev — Project brief',...Object.entries(briefLabels).filter(([key])=>data[key]).map(([key,label])=>label+'\n'+data[key])].join('\n\n');
const decode = value => value.replace(/&(?:amp|lt|gt|quot|apos|#39|#(\d+));/g, (entity, number) =>
  number ? String.fromCodePoint(Number(number)) : ({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"}[entity]));
const selectorCache = new Map();
function matcher(selector) {
  if (selectorCache.has(selector)) return selectorCache.get(selector);
  const parts=selector.trim().split(/\s+/);
  if (parts.length>1) {
    const last=matcher(parts.pop()), ancestors=matcher(parts.join(' '));
    const matches=node=>{
      if(!last(node))return false;
      for(let parent=node.parentElement;parent;parent=parent.parentElement)if(ancestors(parent))return true;
      return false;
    };
    selectorCache.set(selector,matches);return matches;
  }
  const checked=selector.endsWith(':checked'), disabled=selector.endsWith(':disabled');
  const remaining=selector.replace(/:(checked|disabled)$/,'');
  const tag=remaining.match(/^[a-z][\w-]*/i)?.[0].toUpperCase();
  const ids=[...remaining.matchAll(/#([\w-]+)/g)].map(item=>item[1]);
  const classes=[...remaining.matchAll(/\.([\w-]+)/g)].map(item=>item[1]);
  const attributes=[...remaining.matchAll(/\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]/g)].map(item=>item.slice(1));
  const matches=node=>(!checked||node.checked)&&(!disabled||node.disabled)&&(!tag||node.tagName===tag)&&
    ids.every(id=>node.id===id)&&classes.every(name=>node.classList.contains(name))&&
    attributes.every(([name,value])=>value===undefined?node.hasAttribute(name):(node.getAttribute(name)??node[name])===value);
  selectorCache.set(selector,matches);return matches;
}

function fixture(search = '', options = {}) {
  const calls = [], nativeCalls = [], blobs = [], downloads = [], clipboard = [];
  let outcome=options.outcome;
  const stored = options.stored || new Map();
  const sessionStorage = {
    getItem:key => { if(options.storageBlocked)throw new Error('Storage unavailable');return stored.get(key) ?? null; },
    setItem:(key,value) => { if(options.storageBlocked)throw new Error('Storage unavailable');stored.set(key,String(value)); },
    removeItem:key => { if(options.storageBlocked)throw new Error('Storage unavailable');stored.delete(key); },
    clear:() => stored.clear(), key:index => [...stored.keys()][index] ?? null,
    get length(){return stored.size;}
  };
  const performance={getEntriesByType:type => type==='navigation'?[{type:options.navigation || 'navigate'}]:[]};
  const location={search, hash:'', pathname:'/request.html', origin:'https://signalfeed.dev', href:'https://signalfeed.dev/request.html' + search};
  const nodesById = new Map();
  const timers = new Map();
  let timerId = 0;
  const windowHandlers = new Map();
  let document;
  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.nodeName = this.tagName;
      this.attributes = {};
      this.childNodes = [];
      this.parentElement = null;
      this.handlers = new Map();
      this.dataset = {};
      this.style = {};
      this.value = '';
      this.defaultValue = '';
      this.hidden = this.disabled = this.required = this.checked = this.open = false;
      this.type = tag === 'button' ? 'submit' : tag === 'input' ? 'text' : '';
      this.scrollLeft = this.scrollTop = this.offsetLeft = 0;
      this.offsetWidth = 80;
      this.clientWidth = 600;
      this.classList = {
        contains: value => this.className.split(/\s+/).includes(value),
        add: (...values) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...values])].join(' '); },
        remove: (...values) => { this.className = this.className.split(/\s+/).filter(value => !values.includes(value)).join(' '); },
        toggle: (value, force) => {
          const active = force ?? !this.classList.contains(value);
          this.classList[active ? 'add' : 'remove'](value);
          return active;
        }
      };
    }
    get children() { return this.childNodes.filter(child => child instanceof Element); }
    get parentNode() { return this.parentElement; }
    get className() { return this.attributes.class || ''; }
    set className(value) { this.attributes.class = value; }
    get id() { return this.attributes.id || ''; }
    set id(value) { this.attributes.id = value; nodesById.set(value,this); }
    get name() { return this.attributes.name || ''; }
    set name(value) { this.attributes.name = value; }
    get textContent() { return this.childNodes.map(child => child.textContent).join(''); }
    set textContent(value) { this.replaceChildren(String(value)); }
    get nextElementSibling() {
      const siblings = this.parentElement?.children || [];
      return siblings[siblings.indexOf(this) + 1] || null;
    }
    append(...nodes) {
      for (const item of nodes) {
        const node = typeof item === 'string' ? {textContent:item} : item;
        if (node instanceof Element) { node.remove(); node.parentElement = this; }
        this.childNodes.push(node);
      }
    }
    appendChild(node) { this.append(node); return node; }
    prepend(...nodes) {
      const remaining = [...this.childNodes];
      this.replaceChildren(...nodes, ...remaining);
    }
    before(...nodes) {
      const parent = this.parentElement;
      if (!parent) return;
      for (const node of nodes) node.remove?.();
      const index = parent.childNodes.indexOf(this);
      parent.childNodes.splice(index, 0, ...nodes);
      for (const node of nodes) if (node instanceof Element) node.parentElement = parent;
    }
    remove() {
      if (this.parentElement) {
        this.parentElement.childNodes = this.parentElement.childNodes.filter(child => child !== this);
        this.parentElement = null;
      }
    }
    replaceChildren(...nodes) {
      for (const child of this.children) child.parentElement = null;
      this.childNodes = [];
      this.append(...nodes);
    }
    contains(node) { return node === this || this.children.some(child => child.contains(node)); }
    setAttribute(name, value) {
      this.attributes[name] = String(value);
      if(name==='id')nodesById.set(String(value),this);
      if (['hidden','disabled','required','checked','open'].includes(name)) this[name] = true;
      else if (name === 'value') this.value = this.defaultValue = String(value);
      else if (name === 'maxlength') this.maxLength = Number(value);
      else if (['type','action','method','target','autocomplete','maxLength'].includes(name)) this[name] = String(value);
      else if (name.startsWith('data-')) this.dataset[name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = String(value);
    }
    getAttribute(name) { return this.attributes[name] ?? null; }
    hasAttribute(name) { return Object.hasOwn(this.attributes, name); }
    removeAttribute(name) {
      delete this.attributes[name];
      if (['hidden','disabled','required','checked','open'].includes(name)) this[name] = false;
    }
    matches(selector) {
      return matcher(selector)(this);
    }
    querySelectorAll(selector) {
      const selectors = selector.split(',').map(matcher);
      const nodes = [];
      const walk=node=>{for(const child of node.children){if(selectors.some(matches=>matches(child)))nodes.push(child);walk(child);}};
      walk(this);
      return nodes;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    closest(selector) {
      let element = this;
      while (element) {
        if (selector.split(',').some(part => element.matches(part))) return element;
        element = element.parentElement;
      }
      return null;
    }
    addEventListener(type, handler) {
      if (!this.handlers.has(type)) this.handlers.set(type, []);
      this.handlers.get(type).push(handler);
    }
    async fire(type, options = {}) {
      const event = {type, target:this, defaultPrevented:false, preventDefault(){this.defaultPrevented=true;}, ...options};
      let node = this;
      do {
        for (const handler of node.handlers.get(type) || []) await handler(event);
        node = options.bubbles === false ? null : node.parentElement;
      } while (node);
      return event;
    }
    dispatchEvent(event) {
      event.target ||= this;
      let node=this;
      do {
        for(const handler of node.handlers.get(event.type)||[])handler(event);
        node=event.bubbles?node.parentElement:null;
      } while(node);
      return !event.defaultPrevented;
    }
    async click() {
      if (this.disabled) return;
      if (this.tagName === 'A') { downloads.push({href:this.href, download:this.download}); return; }
      if (this.type === 'checkbox') { this.checked = !this.checked; await this.fire('change'); }
      const event = await this.fire('click');
      if (!event.defaultPrevented && this.tagName === 'BUTTON' && this.type === 'submit') await this.closest('form')?.requestSubmit();
    }
    focus() { document.activeElement = this; }
    scrollIntoView() { document.scrolled = this; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    setCustomValidity(message) { this.validationMessage = message; }
    checkValidity() {
      if (this.disabled || this.type === 'hidden') return true;
      if (this.validationMessage) return false;
      if (this.required && !this.value) return false;
      if (this.value && this.type === 'email' && !/^[^\s@]+@[^\s@]+$/.test(this.value.trim())) return false;
      if (this.value && this.type === 'url') { try { new URL(this.value); } catch { return false; } }
      return true;
    }
  }
  class Form extends Element {
    constructor() { super('form'); }
    get elements() {
      const fields = this.querySelectorAll('input, textarea, select, button');
      for (const field of fields) if (field.name) fields[field.name] = field;
      return fields;
    }
    reportValidity() {
      const invalid = this.elements.find(field => !field.checkValidity());
      if (invalid) invalid.focus();
      return !invalid;
    }
    async requestSubmit() { if (this.reportValidity()) return this.fire('submit'); }
    submit() {
      assert.equal(this.action,endpoint+'-form');assert.equal(this.method,'post');assert.equal(this.target,'_self');
      assert.equal(this.acceptCharset,'UTF-8');assert.equal(this.enctype,'application/x-www-form-urlencoded');
      assert.equal(new URL(this.action).search,'');
      const fields=this.elements.filter(field=>field.name&&!field.disabled);
      for(const field of fields)assert.equal(field.type,'hidden');
      const body=Object.fromEntries(fields.map(field=>[field.name,field.value]));
      assert.equal(fields.length,Object.keys(body).length);
      const wire=Object.fromEntries(Object.entries(body).map(([name,value])=>[name,value.replace(/\r\n?|\n/g,'\r\n')]));
      const encoded=new URLSearchParams(wire).toString();
      const validated=validateProjectRequest(wire);
      assert(!validated.error,JSON.stringify(validated));
      assert(Buffer.byteLength(encoded)<=196608);
      nativeCalls.push({action:this.action,body,wire,encoded,payload:validated.payload});
    }
    reset() { throw new Error('Submission must preserve the buyer’s original answers.'); }
  }
  const root = new Element('document');
  document = {
    activeElement:null,
    createElement: tag => tag.toLowerCase() === 'form' ? new Form() : new Element(tag),
    getElementById: id => nodesById.get(id) || null,
    querySelector: selector => root.querySelector(selector),
    querySelectorAll: selector => root.querySelectorAll(selector)
  };
  const stripped = html.replace(/<!--[^]*?-->/g,'').replace(/<(script|style)\b[^>]*>[^]*?<\/\1>/gi,'');
  const stack = [root];
  const voids = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
  for (const token of stripped.match(/<[^>]+>|[^<]+/g) || []) {
    if (token.startsWith('</')) { stack.pop(); continue; }
    const tag = /^<([a-z][\w-]*)\b([^]*)>$/i.exec(token);
    if (tag) {
      const element = document.createElement(tag[1]);
      for (const attribute of tag[2].matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
        element.setAttribute(attribute[1], decode(attribute[2] ?? attribute[3] ?? attribute[4] ?? ''));
      stack.at(-1).append(element);
      if (!voids.has(tag[1].toLowerCase()) && !token.endsWith('/>')) stack.push(element);
    } else if (!token.startsWith('<!')) stack.at(-1).append(decode(token));
  }
  document.body = root.querySelector('body');
  document.documentElement = root.querySelector('html');
  for (const select of root.querySelectorAll('select')) select.value = select.querySelector('option')?.value || '';
  const window = {
    sessionStorage, performance, location,
    addEventListener(type, handler) {
      if (!windowHandlers.has(type)) windowHandlers.set(type, []);
      windowHandlers.get(type).push(handler);
    },
    matchMedia: () => ({matches:true})
  };
  const browserCrypto={randomUUID:requestUuid,subtle:webcrypto.subtle,getRandomValues:array=>webcrypto.getRandomValues(array)};
  window.crypto=browserCrypto;
  async function mockedFetch(action,request) {
    assert.equal(action,endpoint);
    assert.equal(request.method,'POST');
    assert.equal(request.headers['Content-Type']||request.headers['content-type'],'application/json');
    assert.equal(request.credentials,'omit');
    const body=JSON.parse(request.body);
    const validated=validateProjectRequest(body);
    assert(!validated.error,JSON.stringify(validated));
    const call={action,method:request.method,body,payload:validated.payload};
    calls.push(call);
    if(outcome==='network')throw new TypeError('Network unavailable');
    const time='2026-12-13T18:00:00.000Z';
    const receipt={ok:true,status:'received',request_id:validated.request_id,received_at:time,
      content_sha256:createHash('sha256').update(JSON.stringify(validated.payload)).digest('hex'),
      brief:formatProjectBrief(validated.request_id,time,validated.payload),notification_status:'pending'};
    call.receipt=receipt;
    return {ok:true,status:201,headers:{get:()=> 'application/json'},json:async()=>receipt};
  }
  window.fetch=mockedFetch;
  const context = vm.createContext({
    document, window, HTMLFormElement:Form, crypto:browserCrypto,TextEncoder,DOMException,
    location, sessionStorage, performance,
    Event:class {
      constructor(type,options={}){this.type=type;this.defaultPrevented=false;Object.assign(this,options);}
      preventDefault(){this.defaultPrevented=true;}
    },
    URLSearchParams, URL:class extends URL {
      static createObjectURL(blob) { blobs.push(blob); return 'blob:offline-' + blobs.length; }
      static revokeObjectURL() {}
    }, Blob, AbortController,
    navigator:{clipboard:{writeText:async value => {clipboard.push(value);}}},
    MutationObserver:class { constructor(handler){this.handler=handler;} observe(){} disconnect(){} },
    setTimeout:(handler, delay) => {const id=++timerId;timers.set(id,{handler,delay});return id;},
    clearTimeout:id => timers.delete(id),
    fetch:mockedFetch,
    console
  });
  for(const script of compiled)script.runInContext(context);
  const node = id => { const element=document.getElementById(id); assert(element, 'Missing #' + id); return element; };
  const form = node('project-request');
  const fill = (id, value) => {
    const field=document.getElementById(id)||form.elements[id];
    assert(field,'Missing input '+id);field.value=value;
  };
  return {
    node, form, calls, nativeCalls, document, window, clipboard, blobs, downloads, fill, stored,
    setOutcome:value=>{outcome=value;},
    catalog:Array.from(window.sfCatalog),
    click:id => node(id).click(),
    pick:id => node('scope-' + id).click(),
    review:() => node('basket').querySelector('.sb-quote').click(),
    send:() => form.requestSubmit(),
    pageshow:async() => {for (const handler of windowHandlers.get('pageshow') || []) await handler({persisted:true});},
    runTimers:async max => {for (const [id, timer] of [...timers]) if (timer.delay <= max) {timers.delete(id);await timer.handler();}}
  };
}

const catalog = fixture().catalog;
assert.equal(catalog.length, 22);
const byId = new Map(catalog.map(item => [item.id,item]));
const cases = [[]];
for (let i=0;i<catalog.length;i++) {
  cases.push([catalog[i].id]);
  for (let j=i+1;j<catalog.length;j++) cases.push([catalog[i].id,catalog[j].id]);
}
cases.push(catalog.map(item => item.id));
assert.equal(cases.length,255);

function verifyCall(app,expected,message='Fictional integration brief: A & B + 20% — café\nSecond line.') {
  assert(app.calls.length>0);
  const {action,method,body,payload,receipt}=app.calls.at(-1);
  assert.equal(action,endpoint);
  assert.equal(method,'POST');
  assert.equal(body.email,'qa+integration@example.invalid');
  assert.match(body.request_id,/^[0-9a-f-]{36}$/);
  assert.equal(body.message,message,'Complete goal must reach the server without corruption');
  for(const key of ['basket','reference','entry'])assert.equal(app.form.elements[key].value,body[key]||'', 'Native fallback must preserve '+key);
  if(receipt) {
    assert.equal(app.form.dataset.sent,'true');assert.equal(app.form.hidden,true);
    assert.equal(app.node('request-receipt').hidden,false);
    assert.equal(app.node('receipt-reference').textContent,body.request_id);
    assert.equal(app.node('receipt-email').textContent,body.email);
    assert.equal(app.node('receipt-brief').textContent,receipt.brief);
  } else {
    assert(!app.form.dataset.sent,'An unconfirmed request cannot be claimed as received');
    assert(app.node('request-receipt').hidden);
  }
  const wanted=expected.map(id=>{
    const item=byId.get(id);
    return item.title+(item.price?' ($'+item.price+' USD)':' (custom quote)');
  });
  assert.deepEqual(body.basket?body.basket.split('\n'):[],wanted,'Deliver exactly the selected services, including prices');
  assert.equal(app.form.elements.message.value,message,'Original goal must remain intact');
  assert.equal(app.form.elements.email.value,'qa+integration@example.invalid','Original email must remain intact');
  return receipt?.brief||localBrief(payload);
}

for (const ids of cases) {
  const app=fixture('?mode=services',{outcome:'network'});
  const message='Fictional integration brief: A & B + 20% — café\nSecond line.';
  app.fill('selection-message',message);
  app.fill('selection-email','qa+integration@example.invalid');
  for (const id of ids) await app.pick(id);
  assert.equal(app.calls.length,0,'Choosing items must never submit');
  assert.equal(app.node('basket').dataset.count,String(ids.length));
  await app.review();
  assert.equal(app.calls.length,0,'Reviewing the request must never submit');
  assert.equal(app.node('quote-pane').hidden,false);
  assert.equal(app.form.elements.message.value,message);
  assert.equal(app.form.elements.email.value,'qa+integration@example.invalid');
  await app.send();
  assert.equal(app.calls.length,1);verifyCall(app,ids,message);
  await app.click('send-basic');
  assert.equal(app.nativeCalls.length,1);
  assert.deepEqual(app.nativeCalls[0].body,app.calls[0].body,'Every basic-form combination must preserve the exact request and UUID.');
  assert.deepEqual(app.nativeCalls[0].payload,app.calls[0].payload,'Browser CRLF must not change the canonical request.');
  assert(!app.form.dataset.sent);
  await app.pageshow();
  app.setOutcome(true);await app.send();
  assert.equal(app.calls.length,2);verifyCall(app,ids,message);
  assert.deepEqual(app.calls[1].body,app.calls[0].body,'Returning from basic submission must retain idempotency.');
}

// Editing and switching categories must preserve the complete goal and email.
{
  const app=fixture('',{outcome:'network'});
  const message='Keep this goal while I edit the service selection.';
  app.fill('message',message);app.fill('email','qa+integration@example.invalid');
  app.fill('deadline','Friday after 17:00');app.fill('budget','USD 100–300');
  app.fill('source','https://example.org/report?a=1&b=2');
  app.fill('materials','Two public exports, 300 rows each.');
  app.fill('requirements','Preserve formulas & add a reconciliation sheet.');
  app.fill('organization','Fictional QA & Co.');
  const outputs=app.form.querySelectorAll('[name="output"]');
  outputs[4].checked=outputs[8].checked=true;
  await outputs[4].fire('change');
  await app.click('mode-build');
  assert.equal(app.node('selection-message').value,message);
  for (const button of app.node('basket').querySelector('.browse').children) await button.click();
  await app.pick('dashboard');await app.pick('pdfcheck');await app.pick('invoices');
  await app.review();
  assert.equal(app.node('invoice-preview').hidden,false);
  await app.click('edit-basket');
  await app.pick('pdfcheck');await app.pick('dashboard');await app.pick('dashboard');
  for(let cycle=0;cycle<3;cycle++){await app.click('mode-quote');await app.click('mode-build');}
  await app.review();
  await app.send();
  const brief=verifyCall(app,['invoices','dashboard'],message);
  for (const value of ['Friday after 17:00','USD 100–300','https://example.org/report?a=1&b=2','Two public exports, 300 rows each.','Preserve formulas & add a reconciliation sheet.','Fictional QA & Co.','Website or app, Excel spreadsheet']) assert(brief.includes(value),value);
  assert.equal(app.calls[0].body.organization,'Fictional QA & Co.');
  assert.equal(app.calls[0].body.public_link,'https://example.org/report?a=1&b=2');
  assert.equal(app.node('save-brief').disabled,false);
  await app.click('save-brief');
  assert.equal(await app.blobs.at(-1).text(),brief+'\n','A copy saved after submission must match the submitted brief');
  const firstReference=app.calls[0].body.request_id;
  assert.equal(app.form.elements.message.disabled,false,'A network error must unlock the form');
  assert.equal(app.node('request-submit').disabled,false);
  await app.click('edit-basket');
  await app.pick('invoices');await app.pick('dashboard');
  await app.review();
  assert.equal(app.node('selection-block').hidden,true);
  assert.equal(app.node('invoice-preview').hidden,true);
  assert.equal(app.form.elements.message.value,message);
  app.setOutcome(true);await app.send();
  assert.equal(app.calls.length,2,'An edited request must remain sendable after a network failure');
  assert(!app.calls[1].body.basket);
  assert.notEqual(app.calls[1].body.request_id,firstReference,'A changed selection gets a new request reference');
  assert.equal(app.form.dataset.sent,'true');
  await app.click('receipt-save');
  assert.equal(await app.blobs.at(-1).text(),app.calls[1].receipt.brief+'\n');
  await app.send();assert.equal(app.calls.length,2,'A confirmed request must not be resent');
}

// Exercise the largest legitimate brief without URL-encoding it into a link.
{
  const app=fixture('?mode=services');
  const message='Fictional maximum: café & + 20%\n'.padEnd(4000,'x');
  app.fill('selection-message',message);app.fill('selection-email','qa+integration@example.invalid');
  for(const item of catalog)await app.pick(item.id);
  await app.review();
  const details={deadline:'D'.repeat(140),budget:'B'.repeat(100),materials:'M'.repeat(1000),requirements:'R'.repeat(1000),organization:'O'.repeat(120),source:'https://example.org/'.padEnd(1000,'p')};
  for(const [name,value] of Object.entries(details))app.fill(name,value);
  for(const box of app.form.querySelectorAll('[name="output"]'))box.checked=true;
  await app.send();
  const brief=verifyCall(app,catalog.map(item=>item.id),message);
  for(const value of Object.values(details))assert(brief.includes(value));
  assert(brief.length>7500,'Large payload must be sent as a complete POST body');
  assert.equal(new URL(app.calls[0].action).search,'','Buyer information must not go in the destination URL');
}

// URL-selected services must carry into the basket once, with aliases resolved.
const carries=[
  ['service=dashboard','dashboard'],['service=pricing','pricing'],['service=research','research'],['service=infographic','infographic'],
  ['service=other&topic=deck','presentation'],['service=other&topic=reporting','monthly'],
  ['service=other&topic=prices','cleanup'],['service=other&topic=excel','automation'],
  ['service=other&topic=invoices','invoices'],['service=other&topic=inventory','inventory'],
  ['service=pdf&topic=sizing','sizing']
];
for (const [query,id] of carries) {
  const app=fixture('?'+query);
  const message='URL entry should remain complete after choosing services.';
  app.fill('message',message);app.fill('email','qa+integration@example.invalid');
  await app.click('mode-build');
  assert.equal(app.node('scope-'+id).getAttribute('aria-pressed'),'true');
  await app.review();
  assert.equal(app.form.elements.service.value,'other');
  await app.click('edit-basket');await app.pick(id);await app.review();
  await app.click('mode-build');
  assert.equal(app.node('scope-'+id).getAttribute('aria-pressed'),'false','Explicitly removed item must not be re-added');
  await app.pick(id);await app.review();await app.send();
  verifyCall(app,[id],message);
}

// References and guide attribution must survive both the JSON payload and receipt.
{
  const app=fixture('?service=other&topic=invoices&from=invoice-example');
  app.fill('message','Reference and origin are both relevant.');app.fill('email','qa+integration@example.invalid');
  await app.click('open-samples');await app.click('sample-use');
  assert.equal(app.node('reference-block').hidden,false);
  await app.click('remove-reference');assert.equal(app.node('reference-block').hidden,true);
  await app.click('open-samples');await app.click('sample-next');await app.click('sample-use');
  const reference=app.window.sfBriefExtras().reference;
  await app.send();
  const brief=verifyCall(app,[],'Reference and origin are both relevant.');
  assert(brief.includes(reference));assert(brief.includes('Invoice comparison example'));
}

// Invalid fields must stop the real sender before any network request.
for (const [field,value] of [['message','   '],['email',''],['email','no-at-sign'],['source','javascript:alert(1)'],['source','https://user:password@example.org/'],['website','bot']]) {
  const app=fixture('?mode=services');
  app.fill('selection-message','A valid fictional goal.');app.fill('selection-email','qa+integration@example.invalid');
  await app.pick('formulas');await app.review();app.fill(field,value);
  await app.send();assert.equal(app.calls.length,0,'Invalid '+field+' must not submit');
}

// Back can create an entirely new document. Carry only serialized sessionStorage
// between fixtures, never the old controls, JavaScript closures or basket object.
{
  const draftKey='sf_request_recovery_v1';
  const original=fixture('?mode=services',{outcome:'network'});
  const message='Cold Back restoration: all services, café & + 20%\nKeep every field.';
  original.fill('selection-message',message);original.fill('selection-email','qa+integration@example.invalid');
  for(const item of catalog)await original.pick(item.id);
  await original.review();
  const fields={source:'https://example.org/public-report?year=2026&kind=qa',deadline:'Friday',budget:'USD 450–700',materials:'Twenty-two fictional samples.',requirements:'Retain every selected service and output.',organization:'Cold Restore QA & Co.'};
  for(const [name,value] of Object.entries(fields))original.fill(name,value);
  const outputs=original.form.querySelectorAll('[name="output"]');
  for(const box of outputs)box.checked=true;
  await outputs[0].fire('change');
  await original.click('open-samples');await original.click('sample-next');await original.click('sample-use');
  const reference=original.window.sfBriefExtras().reference;
  assert(reference);
  await original.send();
  const initialBody=original.calls[0].body;
  const raw=original.stored.get(draftKey);
  assert(raw,'An interrupted request must retain a recovery draft');
  const draft=JSON.parse(raw);
  assert.equal(draft.version,1);
  assert.deepEqual(draft.view.items,catalog.map(item=>item.id));
  assert.equal(draft.view.reference,reference);
  assert.equal(draft.fields.message,message);
  assert.equal(draft.outputs.length,9);
  for(const navigation of ['back_forward','reload']) {
    const restored=fixture('?mode=services',{stored:new Map(original.stored),navigation});
    assert.equal(restored.calls.length,0,'Restoring a draft must never resubmit');
    assert.equal(restored.form.dataset.sent,undefined,'Restoration cannot claim confirmed delivery');
    assert.match(restored.node('request-status').textContent,/restor|brief.*here/i);
    assert.equal(restored.node('quote-pane').hidden,false,'Restoration must open the complete review');
    assert.equal(restored.node('basket').hidden,true);
    assert.equal(restored.node('basket').dataset.count,'22');
    assert.equal(restored.node('request-submit').disabled,false);
    assert.equal(restored.form.elements.message.disabled,false);
    assert.equal(restored.form.elements.message.value,message);
    assert.equal(restored.form.elements.email.value,'qa+integration@example.invalid');
    for(const [name,value] of Object.entries(fields))assert.equal(restored.form.elements[name].value,value);
    for(const item of catalog)assert.equal(restored.node('scope-'+item.id).getAttribute('aria-pressed'),'true');
    assert.equal(restored.form.querySelectorAll('[name="output"]:checked').length,9);
    assert.equal(restored.window.sfBriefExtras().reference,reference);
    await restored.send();
    verifyCall(restored,catalog.map(item=>item.id),message);
    assert.deepEqual(restored.calls[0].body,initialBody,'Cold restoration must retain the exact payload and idempotency reference');
    assert.equal(restored.stored.has(draftKey),false,'Confirmed acceptance clears the recovery draft');
    await restored.send();assert.equal(restored.calls.length,1,'Restored request must retain duplicate protection');
  }
  const fresh=fixture('?mode=services',{stored:new Map(original.stored),navigation:'navigate'});
  assert.equal(fresh.stored.has(draftKey),false,'A fresh visit must clear the submission recovery draft');
  assert.equal(fresh.form.elements.message.value,'');
  assert.equal(fresh.node('basket').dataset.count,'0');
  assert.equal(fresh.calls.length,0);
  for(const [label,change,search] of [
    ['expired',draft=>{draft.savedAt=Date.now()-31*60*1000;},'?mode=services'],
    ['future',draft=>{draft.savedAt=Date.now()+60*1000;},'?mode=services'],
    ['wrong route',()=>{},'?mode=analysis'],
    ['wrong version',draft=>{draft.version=0;},'?mode=services']
  ]) {
    const invalid=JSON.parse(raw);change(invalid);
    const restored=fixture(search,{stored:new Map([[draftKey,JSON.stringify(invalid)]]),navigation:'back_forward'});
    assert.equal(restored.stored.has(draftKey),false,label+' draft must be discarded');
    assert.equal(restored.form.elements.message.value,'');
    assert.equal(restored.node('basket').dataset.count,'0');
    assert.equal(restored.calls.length,0);
  }
  const corrupt=fixture('?mode=services',{stored:new Map([[draftKey,'not JSON']]),navigation:'reload'});
  assert.equal(corrupt.stored.has(draftKey),false);
  assert.equal(corrupt.calls.length,0);
  const blocked=fixture('?mode=services',{storageBlocked:true,navigation:'reload'});
  blocked.fill('selection-message',message);blocked.fill('selection-email','qa+integration@example.invalid');
  await blocked.pick('formulas');await blocked.review();await blocked.send();
  verifyCall(blocked,['formulas'],message);
}

console.log('Verified 255 integrated basket configurations, service handoffs and edits, 11 URL auto-carry routes, maximum payload, exact saved copy, first-party JSON and complete native fallback, idempotent retry, cold Back/reload restoration, 30-minute draft expiry and invalid-input blocking.');

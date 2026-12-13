// Browser-free tests for branded feedback and support-report handoffs. The
// shared intake client is mocked; no messages, network requests or tabs open.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {validateProjectRequest,formatProjectBrief} from '../data-portal/src/project-intake.js';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
let sequence=0;
export function fixture(kind,{search='',failures=0,deferred=false,missingClient=false,noScript=false,stored=new Map(),navigation='navigate',storageBlocked=false,serverRecords=new Map(),lostResponses=0}={}) {
  const file=kind==='feedback'?'feedback':kind==='contact'?'contact-intake':kind==='preflight'?'preflight-intake':'bug-report';
  const html=read(file+'.html'),source=read(file+'.js');
  assert.doesNotMatch(html+source,/docs\.google\.com\/forms|forms\.gle|window\.open/);
  assert(html.indexOf('src="intake-client.js?')<html.indexOf('src="'+file+'.js?'));
  const ids=new Map(),all=[],calls=[],nativeCalls=[],downloads=[],blobs=[],timers=new Map();
  let active,resolver,rejecter,timer=0;
  class Node {
    constructor(tag,attributes) {
      this.tagName=tag.toLowerCase();this.attributes=attributes;this.id=attributes.id||'';this.name=attributes.name||'';
      this.value=attributes.value||'';this.type=attributes.type||'';this.required='required' in attributes;
      this.maxLength=Number(attributes.maxlength)||-1;this.checked='checked' in attributes;
      this.disabled='disabled' in attributes;this.hidden='hidden' in attributes;this.dataset={};this.handlers=new Map();
      this.textContent='';this.validationMessage='';
      this.children=[];
    }
    setAttribute(name,value){this.attributes[name]=String(value);}
    removeAttribute(name){delete this.attributes[name];}
    getAttribute(name){return this.attributes[name]??null;}
    addEventListener(type,fn){if(!this.handlers.has(type))this.handlers.set(type,[]);this.handlers.get(type).push(fn);}
    async fire(type,options={}){
      const event={defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},target:this,...options};
      for(const fn of this.handlers.get(type)||[])await fn(event);
      return event;
    }
    click(){if(this.tagName==='a')downloads.push({href:this.href,download:this.download});else return this.fire('click');}
    append(node){this.children.push(node);node.parent=this;}
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(node=>node!==this);}
    focus(){active=this;}
    scrollIntoView(){}
    setCustomValidity(value){this.validationMessage=value;}
    checkValidity(){
      if(this.disabled)return true;
      if(this.type==='checkbox'&&this.required&&!this.checked)return false;
      if(this.validationMessage || this.required&&!this.value)return false;
      if(this.value&&this.type==='email'&&!/^[^\s@]+@[^\s@]+$/.test(this.value.trim()))return false;
      if(this.value&&this.type==='url'){try{new URL(this.value);}catch{return false;}}
      if(this.value&&this.type==='number'){
        const n=Number(this.value);if(!Number.isFinite(n)||n<Number(this.attributes.min)||n>Number(this.attributes.max)||!Number.isInteger(n))return false;
      }
      return true;
    }
  }
  for(const [,tag,raw] of html.matchAll(/<(input|textarea|select|button|form|div|p|h1|h2|code|pre|dd)\b([^>]+)>/g)) {
    const attributes={};
    for(const match of raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g))attributes[match[1]]=match[2]??'';
    const node=new Node(tag,attributes);all.push(node);if(node.id)ids.set(node.id,node);
  }
  const form=ids.get(kind==='feedback'?'feedback-form':kind==='contact'?'contact-intake':kind==='preflight'?'preflight-intake':'bug-form');
  const formMarkup=html.split('<form')[1].split('</form>')[0];
  const fields=all.filter(node=>['input','select','textarea','button'].includes(node.tagName)&&
    (node.id?formMarkup.includes('id="'+node.id+'"'):node.name&&formMarkup.includes('name="'+node.name+'"')));
  const queryAll=selector=>{
    const name=/name="([^"]+)"/.exec(selector)?.[1];
    if(name)return fields.filter(node=>node.name===name&&(!selector.includes(':checked')||node.checked));
    const tags=selector.split(',').map(tag=>tag.trim());return fields.filter(node=>tags.includes(node.tagName));
  };
  form.querySelectorAll=queryAll;form.querySelector=selector=>queryAll(selector)[0]||null;
  form.elements=Object.fromEntries(fields.filter(node=>node.name).map(node=>[node.name,node]));
  form.reportValidity=()=>{const bad=fields.find(node=>!node.checkValidity());if(bad)bad.focus();return !bad;};
  for(const select of fields.filter(node=>node.tagName==='select')) {
    select.options=[...html.split('<select id="'+select.id+'"')[1].split('</select>')[0].matchAll(/<option value="([^"]+)"([^>]*)>/g)].map(([,value,attrs])=>({value,selected:attrs.includes('selected')}));
    select.value=(select.options.find(option=>option.selected)||select.options[0]).value;
  }
  const document={getElementById:id=>ids.get(id)||null,querySelectorAll:queryAll,querySelector:selector=>queryAll(selector)[0]||null,referrer:'',createElement:tag=>new Node(tag,{})};
  const receipt=(data,id)=>{
    const checked=validateProjectRequest({...data,request_id:id});
    assert(!checked.error,checked.error);
    const receivedAt='2026-12-13T20:00:00.000Z';
    return {ok:true,status:'received',request_id:id,received_at:receivedAt,brief:formatProjectBrief(id,receivedAt,checked.payload),content_sha256:'a'.repeat(64),notification_status:'queued'};
  };
  const client={
    createAttempt(data,prior){
      const fingerprint=JSON.stringify(data);
      return prior?.fingerprint===fingerprint?prior:{request_id:'00000000-0000-4000-8000-'+String(++sequence).padStart(12,'0'),fingerprint};
    },
    async send(data,id,{signal}) {
      calls.push({data:JSON.parse(JSON.stringify(data)),id});
      if(failures-->0)throw new Error('Simulated failed delivery');
      const result=receipt(data,id);
      if(serverRecords.has(id))assert.deepEqual(serverRecords.get(id),calls.at(-1).data,'One reference cannot be reused for different content');
      else serverRecords.set(id,calls.at(-1).data);
      if(lostResponses-->0)throw new Error('The server accepted the request, but the response was lost');
      if(deferred)return new Promise((resolve,reject)=>{resolver=()=>resolve(result);rejecter=reject;signal.addEventListener('abort',()=>reject(new Error('Aborted')));});
      return result;
    }
  };
  const window={
    open:()=>assert.fail('Ancillary forms must never open an external form'),
    sessionStorage:{
      getItem:key=>{if(storageBlocked)throw new Error('Storage blocked');return stored.get(key)??null;},
      setItem:(key,value)=>{if(storageBlocked)throw new Error('Storage blocked');stored.set(key,String(value));},
      removeItem:key=>{if(storageBlocked)throw new Error('Storage blocked');stored.delete(key);}
    },
    performance:{getEntriesByType:type=>type==='navigation'?[{type:navigation}]:[]}
  };
  if(!missingClient)window.sfIntake=client;
  if(!noScript)vm.runInNewContext(source,{document,window,location:{search,hash:'',pathname:'/'+file+'.html',origin:'https://signalfeed.dev'},URL:class extends URL {
    static createObjectURL(blob){blobs.push(blob);return 'blob:receipt-'+blobs.length;}
    static revokeObjectURL(){}
  },URLSearchParams,AbortController,Blob,
    setTimeout:(fn,delay)=>{const id=++timer;timers.set(id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id)}, {filename:file+'.js'});
  const get=id=>{assert(ids.has(id),id);return ids.get(id);};
  const submit=async()=>{
    if(['contact','preflight'].includes(kind)&&!form.reportValidity())return;
    const event=await form.fire('submit');
    if(['contact','preflight'].includes(kind)&&!event.defaultPrevented)nativeCalls.push({action:form.attributes.action,method:form.attributes.method,body:Object.fromEntries([...fields,...form.children].filter(node=>node.name&&!node.disabled&&(node.type!=='checkbox'||node.checked)).map(node=>[node.name,node.value]))});
  };
  form.requestSubmit=submit;
  return {
    get,form,fields,calls,nativeCalls,downloads,blobs,html,stored,serverRecords,
    fill:(id,value)=>{get(id).value=value;},
    choose:(name,value)=>{for(const node of queryAll('input[name="'+name+'"]'))node.checked=node.value===value;},
    choices:name=>queryAll('input[name="'+name+'"]'),
    submit,
    click:id=>get(id).fire('click'),
    resolve:()=>resolver(),reject:()=>rejecter(new Error('Network failed')),
    expire:()=>{for(const {fn} of timers.values())fn();},
    get active(){return active;}
  };
}

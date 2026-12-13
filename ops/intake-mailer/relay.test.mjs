// Offline only. Apps Script services and all HTTP are fixtures, never live APIs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash, createHmac} from 'node:crypto';
import vm from 'node:vm';
import {formatProjectBrief, validateProjectRequest} from '../../data-portal/src/project-intake.js';
import {makeRelayEnvelope, verifyRelayReceipt, sendRelayNotification} from './worker-relay.mjs';

const SOURCE = readFileSync(new URL('./Code.gs', import.meta.url), 'utf8');
// Public fixture text, not a credential. No real secret is loaded or generated.
const FIXTURE_KEY = 'test_fixture_key_not_a_real_credential_1234567890';
const NOW = Date.parse('2026-12-13T19:00:00.000Z');
const ID = '6da002a0-c731-4c67-9141-e929cd447201';
const PREFIX = 'sf_mail_v1:';
const ENDPOINT = 'https://script.google.com/macros/s/FIXTURE_DEPLOYMENT/exec';
const REDIRECT = 'https://script.googleusercontent.com/macros/echo?fixture=only';
const LIMITS = {service:160,email:254,message:4000,public_link:1000,timing:140,budget:100,
  materials:1000,requirements:1000,organization:120,basket:4000,outputs:1000,reference:500,entry:200};
const hash = value => createHash('sha256').update(value, 'utf8').digest('hex');
const hmac = value => createHmac('sha256', FIXTURE_KEY).update(value, 'utf8').digest('hex');
const clone = value => JSON.parse(JSON.stringify(value));

const catalogContext = vm.createContext({window:{}});
vm.runInContext(readFileSync(new URL('../../catalog.js', import.meta.url), 'utf8'), catalogContext);
const NAMES = Array.from(catalogContext.window.sfCatalog, item => item.title);

function record(patch = {}, payloadPatch = {}) {
  const input = {request_id:ID,service:'Custom project',email:'reply+intake@example.invalid',
    message:'Résumé — 東京 🌿\nArabic: مرحبا\nCombining: e\u0301\nLiteral: </script>',
    public_link:'https://example.invalid/public/文書.pdf',timing:'By January',budget:'USD 800',
    materials:'CSV and 12 public PDFs',requirements:'Keep all fields\nKeyboard access',
    organization:'München Design',basket:NAMES.join('\n'),outputs:'Report\nDashboard',
    reference:'Public example — α',entry:'Choose services → quote',...payloadPatch};
  const checked = validateProjectRequest(input);
  assert(!checked.error, checked.error);
  const receivedAt = new Date(NOW - 60000).toISOString();
  return {request_id:ID,received_at:receivedAt,payload:checked.payload,
    payload_sha256:hash(JSON.stringify(checked.payload)),
    brief_text:formatProjectBrief(ID, receivedAt, checked.payload),...patch};
}

function rewriteRecord(source, payload) {
  const canonical=Object.fromEntries(Object.keys(LIMITS).filter(key=>Object.hasOwn(payload,key)).map(key=>[key,payload[key]]));
  return {...source,payload:canonical,payload_sha256:hash(JSON.stringify(canonical)),
    brief_text:formatProjectBrief(source.request_id, source.received_at, canonical)};
}

function eventFor(envelope, patch = {}) {
  const contents = typeof envelope === 'string' ? envelope : JSON.stringify(envelope);
  return {contentLength:Buffer.byteLength(contents),queryString:null,pathInfo:'',
    postData:{type:'application/json; charset=utf-8',contents,length:Buffer.byteLength(contents)},...patch};
}

function fixture(options = {}) {
  const properties = options.properties || new Map([
    ['INTAKE_MAILER_HMAC_KEY',FIXTURE_KEY],['INTAKE_MAILER_ENABLED','true']
  ]);
  const mails = [];
  const logs = [];
  const state = {locked:false,lockReleases:0,quotaCalls:0,mailCalls:0,quota:10,...options.state};
  const signedBytes = bytes => Array.from(bytes, byte => byte > 127 ? byte - 256 : byte);
  const service = {
    getProperty(key) {
      options.onRead?.(key, properties, state);
      return properties.has(key) ? properties.get(key) : null;
    },
    getProperties() {
      options.onSnapshot?.(properties,state);
      return Object.fromEntries(properties);
    },
    setProperty(key, value) {
      const action = options.onWrite?.(key,value,properties,state);
      if (action === 'fail-before') throw new Error('Fixture write failure');
      properties.set(key,String(value));
      if (action === 'fail-after') throw new Error('Fixture ambiguous write');
      return service;
    }
  };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [NOW])); }
    static now() { return NOW; }
  }
  const context = vm.createContext({
    Date:Clock,
    console:{log:message=>logs.push(String(message))},
    PropertiesService:{getScriptProperties:()=>service},
    Utilities:{Charset:{UTF_8:'UTF-8'},DigestAlgorithm:{SHA_256:'SHA-256'},
      computeDigest(algorithm,text,charset) {
        assert.equal(algorithm,'SHA-256');assert.equal(charset,'UTF-8');
        return signedBytes(createHash('sha256').update(text,'utf8').digest());
      },
      computeHmacSha256Signature(text,key,charset) {
        assert.equal(charset,'UTF-8');
        return signedBytes(createHmac('sha256',key).update(text,'utf8').digest());
      }
    },
    LockService:{getScriptLock:()=>({
      tryLock(ms) {assert.equal(ms,1000);if(state.locked)return false;state.locked=true;return true;},
      releaseLock() {assert.equal(state.locked,true);state.locked=false;state.lockReleases++;}
    })},
    MailApp:{
      getRemainingDailyQuota() {state.quotaCalls++;options.onQuota?.(state);return state.quota;},
      sendEmail(message) {
        state.mailCalls++;
        options.beforeSend?.(message,state);
        mails.push(clone(message));
        state.quota--;
        options.afterSend?.(message,state);
      }
    },
    ContentService:{MimeType:{JSON:'application/json'},createTextOutput(text) {
      return {text,setMimeType(mime){this.mime=mime;return this;}};
    }},
    fetch:()=>assert.fail('Apps Script fixture attempted network')
  });
  vm.runInContext(SOURCE,context,{filename:'Code.gs'});
  function post(envelope, patch) {
    const output = context.doPost(eventFor(envelope,patch));
    assert.equal(output.mime,'application/json');
    assert(!output.text.includes(FIXTURE_KEY));
    return JSON.parse(output.text);
  }
  return {context,properties,mails,logs,state,post};
}

const signed = async source => makeRelayEnvelope(source || record(),FIXTURE_KEY,NOW);
function signMutation(envelope, patch) {
  const result = {...clone(envelope),...patch};
  delete result.signature;
  result.signature = hmac('SignalFeed intake mailer v1\n' + JSON.stringify(result));
  return result;
}

test('manifest requests exactly MailApp send scope and keeps runtime observability', () => {
  const manifest = JSON.parse(readFileSync(new URL('./appsscript.json',import.meta.url),'utf8'));
  assert.deepEqual(manifest.oauthScopes,['https://www.googleapis.com/auth/script.send_mail']);
  assert.equal(manifest.exceptionLogging,'STACKDRIVER');
  assert.equal(manifest.webapp.executeAs,'USER_DEPLOYING');
  assert.equal(manifest.webapp.access,'ANYONE_ANONYMOUS');
  assert(!/GmailApp\.|DriveApp\.|SpreadsheetApp\.|UrlFetchApp\.|ScriptApp\.getOAuthToken/.test(SOURCE));
  assert(!SOURCE.includes(FIXTURE_KEY));
});

test('SHA-256, HMAC-SHA256 and signed-byte conversion agree with independent known values', () => {
  const f=fixture();
  assert.equal(f.context.sfSha256_('abc'),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(f.context.sfHmac_('The quick brown fox jumps over the lazy dog','key'),
    'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
  assert.equal(f.context.sfUtf8Length_('Aé文🌿'),Buffer.byteLength('Aé文🌿'));
});

test('complete real-backend Unicode brief, all 22 basket names and every field arrive unchanged', async () => {
  assert.equal(NAMES.length,22);
  const f=fixture(),source=record(),envelope=await signed(source),result=f.post(envelope);
  assert.equal(result.ok,true);assert.equal(result.accepted,true);assert.equal(result.duplicate,false);
  assert.equal(await verifyRelayReceipt(result,envelope,FIXTURE_KEY),true);
  assert.equal(f.mails.length,1);assert.equal(f.mails[0].body,source.brief_text);
  for(const name of NAMES)assert(f.mails[0].body.includes(name));
  for(const value of Object.values(source.payload))assert(f.mails[0].body.includes(value));
  assert.deepEqual(Object.keys(f.mails[0]).sort(),['body','name','replyTo','subject','to']);
  assert.equal(f.mails[0].to,'aaron.signalfeed@gmail.com');
  assert.equal(f.mails[0].replyTo,source.payload.email);
  assert.equal(f.mails[0].subject,'SignalFeed request '+ID);
  const stored=JSON.parse(f.properties.get(PREFIX+ID));
  assert.equal(stored.state,'sent');
  assert(!JSON.stringify(stored).includes(source.payload.email));
  assert(!JSON.stringify(stored).includes(source.payload.message));
  assert.equal(f.state.locked,false);
});

test('every backend field at its exact maximum, worst-case BMP Unicode, fits both relay bounds', async () => {
  const values=Object.fromEntries(Object.entries(LIMITS).map(([name,limit])=>[name,'文'.repeat(limit)]));
  values.email='l'.repeat(64)+'@'+'a'.repeat(63)+'.'+'b'.repeat(63)+'.'+'c'.repeat(61);
  values.public_link='https://example.invalid/'+ '文'.repeat(1000-'https://example.invalid/'.length);
  const source=record({},values),envelope=await signed(source),f=fixture();
  assert.equal(source.payload.email.length,254);
  for(const [key,limit] of Object.entries(LIMITS))assert.equal(source.payload[key].length,limit,key);
  assert(source.brief_text.length<=18000);
  assert(Buffer.byteLength(JSON.stringify(envelope))<=131072);
  const result=f.post(envelope);
  assert.equal(result.accepted,true);
  assert.equal(f.mails[0].body,source.brief_text);
});

test('each field one code unit over the shared backend limit is rejected before any mail call', async t => {
  for(const [field,limit] of Object.entries(LIMITS))await t.test(field,async()=>{
    const source=record(),payload={...source.payload,[field]:'x'.repeat(limit+1)};
    const f=fixture();
    assert.equal(f.post(await signed(rewriteRecord(source,payload))).accepted,false);
    assert.equal(f.state.mailCalls,0);assert.equal(f.properties.has(PREFIX+ID),false);
  });
});

test('minimal URL-only native preflight data is accepted without an artificial message requirement', async()=>{
  const source=record(),payload={service:'Paid PDF pre-flight details ($49)',email:'buyer@example.invalid',
    public_link:'https://example.invalid/report.pdf',materials:'200',
    entry:'Paid pre-flight intake; materials = PDF page count; payment claimed, verify Stripe receipt'};
  const f=fixture();assert.equal(f.post(await signed(rewriteRecord(source,payload))).accepted,true);
  assert.equal(f.mails[0].body,formatProjectBrief(ID,source.received_at,payload));
});

test('optional fields omitted from payload never become synthetic or lost sections', async()=>{
  const source=record(),payload={service:'Custom project',email:'reply@example.invalid',message:'Goal only'};
  const f=fixture();assert.equal(f.post(await signed(rewriteRecord(source,payload))).accepted,true);
  assert(!f.mails[0].body.includes('Requested items (USD)'));
  assert(f.mails[0].body.endsWith('Reply email\nreply@example.invalid'));
});

test('unsigned mutations to each authenticated field cannot send mail',async t=>{
  const original=await signed();
  const changes={timestamp:NOW-1,request_id:'7da002a0-c731-4c67-9141-e929cd447201',received_at:new Date(NOW-61000).toISOString(),
    content_sha256:'a'.repeat(64),brief_sha256:'b'.repeat(64),payload:{...original.payload,message:'Altered'},brief:original.brief+'!'};
  for(const [field,value] of Object.entries(changes))await t.test(field,()=>{
    const f=fixture(),result=f.post({...clone(original),[field]:value});
    assert.equal(result.accepted,false);assert.equal(result.code,'authentication_failed');assert.equal(f.state.mailCalls,0);
  });
});

test('valid HMAC cannot excuse a changed payload hash, brief hash, truncated brief or omitted field',async t=>{
  const original=await signed();
  const cases=[
    {content_sha256:'a'.repeat(64)},
    {brief_sha256:'b'.repeat(64)},
    {brief:original.brief.slice(0,-3),brief_sha256:hash(original.brief.slice(0,-3))},
    {brief:original.brief.replace('Organization\nMünchen Design\n\n',''),
      brief_sha256:hash(original.brief.replace('Organization\nMünchen Design\n\n',''))}
  ];
  for(const [index,patch] of cases.entries())await t.test(String(index),()=>{
    const f=fixture();assert.equal(f.post(signMutation(original,patch)).code,'content_mismatch');assert.equal(f.state.mailCalls,0);
  });
});

test('strict envelope, UUIDv4, JSON body and canonical-string boundaries reject unsupported input',async t=>{
  const original=await signed();
  const bad=[null,[],{}, {...original,to:'attacker@example.invalid'}, {...original,subject:'arbitrary'},
    {...original,request_id:ID.replace('-4c67-','-3c67-')}, {...original,request_id:ID.toUpperCase()},
    {...original,request_id:ID.replace('-9141-','-7141-')}, {...original,signature:'no'},
    {...original,signature:[original.signature]}, {...original,version:2}, {...original,timestamp:String(NOW)},
    {...original,received_at:'2026-13-01T00:00:00.000Z'}, {...original,received_at:new Date(NOW+30001).toISOString()},
    {...original,payload:{...original.payload,cc:'attacker@example.invalid'}},
    {...original,payload:{...original.payload,message:' padded '}},
    {...original,payload:{...original.payload,message:'Line\r\nbreak'}},
    {...original,payload:{...original.payload,organization:'Line\nbreak'}},
    {...original,payload:{...original.payload,message:'broken\ud800'}},
    {...original,payload:{...original.payload,message:'bad\u0000value'}},
    {...original,payload:{...original.payload,email:'a@example.invalid\nBcc: b@example.invalid'}},
    {...original,payload:{...original.payload,service:''}},
    {...original,brief:'x'.repeat(18001)}];
  for(const [index,value] of bad.entries())await t.test(String(index),()=>{
    const f=fixture();assert.equal(f.post(value).accepted,false);assert.equal(f.state.mailCalls,0);
  });
  for(const invalidEvent of [
    {postData:{type:'text/plain',contents:JSON.stringify(original)}},
    {queryString:'to=attacker'}, {pathInfo:'send'}, {contentLength:131073},
    {postData:{type:'application/json',contents:'文'.repeat(44000)}},
    {postData:{type:'application/json',contents:'{broken'}}
  ]){const f=fixture();assert.equal(f.post(original,invalidEvent).accepted,false);assert.equal(f.state.mailCalls,0);}
});

test('five-minute age and thirty-second future bounds are inclusive; stale signatures never send',async t=>{
  for(const [delta,accepted] of [[-300000,true],[-300001,false],[30000,true],[30001,false]])await t.test(String(delta),async()=>{
    const f=fixture(),envelope=await makeRelayEnvelope(record(),FIXTURE_KEY,NOW+delta),result=f.post(envelope);
    assert.equal(result.accepted,accepted);assert.equal(f.mails.length,accepted?1:0);
    if(!accepted){assert.equal(result.code,'timestamp_out_of_window');assert.equal(result.retryable,true);}
  });
});

test('disabled, missing or malformed configuration fails closed without revealing credentials',async t=>{
  for(const [key,value] of [['INTAKE_MAILER_ENABLED','false'],['INTAKE_MAILER_ENABLED',null],
    ['INTAKE_MAILER_HMAC_KEY',null],['INTAKE_MAILER_HMAC_KEY','short']])await t.test(key+' '+value,async()=>{
    const f=fixture();if(value===null)f.properties.delete(key);else f.properties.set(key,value);
    const result=f.post(await signed());assert.equal(result.code,'not_configured');assert.equal(f.state.mailCalls,0);
  });
});

test('GET and owner readiness check never send mail or expose secret/brief values',()=>{
  const f=fixture();assert.equal(JSON.parse(f.context.doGet().text).code,'post_required');
  const result=f.context.checkConfiguration();assert.equal(result.key_configured,true);assert.equal(result.quota_remaining,10);
  assert.equal(f.state.mailCalls,0);assert(!f.logs.join('').includes(FIXTURE_KEY));
  const authorization=f.context.authorizeMailer();
  assert.equal(authorization.quota_remaining,10);
  assert.equal(authorization.required_scope,'https://www.googleapis.com/auth/script.send_mail');
  assert.equal(f.state.mailCalls,0);
});

test('safe Reply-To is included; unsupported syntax stays only in complete plain-text brief',async t=>{
  for(const email of ['name+tag@example.invalid','person@example-domain.invalid',
    '名前@example.invalid','a,b@example.invalid','name..dot@example.invalid','x<y>@example.invalid'])await t.test(email,async()=>{
    const f=fixture(),source=record({}, {email});assert.equal(f.post(await signed(source)).accepted,true);
    assert.equal(f.mails[0].body,source.brief_text);
    assert.equal(Object.hasOwn(f.mails[0],'replyTo'),['name+tag@example.invalid','person@example-domain.invalid'].includes(email));
    assert.equal(f.mails[0].to,'aaron.signalfeed@gmail.com');
  });
});

test('same UUID/content dedupes in a fresh script context even when quota is exhausted',async()=>{
  const envelope=await signed(),first=fixture(),initial=first.post(envelope);
  assert.equal(initial.accepted,true);
  const cold=fixture({properties:first.properties,state:{quota:0}}),again=cold.post(envelope);
  assert.equal(again.accepted,true);assert.equal(again.duplicate,true);assert.equal(cold.state.mailCalls,0);
  assert.equal(cold.state.quotaCalls,0);assert.equal(again.accepted_at,initial.accepted_at);
  assert.equal(await verifyRelayReceipt(again,envelope,FIXTURE_KEY),true);
});

test('same UUID with changed content or received-at/brief hash is a conflict, never a second send',async t=>{
  for(const changed of [record({}, {message:'Changed goal'}),record({received_at:new Date(NOW-120000).toISOString(),
    brief_text:formatProjectBrief(ID,new Date(NOW-120000).toISOString(),record().payload)})])await t.test(changed.payload.message,async()=>{
    const f=fixture();assert.equal(f.post(await signed()).accepted,true);
    const result=f.post(await signed(changed));assert.equal(result.code,'reference_conflict');assert.equal(f.state.mailCalls,1);
  });
});

test('concurrent invocation cannot enter MailApp while the first invocation holds its script lock',async()=>{
  const envelope=await signed();let during;
  const f=fixture({beforeSend:()=>{during=f.post(envelope);}});
  const result=f.post(envelope);assert.equal(result.accepted,true);assert.equal(during.code,'busy');
  assert.equal(during.retryable,true);assert.equal(f.state.mailCalls,1);
  assert.equal(f.post(envelope).duplicate,true);assert.equal(f.state.mailCalls,1);
});

test('quota exhaustion has no reservation or false acceptance and can retry when quota returns',async()=>{
  const f=fixture({state:{quota:0}}),envelope=await signed(),result=f.post(envelope);
  assert.equal(result.code,'quota_exhausted');assert.equal(result.accepted,false);assert.equal(result.retryable,true);
  assert.equal(result.retry_after_seconds,3600);assert.equal(f.properties.has(PREFIX+ID),false);assert.equal(f.state.mailCalls,0);
  f.state.quota=1;assert.equal(f.post(envelope).accepted,true);assert.equal(f.state.mailCalls,1);
});

test('quota lookup failure or invalid count is retryable before any MailApp send',async t=>{
  for(const options of [{onQuota:()=>{throw new Error('fixture');}},{state:{quota:NaN}},{state:{quota:-1}}])await t.test('quota unavailable',async()=>{
    const f=fixture(options),result=f.post(await signed());assert.equal(result.code,'quota_unavailable');
    assert.equal(result.retryable,true);assert.equal(f.state.mailCalls,0);assert.equal(f.properties.has(PREFIX+ID),false);
  });
});

test('crash-after-send ambiguity stays unaccepted and permanently prevents automatic resend',async()=>{
  const envelope=await signed(),first=fixture({afterSend:()=>{throw new Error('fixture timeout');}});
  const result=first.post(envelope);assert.equal(result.code,'delivery_uncertain');assert.equal(result.accepted,false);
  assert.equal(result.retryable,false);assert.equal(result.needs_review,true);assert.equal(first.mails.length,1);
  assert.equal(JSON.parse(first.properties.get(PREFIX+ID)).state,'uncertain');
  const cold=fixture({properties:first.properties});assert.equal(cold.post(envelope).code,'delivery_uncertain');
  assert.equal(cold.state.mailCalls,0);
});

test('MailApp exception before observable delivery is also held; the API cannot prove side-effect absence',async()=>{
  const f=fixture({beforeSend:()=>{throw new Error('Service invoked too many times: email');}}),envelope=await signed();
  assert.equal(f.post(envelope).code,'delivery_uncertain');assert.equal(f.mails.length,0);
  assert.equal(f.post(envelope).code,'delivery_uncertain');assert.equal(f.state.mailCalls,1);
});

test('failed pre-send durable write prevents MailApp; a later clean retry can send',async()=>{
  let fail=true;const f=fixture({onWrite:()=>fail?'fail-before':null}),envelope=await signed();
  assert.equal(f.post(envelope).code,'storage_unavailable');assert.equal(f.state.mailCalls,0);
  fail=false;assert.equal(f.post(envelope).accepted,true);assert.equal(f.state.mailCalls,1);
});

test('pre-send write persisted but response failed leaves a reservation, not permission to resend',async()=>{
  const f=fixture({onWrite:(key,value)=>JSON.parse(value).state==='sending'?'fail-after':null}),envelope=await signed();
  assert.equal(f.post(envelope).code,'storage_unavailable');assert.equal(f.state.mailCalls,0);
  const cold=fixture({properties:f.properties});assert.equal(cold.post(envelope).code,'delivery_uncertain');assert.equal(cold.state.mailCalls,0);
});

test('send succeeds but sent-record write fails before commit: no false accepted and no second send',async()=>{
  const f=fixture({onWrite:(key,value)=>JSON.parse(value).state==='sent'?'fail-before':null}),envelope=await signed();
  assert.equal(f.post(envelope).code,'delivery_uncertain');assert.equal(f.mails.length,1);
  const cold=fixture({properties:f.properties});assert.equal(cold.post(envelope).code,'delivery_uncertain');assert.equal(cold.state.mailCalls,0);
});

test('sent-record write committed but its response failed: fresh context recovers signed acceptance',async()=>{
  const f=fixture({onWrite:(key,value)=>JSON.parse(value).state==='sent'?'fail-after':null}),envelope=await signed();
  assert.equal(f.post(envelope).code,'delivery_uncertain');assert.equal(f.mails.length,1);
  const cold=fixture({properties:f.properties}),result=cold.post(envelope);
  assert.equal(result.accepted,true);assert.equal(result.duplicate,true);assert.equal(cold.state.mailCalls,0);
  assert.equal(await verifyRelayReceipt(result,envelope,FIXTURE_KEY),true);
});

test('registry has no eviction: count/byte capacity and corrupt records fail closed',async t=>{
  await t.test('record count',async()=>{
    const f=fixture();for(let index=0;index<1500;index++)f.properties.set(PREFIX+'fixture-'+index,'{}');
    assert.equal(f.post(await signed()).code,'registry_full');assert.equal(f.state.mailCalls,0);assert.equal(f.properties.size,1502);
  });
  await t.test('UTF-8 storage bytes',async()=>{
    const f=fixture();f.properties.set('reserved-capacity','文'.repeat(133300));
    assert.equal(f.post(await signed()).code,'registry_full');assert.equal(f.state.mailCalls,0);
  });
  for(const corrupt of ['{bad','{}','{"state":"sent"}'])await t.test(corrupt,async()=>{
    const f=fixture();f.properties.set(PREFIX+ID,corrupt);
    assert.equal(f.post(await signed()).code,'registry_invalid');assert.equal(f.state.mailCalls,0);
  });
});

function routedFetch(f) {
  const calls=[];let result;
  const fetchImpl=async(url,init)=>{
    calls.push({url,...init});
    if(calls.length===1){assert.equal(url,ENDPOINT);result=f.post(JSON.parse(init.body));return new Response(null,{status:302,headers:{location:REDIRECT}});}
    assert.equal(url,REDIRECT);assert.equal(init.method,'GET');assert.equal(init.body,undefined);
    assert.deepEqual(init.headers,{accept:'application/json'});
    return Response.json(result);
  };
  return {calls,fetchImpl};
}

test('Worker adapter follows only ContentService GET redirect and verifies complete signed receipt',async()=>{
  const f=fixture(),network=routedFetch(f);
  const result=await sendRelayNotification({endpoint:ENDPOINT,secret:FIXTURE_KEY,record:record(),now:NOW,fetchImpl:network.fetchImpl});
  assert.equal(result.accepted,true);assert.equal(network.calls.length,2);assert.equal(f.mails.length,1);
  assert.equal(network.calls[0].redirect,'manual');assert.equal(network.calls[1].redirect,'manual');
  assert(!network.calls[0].body.includes(FIXTURE_KEY));
});

test('caller timeout after accepted send recovers via same UUID without a second email',async()=>{
  const f=fixture(),source=record();
  const first=await sendRelayNotification({endpoint:ENDPOINT,secret:FIXTURE_KEY,record:source,now:NOW,
    fetchImpl:async(url,init)=>{assert.equal(f.post(JSON.parse(init.body)).accepted,true);throw new Error('lost response');}});
  assert.equal(first.accepted,false);assert.equal(first.retryable,true);
  const cold=fixture({properties:f.properties}),network=routedFetch(cold);
  const second=await sendRelayNotification({endpoint:ENDPOINT,secret:FIXTURE_KEY,record:source,now:NOW,fetchImpl:network.fetchImpl});
  assert.equal(second.accepted,true);assert.equal(second.duplicate,true);assert.equal(cold.state.mailCalls,0);
});

test('adapter never sends a signed request to an unconfigured URL or follows a login/arbitrary redirect',async t=>{
  for(const endpoint of ['http://script.google.com/macros/s/ID/exec',ENDPOINT+'?key=ignored',ENDPOINT+'#fragment',
    'https://attacker.invalid/macros/s/ID/exec','https://script.google.com@attacker.invalid/macros/s/ID/exec',
    'https://script.google.com/macros/s/ID/dev'])await t.test(endpoint,async()=>{
    const result=await sendRelayNotification({endpoint,secret:FIXTURE_KEY,record:record(),now:NOW,
      fetchImpl:()=>assert.fail('Invalid endpoint attempted network')});
    assert.equal(result.accepted,false);assert.equal(result.code,'invalid_endpoint');
  });
  for(const location of ['https://accounts.google.com/ServiceLogin','https://attacker.invalid/collect',
    'http://script.googleusercontent.com/echo','https://script.googleusercontent.com@attacker.invalid/echo',
    'https://script.googleusercontent.com/unapproved/path'])await t.test(location,async()=>{
    let calls=0;const result=await sendRelayNotification({endpoint:ENDPOINT,secret:FIXTURE_KEY,record:record(),now:NOW,
      fetchImpl:async()=>{calls++;return new Response(null,{status:302,headers:{location}});}});
    assert.equal(result.code,'unexpected_redirect');assert.equal(calls,1);
  });
});

test('HTTP success or a plausible JSON object cannot forge a verified receipt',async t=>{
  const f=fixture(),envelope=await signed(),receipt=f.post(envelope);
  const responses=[new Response('<html>Login</html>',{status:200,headers:{'content-type':'text/html'}}),
    Response.json({ok:true}),Response.json({...receipt,request_id:'7da002a0-c731-4c67-9141-e929cd447201'}),
    Response.json({...receipt,content_sha256:'a'.repeat(64)}),Response.json({...receipt,brief_sha256:'b'.repeat(64)}),
    Response.json({...receipt,receipt_signature:'0'.repeat(64)}),Response.json({...receipt,duplicate:!receipt.duplicate}),
    Response.json({...receipt,accepted_at:'2026-12-14T00:00:00.000Z'}),
    new Response('x'.repeat(4097),{status:200,headers:{'content-type':'application/json'}})];
  for(const [index,response] of responses.entries())await t.test(String(index),async()=>{
    const result=await sendRelayNotification({endpoint:ENDPOINT,secret:FIXTURE_KEY,record:record(),now:NOW,fetchImpl:async()=>response});
    assert.equal(result.accepted,false);
  });
});

test('adapter preserves quota retry and uncertain-send manual-review semantics',async t=>{
  for(const options of [{state:{quota:0}},{afterSend:()=>{throw new Error('lost');}}])await t.test('relay error',async()=>{
    const f=fixture(options),network=routedFetch(f);
    const result=await sendRelayNotification({endpoint:ENDPOINT,secret:FIXTURE_KEY,record:record(),now:NOW,fetchImpl:network.fetchImpl});
    assert.equal(result.accepted,false);
    if(options.state){assert.equal(result.code,'quota_exhausted');assert.equal(result.retryable,true);assert.equal(result.retry_after_seconds,3600);}
    else{assert.equal(result.code,'delivery_uncertain');assert.equal(result.retryable,false);assert.equal(result.needs_review,true);}
  });
});

test('adapter propagates bounded HTTP 429/503 Retry-After for provider-scoped cooldown',async t=>{
  for(const [status,header,expected] of [[429,'240',240],[503,new Date(NOW+120000).toUTCString(),120],
    [429,'999999',86400],[503,'0',1],[429,'nonsense',60],[503,null,60],
    [429,'-1',60],[503,'0.5',60],[429,'9'.repeat(400),86400]])await t.test(status+' '+String(header).slice(0,60),async()=>{
    const headers=header===null?{}:{'retry-after':header};
    const result=await sendRelayNotification({endpoint:ENDPOINT,secret:FIXTURE_KEY,record:record(),now:NOW,
      fetchImpl:async()=>new Response(null,{status,headers})});
    assert.equal(result.accepted,false);assert.equal(result.retryable,true);
    assert.equal(result.code,'relay_http_'+status);assert.equal(result.retry_after_seconds,expected);
  });
});

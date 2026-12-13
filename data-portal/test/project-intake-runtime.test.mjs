import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {build} from 'esbuild';
import * as miniflare from 'miniflare';

const root=fileURLToPath(new URL('../',import.meta.url));
const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
const migration=readFileSync(new URL('../migrations/0008_project_requests.sql',import.meta.url),'utf8');
const provider='https://formsubmit.co/ajax/1454ef10ae5c317041bde90277e8f747';
const site='https://signalfeed.dev';

// Run the real production bundle in workerd, with real local D1. Only the
// external notification service is intercepted; no email is sent by this test.
// This catches runtime Request/fetch validation that a Node fetch mock cannot.
test('actual workerd persists complete intake and executes compatible notification fetches', {timeout:60000}, async t=>{
  const bundled=await build({entryPoints:[root+'src/index.js'],bundle:true,format:'esm',
    platform:'browser',target:'es2022',write:false,logLevel:'silent'});
  const calls=[];
  let outcome='accepted';
  const options={
    modules:true,script:bundled.outputFiles[0].text,
    compatibilityDate:config.compatibility_date,
    compatibilityFlags:config.compatibility_flags || [],
    cf:false,bindings:{ALLOWED_ORIGIN:site,FIREBASE_PROJECT_ID:'local-runtime-test'},
    d1Databases:{DB:'project-intake-runtime'},
    async outboundService(request) {
      assert.equal(request.url,provider,'The Worker must never follow a provider redirect');
      assert.equal(request.method,'POST');
      assert.equal(request.headers.get('accept'),'application/json');
      assert.match(request.headers.get('content-type'),/^application\/x-www-form-urlencoded/);
      const fields=Object.fromEntries(new URLSearchParams(await request.text()));
      calls.push(fields);
      if(outcome==='redirect') return new Response(null,{status:302,headers:{location:'https://must-not-follow.invalid/'}});
      if(outcome==='unavailable') return new Response('Origin unavailable',{status:522});
      if(outcome==='throttled') return new Response('Rate limited',{status:429,headers:{'Retry-After':'300'}});
      if(outcome==='slow') await delay(10000);
      return Response.json({success:true,message:'Accepted by local test provider'});
    }
  };
  const mf=new miniflare.Miniflare(typeof miniflare.convertV4MiniflareOptions==='function'
    ? miniflare.convertV4MiniflareOptions(options) : options);
  t.after(()=>mf.dispose());
  const db=await mf.getD1Database('DB');
  for(const sql of migration.split(';').map(part=>part.trim()).filter(Boolean)) await db.prepare(sql).run();

  async function post(input,native=false) {
    return mf.dispatchFetch('https://local.test/api/project-request'+(native?'-form':''),{
      method:'POST',headers:{Origin:site,'Content-Type':native?'application/x-www-form-urlencoded':'application/json'},
      body:native?new URLSearchParams(input).toString():JSON.stringify(input)
    });
  }
  async function settled(id,minAttempts=1,waitMs=5000) {
    const deadline=Date.now()+waitMs;
    let row;
    do {
      row=await db.prepare('SELECT * FROM project_requests WHERE request_id=?').bind(id).first();
      if(row && row.notification_attempts>=minAttempts && row.notification_status!=='sending') return row;
      await delay(20);
    } while(Date.now()<deadline);
    assert.fail('Notification did not settle in real workerd: '+JSON.stringify(row));
  }
  const sample=()=>({request_id:crypto.randomUUID(),service:'Internal runtime test',
    email:'runtime@example.org',message:'Fictional café request\nSecond line',
    materials:'Two tables\nForty rows',basket:'Dashboard ($75 USD)\nResearch ($125 USD)',
    outputs:'Dashboard, Research',reference:'Runtime sample',entry:'Local integration test'});

  const input=sample();
  const accepted=await post(input);
  assert.equal(accepted.status,201);
  const receipt=await accepted.json();
  const saved=await settled(input.request_id);
  assert.equal(saved.notification_status,'accepted');
  assert.equal(saved.notification_attempts,1);
  assert.equal(saved.brief_text,receipt.brief);
  assert.equal(calls.length,1,'A valid notification must reach the provider boundary');
  assert.equal(calls[0].message,receipt.brief);
  assert.equal(calls[0].email,input.email);
  assert.equal(calls[0].request_id,input.request_id);

  const nativeInput=Object.fromEntries(Object.entries(input).map(([key,value])=>[key,value.replaceAll('\n','\r\n')]));
  const nativeRetry=await post(nativeInput,true);
  assert.equal(nativeRetry.status,200);
  assert((await nativeRetry.text()).includes(input.request_id));
  assert.equal((await db.prepare('SELECT count(*) AS n FROM project_requests').first()).n,1);
  assert.equal(calls.length,1);

  outcome='redirect';
  const redirected=sample();
  assert.equal((await post(redirected)).status,201);
  const redirectRow=await settled(redirected.request_id);
  assert.equal(redirectRow.notification_status,'pending');
  assert.equal(redirectRow.notification_last_error,'http_302');
  assert.equal(calls.length,2,'A provider redirect must not trigger a second outbound request');

  outcome='unavailable';
  const unavailable=sample();
  assert.equal((await post(unavailable)).status,201);
  const failed=await settled(unavailable.request_id);
  assert.equal(failed.notification_status,'pending');
  assert.equal(failed.notification_last_error,'http_522');
  assert(failed.brief_text.includes(unavailable.message));
  assert.equal(calls.length,3);

  // Exercise the actual scheduled event context as well as fetch/waitUntil.
  outcome='accepted';
  await db.prepare("UPDATE project_requests SET notification_next_attempt_at=0 WHERE notification_status='pending'").run();
  const handle=await mf.getWorker();
  await handle.scheduled({scheduledTime:Date.now(),cron:'*/5 * * * *'});
  for(const id of [redirected.request_id,unavailable.request_id]) {
    const retried=await settled(id,2);
    assert.equal(retried.notification_status,'accepted');
    assert.equal(retried.notification_last_error,null);
  }
  assert.equal(calls.length,5);

  outcome='throttled';
  const limited=sample(),queued=sample();
  assert.equal((await post(limited)).status,201);
  const limitedRow=await settled(limited.request_id);
  assert.equal(limitedRow.notification_last_error,'http_429:retry_ms=300000');
  assert.equal((await post(queued)).status,201);
  await handle.scheduled({scheduledTime:Date.now(),cron:'*/5 * * * *'});
  assert.equal(calls.length,6,'Real scheduled and immediate delivery respect the provider pause');
  assert.equal((await db.prepare('SELECT notification_attempts FROM project_requests WHERE request_id=?').bind(queued.request_id).first()).notification_attempts,0);
  outcome='accepted';
  await db.prepare('UPDATE project_requests SET notification_next_attempt_at=0 WHERE request_id=?').bind(limited.request_id).run();
  await handle.scheduled({scheduledTime:Date.now(),cron:'*/5 * * * *'});
  assert.equal((await settled(limited.request_id,2)).notification_status,'accepted');
  assert.equal((await settled(queued.request_id)).notification_status,'accepted');
  assert.equal(calls.length,8);

  // A real request stays in flight longer than the former 8-second deadline.
  // Its durable receipt must still return before that delayed provider reply.
  outcome='slow';
  const slow=sample(),started=Date.now();
  const slowReceipt=await post(slow);
  assert.equal(slowReceipt.status,201);
  assert(Date.now()-started<8000,'Durable acknowledgement must not wait for the notification provider');
  const slowAck=await slowReceipt.json();
  assert.equal(slowAck.request_id,slow.request_id);
  assert.equal((await settled(slow.request_id,1,15000)).notification_status,'accepted');
  assert.equal(calls.length,9);
});

test('actual workerd optional MailApp transport verifies redirects, proofs, holds and scheduled cooldowns', {timeout:60000},async t=>{
  const endpoint='https://script.google.com/macros/s/local-runtime-relay/exec';
  const secret='local_runtime_fixture_not_a_real_credential_12345678901234567890';
  const hmac=async text=>{
    const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(text))),byte=>byte.toString(16).padStart(2,'0')).join('');
  };
  const bundled=await build({entryPoints:[root+'src/index.js'],bundle:true,format:'esm',
    platform:'browser',target:'es2022',write:false,logLevel:'silent'});
  const envelopes=new Map(),calls=[];
  let outcome='accepted';
  const options={modules:true,script:bundled.outputFiles[0].text,compatibilityDate:config.compatibility_date,
    compatibilityFlags:config.compatibility_flags || [],cf:false,d1Databases:{DB:'optional-mailapp-runtime'},
    bindings:{ALLOWED_ORIGIN:site,FIREBASE_PROJECT_ID:'local-runtime-test',PROJECT_NOTIFICATION_TRANSPORT:'mailapp',
      MAILAPP_RELAY_URL:endpoint,MAILAPP_RELAY_HMAC_KEY:secret},
    async outboundService(request){
      calls.push({url:request.url,method:request.method});
      if(request.url===endpoint){
        assert.equal(request.method,'POST');
        const envelope=JSON.parse(await request.text());
        const {signature,...unsigned}=envelope;
        assert.equal(signature,await hmac('SignalFeed intake mailer v1\n'+JSON.stringify(unsigned)));
        envelopes.set(envelope.request_id,envelope);
        return new Response(null,{status:302,headers:{location:'https://script.googleusercontent.com/macros/echo?user_content_key='+envelope.request_id+'&lib=fixture'}});
      }
      const url=new URL(request.url);
      assert.equal(url.origin,'https://script.googleusercontent.com');
      assert.equal(url.pathname,'/macros/echo');
      assert.equal(request.method,'GET');
      assert.equal(await request.text(),'');
      assert.equal(request.headers.get('authorization'),null);
      assert.equal(request.headers.get('cookie'),null);
      const envelope=envelopes.get(url.searchParams.get('user_content_key'));
      assert(envelope);
      if(outcome==='quota') return Response.json({version:1,ok:false,accepted:false,retryable:true,
        code:'quota_exhausted',retry_after_seconds:3600});
      const reply={version:1,ok:true,accepted:true,retryable:false,request_id:envelope.request_id,
        content_sha256:envelope.content_sha256,brief_sha256:envelope.brief_sha256,
        accepted_at:new Date().toISOString(),duplicate:false};
      reply.receipt_signature=await hmac('SignalFeed intake mailer receipt v1\n'+JSON.stringify(reply));
      if(outcome==='tampered') reply.receipt_signature='0'.repeat(64);
      return Response.json(reply);
    }};
  const mf=new miniflare.Miniflare(typeof miniflare.convertV4MiniflareOptions==='function'
    ?miniflare.convertV4MiniflareOptions(options):options);
  t.after(()=>mf.dispose());
  const db=await mf.getD1Database('DB');
  for(const sql of migration.split(';').map(part=>part.trim()).filter(Boolean))await db.prepare(sql).run();
  const input=()=>({request_id:crypto.randomUUID(),service:'Optional relay runtime test',email:'runtime@example.org',
    message:'Fictional café, 日本語 and 😀 brief\nSecond line',basket:'Dashboard ($75 USD)\nResearch ($125 USD)'});
  const post=body=>mf.dispatchFetch('https://local.test/api/project-request',{method:'POST',
    headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(body)});
  async function settled(id,minAttempts=1){
    const deadline=Date.now()+5000;
    do {
      const row=await db.prepare('SELECT * FROM project_requests WHERE request_id=?').bind(id).first();
      if(row?.notification_attempts>=minAttempts && row.notification_status!=='sending')return row;
      await delay(20);
    }while(Date.now()<deadline);
    assert.fail('Optional relay did not settle in actual workerd');
  }
  const first=input();
  const received=await post(first);
  assert.equal(received.status,201);
  const receipt=await received.json();
  const stored=await settled(first.request_id);
  assert.equal(stored.notification_status,'accepted');
  assert.equal(envelopes.get(first.request_id).brief,receipt.brief);
  assert.equal(envelopes.get(first.request_id).content_sha256,stored.payload_sha256);
  assert.equal(calls.length,2);

  outcome='tampered';
  const held=input();
  assert.equal((await post(held)).status,201);
  assert.equal((await settled(held.request_id)).notification_last_error,'relay_review:relay_unverified_receipt');
  const handle=await mf.getWorker();
  await handle.scheduled({scheduledTime:Date.now(),cron:'*/5 * * * *'});
  assert.equal(calls.length,4,'An unverified send cannot be automatically resent');

  outcome='quota';
  const limited=input(),queued=input();
  await post(limited);
  assert.equal((await settled(limited.request_id)).notification_last_error,'mailapp:quota_exhausted:retry_ms=3600000');
  assert.equal((await post(queued)).status,201);
  await handle.scheduled({scheduledTime:Date.now(),cron:'*/5 * * * *'});
  assert.equal(calls.length,6);
  outcome='accepted';
  await db.prepare('UPDATE project_requests SET notification_next_attempt_at=0 WHERE request_id=?').bind(limited.request_id).run();
  await handle.scheduled({scheduledTime:Date.now(),cron:'*/5 * * * *'});
  assert.equal((await settled(limited.request_id,2)).notification_status,'accepted');
  assert.equal((await settled(queued.request_id)).notification_status,'accepted');
  assert.equal(calls.length,10);
  assert(calls.every(call=>new URL(call.url).hostname.endsWith('google.com') || new URL(call.url).hostname==='script.googleusercontent.com'));
  const malformed={...input(),message:'A lone surrogate must not be accepted: \ud800'};
  const rejected=await post(malformed);
  assert.equal(rejected.status,400);
  assert.equal((await rejected.json()).field,'message');
  assert.equal(await db.prepare('SELECT request_id FROM project_requests WHERE request_id=?').bind(malformed.request_id).first(),null);
  assert.equal(calls.length,10,'Malformed text must never reach the relay');
});

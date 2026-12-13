import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/index.js';
import {deliverProjectNotification, retryProjectNotifications} from '../src/project-intake.js';

const origin = 'https://signalfeed.dev';
const endpoint = 'https://portal.test/api/project-request';
const migration = readFileSync(new URL('../migrations/0008_project_requests.sql', import.meta.url), 'utf8');

// D1's promise-based surface over real in-memory SQLite: exercise the actual
// migration, UNIQUE constraints, atomic claims and SQL, without a live database.
function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(migration);
  const db = {
    sqlite, fail: null,
    prepare(sql) {
      let values = [];
      const statement = {
        bind(...args) { values = args; return statement; },
        async first() {
          if (db.fail?.(sql, 'first')) throw new Error('Injected storage failure');
          return sqlite.prepare(sql).get(...values) || null;
        },
        async all() {
          if (db.fail?.(sql, 'all')) throw new Error('Injected storage failure');
          return {success:true, results:sqlite.prepare(sql).all(...values)};
        },
        async run() {
          if (db.fail?.(sql, 'run')) throw new Error('Injected storage failure');
          const result = sqlite.prepare(sql).run(...values);
          return {success:true, meta:{changes:Number(result.changes)}};
        }
      };
      return statement;
    },
    row(id) { return sqlite.prepare('SELECT * FROM project_requests WHERE request_id = ?').get(id); },
    count() { return Number(sqlite.prepare('SELECT count(*) AS n FROM project_requests').get().n); },
    due(id) { sqlite.prepare("UPDATE project_requests SET notification_next_attempt_at = 0, notification_lease_until = 0 WHERE request_id = ?").run(id); }
  };
  return db;
}

function sample(overrides = {}) {
  return {
    request_id:crypto.randomUUID(), service:'Custom project or question',
    email:'buyer+qa@example.org', message:'Fictional sample — café, 日本語, A & B + 20%.\nSecond line.',
    public_link:'https://example.org/data?a=1&b=2', timing:'By Friday', budget:'USD 200–400',
    materials:'Two spreadsheets\n100 rows each', requirements:'Editable and checked against the source.',
    organization:'Fictional Example Co', basket:'Sales dashboard ($75 USD)\nPowerPoint slide deck (custom quote)',
    outputs:'Dashboard, Document or presentation', reference:'Supplier update for a meeting', entry:'Invoice comparison example',
    ...overrides
  };
}

function fixture(t, provider = () => Response.json({success:true, message:'Thank you.'})) {
  const db = database();
  const originalFetch = globalThis.fetch;
  const calls = [], pending = [];
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://formsubmit.co/ajax/1454ef10ae5c317041bde90277e8f747');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'manual');
    assert.equal(options.credentials, undefined, 'Workers have no browser cookie jar or credentials option');
    assert(options.signal instanceof AbortSignal);
    assert(options.body instanceof URLSearchParams);
    const body = Object.fromEntries(options.body);
    assert(db.row(body.request_id), 'notification must never run before durable storage');
    calls.push(body);
    return provider(body, options);
  };
  t.after(() => { globalThis.fetch = originalFetch; db.sqlite.close(); });
  return {
    db, calls, env:{DB:db, ALLOWED_ORIGIN:origin}, context:{waitUntil(task) { pending.push(task); }},
    async flush() { await Promise.all(pending.splice(0)); }
  };
}

async function post(f, body = sample(), {headers = {}, context = f.context, method = 'POST', raw} = {}) {
  return worker.fetch(new Request(endpoint, {
    method,
    headers:{Origin:origin, 'Content-Type':'application/json', 'CF-Connecting-IP':'192.0.2.1', ...headers},
    ...(method === 'GET' || method === 'OPTIONS' ? {} : {body:raw === undefined ? JSON.stringify(body) : raw})
  }), f.env, context);
}

test('complete request is durable before a 201 receipt and the full notification is queued', async t => {
  const f = fixture(t);
  const input = sample();
  const result = await post(f, input);
  assert.equal(result.status, 201);
  assert.equal(result.headers.get('access-control-allow-origin'), origin);
  assert.match(result.headers.get('cache-control'), /no-store/);
  const ack = await result.json();
  assert.equal(ack.ok, true);
  assert.equal(ack.status, 'received');
  assert.equal(ack.request_id, input.request_id);
  assert.match(ack.received_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.match(ack.content_sha256, /^[a-f0-9]{64}$/);
  assert.equal(ack.brief, f.db.row(input.request_id).brief_text);
  const {request_id, ...payload} = input;
  assert.deepEqual(JSON.parse(f.db.row(request_id).payload_json), payload);
  for (const value of Object.values(payload)) assert(ack.brief.includes(value), `receipt contains ${value.slice(0,30)}`);
  await f.flush();
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].message, ack.brief);
  assert.equal(f.calls[0].email, input.email);
  assert(f.calls[0]._subject.includes(input.request_id));
  assert.equal(f.db.row(input.request_id).notification_status, 'accepted');
  assert.equal(f.db.count(), 1);
});

test('provider timeout, HTTP errors and unconfirmed responses cannot lose an accepted request', async t => {
  const outcomes = [
    ['http_522', () => new Response('timeout', {status:522})],
    ['http_302', () => new Response(null, {status:302,headers:{location:'https://elsewhere.example/redirect'}})],
    ['timeout:TimeoutError:Timed out', () => { throw new DOMException('Timed out', 'TimeoutError'); }],
    ['timeout:Error:The operation was aborted', () => { throw new Error('The operation was aborted'); }],
    ['network:Error:offline', () => { throw new Error('offline'); }],
    ['invalid_json', () => new Response('<html>challenge</html>')],
    ['unconfirmed', () => Response.json({success:false})],
    ['unconfirmed', () => Response.json(null)],
    ['unconfirmed', () => Response.json(false)],
    ['unconfirmed', () => Response.json({success:true, message:'Please activate your form'})],
    ['unconfirmed', () => Response.json({success:true, message:'Captcha required'})]
  ];
  for (const [index, [errorCode, provider]] of outcomes.entries()) await t.test(`${errorCode} ${index}`, async inner => {
    const f = fixture(inner, provider);
    const input = sample();
    const result = await post(f, input);
    assert.equal(result.status, 201);
    await f.flush();
    const row = f.db.row(input.request_id);
    assert.equal(row.notification_status, 'pending');
    if (/^(network|timeout):/.test(errorCode)) {
      assert(row.notification_last_error.startsWith(errorCode+':elapsed_ms='));
      assert.match(row.notification_last_error,/:elapsed_ms=\d+$/);
    } else assert.equal(row.notification_last_error, errorCode);
    assert.equal(row.notification_attempts, 1);
    assert(row.notification_next_attempt_at > Date.now());
    assert(row.brief_text.includes(input.message));
    const again = await post(f, input);
    assert.equal(again.status, 200);
    assert.equal((await again.json()).notification_status, 'pending');
    await f.flush();
    assert.equal(f.calls.length, 1, 'backoff prevents immediate notification retries');
  });
});

test('identical retries are idempotent and changed details require a new UUID', async t => {
  const f = fixture(t);
  const input = sample();
  const first = await (await post(f, input)).json();
  await f.flush();
  for (let i = 0; i < 15; i++) {
    const repeat = await post(f, Object.fromEntries(Object.entries(input).reverse()));
    assert.equal(repeat.status, 200);
    const ack = await repeat.json();
    assert.equal(ack.request_id, first.request_id);
    assert.equal(ack.received_at, first.received_at);
    assert.equal(ack.content_sha256, first.content_sha256);
    assert.equal(ack.brief, first.brief);
  }
  await f.flush();
  assert.equal(f.db.count(), 1);
  assert.equal(f.calls.length, 1);
  const changed = await post(f, {...input, message:'A different scope'});
  assert.equal(changed.status, 409);
  const rejection = await changed.json();
  assert.equal(rejection.code, 'request_id_conflict');
  assert.equal(rejection.ok, false);
  assert(!('brief' in rejection));
  assert.equal(f.db.count(), 1);
});

test('429 and 503 honor bounded Retry-After seconds or dates and retain safe fallback delays',async t=>{
  const cases=[
    ['seconds',429,'300',300000],
    ['HTTP date',503,()=>new Date(Date.now()+300000).toUTCString(),300000],
    ['invalid',429,'not a date',60000],
    ['past date',503,'Sun, 06 Nov 1994 08:49:37 GMT',60000],
    ['zero',429,'0',60000],
    ['missing',503,null,60000],
    ['bounded seconds',429,'999999999',86400000],
    ['bounded date',503,()=>new Date(Date.now()+7*86400000).toUTCString(),86400000]
  ];
  for(const [name,status,header,expected] of cases) await t.test(name,async inner=>{
    let responseAt,providedUntil;
    const f=fixture(inner,()=>{
      responseAt=Date.now();
      const value=typeof header==='function'?header():header;
      providedUntil=value && !/^\d+$/.test(value)?Date.parse(value):null;
      return new Response('Provider body must never enter a diagnostic',{status,
        headers:value===null?{}:{'Retry-After':value}});
    });
    const input=sample();
    assert.equal((await post(f,input)).status,201);
    await f.flush();
    const row=f.db.row(input.request_id);
    assert.equal(row.notification_status,'pending');
    const match=new RegExp('^http_'+status+':retry_ms=(\\d+)$').exec(row.notification_last_error);
    assert(match,'The private reason contains only status and actual delay');
    const wait=Number(match[1]);
    assert(wait<=86400000 && wait>=60000);
    if(name==='HTTP date') {
      assert(wait<=expected && wait>=expected-1500);
      assert(row.notification_next_attempt_at>=providedUntil);
    } else assert.equal(wait,expected);
    assert(row.notification_next_attempt_at>=responseAt+wait);
    assert(!row.notification_last_error.includes('Provider body'));
  });
});

test('a provider cooldown pauses other notifications while new requests remain durable',async t=>{
  let throttled=true;
  const f=fixture(t,()=>throttled
    ? new Response('Rate limited',{status:429,headers:{'Retry-After':'600'}})
    : Response.json({success:true}));
  const first=sample(),second=sample(),third=sample();
  await post(f,first,{context:null});
  await post(f,second,{context:null});
  assert.equal((await retryProjectNotifications(f.env)).attempted,1);
  assert.equal(f.calls.length,1,'Stop the serial batch after the first provider throttle');
  const blockedId=[first.request_id,second.request_id].find(id=>f.db.row(id).notification_attempts===1);
  const untouchedId=[first.request_id,second.request_id].find(id=>id!==blockedId);
  assert.equal(f.db.row(untouchedId).notification_attempts,0);
  const accepted=await post(f,third);
  assert.equal(accepted.status,201,'Provider throttling cannot prevent durable intake');
  await f.flush();
  assert.equal(f.db.row(third.request_id).notification_attempts,0);
  assert.equal(f.calls.length,1,'Newly accepted requests respect the same provider pause');
  assert.equal((await retryProjectNotifications(f.env)).attempted,0);
  assert.equal(f.calls.length,1);
  throttled=false;
  f.db.due(blockedId);
  assert.equal((await retryProjectNotifications(f.env)).attempted,3);
  assert.equal(f.calls.length,4);
  for(const id of [first.request_id,second.request_id,third.request_id]) {
    assert.equal(f.db.row(id).notification_status,'accepted');
    assert.equal(f.db.row(id).notification_last_error,null);
  }
});

test('transport diagnostics preserve bounded runtime errors without request data, URLs or credentials', async t=>{
  const f=fixture(t,body=>{
    throw new TypeError('Network connection lost '+body.request_id+' '+body.email+' '+body.message+
      ' https://formsubmit.co/private?token=QA_ONLY bearer QA_ONLY_TOKEN_01234567890123456789'+
      ' cookie=QA_ONLY_COOKIE sk_live_QA_ONLY_01234567890123456789 '+ 'x'.repeat(500));
  });
  const input=sample();
  const result=await post(f,input);
  const ack=await result.json();
  await f.flush();
  const diagnostic=f.db.row(input.request_id).notification_last_error;
  assert.match(diagnostic,/^network:TypeError:Network connection lost /);
  assert.match(diagnostic,/:elapsed_ms=\d+$/);
  assert(diagnostic.length<=240);
  for(const hidden of [input.request_id,input.email,input.message,'formsubmit.co','https://','QA_ONLY','sk_live_']) {
    assert(!diagnostic.includes(hidden),'Private transport diagnostic must redact '+hidden.slice(0,20));
  }
  assert(!JSON.stringify(ack).includes('Network connection lost'));
  assert.equal(f.db.row(input.request_id).notification_status,'pending');
});

test('invalid stored payload diagnostics never contain parser excerpts',async t=>{
  const f=fixture(t);
  const input=sample();
  await post(f,input,{context:null});
  f.db.sqlite.prepare('UPDATE project_requests SET payload_json=? WHERE request_id=?')
    .run('{"message":"PRIVATE_PAYLOAD_EXCERPT',input.request_id);
  assert.equal(await deliverProjectNotification(f.env,input.request_id),false);
  assert.equal(f.db.row(input.request_id).notification_last_error,'payload_invalid');
  assert.equal(f.calls.length,0);
});

test('concurrent repeated requests create one row and one provider attempt', async t => {
  const f = fixture(t);
  const input = sample();
  const responses = await Promise.all([post(f,input),post(f,input),post(f,input)]);
  assert.equal(responses.filter(result => result.status === 201).length, 1);
  assert(responses.every(result => [200,201].includes(result.status)));
  await f.flush();
  assert.equal(f.db.count(),1);
  assert.equal(f.calls.length,1);
});

test('storage failures never report success; uncertain writes can be retried with the same UUID', async t => {
  const f = fixture(t);
  const input = sample();
  f.db.fail = sql => sql.includes('project-intake:insert');
  const failed = await post(f,input);
  assert.equal(failed.status,503);
  assert.equal((await failed.json()).code,'storage_unavailable');
  assert.equal(f.db.count(),0);
  assert.equal(f.calls.length,0);
  let reads = 0;
  f.db.fail = sql => sql.includes('project-intake:get') && ++reads === 2;
  const uncertain = await post(f,input);
  assert.equal(uncertain.status,503);
  assert.equal(f.db.count(),1);
  f.db.fail = null;
  const retry = await post(f,input);
  assert.equal(retry.status,200);
  assert.equal((await retry.json()).request_id,input.request_id);
  await f.flush();
  assert.equal(f.db.count(),1);
  assert.equal(f.calls.length,1);
});

test('CORS allows only the two SignalFeed origins, including when dev environment is set', async t => {
  const f = fixture(t);
  f.env.ENVIRONMENT = 'development';
  for (const disallowed of ['http://localhost:4173','http://127.0.0.1:4173','https://evil.example','null','']) {
    const result = await post(f,sample(),{headers:{Origin:disallowed}});
    assert.equal(result.status,403);
    assert.equal(result.headers.get('access-control-allow-origin'),null);
  }
  for (const allowed of [origin,'https://www.signalfeed.dev']) {
    const preflight = await post(f,null,{method:'OPTIONS',headers:{Origin:allowed}});
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-origin'),allowed);
    assert.equal(preflight.headers.get('access-control-allow-methods'),'POST, OPTIONS');
  }
  assert.equal(f.db.count(),0);
});

test('an exact extra preview origin is enabled only by explicit staging configuration',async t=>{
  const f=fixture(t);
  const preview='http://127.0.0.1:4173';
  f.env.PROJECT_INTAKE_ALLOWED_ORIGIN=preview;
  assert.equal((await post(f,null,{method:'OPTIONS',headers:{Origin:preview}})).status,403,'production must ignore the preview variable');
  f.env.ENVIRONMENT='staging';
  const allowed=await post(f,null,{method:'OPTIONS',headers:{Origin:preview}});
  assert.equal(allowed.status,204);
  assert.equal(allowed.headers.get('access-control-allow-origin'),preview);
  assert.equal((await post(f,null,{method:'OPTIONS',headers:{Origin:'http://127.0.0.1:4174'}})).status,403);
  assert.equal((await post(f,null,{method:'OPTIONS',headers:{Origin:'https://elsewhere.example'}})).status,403);
  f.env.PROJECT_INTAKE_ALLOWED_ORIGIN='null';
  assert.equal((await post(f,null,{method:'OPTIONS',headers:{Origin:'null'}})).status,403);
});

test('rejects malformed, oversized, unsupported and invalid requests before storage', async t => {
  const f = fixture(t);
  const cases = [
    {request_id:'not-a-uuid'}, {service:''}, {email:'not-an-email'}, {email:'one@example.org\nBcc: two@example.org'},
    {message:' ',public_link:''}, {public_link:'javascript:alert(1)'}, {public_link:'https://user:secret@example.org/'},
    {message:'x'.repeat(4001)}, {service:'x'.repeat(161)}, {organization:[]}, {unknown:'discarded?'},
    {website:'spam'}, {message:'null\u0000byte'}
  ];
  for (const overrides of cases) {
    const result = await post(f,sample(overrides));
    assert.equal(result.status,400,JSON.stringify(Object.keys(overrides)));
    assert.equal((await result.json()).ok,false);
  }
  assert.equal((await post(f,null,{raw:'not json'})).status,400);
  assert.equal((await post(f,[],{})).status,400);
  assert.equal((await post(f,sample(),{headers:{'Content-Type':'text/plain'}})).status,415);
  assert.equal((await post(f,sample(),{raw:'x'.repeat(65537)})).status,413);
  assert.equal((await post(f,sample(),{headers:{'Content-Length':'65537'}})).status,413);
  assert.equal((await post(f,null,{method:'GET'})).status,405);
  assert.equal(f.db.count(),0);
  assert.equal(f.calls.length,0);
});

test('URL-only specialty requests and maximum allowed Unicode fields remain complete', async t => {
  const f = fixture(t);
  const special = sample({message:'', service:'PDF backlog estimate ($149)'});
  assert.equal((await post(f,special)).status,201);
  const maximum = sample({message:'文'.repeat(4000),materials:'材'.repeat(1000),requirements:'要'.repeat(1000),
    basket:'商'.repeat(4000),outputs:'出'.repeat(1000),reference:'例'.repeat(500),entry:'入'.repeat(200),
    organization:'組'.repeat(120),budget:'予'.repeat(100),timing:'時'.repeat(140)});
  const result = await post(f,maximum);
  assert.equal(result.status,201);
  const ack = await result.json();
  for (const [field,value] of Object.entries(maximum)) if (field !== 'request_id') assert(ack.brief.includes(value));
  await f.flush();
  assert.equal(f.db.count(),2);
});

test('rate limiting bounds new requests but allows retry of a received UUID', async t => {
  const f = fixture(t);
  const first = sample();
  assert.equal((await post(f,first,{context:null})).status,201);
  for (let i=1;i<10;i++) assert.equal((await post(f,sample(),{context:null})).status,201);
  const limited = await post(f,sample(),{context:null});
  assert.equal(limited.status,429);
  assert(Number(limited.headers.get('retry-after'))>0);
  assert.equal((await post(f,first,{context:null})).status,200);
  assert.equal(f.db.count(),10);
  const keys = f.db.sqlite.prepare('SELECT rate_key FROM project_request_rate_limits').all();
  assert(keys.every(row => /^[a-f0-9]{64}$/.test(row.rate_key)));
  assert(!JSON.stringify(keys).includes('192.0.2.1'));
});

test('scheduled retries drain the persisted outbox in bounded batches and recover expired leases', async t => {
  let providerOk = false;
  const f = fixture(t,() => providerOk ? Response.json({success:'true'}) : new Response('origin timeout',{status:522}));
  const input = sample();
  await post(f,input);
  await f.flush();
  assert.equal(f.db.row(input.request_id).notification_status,'pending');
  providerOk=true;
  f.db.due(input.request_id);
  f.db.sqlite.prepare("UPDATE project_requests SET notification_status='sending', notification_lease_until=1 WHERE request_id=?").run(input.request_id);
  await worker.scheduled({},f.env);
  assert.equal(f.db.row(input.request_id).notification_status,'accepted');
  assert.equal(f.db.row(input.request_id).notification_attempts,2);
  assert.equal(f.calls.at(-1).message,f.db.row(input.request_id).brief_text);
  for(let i=0;i<11;i++) {
    const result=await post(f,sample(),{context:null,headers:{'CF-Connecting-IP':`192.0.2.${i+10}`}});
    assert.equal(result.status,201);
  }
  const before=f.calls.length;
  const run=await retryProjectNotifications(f.env);
  assert.equal(run.attempted,10);
  assert.equal(f.calls.length-before,10);
  const remaining=await retryProjectNotifications(f.env);
  assert.equal(remaining.attempted,1);
  assert.equal((await retryProjectNotifications(f.env)).attempted,0);
});

test('the outbox lease prevents concurrent notifications for the same receipt', async t => {
  let release;
  const f=fixture(t,()=>new Promise(resolve=>{release=()=>resolve(Response.json({success:true}));}));
  const input=sample();
  await post(f,input,{context:null});
  const first=deliverProjectNotification(f.env,input.request_id);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(await deliverProjectNotification(f.env,input.request_id),false);
  assert.equal(f.calls.length,1);
  assert(f.db.row(input.request_id).notification_lease_until-Date.now()>50000,
    'The 60-second lease must outlast the 20-second transport deadline and storage work');
  release();
  assert.equal(await first,true);
  assert.equal(f.db.row(input.request_id).notification_status,'accepted');
});

async function nativePost(f, fields, headers={}) {
  return worker.fetch(new Request('https://portal.test/api/project-request-form', {
    method:'POST', headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded','CF-Connecting-IP':'192.0.2.40',...headers},
    body:new URLSearchParams(fields)
  }),f.env,f.context);
}

test('native no-JavaScript form returns an escaped, branded HTML receipt with the complete stored request',async t=>{
  const f=fixture(t);
  const fields=[
    ['service','other'],['message','Fictional <script>alert("x")</script> & café request'],['email','buyer@example.org'],
    ['source','https://example.org/?a=1&b=2'],['deadline','Friday'],['budget','USD 400'],
    ['materials','Two exports'],['requirements','Editable workbook'],['organization','Example Co'],
    ['output','Dashboard'],['output','Excel spreadsheet'],['website','']
  ];
  const result=await nativePost(f,fields);
  assert.equal(result.status,201);
  assert.match(result.headers.get('content-type'),/^text\/html/);
  assert.match(result.headers.get('cache-control'),/no-store/);
  assert.match(result.headers.get('x-robots-tag'),/noindex/);
  const html=await result.text();
  assert(html.includes('Your request is received.'));
  assert(html.includes('SignalFeed.dev'));
  assert(html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; café'));
  assert(!html.includes('<script>'));
  assert(!html.includes('docs.google.com'));
  const row=f.db.sqlite.prepare('SELECT * FROM project_requests').get();
  assert.match(row.request_id,/^[0-9a-f-]{36}$/);
  const data=JSON.parse(row.payload_json);
  assert.equal(data.service,'Custom project or question');
  assert.equal(data.public_link,'https://example.org/?a=1&b=2');
  assert.equal(data.timing,'Friday');
  assert.equal(data.outputs,'Dashboard, Excel spreadsheet');
  assert(html.includes(row.request_id));
  await f.flush();
  assert.equal(f.calls[0].message,row.brief_text);
});

test('native forms without UUIDs deduplicate concurrent sends and Back retries for 30 minutes',async t=>{
  const f=fixture(t);
  const fields={service:'dashboard',message:'Fictional dashboard request',email:'buyer@example.org'};
  const results=await Promise.all([nativePost(f,fields),nativePost(f,fields),nativePost(f,fields)]);
  assert.equal(results.filter(result=>result.status===201).length,1);
  assert(results.every(result=>[200,201].includes(result.status)));
  assert.equal(f.db.count(),1);
  const original=f.db.sqlite.prepare('SELECT request_id FROM project_requests').get().request_id;
  for(let i=0;i<12;i++) {
    const repeated=await nativePost(f,fields);
    assert.equal(repeated.status,200);
    assert((await repeated.text()).includes(original));
  }
  await f.flush();
  assert.equal(f.calls.length,1);
  f.db.sqlite.exec('UPDATE project_native_request_ids SET expires_at=0');
  assert.equal((await nativePost(f,fields)).status,201);
  await f.flush();
  assert.equal(f.db.count(),2);
});

test('native fallback rejects foreign origins and invalid fields with branded errors',async t=>{
  const f=fixture(t);
  const fields={service:'other',message:'Fictional task',email:'not an email'};
  const invalid=await nativePost(f,fields);
  assert.equal(invalid.status,400);
  const html=await invalid.text();
  assert(html.includes('SignalFeed.dev'));
  assert(html.includes('Enter a valid reply email address.'));
  assert(!html.includes('Your request is received.'));
  assert.equal((await nativePost(f,{...fields,email:'buyer@example.org'},{Origin:'https://elsewhere.example'})).status,403);
  assert.equal((await nativePost(f,[['service','other'],['service','dashboard'],['message','task'],['email','buyer@example.org']])).status,400);
  assert.equal(f.db.count(),0);
  assert.equal(f.calls.length,0);
});

test('native fallback keeps its generated UUID after an uncertain database write',async t=>{
  const f=fixture(t);
  const fields={service:'other',message:'Fictional task',email:'buyer@example.org'};
  let reads=0;
  f.db.fail=sql=>sql.includes('project-intake:get') && ++reads===3;
  const uncertain=await nativePost(f,fields);
  assert.equal(uncertain.status,503);
  assert.equal(f.db.count(),1);
  const id=f.db.sqlite.prepare('SELECT request_id FROM project_requests').get().request_id;
  f.db.fail=null;
  const retry=await nativePost(f,fields);
  assert.equal(retry.status,200);
  assert((await retry.text()).includes(id));
  await f.flush();
  assert.equal(f.db.count(),1);
  assert.equal(f.calls.length,1);
});

test('JSON and native retries share a UUID after browser newline serialization, including field limits',async t=>{
  const f=fixture(t);
  const input=sample({message:'x\n'.repeat(1999)+'xy',materials:'First\nSecond',
    requirements:'A\nB',basket:'y\n'.repeat(1999)+'yz',outputs:'Dashboard\nSpreadsheet'});
  assert.equal(input.message.length,4000);
  assert.equal(input.basket.length,4000);
  const first=await post(f,input);
  assert.equal(first.status,201);
  const receipt=await first.json();
  for(const newline of ['\r\n','\r']) {
    const browserFields=Object.fromEntries(Object.entries(input).map(([key,value])=>[key,value.replaceAll('\n',newline)]));
    assert(browserFields.message.length>=input.message.length);
    const retry=await nativePost(f,browserFields);
    assert.equal(retry.status,200);
    assert((await retry.text()).includes(input.request_id));
    assert.equal(f.db.row(input.request_id).payload_sha256,receipt.content_sha256);
    assert.equal(f.db.row(input.request_id).brief_text,receipt.brief);
  }
  const second=sample({message:'Native first\nSecond line',requirements:'One\nTwo'});
  const nativeFields=Object.fromEntries(Object.entries(second).map(([key,value])=>[key,value.replaceAll('\n','\r\n')]));
  assert.equal((await nativePost(f,nativeFields)).status,201);
  const jsonRetry=await post(f,second);
  assert.equal(jsonRetry.status,200);
  assert.equal((await jsonRetry.json()).request_id,second.request_id);
  assert.equal(f.db.count(),2);
  await f.flush();
  assert.equal(f.calls.length,2);
});

test('native percent encoding preserves every bounded maximum Unicode field within its separate body cap',async t=>{
  const f=fixture(t);
  const link='https://example.org/';
  const input=sample({
    service:'漢'.repeat(160),message:'漢'.repeat(4000),public_link:link+'漢'.repeat(1000-link.length),
    timing:'漢'.repeat(140),budget:'漢'.repeat(100),materials:'漢'.repeat(1000),
    requirements:'漢'.repeat(1000),organization:'漢'.repeat(120),basket:'漢'.repeat(4000),
    outputs:'漢'.repeat(1000),reference:'漢'.repeat(500),entry:'漢'.repeat(200)
  });
  const encodedBytes=new TextEncoder().encode(new URLSearchParams(input).toString()).length;
  assert(encodedBytes>65536,'Valid native Unicode data must exercise the old JSON transport ceiling');
  assert(encodedBytes<196608);
  const result=await nativePost(f,input);
  assert.equal(result.status,201);
  const {request_id,...payload}=input;
  assert.deepEqual(JSON.parse(f.db.row(request_id).payload_json),payload);
  assert((await result.text()).includes(request_id));
  await f.flush();
  assert.equal(f.calls[0].message,f.db.row(request_id).brief_text);
  const oversized=await nativePost(f,{service:'other',message:'x'.repeat(196608),email:'buyer@example.org'});
  assert.equal(oversized.status,413);
  assert.equal(f.db.count(),1);
});

const relayEndpoint='https://script.google.com/macros/s/local-fixture-deployment/exec';
const relayContent='https://script.googleusercontent.com/macros/echo?user_content_key=fixture&lib=fixture';
const relayFixtureKey='local_fixture_key_not_a_real_credential_12345678901234567890';
async function relayHmac(text) {
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(relayFixtureKey),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const bytes=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
}
async function relayReceipt(envelope,duplicate=false) {
  const reply={version:1,ok:true,accepted:true,retryable:false,request_id:envelope.request_id,
    content_sha256:envelope.content_sha256,brief_sha256:envelope.brief_sha256,
    accepted_at:new Date().toISOString(),duplicate};
  reply.receipt_signature=await relayHmac('SignalFeed intake mailer receipt v1\n'+JSON.stringify(reply));
  return reply;
}
function relayFixture(t,handler) {
  const f=fixture(t);
  Object.assign(f.env,{PROJECT_NOTIFICATION_TRANSPORT:'mailapp',MAILAPP_RELAY_URL:relayEndpoint,MAILAPP_RELAY_HMAC_KEY:relayFixtureKey});
  globalThis.fetch=async(url,options)=>{
    assert.equal(options.redirect,'manual');
    assert(options.signal instanceof AbortSignal);
    const envelope=options.body?JSON.parse(options.body):null;
    if(envelope) {
      const {signature,...unsigned}=envelope;
      assert.equal(signature,await relayHmac('SignalFeed intake mailer v1\n'+JSON.stringify(unsigned)));
      const row=f.db.row(envelope.request_id);
      assert(row,'Relay delivery follows durable acceptance');
      assert.equal(envelope.content_sha256,row.payload_sha256);
      assert.equal(envelope.brief,row.brief_text);
    }
    f.calls.push({url,method:options.method,envelope,headers:options.headers,body:options.body});
    return handler?handler({url,options,envelope},f):Response.json(await relayReceipt(envelope));
  };
  return f;
}

test('MailApp opt-in verifies signed complete receipts through the approved response redirect',async t=>{
  let sent;
  const f=relayFixture(t,async({url,options,envelope})=>{
    if(url===relayEndpoint) {
      assert.equal(options.method,'POST');
      sent=envelope;
      return new Response(null,{status:302,headers:{location:relayContent}});
    }
    assert.equal(url,relayContent);
    assert.equal(options.method,'GET');
    assert.equal(options.body,undefined);
    assert.deepEqual(options.headers,{accept:'application/json'});
    return Response.json(await relayReceipt(sent));
  });
  const input=sample();
  const response=await post(f,input);
  assert.equal(response.status,201);
  const ack=await response.json();
  await f.flush();
  assert.equal(f.calls.length,2);
  assert.equal(sent.brief,ack.brief);
  assert.equal(f.db.row(input.request_id).notification_status,'accepted');
  await post(f,input);
  await f.flush();
  assert.equal(f.calls.length,2,'A received UUID cannot trigger a second delivery');
});

test('relay credentials alone cannot change the default FormSubmit transport',async t=>{
  const f=fixture(t);
  Object.assign(f.env,{MAILAPP_RELAY_URL:relayEndpoint,MAILAPP_RELAY_HMAC_KEY:relayFixtureKey});
  const input=sample();
  await post(f,input);
  await f.flush();
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0].request_id,input.request_id);
  assert.equal(f.db.row(input.request_id).notification_status,'accepted');
});

test('invalid optional relay settings fail closed without a second-provider send',async t=>{
  for(const [label,settings] of [
    ['missing URL',{MAILAPP_RELAY_URL:undefined}],
    ['missing key',{MAILAPP_RELAY_HMAC_KEY:undefined}],
    ['foreign endpoint',{MAILAPP_RELAY_URL:'https://elsewhere.example/exec'}],
    ['query-bearing endpoint',{MAILAPP_RELAY_URL:relayEndpoint+'?secret=disallowed'}],
    ['unknown transport',{PROJECT_NOTIFICATION_TRANSPORT:'automatic-fallback'}]
  ]) await t.test(label,async inner=>{
    const f=relayFixture(inner);
    Object.assign(f.env,settings);
    const input=sample();
    assert.equal((await post(f,input)).status,201);
    await f.flush();
    const row=f.db.row(input.request_id);
    assert.equal(row.notification_status,'pending');
    assert.match(row.notification_last_error,/^relay_review:/);
    assert.equal(f.calls.length,0);
    f.db.due(input.request_id);
    assert.equal((await retryProjectNotifications(f.env)).attempted,0);
  });
});

test('unverified relay acknowledgements and uncertain sends are held for review without auto-resending',async t=>{
  for(const uncertain of [false,true]) await t.test(uncertain?'delivery uncertain':'bad receipt proof',async inner=>{
    const f=relayFixture(inner,async({envelope})=>{
      if(uncertain) return Response.json({version:1,ok:false,accepted:false,retryable:false,code:'delivery_uncertain',needs_review:true});
      const reply=await relayReceipt(envelope);
      reply.brief_sha256='0'.repeat(64);
      return Response.json(reply);
    });
    const input=sample();
    await post(f,input);await f.flush();
    assert.equal(f.db.row(input.request_id).notification_status,'pending');
    assert.match(f.db.row(input.request_id).notification_last_error,/^relay_review:/);
    assert.equal(f.calls.length,1);
    f.db.due(input.request_id);
    await post(f,input);await f.flush();
    assert.equal((await retryProjectNotifications(f.env)).attempted,0);
    f.env.PROJECT_NOTIFICATION_TRANSPORT='formsubmit';
    assert.equal(await deliverProjectNotification(f.env,input.request_id),false);
    assert.equal(f.calls.length,1,'Changing transports cannot silently resend a held request');
  });
});

test('relay retry uses the same UUID and never automatically falls back after a lost response',async t=>{
  let first=true;
  const f=relayFixture(t,async({envelope})=>{
    if(first){first=false;throw new Error('Response lost after remote acceptance');}
    return Response.json(await relayReceipt(envelope,true));
  });
  const input=sample();
  await post(f,input);await f.flush();
  assert.match(f.db.row(input.request_id).notification_last_error,/^mailapp:relay_transport_uncertain:retry_ms=/);
  f.db.due(input.request_id);
  await post(f,input);await f.flush();
  assert.equal(f.db.row(input.request_id).notification_status,'accepted');
  assert.equal(f.calls.length,2);
  assert(f.calls.every(call=>call.url===relayEndpoint && call.envelope.request_id===input.request_id));
  assert.equal(f.calls[0].envelope.content_sha256,f.calls[1].envelope.content_sha256);
  assert.equal(f.calls[0].envelope.brief_sha256,f.calls[1].envelope.brief_sha256);
});

test('relay cooldown is shared within MailApp and independent from the former FormSubmit pause',async t=>{
  let throttled=true;
  const f=relayFixture(t,async({envelope})=>throttled
    ?new Response(null,{status:429,headers:{'Retry-After':'300'}})
    :Response.json(await relayReceipt(envelope)));
  const legacy=sample(),first=sample(),queued=sample();
  await post(f,legacy,{context:null});
  f.db.sqlite.prepare("UPDATE project_requests SET notification_last_error='http_429:retry_ms=3600000',notification_next_attempt_at=? WHERE request_id=?")
    .run(Date.now()+3600000,legacy.request_id);
  await post(f,first);await f.flush();
  assert.equal(f.calls.length,1,'The explicitly selected relay ignores a different provider cooldown');
  assert.equal(f.db.row(first.request_id).notification_last_error,'mailapp:relay_http_429:retry_ms=300000');
  await post(f,queued);await f.flush();
  assert.equal(f.calls.length,1);
  assert.equal(f.db.row(queued.request_id).notification_attempts,0);
  assert.equal((await retryProjectNotifications(f.env)).attempted,0);
  throttled=false;f.db.due(first.request_id);
  assert.equal((await retryProjectNotifications(f.env)).attempted,2);
  assert.equal(f.db.row(first.request_id).notification_status,'accepted');
  assert.equal(f.db.row(queued.request_id).notification_status,'accepted');
  assert.equal(f.calls.length,3);
});

test('the relay refuses a durable payload hash mismatch before any outbound request',async t=>{
  const f=relayFixture(t),input=sample();
  await post(f,input,{context:null});
  f.db.sqlite.prepare("UPDATE project_requests SET payload_sha256=? WHERE request_id=?").run('0'.repeat(64),input.request_id);
  assert.equal(await deliverProjectNotification(f.env,input.request_id),false);
  assert.equal(f.calls.length,0);
  assert.equal(f.db.row(input.request_id).notification_last_error,'relay_review:invalid_configuration_or_record');
});

test('every intake text field rejects lone surrogates before storage while valid Unicode pairs remain complete',async t=>{
  const f=fixture(t);
  const input=sample();
  const fields=Object.keys(input).filter(field=>field!=='request_id');
  for(const field of fields) for(const invalid of ['\ud800','\udfff']) {
    const result=await post(f,{...input,[field]:input[field]+invalid});
    assert.equal(result.status,400,'Malformed Unicode in '+field+' must fail before durable acceptance');
    assert.equal((await result.json()).field,field);
  }
  assert.equal(f.db.count(),0);
  assert.equal(f.calls.length,0);
  const valid=sample({message:'Complete Unicode: café 日本語 😀 🛰️\nSecond line.',organization:'Example 😀'});
  const accepted=await post(f,valid);
  assert.equal(accepted.status,201);
  const receipt=await accepted.json();
  assert(receipt.brief.includes(valid.message));
  assert.equal(JSON.parse(f.db.row(valid.request_id).payload_json).organization,valid.organization);
  await f.flush();
});

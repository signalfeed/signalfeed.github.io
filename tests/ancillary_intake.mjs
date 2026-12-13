// All transports are captured in memory; no messages or network requests.
import assert from 'node:assert/strict';
import {fixture} from './intake_fixture.mjs';

function valid(app,kind) {
  if(kind==='feedback'){
    app.choose('purpose','Hire SignalFeed');app.choose('found','Partly');app.choose('ease','Easy');
    app.fill('email','qa+forms@example.invalid');app.fill('more','Fictional A & B + 20% — café\nKeep the full text.');
  }else if(kind==='contact'){
    app.fill('contact-message','Fictional fallback request: café & A + B\nKeep every detail.');
    app.fill('contact-email','qa+forms@example.invalid');app.fill('contact-source','https://example.org/public?a=1&b=2');app.fill('contact-organization','Example QA & Co.');
  }else{
    app.fill('bug-page','https://signalfeed.dev/request.html?mode=services');app.fill('bug-what','The fictional button failed.');
    app.fill('bug-steps','1. Open page\n2. Choose A & B + 20%');app.fill('bug-expected','Keep the complete request — café.');app.fill('bug-email','qa+forms@example.invalid');
  }
}
const sample=fixture('feedback');
let feedbackCases=0;
for(const purpose of sample.choices('purpose'))for(const found of sample.choices('found'))for(const ease of sample.choices('ease')){
  const app=fixture('feedback');valid(app,'feedback');
  app.choose('purpose',purpose.value);app.choose('found',found.value);app.choose('ease',ease.value);
  await app.submit();assert.equal(app.calls.length,1);
  const {data,id}=app.calls[0];assert.equal(data.service,'Website feedback');assert.equal(data.email,'qa+forms@example.invalid');
  for(const text of [purpose.value,found.value,ease.value,app.get('more').value])assert(data.message.includes(text));
  assert.equal(data.public_link,'https://signalfeed.dev/feedback.html');assert(data.message.length<=4000);
  assert.equal(app.get('feedback-done').hidden,false);assert.equal(app.form.hidden,true);
  assert.equal(app.get('feedback-reference').textContent,id);assert(app.get('feedback-receipt-brief').textContent.includes(data.message));
  await app.submit();assert.equal(app.calls.length,1);feedbackCases++;
}
assert.equal(feedbackCases,100);
{
  const app=fixture('feedback',{search:'?from=checker&helpful=yes'});
  assert(app.choices('purpose').some(node=>node.checked&&node.value==='Check a PDF'));
  assert(app.choices('found').some(node=>node.checked&&node.value==='Yes'));
  app.choose('ease','Easy');app.fill('email','qa+forms@example.invalid');await app.submit();
  assert.equal(app.calls[0].data.public_link,'https://signalfeed.dev/checker.html');
  assert.equal(app.calls[0].data.entry,'PDF quick check (checker.html)');
  const unknown=fixture('feedback',{search:'?from=constructor'});valid(unknown,'feedback');await unknown.submit();
  assert.equal(unknown.calls[0].data.entry,'Website feedback survey');
}
for(const missing of ['purpose','found','ease','email']){
  const app=fixture('feedback');valid(app,'feedback');
  if(missing==='email')app.fill('email','invalid');else app.choose(missing,'not-an-option');
  await app.submit();assert.equal(app.calls.length,0);assert.equal(app.get('feedback-error').hidden,false);
}
let bugCases=0;
for(const item of fixture('bug').get('bug-item').options){
  const app=fixture('bug');valid(app,'bug');app.fill('bug-item',item.value);await app.submit();
  const {data,id}=app.calls[0];assert.equal(data.service,'Website problem report');assert.equal(data.email,'qa+forms@example.invalid');
  assert.equal(data.public_link,app.get('bug-page').value);
  for(const text of [item.value,app.get('bug-what').value,app.get('bug-steps').value,app.get('bug-expected').value])assert(data.message.includes(text));
  assert.equal(app.get('bug-reference').textContent,id);assert.equal(app.get('bug-received').hidden,false);assert.equal(app.form.hidden,true);
  await app.submit();assert.equal(app.calls.length,1);bugCases++;
}
assert.equal(bugCases,15);
{
  const app=fixture('bug',{search:'?item=PDF%20workbench&from=/workbench.html&what=Example%20error&steps=One%0ATwo&expected=Success'});
  assert.equal(app.get('bug-item').value,'PDF workbench');assert.equal(app.get('bug-page').value,'https://signalfeed.dev/workbench.html');
  assert.equal(app.get('bug-what').value,'Example error');assert.equal(app.get('bug-steps').value,'One\nTwo');assert.equal(app.get('bug-expected').value,'Success');
  valid(app,'bug');app.fill('bug-what','W'.repeat(1500));app.fill('bug-steps','S'.repeat(1500));app.fill('bug-expected','E'.repeat(600));
  await app.submit();assert(app.calls[0].data.message.length<=4000);
  for(const field of ['bug-what','bug-steps','bug-expected'])assert(app.calls[0].data.message.includes(app.get(field).value));
}
for(const [field,value] of [['bug-page','javascript:alert(1)'],['bug-page','https://user:pass@example.org/'],['bug-what','   '],['bug-email','invalid'],['bug-email','local@host']]){
  const app=fixture('bug');valid(app,'bug');app.fill(field,value);await app.submit();assert.equal(app.calls.length,0,field);
}
for(const kind of ['feedback','bug']){
  const prefix=kind==='feedback'?'feedback':'bug';
  const app=fixture(kind,{failures:1});valid(app,kind);
  const details=kind==='feedback'?'more':'bug-what';const original=app.get(details).value;
  await app.submit();assert.equal(app.calls.length,1);assert(!app.form.dataset.sent);assert.equal(app.get(details).value,original);
  assert.match(app.get(prefix+'-status').textContent,/couldn’t confirm/);assert(app.fields.every(field=>!field.disabled));
  await app.submit();assert.equal(app.calls.length,2);assert.equal(app.calls[0].id,app.calls[1].id,'Unchanged retry must reuse its reference');
  await app.click(prefix+'-edit');app.fill(details,original+' Updated.');await app.submit();
  assert.equal(app.calls.length,3);assert.notEqual(app.calls[1].id,app.calls[2].id,'Edited submission must have its own reference');
  const pending=fixture(kind,{deferred:true});valid(pending,kind);
  const first=pending.submit();await pending.submit();assert.equal(pending.calls.length,1,'Duplicate clicks must not submit twice');
  assert(!pending.form.dataset.sent);pending.resolve();await first;assert.equal(pending.form.dataset.sent,'true');
  const timed=fixture(kind,{deferred:true});valid(timed,kind);const sending=timed.submit();timed.expire();await sending;
  assert(!timed.form.dataset.sent);assert.match(timed.get(prefix+'-status').textContent,/couldn’t confirm/);assert(timed.fields.every(field=>!field.disabled));
  const missing=fixture(kind,{missingClient:true});valid(missing,kind);await missing.submit();
  assert.equal(missing.calls.length,0);assert(!missing.form.dataset.sent);assert.match(missing.get(prefix+'-status').textContent,/couldn’t confirm/);
}
for(const service of fixture('contact').get('contact-service').options){
  for(const native of [false,true]){
    const app=fixture('contact',{noScript:native});valid(app,'contact');app.fill('contact-service',service.value);
    assert.equal(app.get('contact-submit').disabled,false,'Native fallback submit must always be enabled');
    await app.submit();
    if(native){
      assert.equal(app.calls.length,0);assert.equal(app.nativeCalls.length,1);
      assert.equal(app.nativeCalls[0].action,'https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/project-request-form');
      assert.equal(app.nativeCalls[0].method,'post');
      assert.equal(app.nativeCalls[0].body.service,service.value);
      assert.equal(app.nativeCalls[0].body.message,app.get('contact-message').value);
      assert.equal(app.nativeCalls[0].body.source,app.get('contact-source').value);
      assert.equal(app.nativeCalls[0].body.organization,app.get('contact-organization').value);
    }else{
      assert.equal(app.calls.length,1);assert.equal(app.nativeCalls.length,0);
      assert.equal(app.calls[0].data.service,service.value);
      assert.equal(app.calls[0].data.public_link,app.get('contact-source').value);
      assert.equal(app.calls[0].data.organization,app.get('contact-organization').value);
      assert.equal(app.get('contact-receipt').hidden,false);
      assert.equal(app.get('contact-reference').textContent,app.calls[0].id);
      await app.click('contact-download');
      assert.equal(await app.blobs[0].text(),app.get('contact-receipt-brief').textContent+'\n');
      assert(app.downloads[0].download.includes(app.calls[0].id));
      await app.submit();assert.equal(app.calls.length,1);
    }
  }
}
{
  const missing=fixture('contact',{missingClient:true});valid(missing,'contact');await missing.submit();
  assert.equal(missing.calls.length,0);assert.equal(missing.nativeCalls.length,1,'Missing shared client must retain native submission');
  const context=fixture('contact',{search:'?subject=Website%20feedback'});
  assert.equal(context.get('contact-service').value,'Website feedback');assert.match(context.get('contact-message').value,/Feedback about/);
  const unknown=fixture('contact',{search:'?subject=private%40example.invalid'});
  assert.equal(unknown.get('contact-message').value,'','Unrecognized query text must not become a request');
  assert.equal(unknown.get('contact-service').value,'Custom project or question');
  const retry=fixture('contact',{failures:1});valid(retry,'contact');await retry.submit();
  assert(!retry.form.dataset.sent);assert.equal(retry.get('contact-submit').disabled,false);await retry.submit();
  assert.equal(retry.calls[0].id,retry.calls[1].id);
  await retry.click('contact-edit');retry.fill('contact-message','An updated fallback request.');await retry.submit();
  assert.notEqual(retry.calls[1].id,retry.calls[2].id);
  const pending=fixture('contact',{deferred:true});valid(pending,'contact');const sent=pending.submit();
  await pending.submit();assert.equal(pending.calls.length,1);pending.resolve();await sent;assert.equal(pending.form.dataset.sent,'true');
  for(const [field,value] of [['contact-message','   '],['contact-email','a@b'],['contact-source','https://name:secret@example.org/']]){
    const app=fixture('contact');valid(app,'contact');app.fill(field,value);await app.submit();
    assert.equal(app.calls.length,0);assert.equal(app.nativeCalls.length,0);
  }
}
// A successful server write can be followed by a lost response. Simulate a new
// document with only sessionStorage, then retry against the same stored records.
for(const [kind,key] of [['contact','sf_contact_recovery_v1'],['feedback','sf_feedback_recovery_v1'],['bug','sf_bug_recovery_v1']]){
  const prefix=kind==='feedback'?'feedback':kind==='contact'?'contact':'bug';
  const original=fixture(kind,{lostResponses:1});valid(original,kind);await original.submit();
  assert.equal(original.serverRecords.size,1,'The server must have accepted the original request');
  assert(!original.form.dataset.sent,'A lost response cannot display success');
  const raw=original.stored.get(key);assert(raw,'An uncertain submission must retain its fields and reference');
  const saved=JSON.parse(raw);assert.equal(saved.attempt.request_id,original.calls[0].id);
  for(const navigation of ['reload','back_forward']){
    const returned=fixture(kind,{stored:new Map(original.stored),navigation,serverRecords:original.serverRecords});
    assert.equal(returned.calls.length,0,'Restoring must never submit automatically');
    assert(!returned.form.dataset.sent);assert.match(returned.get(prefix+'-status').textContent,/restored/);
    await returned.submit();assert.equal(returned.calls.length,1);
    assert.equal(returned.calls[0].id,original.calls[0].id,'Cold retry must reuse the accepted request UUID');
    assert.deepEqual(returned.calls[0].data,original.calls[0].data,'Restored request must retain every field');
    assert.equal(original.serverRecords.size,1,'Unchanged reload retry must not create a second stored request');
    assert.equal(returned.stored.has(key),false,'A verified receipt must clear the recovery copy');
  }
  const edit=fixture(kind,{stored:new Map(original.stored),navigation:'reload',serverRecords:original.serverRecords});
  edit.fill(kind==='contact'?'contact-message':kind==='feedback'?'more':'bug-what','A deliberate updated request.');
  await edit.submit();assert.notEqual(edit.calls[0].id,original.calls[0].id,'Editing a restored request must create a new reference');
  assert.equal(original.serverRecords.size,2);
  const fresh=fixture(kind,{stored:new Map(original.stored),navigation:'navigate'});
  assert.equal(fresh.stored.has(key),false,'Fresh navigation must discard the recovery copy');
  const malformed=[
    draft=>{draft.savedAt=Date.now()-31*60*1000;},draft=>{draft.savedAt=Date.now()+60000;},
    draft=>{draft.route+='#different';},draft=>{draft.version=0;},draft=>{draft.attempt.request_id='invalid';},
    draft=>{draft.fields.email='x'.repeat(255);}
  ];
  for(const alter of malformed){
    const draft=JSON.parse(raw);alter(draft);const app=fixture(kind,{stored:new Map([[key,JSON.stringify(draft)]]),navigation:'reload'});
    assert.equal(app.stored.has(key),false,'Invalid or oversized recovery data must be discarded');assert.equal(app.calls.length,0);
  }
  const corrupt=fixture(kind,{stored:new Map([[key,'broken JSON']]),navigation:'reload'});assert.equal(corrupt.stored.has(key),false);
  const blocked=fixture(kind,{storageBlocked:true});valid(blocked,kind);await blocked.submit();assert.equal(blocked.form.dataset.sent,'true','Blocked storage must not prevent sending');
  const invalid=fixture(kind);await invalid.submit();assert.equal(invalid.stored.has(key),false,'Do not save fields before a valid submission');
  if(kind==='contact'){
    const native=fixture(kind,{stored:new Map(original.stored),navigation:'reload',missingClient:true});await native.submit();
    assert.equal(native.calls.length,0);assert.equal(native.nativeCalls.length,1);
    assert.equal(native.nativeCalls[0].body.request_id,original.calls[0].id,'Native fallback must preserve an unchanged recovered UUID when the shared client is missing');
  }
}
console.log('Verified 100 feedback combinations, 15 support categories, five native/enhanced topics, receipts/downloads, validation, duplicate and timeout handling, plus accepted-but-unconfirmed cold retries with one server record, bounded draft recovery and stable references.');

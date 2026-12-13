// Paid intake uses the same verified API and native first-party endpoint.
// Every submission below is captured by a fixture, never sent to the network.
import assert from 'node:assert/strict';
import {fixture} from './intake_fixture.mjs';
const service='Paid PDF pre-flight details ($49)';
const entry='Paid pre-flight intake; materials = PDF page count; payment claimed, verify Stripe receipt';
const draftKey='sf_preflight_recovery_v1';
function ready(app,pages='200'){
  app.fill('intake-name','Fictional QA & Co.');app.fill('intake-email','qa+preflight@example.invalid');
  app.fill('intake-receipt','TEST-STRIPE-123');app.fill('intake-pages',pages);
  app.fill('intake-file','https://example.org/public.pdf?year=2026&kind=qa');
  app.fill('intake-notes','Check headings & lists — café.\nThis is a fictional test.');app.get('intake-confirm').checked=true;
}
for(let pages=1;pages<=200;pages++){
  const app=fixture('preflight');ready(app,String(pages));await app.submit();
  assert.equal(app.calls.length,1);assert.equal(app.nativeCalls.length,0);
  const {data,id}=app.calls[0];
  assert.deepEqual(data,{
    service,email:'qa+preflight@example.invalid',message:app.get('intake-notes').value,
    public_link:app.get('intake-file').value,materials:String(pages),requirements:app.get('intake-confirm').value,
    organization:'Fictional QA & Co.',reference:'TEST-STRIPE-123',entry
  });
  assert.equal(app.form.hidden,true);assert.equal(app.form.dataset.sent,'true');
  assert.equal(app.get('intake-received').hidden,false);assert.equal(app.get('intake-reference').textContent,id);
  assert(app.get('intake-receipt-brief').textContent.includes('payment claimed, verify Stripe receipt'));
  assert(app.get('intake-receipt-brief').textContent.includes('materials = PDF page count'));
  assert.equal(app.get('intake-pages').value,String(pages));
  assert.equal(app.stored.has(draftKey),false);
  await app.submit();assert.equal(app.calls.length,1,'Confirmed details must not silently resubmit');
}
for(const [field,value] of [
  ['intake-pages',''],['intake-pages','0'],['intake-pages','201'],['intake-pages','-1'],['intake-pages','1.5'],['intake-pages','NaN'],
  ['intake-email','bad'],['intake-email','a@b'],['intake-file',''],['intake-file','javascript:alert(1)'],['intake-file','https://user:password@example.org/private.pdf']
]){
  const app=fixture('preflight');ready(app);app.fill(field,value);await app.submit();
  assert.equal(app.calls.length,0,field+'='+value);assert.equal(app.nativeCalls.length,0);assert.equal(app.stored.has(draftKey),false);
}
{
  const app=fixture('preflight');ready(app);app.get('intake-confirm').checked=false;await app.submit();
  assert.equal(app.calls.length,0,'The explicit public-file consent is required');
  const noNotes=fixture('preflight');ready(noNotes,'1');
  noNotes.fill('intake-name','');noNotes.fill('intake-receipt','');noNotes.fill('intake-notes','');await noNotes.submit();
  assert.equal(noNotes.calls.length,1);assert(!('message' in noNotes.calls[0].data));assert(!('reference' in noNotes.calls[0].data));assert(!('organization' in noNotes.calls[0].data));
}
for(const noScript of [false,true]){
  const app=fixture('preflight',{noScript,missingClient:!noScript});ready(app,'200');await app.submit();
  assert.equal(app.calls.length,0);assert.equal(app.nativeCalls.length,1);
  const {action,method,body}=app.nativeCalls[0];
  assert.equal(action,'https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/project-request-form');assert.equal(method,'post');
  assert.equal(body.service,service);assert.equal(body.entry,entry);assert.equal(body.materials,'200');
  assert.equal(body.organization,'Fictional QA & Co.');assert.equal(body.email,'qa+preflight@example.invalid');assert.equal(body.reference,'TEST-STRIPE-123');
  assert.equal(body.source,app.get('intake-file').value);assert.equal(body.message,app.get('intake-notes').value);assert.equal(body.requirements,app.get('intake-confirm').value);
}
{
  const app=fixture('preflight');ready(app);app.fill('intake-name','O'.repeat(120));app.fill('intake-receipt','R'.repeat(500));
  app.fill('intake-file','https://example.org/'.padEnd(1000,'p'));app.fill('intake-notes','Maximum notes — café & + 20%\n'.padEnd(4000,'n'));
  await app.submit();assert.equal(app.calls.length,1);
  for(const [field,key] of [['intake-name','organization'],['intake-receipt','reference'],['intake-file','public_link'],['intake-notes','message']])assert.equal(app.calls[0].data[key],app.get(field).value);
  await app.click('intake-download');assert.equal(await app.blobs[0].text(),app.get('intake-receipt-brief').textContent+'\n');
  assert(app.downloads[0].download.includes(app.calls[0].id));
}
{
  const pending=fixture('preflight',{deferred:true});ready(pending);const first=pending.submit();await pending.submit();
  assert.equal(pending.calls.length,1);assert(!pending.form.dataset.sent);assert(pending.fields.every(field=>field.disabled));
  pending.resolve();await first;assert.equal(pending.form.dataset.sent,'true');assert(pending.fields.every(field=>!field.disabled));
  const timeout=fixture('preflight',{deferred:true});ready(timeout);const sending=timeout.submit();timeout.expire();await sending;
  assert(!timeout.form.dataset.sent);assert.equal(timeout.get('intake-error').hidden,false);assert.match(timeout.get('intake-error-text').textContent,/could not confirm/);
  assert(timeout.fields.every(field=>!field.disabled));assert.equal(timeout.get('intake-pages').value,'200');
  const failure=fixture('preflight',{failures:1});ready(failure);await failure.submit();
  assert.equal(failure.get('intake-error').hidden,false);await failure.click('intake-retry');
  assert.equal(failure.calls.length,2);assert.equal(failure.calls[0].id,failure.calls[1].id);assert.equal(failure.get('intake-error').hidden,true);
  await failure.click('intake-edit');failure.fill('intake-notes','Updated details.');await failure.submit();assert.notEqual(failure.calls[1].id,failure.calls[2].id);
}
{
  const original=fixture('preflight',{lostResponses:1});ready(original);await original.submit();
  assert.equal(original.serverRecords.size,1);assert(!original.form.dataset.sent);
  const raw=original.stored.get(draftKey);assert(raw);
  for(const navigation of ['reload','back_forward']){
    const restored=fixture('preflight',{stored:new Map(original.stored),navigation,serverRecords:original.serverRecords});
    assert.equal(restored.calls.length,0);assert(!restored.form.dataset.sent);assert(restored.get('intake-confirm').checked);
    assert.equal(restored.get('intake-pages').value,'200');assert.equal(restored.get('intake-receipt').value,'TEST-STRIPE-123');
    await restored.submit();assert.equal(restored.calls[0].id,original.calls[0].id);assert.deepEqual(restored.calls[0].data,original.calls[0].data);
    assert.equal(original.serverRecords.size,1,'Uncertain reload retry must not duplicate an accepted paid-file request');assert.equal(restored.stored.has(draftKey),false);
  }
  const native=fixture('preflight',{stored:new Map(original.stored),navigation:'reload',missingClient:true});await native.submit();
  assert.equal(native.nativeCalls[0].body.request_id,original.calls[0].id);assert.equal(native.nativeCalls[0].body.materials,'200');
  const fresh=fixture('preflight',{stored:new Map(original.stored)});assert.equal(fresh.stored.has(draftKey),false);
  for(const change of [draft=>draft.savedAt=Date.now()-31*60*1000,draft=>draft.savedAt=Date.now()+60000,draft=>draft.route+='?different',draft=>draft.confirm=false,
    draft=>draft.fields.message='x'.repeat(4001),draft=>draft.attempt.request_id='bad',draft=>draft.fields.entry='Payment verified']){
    const invalid=JSON.parse(raw);change(invalid);const app=fixture('preflight',{stored:new Map([[draftKey,JSON.stringify(invalid)]]),navigation:'reload'});
    assert.equal(app.stored.has(draftKey),false);assert.equal(app.calls.length,0);
  }
  const blocked=fixture('preflight',{storageBlocked:true});ready(blocked);await blocked.submit();assert.equal(blocked.form.dataset.sent,'true');
}
console.log('Verified every 1–200-page preflight request, native/enhanced complete field mapping, full consent/payment-unverified wording, optional and maximum fields, invalid inputs, exact receipt download, duplicate/timeout retry, and cold acceptance-uncertain recovery.');

// Paid-file details are recorded before any Stripe payment or PDF eligibility
// decision. Native and enhanced paths carry the same first-party field contract.
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const form=$('preflight-intake');if(!form)return;
  const controls=form.elements, pageInput=$('intake-pages'), confirm=$('intake-confirm');
  const status=$('intake-status'), errorBox=$('intake-error'), errorText=$('intake-error-text');
  const SERVICE='Paid PDF pre-flight details ($49)';
  const ENTRY='Paid pre-flight intake; materials = PDF page count; payment claimed, verify Stripe receipt';
  const draftKey='sf_preflight_recovery_v1';
  const fieldLimits={service:160,entry:200,organization:120,email:254,reference:500,materials:20,source:1000,message:4000};
  const route=()=>location.pathname+location.search+(location.hash||'');
  let pending=false, attempt, receipt, nativeReference;
  function setStatus(message){status.textContent=message;status.hidden=!message;}
  function clearDraft(){try{window.sessionStorage.removeItem(draftKey);}catch{}}
  function saveDraft(){
    try{window.sessionStorage.setItem(draftKey,JSON.stringify({version:1,savedAt:Date.now(),route:route(),attempt,confirm:confirm.checked,
      fields:Object.fromEntries(Object.keys(fieldLimits).map(name=>[name,controls[name].value]))}));}catch{}
  }
  function restoreDraft(){
    try{
      const raw=window.sessionStorage.getItem(draftKey);if(!raw)return;
      const draft=JSON.parse(raw),navigation=window.performance?.getEntriesByType?.('navigation')?.[0]?.type;
      const returning=['back_forward','reload'].includes(navigation)||[1,2].includes(window.performance?.navigation?.type);
      const validFields=draft.fields&&Object.entries(fieldLimits).every(([name,limit])=>typeof draft.fields[name]==='string'&&draft.fields[name].length<=limit);
      const validAttempt=typeof draft.attempt?.request_id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(draft.attempt.request_id)&&
        typeof draft.attempt.fingerprint==='string'&&draft.attempt.fingerprint.length<=16000;
      if(!returning||draft.version!==1||draft.route!==route()||!Number.isFinite(draft.savedAt)||draft.savedAt>Date.now()||Date.now()-draft.savedAt>30*60*1000||
        !validFields||!validAttempt||draft.confirm!==true||draft.fields.service!==SERVICE||draft.fields.entry!==ENTRY){clearDraft();return;}
      for(const name of Object.keys(fieldLimits)){controls[name].value=draft.fields[name];controls[name].disabled=false;}
      confirm.checked=true;confirm.disabled=false;attempt=draft.attempt;
      setStatus('Your file details are restored. Send again to confirm receipt; unchanged details will not be duplicated.');
    }catch{clearDraft();}
  }
  function validate(){
    const pages=Number(pageInput.value.trim());
    pageInput.setCustomValidity(pageInput.value.trim()&&Number.isInteger(pages)&&pages>=1&&pages<=200?'':'Enter a whole number from 1 to 200. The $49 check covers one public PDF up to 200 pages.');
    controls.email.setCustomValidity(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(controls.email.value.trim())?'':'Enter the email address used at checkout.');
    const source=controls.source.value.trim();let valid=false;
    try{const url=new URL(source);valid=/^https?:$/.test(url.protocol)&&Boolean(url.hostname)&&!url.username&&!url.password;}catch{}
    controls.source.setCustomValidity(valid?'':'Enter a public http or https PDF link without sign-in details.');
    confirm.setCustomValidity(confirm.checked?'':'Confirm the public-file requirements before sending.');
    return form.reportValidity();
  }
  function dataFor(){
    const data={service:SERVICE,email:controls.email.value.trim()};
    if(controls.message.value.trim())data.message=controls.message.value.trim();
    data.public_link=controls.source.value.trim();
    data.materials=pageInput.value.trim();
    data.requirements=confirm.value;
    if(controls.organization.value.trim())data.organization=controls.organization.value.trim();
    if(controls.reference.value.trim())data.reference=controls.reference.value.trim();
    data.entry=ENTRY;
    return data;
  }
  form.addEventListener('input',()=>{for(const field of [pageInput,controls.email,controls.source,confirm])field.setCustomValidity('');});
  form.addEventListener('submit',async event=>{
    if(pending||form.dataset.sent||controls.website.value){event.preventDefault();return;}
    if(!validate()){event.preventDefault();return;}
    const data=dataFor();
    if(nativeReference){nativeReference.remove();nativeReference=null;}
    if(!window.sfIntake){
      if(attempt?.fingerprint===JSON.stringify(data)){
        nativeReference=document.createElement('input');nativeReference.type='hidden';nativeReference.name='request_id';nativeReference.value=attempt.request_id;form.append(nativeReference);
      }
      return;
    }
    event.preventDefault();
    const enabled=[...form.querySelectorAll('input,textarea,button')].filter(field=>!field.disabled);
    pending=true;enabled.forEach(field=>{field.disabled=true;});form.setAttribute('aria-busy','true');
    errorBox.hidden=true;setStatus('Sending your file details…');
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),30000);
    try{
      attempt=window.sfIntake.createAttempt(data,attempt);saveDraft();
      receipt=await window.sfIntake.send(data,attempt.request_id,{signal:controller.signal});clearDraft();
      $('intake-reference').textContent=receipt.request_id;$('intake-receipt-brief').textContent=receipt.brief;
      form.dataset.sent='true';form.hidden=true;$('file-details').hidden=true;
      $('intake-title').textContent='File details received.';
      $('intake-received').hidden=false;$('intake-received').focus();setStatus('');
    }catch{
      errorText.textContent='We could not confirm receipt. Your details are still on this page. Try again; unchanged details use the same reference to avoid duplicates.';
      errorBox.hidden=false;setStatus('Receipt is not yet confirmed. Your details are preserved.');status.focus();
    }finally{
      clearTimeout(timer);pending=false;enabled.forEach(field=>{field.disabled=false;});form.removeAttribute('aria-busy');
    }
  });
  $('intake-retry').addEventListener('click',()=>form.requestSubmit());
  $('intake-download').addEventListener('click',()=>{
    if(!receipt)return;
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([receipt.brief+'\n'],{type:'text/plain;charset=utf-8'}));
    link.download='SignalFeed-preflight-'+receipt.request_id+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  $('intake-edit').addEventListener('click',()=>{
    delete form.dataset.sent;form.hidden=false;$('file-details').hidden=false;$('intake-received').hidden=true;
    $('intake-title').textContent='Send updated file details.';pageInput.focus();
  });
  restoreDraft();
})();

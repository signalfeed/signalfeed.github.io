// Progressive enhancement: the HTML form remains a working native POST when
// this script or the shared client is unavailable.
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const form=$('contact-intake');
  if(!form)return;
  const controls=form.elements, status=$('contact-status');
  let pending=false, attempt, receipt, nativeReference;
  const draftKey='sf_contact_recovery_v1';
  const fieldLimits={service:160,message:4000,email:254,source:1000,organization:120};
  const route=()=>location.pathname+location.search+(location.hash||'');
  const fieldValues=()=>Object.fromEntries(Object.keys(fieldLimits).map(name=>[name,controls[name].value]));
  function clearDraft(){try{window.sessionStorage.removeItem(draftKey);}catch{}}
  function saveDraft(){
    try{window.sessionStorage.setItem(draftKey,JSON.stringify({version:1,savedAt:Date.now(),route:route(),fields:fieldValues(),attempt}));}catch{}
  }
  function restoreDraft(){
    try{
      const raw=window.sessionStorage.getItem(draftKey);if(!raw)return;
      const draft=JSON.parse(raw), navigation=window.performance?.getEntriesByType?.('navigation')?.[0]?.type;
      const returning=['back_forward','reload'].includes(navigation)||[1,2].includes(window.performance?.navigation?.type);
      const validFields=draft.fields&&Object.entries(fieldLimits).every(([name,limit])=>typeof draft.fields[name]==='string'&&draft.fields[name].length<=limit);
      const validAttempt=typeof draft.attempt?.request_id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(draft.attempt.request_id)&&
        typeof draft.attempt.fingerprint==='string'&&draft.attempt.fingerprint.length<=12000;
      if(!returning||draft.version!==1||draft.route!==route()||!Number.isFinite(draft.savedAt)||draft.savedAt>Date.now()||Date.now()-draft.savedAt>30*60*1000||
        !validFields||!validAttempt||![...controls.service.options].some(option=>option.value===draft.fields.service)){clearDraft();return;}
      for(const name of Object.keys(fieldLimits)){controls[name].value=draft.fields[name];controls[name].disabled=false;}
      attempt=draft.attempt;
      status.textContent='Your request is restored. Send again to confirm receipt; an unchanged request will not be duplicated.';
    }catch{clearDraft();}
  }
  const contexts={
    'Website feedback':['Website feedback','Feedback about the SignalFeed website:'],
    'Website problem report':['Website problem report','Problem with a SignalFeed page:'],
    'Invoice request':['Invoice request','Please send a Stripe invoice for:'],
    'Paid preflight details':['Paid pre-flight details','Paid $49 PDF pre-flight order details:'],
    'Paid pre-flight details':['Paid pre-flight details','Paid $49 PDF pre-flight order details:']
  };
  const subject=new URLSearchParams(location.search).get('subject');
  if(subject && Object.hasOwn(contexts,subject) && !controls.message.value) {
    const [service,message]=contexts[subject];
    controls.service.value=service;controls.message.value=message+'\n';
  }
  function validate() {
    controls.message.setCustomValidity(controls.message.value.trim()?'':'Describe your request.');
    controls.email.setCustomValidity(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(controls.email.value.trim())?'':'Enter a valid reply email address.');
    const source=controls.source.value.trim();
    let valid=!source;
    if(source){try{const url=new URL(source);valid=/^https?:$/.test(url.protocol)&&!url.username&&!url.password&&Boolean(url.hostname);}catch{valid=false;}}
    controls.source.setCustomValidity(valid?'':'Enter a public http or https link without sign-in details.');
    return form.reportValidity();
  }
  function dataFor(){
    const data={service:controls.service.value,email:controls.email.value.trim(),message:controls.message.value.trim()};
    if(controls.source.value.trim())data.public_link=controls.source.value.trim();
    if(controls.organization.value.trim())data.organization=controls.organization.value.trim();
    return data;
  }
  form.addEventListener('input',()=>{
    for(const name of ['message','email','source'])controls[name].setCustomValidity('');
  });
  form.addEventListener('submit',async event=>{
    if(pending || form.dataset.sent || controls.website.value){event.preventDefault();return;}
    if(!validate()){event.preventDefault();return;}
    const data=dataFor();
    if(nativeReference){nativeReference.remove();nativeReference=null;}
    // A normal form POST also works when the enhancement cannot load.
    if(!window.sfIntake){
      // A lost AJAX receipt followed by a missing client must retain its UUID
      // when the identical request continues through the native endpoint.
      if(attempt?.fingerprint===JSON.stringify(data)){
        nativeReference=document.createElement('input');nativeReference.type='hidden';
        nativeReference.name='request_id';nativeReference.value=attempt.request_id;form.append(nativeReference);
      }
      return;
    }
    event.preventDefault();
    const enabled=[...form.querySelectorAll('input,select,textarea,button')].filter(field=>!field.disabled);
    pending=true;enabled.forEach(field=>{field.disabled=true;});form.setAttribute('aria-busy','true');
    status.textContent='Sending your request…';
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),30000);
    try {
      attempt=window.sfIntake.createAttempt(data,attempt);
      saveDraft();
      receipt=await window.sfIntake.send(data,attempt.request_id,{signal:controller.signal});
      clearDraft();
      $('contact-reference').textContent=receipt.request_id;
      $('contact-receipt-brief').textContent=receipt.brief;
      form.dataset.sent='true';form.hidden=true;
      $('contact-form-title').hidden=true;
      $('contact-receipt').hidden=false;$('contact-receipt').focus();
      status.textContent='';
    }catch{
      status.textContent='We couldn’t confirm receipt. Your details are still here. Try Send request again; an unchanged retry uses the same reference to avoid duplicates.';
      status.focus();
    }finally{
      clearTimeout(timer);pending=false;enabled.forEach(field=>{field.disabled=false;});form.removeAttribute('aria-busy');
    }
  });
  $('contact-download').addEventListener('click',()=>{
    if(!receipt)return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([receipt.brief+'\n'],{type:'text/plain;charset=utf-8'}));
    link.download='SignalFeed-request-'+receipt.request_id+'.txt';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  $('contact-edit').addEventListener('click',()=>{
    delete form.dataset.sent;form.hidden=false;$('contact-form-title').hidden=false;
    $('contact-receipt').hidden=true;controls.message.focus();
  });
  restoreDraft();
})();

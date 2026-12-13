// Support reports use the same verified SignalFeed intake as project requests.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('bug-form');
  if (!form) return;
  const item = $('bug-item'), page = $('bug-page'), what = $('bug-what');
  const steps = $('bug-steps'), expected = $('bug-expected'), email = $('bug-email');
  const status = $('bug-status');
  const params = new URLSearchParams(location.search);
  let pending = false, attempt;
  const draftKey='sf_bug_recovery_v1';
  const fields={item,page,what,steps,expected,email};
  const fieldLimits={item:160,page:1000,what:1500,steps:1500,expected:600,email:254};
  const route=()=>location.pathname+location.search+(location.hash||'');
  function clearDraft(){try{window.sessionStorage.removeItem(draftKey);}catch{}}
  function saveDraft(){
    try{window.sessionStorage.setItem(draftKey,JSON.stringify({version:1,savedAt:Date.now(),route:route(),fields:Object.fromEntries(Object.keys(fields).map(name=>[name,fields[name].value])),attempt}));}catch{}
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
        !validFields||!validAttempt||![...item.options].some(option=>option.value===draft.fields.item)){clearDraft();return;}
      for(const name of Object.keys(fields)){fields[name].value=draft.fields[name];fields[name].disabled=false;}
      attempt=draft.attempt;
      status.textContent='Your report is restored. Send again to confirm receipt; an unchanged report will not be duplicated.';
    }catch{clearDraft();}
  }
  function publicLink(value) {
    try {
      const url = new URL(value);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password && Boolean(url.hostname);
    } catch {return false;}
  }
  const requested = params.get('item') || '';
  if (requested) {
    const match = [...item.options].find(option => option.value.toLowerCase().includes(requested.toLowerCase()));
    if (match) item.value = match.value;
  }
  const from = params.get('from') || document.referrer;
  if (from) {
    try {
      const url = new URL(from,location.origin).href;
      if (url.length <= 1000 && publicLink(url)) page.value=url;
    } catch { /* Leave an invalid source empty for the visitor to correct. */ }
  }
  for (const [name,field] of [['what',what],['steps',steps],['expected',expected]]) {
    if (params.has(name)) field.value=params.get(name).slice(0,field.maxLength);
  }
  function validate() {
    what.setCustomValidity(what.value.trim() ? '' : 'Describe what happened.');
    page.setCustomValidity(publicLink(page.value.trim()) ? '' : 'Enter a public http or https page address without sign-in details.');
    email.setCustomValidity(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Enter a valid email address for a reply.');
    return form.reportValidity();
  }
  form.addEventListener('input',() => {
    what.setCustomValidity('');page.setCustomValidity('');email.setCustomValidity('');
  });
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (pending || form.dataset.sent || !validate()) return;
    const data = {
      service:'Website problem report',email:email.value.trim(),public_link:page.value.trim(),
      message:[
        'Item or page: '+item.value,
        'What happened: '+what.value.trim(),
        'Steps to reproduce: '+(steps.value.trim() || '(not given)'),
        'Expected: '+(expected.value.trim() || '(not given)')
      ].join('\n'),
      entry:'Website problem report'
    };
    const enabled=[...form.querySelectorAll('input,select,textarea,button')].filter(field=>!field.disabled);
    pending=true;
    enabled.forEach(field=>{field.disabled=true;});
    form.setAttribute('aria-busy','true');
    status.textContent='Sending your report…';
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),30000);
    try {
      if(!window.sfIntake)throw new Error('Intake client unavailable');
      attempt=window.sfIntake.createAttempt(data,attempt);
      saveDraft();
      const receipt=await window.sfIntake.send(data,attempt.request_id,{signal:controller.signal});
      clearDraft();
      $('bug-reference').textContent=receipt.request_id;
      $('bug-receipt-brief').textContent=receipt.brief;
      form.dataset.sent='true';
      form.hidden=true;
      $('bug-form-title').hidden=true;
      $('bug-received').hidden=false;
      $('bug-received').focus();
      status.textContent='';
    } catch {
      status.textContent='We couldn’t confirm receipt. Your report is still here. Try Send report again; an unchanged retry uses the same reference to avoid duplicates.';
      status.focus();
    } finally {
      clearTimeout(timer);
      pending=false;
      enabled.forEach(field=>{field.disabled=false;});
      form.removeAttribute('aria-busy');
    }
  });
  $('bug-edit').addEventListener('click',()=>{
    delete form.dataset.sent;
    $('bug-received').hidden=true;form.hidden=false;$('bug-form-title').hidden=false;what.focus();
  });
  $('bug-submit').disabled=false;
  restoreDraft();
})();

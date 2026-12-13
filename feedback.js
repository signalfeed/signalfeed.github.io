// Feedback stays on SignalFeed. The shared client verifies the stored receipt.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('feedback-form');
  if (!form) return;
  const params = new URLSearchParams(location.search);
  const from = params.get('from') || '';
  const helpful = params.get('helpful') || '';
  const PURPOSES = {checker:'Check a PDF', finder:'Find data about a place'};
  const SOURCES = {checker:'PDF quick check (checker.html)', finder:'State backlog finder (find.html)'};
  const FOUND = {yes:'Yes', partly:'Partly', no:'No'};
  let pending = false, attempt;
  const draftKey='sf_feedback_recovery_v1';
  const fieldLimits={purpose:160,found:80,ease:80,more:2000,email:254};
  const route=()=>location.pathname+location.search+(location.hash||'');
  function clearDraft(){try{window.sessionStorage.removeItem(draftKey);}catch{}}
  function saveDraft(){
    const fields={purpose:checked('purpose'),found:checked('found'),ease:checked('ease'),more:$('more').value,email:$('email').value};
    try{window.sessionStorage.setItem(draftKey,JSON.stringify({version:1,savedAt:Date.now(),route:route(),fields,attempt}));}catch{}
  }
  function restoreDraft(){
    try{
      const raw=window.sessionStorage.getItem(draftKey);if(!raw)return;
      const draft=JSON.parse(raw), navigation=window.performance?.getEntriesByType?.('navigation')?.[0]?.type;
      const returning=['back_forward','reload'].includes(navigation)||[1,2].includes(window.performance?.navigation?.type);
      const validFields=draft.fields&&Object.entries(fieldLimits).every(([name,limit])=>typeof draft.fields[name]==='string'&&draft.fields[name].length<=limit);
      const validAttempt=typeof draft.attempt?.request_id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(draft.attempt.request_id)&&
        typeof draft.attempt.fingerprint==='string'&&draft.attempt.fingerprint.length<=12000;
      if(!returning||draft.version!==1||draft.route!==route()||!Number.isFinite(draft.savedAt)||draft.savedAt>Date.now()||Date.now()-draft.savedAt>30*60*1000||!validFields||!validAttempt||
        !['purpose','found','ease'].every(name=>[...form.querySelectorAll('input[name="'+name+'"]')].some(input=>input.value===draft.fields[name]))){clearDraft();return;}
      for(const name of ['purpose','found','ease'])choose(name,draft.fields[name]);
      for(const name of ['more','email']){$(name).value=draft.fields[name];$(name).disabled=false;}
      attempt=draft.attempt;
      $('feedback-status').textContent='Your feedback is restored. Send again to confirm receipt; unchanged feedback will not be duplicated.';
    }catch{clearDraft();}
  }

  function choose(name,value) {
    for(const input of form.querySelectorAll('input[name="'+name+'"]'))input.checked=input.value===value;
  }
  function setError(field,on) {
    const box = $(field+'-error');
    if (box) box.hidden = !on;
    const group = $(field === 'email' ? 'email' : 'q-'+field);
    if (group) {
      if (on) group.setAttribute('aria-invalid','true');
      else group.removeAttribute('aria-invalid');
    }
  }
  function checked(name) { return form.querySelector('input[name="'+name+'"]:checked')?.value || ''; }
  function validate() {
    const checks = [
      ['purpose',Boolean(checked('purpose'))], ['found',Boolean(checked('found'))], ['ease',Boolean(checked('ease'))],
      ['email',/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('email').value.trim()) && $('email').checkValidity()]
    ];
    checks.forEach(([field,valid]) => setError(field,!valid));
    const bad = checks.filter(([,valid]) => !valid);
    const summary = $('feedback-error');
    summary.hidden = !bad.length;
    summary.textContent = bad.length ? (bad.length === 1 ? 'One answer needs attention.' : bad.length+' answers need attention.') : '';
    if (bad.length) {
      const field = bad[0][0];
      (field === 'email' ? $('email') : form.querySelector('input[name="'+field+'"]')).focus();
    }
    return !bad.length;
  }
  function dataFor() {
    return {
      service:'Website feedback', email:$('email').value.trim(),
      message:[
        'What brought you here today: '+checked('purpose'),
        'Did you find what you needed: '+checked('found'),
        'How easy was it to use: '+checked('ease'),
        'What would make this site more useful: '+($('more').value.trim() || '(not answered)')
      ].join('\n'),
      public_link:'https://signalfeed.dev/'+(from === 'checker' ? 'checker.html' : from === 'finder' ? 'find.html' : 'feedback.html'),
      entry:Object.hasOwn(SOURCES,from) ? SOURCES[from] : 'Website feedback survey'
    };
  }

  if (Object.hasOwn(SOURCES,from)) {
    $('feedback-source').textContent = 'About your visit to the '+SOURCES[from]+'. You can change any answer.';
    $('feedback-source').hidden = false;
  }
  if (Object.hasOwn(PURPOSES,from)) choose('purpose',PURPOSES[from]);
  if (Object.hasOwn(FOUND,helpful)) choose('found',FOUND[helpful]);

  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (pending || form.dataset.sent || !validate()) return;
    const status = $('feedback-status');
    const enabled = [...form.querySelectorAll('input,textarea,button')].filter(field => !field.disabled);
    const data = dataFor();
    pending = true;
    enabled.forEach(field => {field.disabled=true;});
    form.setAttribute('aria-busy','true');
    status.textContent = 'Sending your feedback…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(),30000);
    try {
      if (!window.sfIntake) throw new Error('Intake client unavailable');
      attempt = window.sfIntake.createAttempt(data,attempt);
      saveDraft();
      const receipt = await window.sfIntake.send(data,attempt.request_id,{signal:controller.signal});
      clearDraft();
      $('feedback-reference').textContent = receipt.request_id;
      $('feedback-receipt-brief').textContent = receipt.brief;
      form.dataset.sent = 'true';
      form.hidden = true;
      $('feedback-card-title').hidden = true;
      $('feedback-source').hidden = true;
      $('feedback-done').hidden = false;
      $('feedback-done').focus();
      status.textContent = '';
    } catch {
      status.textContent = 'We couldn’t confirm receipt. Your answers are still here. Try Send feedback again; an unchanged retry uses the same reference to avoid duplicates.';
      status.focus();
    } finally {
      clearTimeout(timer);
      pending = false;
      enabled.forEach(field => {field.disabled=false;});
      form.removeAttribute('aria-busy');
    }
  });

  $('feedback-edit').addEventListener('click',() => {
    delete form.dataset.sent;
    $('feedback-done').hidden = true;
    form.hidden = false;
    $('feedback-card-title').hidden = false;
    $('feedback-source').hidden = !Object.hasOwn(SOURCES,from);
    $('feedback-card-title').scrollIntoView({block:'start'});
    form.querySelector('input[name="purpose"]').focus();
  });
  form.addEventListener('change',event => {
    if (['purpose','found','ease'].includes(event.target.name)) setError(event.target.name,false);
  });
  $('email').addEventListener('input',() => setError('email',false));
  $('feedback-submit').disabled=false;
  restoreDraft();
})();

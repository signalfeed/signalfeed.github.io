(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const f = byId('projet'), state = byId('status'), fields = f.elements;
  const copy = JSON.parse(byId('messages').textContent);
  const endpoint = 'https://api.hsforms.com/submissions/v3/integration/submit/248364436/b1ef5dee-e057-4fe8-836e-68f6f256f1af';
  let locked = false;
  function validate() {
    fields.message.setCustomValidity(fields.message.value.trim() ? '' : copy.missing);
    fields.email.setCustomValidity('');
    if (!fields.email.validity.valid) fields.email.setCustomValidity(copy.invalid);
    fields.consent.setCustomValidity(fields.consent.checked ? '' : copy.required);
  }
  f.addEventListener('input',validate);
  f.addEventListener('submit', async event => {
    event.preventDefault();
    if (locked || fields.website.value) return;
    validate();
    if (!f.reportValidity()) return;
    const email = fields.email.value.trim();
    const brief = ['SignalFeed.dev — ' + copy.subject + ' · ' + (copy.sample || 'Cabina 33'), copy.message+'\n'+fields.message.value.trim(),
      'Email\n'+email, copy.saved].join('\n\n');
    const body = {fields:[
      {objectTypeId:'0-1',name:'email',value:email},
      {objectTypeId:'0-1',name:'message',value:brief}
    ],context:{pageUri:document.querySelector('link[rel=canonical]').href,pageName:document.title}};
    locked = true;
    for (const item of fields) item.disabled = true;
    state.textContent = copy.sending;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const res = await fetch(endpoint, {
        method:'POST', credentials:'omit', referrerPolicy:'origin', redirect:'error',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:controller.signal
      });
      if (res.status !== 200) throw new Error();
      const data = (await res.text()).trim();
      const reply = data ? JSON.parse(data) : {};
      if (reply?.status === 'error' || reply?.errors?.length || reply?.success === false) throw new Error();
    } catch {
      locked = false;
      for (const item of fields) item.disabled = false;
      state.textContent = copy.error;
      state.focus();
      return;
    } finally { clearTimeout(timer); }
    f.reset();
    f.hidden = true;
    byId('intro').hidden = true;
    state.textContent = copy.complete;
    state.focus();
  });
  f.noValidate = true;
  state.textContent = '';
  f.hidden = false;
})();

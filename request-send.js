(() => {
  const form = document.getElementById('project-request');
  const submit = document.getElementById('request-submit');
  const save = document.getElementById('save-brief');
  const status = document.getElementById('request-status');
  const recovery = document.getElementById('request-recovery');
  const copyResult = document.getElementById('copy-result');
  if (!form.dataset.ready) {
    status.textContent = 'The form didn’t finish loading. Reload this page before entering your details.';
    return;
  }
  const controls = form.elements;
  const endpoint = 'https://formsubmit.co/ajax/1454ef10ae5c317041bde90277e8f747';
  const services = {
    dashboard:'Excel sales dashboard ($75)', pricing:'Pricing analysis ($95)',
    research:'Market research brief ($125)', infographic:'Data infographic ($65)',
    pdf:'PDF accessibility', other:'Custom project or question',
    sizing:'PDF backlog estimate ($149)', pdfinventory:'PDF inventory and priority plan ($1,495)',
    sizingdetails:'PDF estimate order details ($149)', pdfinventorydetails:'PDF inventory order details ($1,495)',
    snapshot:'Free PDF backlog snapshot', partner:'Partner pilot or batch quote',
    report:'Free PDF/UA-1 report', preflight:'PDF pre-flight question',
    jobs:'Job postings spreadsheet',
    deck:'PowerPoint slide deck', variance:'Budget vs. actuals', mix:'Sales mix analysis',
    scenario:'Break-even analysis', competitors:'Competitor comparison', reporting:'Monthly Excel reporting',
    inventory:'Inventory reorder report', excel:'Excel automation feasibility',
    invoices:'Invoice reconciliation', prices:'Price list comparison', benchmark:'Benchmarking brief ($149)', permit:'Permit-fee comparison ($79)'
  };
  let pending = false;
  function validate() {
    const message = controls.message;
    message.setCustomValidity(!message.required || message.value.trim() ? '' : 'Describe the result you need.');
    const link = controls.source.value.trim();
    let valid = !link;
    if (link) {
      try {
        const url = new URL(link);
        valid = /^https?:\/\//i.test(link) && !url.username && !url.password && !!url.hostname;
      } catch { valid = false; }
    }
    controls.source.setCustomValidity(valid ? '' : 'Enter a public http or https link without sign-in details.');
  }
  function brief() {
    const key = controls.service.value;
    if (!Object.hasOwn(services, key)) return null;
    const data = {
      service: services[key], email: controls.email.value.trim(),
      message: controls.message.value.trim()
    };
    const include = (field, value) => {
      if (value.trim()) data[field] = value.trim();
    };
    include('public_link', controls.source.value);
    if (!document.getElementById('project-terms').hidden) {
      include('timing', controls.deadline.value);
      if (!document.getElementById('budget-field').hidden) include('budget', controls.budget.value);
    }
    include('materials', controls.materials.value);
    include('requirements', controls.requirements.value);
    include('organization', controls.organization.value);
    if (controls.encrypted_delivery?.checked) data.encrypted_delivery = 'Requested — confirm package format and password handoff before delivery.';
    if (key === 'other') {
      const outputs = [...form.querySelectorAll('[name="output"]:checked')].map(box => box.value);
      if (outputs.length) data.outputs = outputs.join(', ');
    }
    if (typeof window.sfBriefExtras === 'function') Object.assign(data,window.sfBriefExtras());
    return data;
  }
  form.addEventListener('input',validate);
  function briefText() {
    const data = brief();
    if (!data) return;
    const labels = {
      service:'Project', basket:'Requested items (USD)', reference:'Example reference', message:'Goal', outputs:'Ideas to explore', public_link:'Public link',
      timing:'Timing', budget:'Budget', materials:'Starting materials and volume',
      requirements:'Success criteria and requirements', encrypted_delivery:'Encrypted delivery', organization:'Organization', email:'Reply email'
    };
    const sections = Object.entries(labels).filter(([key]) => data[key])
      .map(([key, label]) => label + '\n' + data[key]);
    return ['SignalFeed.dev — Project brief', ...sections].join('\n\n');
  }
  document.getElementById('copy-brief').addEventListener('click', async () => {
    if (controls.website.value) return;
    const text = briefText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      copyResult.textContent = 'Brief copied. Paste it into the backup form.';
    } catch {
      copyResult.textContent = 'Copy is unavailable. Choose Save a copy, then open the saved text file.';
    }
  });
  save.addEventListener('click', () => {
    const text = briefText();
    if (!text) return;
    const link = document.createElement('a');
    link.download = 'SignalFeed-project-brief.txt';
    link.href = URL.createObjectURL(new Blob([text+'\n'], {type:'text/plain;charset=utf-8'}));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    validate();
    const data = brief();
    if (!form.reportValidity() || !data || controls.website.value) return;
    const dataKey = controls.service.value;
    const body = {
      _subject:'SignalFeed project inquiry — '+data.service,
      _template:'table', _url:'https://signalfeed.dev/request.html',
      source:'project-inquiry', ...data
    };
    recovery.hidden = false;
    copyResult.textContent = '';
    pending = true;
    const fields = [...form.querySelectorAll('select, input, textarea, button')];
    for (const id of ['edit-basket','remove-reference']) {
      const button=document.getElementById(id);
      if (button) fields.push(button);
    }
    const enabled = fields.filter(field => !field.disabled && field !== save);
    enabled.forEach(field => { field.disabled = true; });
    status.textContent = 'Sending your request…';
    const controller = new AbortController();
    const slow = setTimeout(() => {
      status.textContent = 'Still waiting for confirmation. You can save a copy while you wait.';
    }, 8000);
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const result = await fetch(endpoint, {
        method:'POST', credentials:'omit', referrerPolicy:'origin', redirect:'error',
        // A browser-encoded form avoids a second, cross-origin OPTIONS round trip.
        headers:{Accept:'application/json'},
        body:new URLSearchParams(body), signal:controller.signal
      });
      const reply = await result.json();
      if (!result.ok || ![true,'true'].includes(reply.success) ||
          /activat|confirm your email|captcha/i.test(reply.message || '')) throw new Error('Unconfirmed');
    } catch {
      pending = false;
      enabled.forEach(field => { field.disabled = false; });
      recovery.hidden = false;
      status.textContent = (controller.signal.aborted ? 'No response after 35 seconds. ' : '') +
        'We couldn’t confirm delivery. Your answers are still here. Save a copy or use the backup form above.';
      status.focus();
      return;
    } finally {
      clearTimeout(slow);
      clearTimeout(timer);
    }
    form.reset();
    form.dataset.sent = 'true';
    document.getElementById('brief-summary').hidden = true;
    document.getElementById('entry-mode').hidden = true;
    document.getElementById('sample-use').hidden = true;
    document.getElementById('page-title').textContent = 'Thank you.';
    document.getElementById('page-title').nextElementSibling?.remove();
    document.getElementById('brief-title').textContent = 'Request accepted';
    status.textContent = ['sizingdetails','pdfinventorydetails'].includes(dataKey)
      ? 'We’ll match the website details to your checkout email. You won’t be charged again here.'
      : 'We’ll reply by email within two business days. No payment was taken.';
    if (data.encrypted_delivery) status.textContent += ' Encrypted delivery was requested. We’ll confirm the package format and password handoff before delivery.';
    status.focus();
  });
  save.hidden = false;
  submit.disabled = false;
})();

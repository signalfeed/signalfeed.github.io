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
  const endpoint = 'https://api.hsforms.com/submissions/v3/integration/submit/248364436/b1ef5dee-e057-4fe8-836e-68f6f256f1af';
  const services = {
    dashboard:'Excel sales dashboard', pricing:'Pricing analysis',
    research:'Market research brief', infographic:'Data infographic',
    pdf:'PDF accessibility', other:'Custom project or question',
    sizing:'PDF backlog estimate ($149)', pdfinventory:'PDF inventory and priority plan ($1,495)',
    sizingdetails:'PDF estimate order details ($149)', pdfinventorydetails:'PDF inventory order details ($1,495)',
    snapshot:'Free PDF backlog snapshot', partner:'Partner pilot or batch quote',
    report:'Free PDF/UA-1 report', preflight:'PDF pre-flight question',
    jobs:'Job postings spreadsheet',
    analysis:'Data analysis', strategy:'Business strategy and planning', process:'Business process improvement',
    motion:'Short animation', editing:'Video and audio editing', design:'Report or visual design', customweb:'Website or custom tool',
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
  function briefText(data = brief()) {
    if (!data) return;
    const labels = {
      service:'Project', entry:'Entry point', basket:'Requested items (USD)', reference:'Example reference', message:'Goal', outputs:'Ideas to explore', public_link:'Public link',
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
    if (pending || form.dataset.sent) return;
    validate();
    const data = brief();
    if (!form.reportValidity() || !data || controls.website.value) return;
    const dataKey = controls.service.value;
    // Keep each proposal together in its submission, including repeat inquiries.
    const body = {
      fields: [
        {objectTypeId:'0-1', name:'email', value:data.email},
        {objectTypeId:'0-1', name:'message', value:briefText(data)+'\n\nPermission to store and respond to this request granted.'}
      ],
      context: {pageUri:'https://signalfeed.dev/request.html',
        pageName:data.basket ? 'Choose services' : 'Start a project'}
    };
    recovery.hidden = true;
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
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const result = await fetch(endpoint, {
        method:'POST', credentials:'omit', referrerPolicy:'origin', redirect:'error',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body), signal:controller.signal
      });
      // HubSpot confirms acceptance with HTTP 200. Thank-you text is optional.
      if (result.status !== 200) throw new Error('Unconfirmed');
      const text = (await result.text()).trim();
      const reply = text ? JSON.parse(text) : {};
      if (reply?.status === 'error' || reply?.errors?.length || reply?.success === false)
        throw new Error('Rejected');
    } catch {
      pending = false;
      enabled.forEach(field => { field.disabled = false; });
      recovery.hidden = false;
      status.textContent = (controller.signal.aborted ? 'No response after 18 seconds. ' : '') +
        'We couldn’t confirm delivery. Your answers are still here. Save a copy or use the backup form below.';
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
  recovery.hidden = true;
  document.getElementById('copy-brief').hidden = false;
  save.hidden = false;
  submit.disabled = false;
})();

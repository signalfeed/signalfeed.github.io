(() => {
  const form = document.getElementById('project-request');
  const submit = document.getElementById('request-submit');
  const save = document.getElementById('save-brief');
  const status = document.getElementById('request-status');
  const recovery = document.getElementById('request-recovery');
  const copyResult = document.getElementById('copy-result');
  if (!form || !submit || !save || !status) return;
  // Leave the real native POST usable if an enhancement fails to load.
  if (!form.dataset.ready || !window.sfIntake) return;
  const controls = form.elements;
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
  let pending = false, slow, timeout, attempt, receipt, basicDelivery;
  let basicPending = false;
  let enabled = [];
  const draftKey = 'sf_request_recovery_v1';
  const draftFields = ['service','message','email','source','deadline','budget','materials','requirements','organization'];
  const route = () => location.pathname + location.search + (location.hash || '');
  const returnMessage = 'Your brief is restored. Sending again checks the same request reference, so an unchanged request will not be duplicated.';
  function saveDraft() {
    try {
      window.sessionStorage.setItem(draftKey, JSON.stringify({
        version: 1, savedAt: Date.now(), route: route(), attempt,
        fields: Object.fromEntries(draftFields.map(name => [name,controls[name].value])),
        outputs: [...form.querySelectorAll('[name="output"]:checked')].map(box => box.value),
        view: typeof window.sfRequestState === 'function' ? window.sfRequestState() : null
      }));
    } catch { /* Sending still works when browser storage is unavailable. */ }
  }
  function restoreDraft() {
    try {
      const storage = window.sessionStorage;
      const raw = storage.getItem(draftKey);
      if (!raw) return;
      const navigation = window.performance?.getEntriesByType?.('navigation')?.[0]?.type;
      const returning = ['back_forward','reload'].includes(navigation) ||
        [1,2].includes(window.performance?.navigation?.type);
      const draft = JSON.parse(raw);
      if (!returning || draft.version !== 1 || draft.route !== route() ||
          !Number.isFinite(draft.savedAt) || Date.now() - draft.savedAt > 30 * 60 * 1000 ||
          draft.savedAt > Date.now() || !draft.fields || !Object.hasOwn(services,draft.fields.service)) {
        storage.removeItem(draftKey);
        return;
      }
      for (const name of draftFields) {
        if (typeof draft.fields[name] !== 'string') continue;
        const field = controls[name];
        field.value = field.maxLength > 0 ? draft.fields[name].slice(0,field.maxLength) : draft.fields[name];
        field.disabled = false;
      }
      for (const box of form.querySelectorAll('[name="output"]')) {
        box.checked = Array.isArray(draft.outputs) && draft.outputs.includes(box.value);
      }
      if (draft.view && typeof window.sfRestoreRequestState === 'function') window.sfRestoreRequestState(draft.view);
      controls.service.dispatchEvent(new Event('change',{bubbles:true}));
      attempt = draft.attempt;
      validate();
      status.textContent = returnMessage;
    } catch {
      try { window.sessionStorage.removeItem(draftKey); } catch {}
    }
  }
  function validate() {
    const message = controls.message;
    message.setCustomValidity(!message.required || message.value.trim() ? '' : 'Describe the result you need.');
    const email = controls.email.value.trim();
    controls.email.setCustomValidity(/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email) ? '' : 'Enter a complete reply email, such as you@example.com.');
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
      service:'Project', basket:'Requested items (USD)', reference:'Example reference', message:'Goal', outputs:'Ideas to explore', public_link:'Public link',
      timing:'Timing', budget:'Budget', materials:'Starting materials and volume',
      requirements:'Success criteria and requirements', organization:'Organization', email:'Reply email', entry:'Entry point'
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
      copyResult.textContent = 'Brief copied for your records.';
    } catch {
      copyResult.textContent = 'Copy is unavailable. Choose Save a copy, then open the saved text file.';
    }
  });
  function download(text, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(new Blob([text+'\n'], {type:'text/plain;charset=utf-8'}));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  save.addEventListener('click', () => {
    const text = briefText();
    if (text) download(text,'SignalFeed-project-brief.txt');
  });
  document.getElementById('receipt-save').addEventListener('click', () => {
    if (receipt) download(receipt.brief,'SignalFeed-request-'+receipt.request_id+'.txt');
  });
  function lock() {
    pending = true;
    form.setAttribute('aria-busy','true');
    const fields = [...form.querySelectorAll('select, input, textarea, button')];
    for (const id of ['edit-basket','remove-reference']) {
      const button = document.getElementById(id);
      if (button) fields.push(button);
    }
    enabled = fields.filter(field => !field.disabled && field !== save && field.id !== 'copy-brief');
    enabled.forEach(field => { field.disabled = true; });
  }
  function unlock() {
    clearTimeout(slow);
    clearTimeout(timeout);
    enabled.forEach(field => { field.disabled = false; });
    enabled = [];
    pending = false;
    form.removeAttribute('aria-busy');
    if (basicDelivery) { basicDelivery.remove(); basicDelivery = null; }
    basicPending = false;
  }
  window.addEventListener('pageshow', () => {
    if (!basicPending) return;
    unlock();
    status.textContent = returnMessage;
  });
  document.getElementById('send-basic').addEventListener('click', () => {
    if (pending || form.dataset.sent) return;
    validate();
    const data = brief();
    if (!form.reportValidity() || !data || controls.website.value) return;
    try {
      attempt = window.sfIntake.createAttempt(data,attempt);
      // The fingerprint is the canonical structured payload, including all
      // selected services. Never squeeze the full brief into one text field.
      const body = {request_id:attempt.request_id, ...JSON.parse(attempt.fingerprint)};
      saveDraft();
      lock();
      basicPending = true;
      copyResult.textContent = '';
      status.textContent = 'Sending your complete request with the basic form…';
      slow = setTimeout(() => {
        status.textContent = 'Still waiting for SignalFeed’s confirmation page. Your complete brief is preserved. If the page cannot load, use Back to return and retry the same request reference.';
      },8000);
      basicDelivery = document.createElement('form');
      basicDelivery.method = 'post';
      basicDelivery.action = 'https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/project-request-form';
      basicDelivery.target = '_self';
      basicDelivery.acceptCharset = 'UTF-8';
      basicDelivery.enctype = 'application/x-www-form-urlencoded';
      basicDelivery.hidden = true;
      for (const [name,value] of Object.entries(body)) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value;
        basicDelivery.append(input);
      }
      document.body.append(basicDelivery);
      HTMLFormElement.prototype.submit.call(basicDelivery);
    } catch (error) {
      unlock();
      recovery.hidden = false;
      status.textContent = typeof error?.code === 'string' ? error.message : 'The basic form could not be opened. Your answers are still here. Keep a copy and try again.';
      status.focus();
    }
  });
  function received(result, data) {
    receipt = result;
    try { window.sessionStorage.removeItem(draftKey); } catch {}
    form.dataset.sent = 'true';
    form.hidden = true;
    document.getElementById('receipt-reference').textContent = receipt.request_id;
    document.getElementById('receipt-email').textContent = data.email;
    document.getElementById('receipt-brief').textContent = receipt.brief;
    const panel = document.getElementById('request-receipt');
    panel.hidden = false;
    document.getElementById('page-title').textContent = 'Request received.';
    document.getElementById('intro-copy').textContent = 'Your complete brief is safely recorded. Keep your reference and a copy below.';
    for (const id of ['entry-mode','brief-summary','open-samples','brief-title']) document.getElementById(id).hidden = true;
    panel.focus();
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || form.dataset.sent) return;
    validate();
    const data = brief();
    if (!form.reportValidity() || !data || controls.website.value) return;
    try {
      attempt = window.sfIntake.createAttempt(data,attempt);
    } catch (error) {
      status.textContent = error.message;
      recovery.hidden = false;
      status.focus();
      return;
    }
    saveDraft();
    recovery.hidden = true;
    copyResult.textContent = '';
    lock();
    status.textContent = 'Sending your request…';
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(),25000);
    slow = setTimeout(() => {
      status.textContent = 'Still confirming receipt. Your brief is preserved while we check.';
    },8000);
    try {
      const result = await window.sfIntake.send(data,attempt.request_id,{signal:controller.signal});
      received(result,data);
    } catch (error) {
      recovery.hidden = false;
      status.textContent = error.name === 'AbortError'
        ? 'We could not confirm receipt in time. Your answers are still here. Try sending again; the same request reference prevents a duplicate.'
        : error.message;
      status.focus();
    } finally {
      unlock();
    }
  });
  restoreDraft();
  save.hidden = false;
  submit.disabled = false;
})();

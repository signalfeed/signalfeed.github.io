(() => {
  const form = document.getElementById('project-request');
  const submit = document.getElementById('request-submit');
  const status = document.getElementById('request-status');
  const controls = form.elements;
  const endpoint = 'https://formsubmit.co/ajax/1454ef10ae5c317041bde90277e8f747';
  const services = {
    dashboard: 'Excel sales dashboard ($75)', pricing: 'Pricing analysis ($95)',
    research: 'Market research brief ($125)', infographic: 'Data infographic ($65)',
    pdf: 'PDF accessibility', other: 'Other project'
  };
  let pending = false;
  function validate() {
    controls.message.setCustomValidity(controls.message.value.trim() ? '' : 'Describe the result you need.');
    const link = controls.source.value.trim();
    let valid = !link;
    if (link) {
      try {
        const url = new URL(link);
        valid = ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
      } catch { valid = false; }
    }
    controls.source.setCustomValidity(valid ? '' : 'Enter a public http or https link without sign-in details.');
  }
  form.addEventListener('input', validate);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    validate();
    const key = controls.service.value;
    if (!form.reportValidity() || !Object.hasOwn(services, key) || controls.website.value) return;
    const body = {
      _subject: 'SignalFeed project inquiry — ' + services[key],
      _template: 'table', _url: 'https://signalfeed.dev/request.html',
      source: 'project-inquiry', service: services[key], email: controls.email.value.trim(),
      message: controls.message.value.trim(), organization: controls.organization.value.trim(),
      public_link: controls.source.value.trim()
    };
    pending = true;
    const fields = [...form.querySelectorAll('input, textarea, button')];
    fields.forEach(field => { field.disabled = true; });
    status.textContent = 'Sending your request…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const result = await fetch(endpoint, {
        method: 'POST', credentials: 'omit', referrerPolicy: 'origin', redirect: 'error',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body), signal: controller.signal
      });
      const reply = await result.json();
      if (!result.ok || ![true, 'true'].includes(reply.success)) throw new Error('Unconfirmed');
      form.reset();
      form.dataset.sent = 'true';
      status.textContent = 'Request sent. We’ll reply by email about scope, price and timing. No payment has been taken.';
    } catch {
      pending = false;
      fields.forEach(field => { field.disabled = false; });
      status.textContent = 'We couldn’t confirm delivery. Your answers are still here. You can try again or copy them into the alternate form.';
    } finally {
      clearTimeout(timer);
      status.focus();
    }
  });
  submit.disabled = false;
})();

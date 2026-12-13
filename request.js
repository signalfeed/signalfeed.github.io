(() => {
  const get = id => document.getElementById(id);
  const form = get('project-request');
  const { service, message, source } = form.elements;
  const params = new URLSearchParams(location.search);
  const scope = get('request-scope');
  const options = {
    other: ['', '', 'What would you like back, who will use it and when do you need it?'],
    dashboard: ['5 calendar days', 'An editable Excel dashboard and update guide for one clean table. Up to 300 rows, one year, four products, four regions and one currency. No cleanup, macros or live connections.', 'What should the dashboard answer? Include row, product and region counts and any deadline.'],
    pricing: ['5 calendar days', 'An Excel model and a two-page PDF comparing revenue at up to three discounts on one product. This doesn’t predict demand or profit.', 'Which price, sales volume, period and discounts should we compare? Include any deadline.'],
    research: ['7 calendar days', 'Up to five published figures in Excel and a two-page PDF with one chart. We’ll confirm source availability. No interviews, paid databases or original forecasts.', 'What question should we answer? Include the market, region, time period and any deadline.'],
    infographic: ['4 calendar days', 'One editable PowerPoint page, a high-resolution PNG and a PDF. One clean table with up to 50 values in one unit. No research, cleanup or custom illustration.', 'Who will see the graphic and what should they remember? Include any deadline.'],
    pdf: ['Written quote', 'A pre-flight check for one PDF is $49. Text-based rebuilds are quoted separately. Scans and forms are eligible for checks only.', 'Which pages need work and by when? Include the paper size and who handles final testing and approval.']
  };
  // Special requests stay distinct from paid order intake.
  const topics = {
    snapshot: ['pdf','PDF backlog snapshot','Free · Reply within two business days','We can send the results only to an email address on the site’s own domain. We’ll let you know if we can’t measure it.', 'Any specific section of the site?'],
    partner: ['pdf','Partner pilot or batch','Written quote','Share a representative public PDF and deadline. If known, include the page range or batch size, paper size, subcontract terms, who handles final accessibility testing and who approves the work.', 'What do you need and when?'],
    report: ['pdf','PDF/UA-1 report','Free check','Send one public PDF link. The report covers automated checks and cannot establish full accessibility.', 'Anything else we should know?'],
    preflight: ['pdf','PDF pre-flight question','Free written answer','Ask about fit before ordering the $49 check. This request does not start a paid order.', 'What would you like to confirm about your document?'],
    benchmark: ['other','Benchmarking brief','US$149 for one brief','We’ll confirm a usable public comparison before payment. A larger scope needs a separate quote.', 'What number do you need to compare? Include the unit, location and deadline.'],
    permit: ['other','Permit-fee comparison','US$79 for up to 10 places','A comparison with sources and effective dates. We’ll confirm the scope before payment.', 'List the places, project types and any deadline.']
  };
  const requested = params.get('service');
  const topic = params.get('topic');
  if (Object.hasOwn(options, requested)) service.value = requested;
  if (Object.hasOwn(topics, topic) && requested === topics[topic][0]) {
    const [, title, ...info] = topics[topic];
    options[topic] = info;
    const extra = document.createElement('option');
    extra.value = topic;
    extra.textContent = title;
    service.append(extra);
    service.value = topic;
  }
  if (requested === 'other' && !topic && !message.value) {
    const field = (name, max) => (params.get(name) || '').replace(/[\x00-\x09\x0b-\x1f<>\x7f]/g, ' ').trim().slice(0,max);
    message.value = [field('subject',180), field('body',1500)].filter(Boolean).join('\n\n');
  }
  if (service.value === 'partner' && params.get('subject') === 'Partner question') {
    options.partner = ['Written answer','Ask about white-label work before sharing a file. A public link is optional.', 'What would you like to confirm before starting?'];
  }
  const fixed = ['dashboard','pricing','research','infographic'];
  const outputs = [...form.querySelectorAll('[name="output"]')];
  const combo = get('combinations');
  const note = get('combination-note');
  const intro = note.textContent;
  const combinations = {
    3: 'Trace a spike in your dashboard back to the rows that explain it.',
    5: 'Pair a price model with a source table so you can check every assumption before changing a price.',
    6: 'See the extra sales a discount would require alongside the volume you actually sell.',
    9: 'Give readers a one-page finding and the source table they need to verify it.',
    10: 'Keep the full dashboard for exploring trends and a one-page visual for the decision meeting.',
    12: 'Show where two choices break even on a single page, then adjust the assumptions in the model.',
    7: 'Use the source table to check today’s results in the dashboard and test a different scenario in the model.',
    11: 'Follow one figure from its source row through a dashboard to the chart you share.',
    13: 'Document each assumption, compare scenarios and give decision makers a one-page summary.',
    14: 'Compare actual sales with the volume a price change would require, then share the gap in a single chart.',
    15: 'Connect the source figures to current performance, test a change and share the decision in one visual.'
  };
  function showScope() {
    const key = service.value;
    const [terms, description, hint] = options[key] || options.other;
    combo.hidden = key !== 'other';
    if (combo.hidden) combo.open = false;
    const mask = outputs.reduce((n, box, i) => box.checked ? n | (1 << i) : n, 0);
    note.textContent = combinations[mask] ? combinations[mask] + ' We’ll quote the combination by email.' : intro;
    combo.querySelector('summary').textContent = mask ? 'Selected outputs (' + outputs.filter(o=>o.checked).length + ')' : 'Explore combinations';
    message.placeholder = hint;
    message.required = !['report','snapshot'].includes(key);
    get('message-label').textContent = message.required ? 'What do you need?' : 'Additional details (optional)';
    source.required = !message.required;
    get('optional').hidden = source.required;
    get('link-label').textContent = key === 'snapshot' ? 'Public site URL' : key === 'report' ? 'Public PDF link' : 'Public link';
    scope.replaceChildren();
    scope.hidden = !terms;
    if (!terms) return;
    const title = document.createElement('strong');
    title.textContent = fixed.includes(key) ? terms + ' · Prices in USD' : terms;
    scope.append(title,description);
    if (fixed.includes(key)) {
      const timing = document.createElement('p');
      timing.textContent = 'Timing starts after payment and receipt of agreed inputs. Includes one layout or label revision.';
      scope.append(timing);
    }
  }
  form.addEventListener('change', e => {
    if (['service','output'].includes(e.target.name)) {
      showScope();
      message.setCustomValidity('');
    }
  });
  window.addEventListener('pageshow', showScope);
  showScope();
  const descriptions = {
    "dashboard": "Desk lamps account for 52.1% of revenue in this fictional 96-transaction sample.",
    "pricing": "At $44.10 instead of $49, this fictional store needs 148 lamp sales instead of 133.",
    "research": "Five Berkeley Lab scenarios for US data center electricity use in 2030 span 578 to 782 TWh.",
    "infographic": "This fictional example shows lamp revenue rising from 33% of sales in May to 74% in June."
};
  descriptions.mix = 'In this fictional store, desk lamps account for 52.1% of revenue and 24.8% of units sold.';
  const samples = ['dashboard', 'pricing', 'mix', 'infographic', 'research'];
  form.dataset.ready = 'true';
  const dialog = get('samples');
  const open = get('open-samples');
  if (typeof dialog.showModal !== 'function') return;
  let slide = 0;
  function show(step) {
    slide = (slide + step + samples.length) % samples.length;
    const key = samples[slide];
    get('sample-art').src = 'assets/studio/' + key + '.png';
    get('sample-text').textContent = descriptions[key];
    get('sample-position').textContent = 'Sample ' + (slide + 1) + ' of ' + samples.length;
  }
  open.hidden = false;
  open.addEventListener('click', () => {
    slide = Math.max(0,samples.indexOf(service.value));
    show(0);
    dialog.showModal();
  });
  get('sample-back').addEventListener('click', () => show(-1));
  get('sample-next').addEventListener('click', () => show(1));
  get('sample-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      show(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
})();

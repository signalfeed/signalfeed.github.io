(() => {
  const get = id => document.getElementById(id);
  const form = get('project-request');
  const { service, message, source } = form.elements;
  const params = new URLSearchParams(location.search);
  const scope = get('request-scope');
  const options = {
    other: ['', '', 'For example, turn our weekly reports into a searchable website that flags what changed.'],
    dashboard: ['5 calendar days', 'An editable Excel dashboard and update guide for one clean table. Up to 300 rows, one year, four products, four regions and one currency. No cleanup, macros or live connections.', 'What should the dashboard answer? Include row, product and region counts.'],
    pricing: ['5 calendar days', 'An Excel model and a two-page PDF comparing revenue at up to three discounts on one product. This doesn’t predict demand or profit.', 'Which price, sales volume, period and discounts should we compare?'],
    research: ['7 calendar days', 'Up to five published figures in Excel and a two-page PDF with one chart. We’ll confirm source availability. No interviews, paid databases or original forecasts.', 'What question should we answer? Include the market, region and time period.'],
    infographic: ['4 calendar days', 'One editable PowerPoint page, a high-resolution PNG and a PDF. One clean table with up to 50 values in one unit. No research, cleanup or custom illustration.', 'Who will see the graphic and what should they remember?'],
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
  get('service-offer').hidden = service.value === 'other';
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
  // Each pair describes an idea, never an automatic quote or a promise of fit.
  const combinations = {
    17:'Turn rows of public records into a site visitors can search by topic or date.',
    18:'Give visitors a dashboard where they can filter the figures that matter to them.',
    20:'Let visitors try different assumptions in a calculator and compare outcomes.',
    24:'Build an interactive graphic that lets readers explore the details behind a headline.',
    33:'Combine recurring exports into one table and flag rows that need attention.',
    34:'Refresh a dashboard when a new file arrives and highlight the changes.',
    36:'Rerun a forecast with new inputs and flag assumptions that moved.',
    40:'Turn each new reporting period into a chart with the same scale and labels.',
    48:'Give visitors a simple form that turns their answers into a tailored document.',
    65:'Collect comparable public figures alongside the source and date for each one.',
    66:'Compare markets on a dashboard with a source behind each figure.',
    68:'Use published benchmarks to choose assumptions for a scenario model.',
    72:'Turn a research question into a visual with sources readers can check.',
    80:'Publish a searchable guide that links each finding to its original source.',
    96:'Track changes to public notices and summarize the new information.',
    129:'Pair a short report with the editable source table behind it.',
    130:'Keep a dashboard for exploration and a concise presentation for the decision.',
    132:'Explain which assumption changes the recommendation in a short decision brief.',
    136:'Use one visual to summarize a longer report for readers with less time.',
    144:'Turn a long guide into a searchable site with a printable companion.',
    160:'Convert recurring submissions into consistent reports with exceptions flagged.',
    192:'Turn conflicting public sources into a briefing that explains where they disagree.',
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
  const messageRequired = key => !['report','snapshot'].includes(key);
  function showScope() {
    const key = service.value;
    const [terms, description, hint] = options[key] || options.other;
    combo.hidden = key !== 'other';
    if (combo.hidden) combo.open = false;
    const mask = outputs.reduce((n, box, i) => box.checked ? n | (1 << i) : n, 0);
    const chosen = outputs.filter(box => box.checked);
    const pair = outputs.reduce((result, box, i) => box.checked && chosen.indexOf(box) < 2 ? result | (1 << i) : result, 0);
    const idea = combinations[mask] || combinations[pair];
    note.textContent = idea ? idea + ' We’ll confirm fit and quote your full request by email.' : intro;
    get('project-terms').hidden = !messageRequired(key);
    get('budget-field').hidden = !['other', 'partner', 'pdf'].includes(key);
    get('brief-hint').hidden = key !== 'other';
    combo.querySelector('summary').textContent = mask ? 'Selected outputs (' + chosen.length + ')' : 'Explore ideas for your project';
    message.placeholder = hint;
    message.required = messageRequired(key);
    get('message-label').textContent = key === 'other' ? 'What would you like to accomplish?' : message.required ? 'What do you need?' : 'Additional details (optional)';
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
  descriptions.city = 'Concept illustration of a fictional city and its transit connections.';
  const samples = ['city', 'dashboard', 'pricing', 'mix', 'infographic', 'research'];
  form.dataset.ready = 'true';
  const dialog = get('samples');
  const open = get('open-samples');
  if (typeof dialog.showModal !== 'function') return;
  let slide = 0;
  function show(step) {
    slide = (slide + step + samples.length) % samples.length;
    const key = samples[slide];
    get('sample-art').src = key === 'city' ? 'assets/studio/night-network.webp' : 'assets/studio/' + key + '.png';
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

(() => {
  const get = id => document.getElementById(id);
  const form = get('project-request');
  const { service, message, source } = form.elements;
  const params = new URLSearchParams(location.search);
  const scope = get('request-scope');
  const privacy = get('request-privacy');
  const defaultPrivacy = privacy.textContent;
  const catalog = new Map((window.sfCatalog || []).map(item => [item.id, item]));
  // If the catalog fails to load, still let the buyer start a quote.
  const offer = (id, hint) => ['Written quote', catalog.get(id)?.detail ||
    'Tell us the result you want. We’ll confirm scope, price and timing by email.', hint];
  const options = {
    other: ['', '', 'Tell us what you have in mind, even if you’re still working out the details.'],
    dashboard: offer('dashboard', 'Which numbers do you want to track, and what decisions will they help you make?'),
    pricing: offer('pricing', 'What are you pricing, and what would you like to find out?'),
    research: offer('research', 'What do you want to learn, and how will you use the answer?'),
    infographic: offer('infographic', 'Who will see this, and what do you want them to understand?'),
    pdf: ['Written quote', 'Find out what’s making a PDF hard to use and which fixes are possible. A $49 automated report is available. We quote text-based rebuilds separately. Scans and forms are eligible for checks only.', 'What should people be able to do with the document?']
  };
  // Special requests stay distinct from paid order intake.
  const project = (id, title, hint) => ['other', title, ...offer(id, hint)];
  const topics = {
    sizing: ['pdf','PDF backlog estimate','$149 · 3 business days after payment','Plan for the work on your site with PDF counts, page estimates and accessibility flags. We’ll confirm at least 20 PDFs can be measured on one public site.', 'Which parts of the site matter most?'],
    pdfinventory: ['pdf','PDF inventory and priority plan','$1,495 · 10 business days after payment','See which documents to address first on one eligible city website. We’ll credit any $149 sizing fee for the same site. Other websites can request a custom quote.', 'What should we prioritize, and why?'],
    sizingdetails: ['pdf','PDF estimate · order details','After checkout · $149 estimate','Use your checkout email and the agreed public website. We’ll match these details to your payment. Delivery is within 3 business days of payment.', 'Include any public project link or deadline.'],
    pdfinventorydetails: ['pdf','PDF inventory · order details','After checkout · Inventory and priority plan','Use your checkout email and the agreed city website. We’ll match these details to your payment. Delivery is within 10 business days of payment.', 'Include any public project link or deadline.'],
    snapshot: ['pdf','PDF backlog snapshot','Free · Reply within two business days','Get an initial sense of the PDF work on your site. We can send results only to an address on the site’s own domain. We’ll let you know if we can’t measure it.', 'Any particular part of the site to focus on?'],
    partner: ['pdf','Partner pilot or batch','Written quote','See how we could support your team on a first document or a larger batch. A public example helps us confirm fit.', 'What would you like us to handle for your team?'],
    report: ['pdf','PDF/UA-1 report','Free check','Send one public PDF link. The report covers automated checks and cannot establish full accessibility.', 'Anything else we should know?'],
    preflight: ['pdf','PDF pre-flight question','Free written answer','Ask about fit before ordering the $49 check. This request does not start a paid order.', 'What would you like to confirm about your document?'],
    benchmark: ['other','Benchmarking brief','US$149 for one brief','See how your results compare with relevant public benchmarks. We’ll check that the comparison is fair and quote wider research separately.', 'What would you like to compare, and against whom or what?'],
    design: ['other','Report or visual design','Written quote','Make an idea easy to follow in print or on screen. We can develop a design from scratch or work within your brand.', 'What are you making, and who is it for?'],
    analysis: project('analysis', 'Data analysis', 'What would you like to understand? Describe any data you already have.'),
    strategy: project('strategy', 'Business strategy and planning', 'What decision are you making, and what would a good outcome look like?'),
    process: project('process', 'Business process improvement', 'Where does the work get difficult, and what should happen instead?'),
    motion: project('motion', 'Short animation', 'What should viewers see or feel? Tell us where you’ll share it.'),
    editing: project('editing', 'Video and audio editing', 'Video or audio? How long is the recording and how long should the edit be?'),
    customweb: project('customweb', 'Website or custom tool', 'Who will use it, and what should they be able to do?'),
    deck: project('presentation', 'PowerPoint slide deck', 'Who’s the audience, and what should they take away?'),
    variance: project('variance', 'Budget vs. actuals', 'What did you plan for, and which results do you want to understand?'),
    mix: project('mix', 'Sales mix analysis', 'Which sales patterns or groups would you like to explore?'),
    scenario: project('scenario', 'Break-even analysis', 'What target do you want to reach, and which assumptions could change?'),
    competitors: project('competitors', 'Competitor comparison', 'Who do you want to compare, and what matters most to you?'),
    jobs: ['other','Job postings spreadsheet','Written quote','Explore hiring patterns, skills or pay ranges using a spreadsheet with links to employer listings. We’ll confirm which sources have the information you need.', 'What would you like to learn from job postings?'],
    reporting: project('monthly', 'Monthly Excel reporting', 'What should your report tell you, and how often do you need it?'),
    inventory: project('inventory', 'Inventory reorder report', 'What do you need to keep in stock, and what affects your orders?'),
    excel: ['other','Excel automation feasibility','Written quote','Find out which parts of your spreadsheet work could run automatically. We’ll assess fit first. A macro would need to be tested in your required Excel version.', 'What do you repeat, and what would you like to happen automatically?'],
    invoices: project('invoices', 'Invoice reconciliation', 'What should match across your records, and which exceptions matter?'),
    prices: project('cleanup', 'Price list comparison', 'Which lists are you comparing, and what would you like us to flag?'),
    permit: ['other','Permit-fee comparison','US$79 for up to 10 places','Compare permit costs across locations or project types, with sources and effective dates. Ask for a quote for larger comparisons.', 'Which places or projects are you considering?']
  };
  const requested = params.get('service');
  const topic = params.get('topic');
  if (Object.hasOwn(options, requested)) service.value = requested;
  const direct = Object.hasOwn(topics, topic) && requested === topics[topic][0];
  // Keep the main project types available to people who start from a blank brief.
  const choices = new Set(['analysis', 'strategy', 'process', 'scenario', 'deck', 'design', 'motion', 'editing', 'customweb', 'excel']);
  if (direct) choices.add(topic);
  for (const key of choices) {
    const [, title, ...info] = topics[key];
    options[key] = info;
    const extra = document.createElement('option');
    extra.value = key;
    extra.textContent = title;
    service.append(extra);
  }
  if (direct) service.value = topic;
  // Only published combinations may prefill the editable brief. No checkout or payment.
  const edits = new Map([
    ['short', 'One captioned short ($25) · up to 45 seconds from 5 minutes of footage'],
    ['four', 'Four captioned shorts ($80 total) · up to 45 seconds each from one 45-minute recording with timestamps'],
    ['creator', 'Creator video ($45) · up to 6 minutes from 30 minutes of camera and screen footage combined'],
    ['podcast', 'Podcast audio ($75) · up to 35 minutes from one 45-minute mixed recording']
  ]);
  const video = direct && topic === 'editing' && params.get('edit') === 'video' &&
    params.getAll('minutes').length === 1 && window.sfVideoEstimate?.(params.get('minutes'));
  const editBrief = video
    ? 'Video edit (' + video.amount + ' USD estimate) · ' + video.runtime +
      ' finished, up to ' + video.footage + ' of camera and screen footage combined'
    : direct && topic === 'editing' && edits.get(params.get('edit'));
  const podcast = Boolean(editBrief && params.get('edit') === 'podcast');
  const editPrefix = editBrief ? editBrief + '\n' : '';
  if (editBrief && !message.value) message.value = editPrefix;
  service.addEventListener('change', () => {
    if (!editBrief) return;
    if (service.value !== 'editing' && message.value.startsWith(editPrefix)) {
      message.value = message.value.slice(editPrefix.length);
    } else if (service.value === 'editing' && !message.value) {
      message.value = editPrefix;
    }
  });
  get('service-offer').hidden = false;
  if (requested === 'other' && !topic && !message.value) {
    const field = (name, max) => (params.get(name) || '').replace(/[\x00-\x09\x0b-\x1f<>\x7f]/g, ' ').trim().slice(0,max);
    message.value = [field('subject',180), field('body',1500)].filter(Boolean).join('\n\n');
  }
  if (service.value === 'partner' && params.get('subject') === 'Partner question') {
    options.partner = ['Written answer','Ask about white-label work before sharing a file. A public link is optional.', 'What would you like to confirm before starting?'];
  }
  // Only the month of the fictional dashboard is carried across. The buyer can edit or clear it.
  const month=/^#shop-(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/.exec(location.hash || '');
  if (service.value==='dashboard' && month && !message.value) {
    message.value='I’m interested in a dashboard like the planetarium example ('+month[1]+'). ';
  }
  const outputs = [...form.querySelectorAll('[name="output"]')];
  const combo = get('combinations');
  const note = get('combination-note');
  const intro = note.textContent;
  // Each pair describes an idea, never an automatic quote or a promise of fit.
  const combinations = {
    257:'Match the source table to your spreadsheet and flag missing or duplicate product codes.',
    258:'Turn the rows in an Excel workbook into a dashboard you can filter by team or month.',
    260:'Change a unit cost in Excel and see how many sales you’d need to break even.',
    264:'Highlight the biggest change in your workbook in a chart you can present.',
    272:'Let visitors try the calculation on your site and keep the assumptions in an editable workbook.',
    288:'Turn repeated spreadsheet updates into a refreshable report with a list of exceptions.',
    320:'Compare your options in Excel with a source, date and definition for every figure.',
    384:'Get editable slides for the meeting and the spreadsheet behind each chart.',
    17:'Turn rows of public records into a site visitors can search by topic or date.',
    18:'Give visitors a dashboard where they can filter the figures that matter to them.',
    20:'Let visitors try different assumptions in a calculator and compare outcomes.',
    24:'Build an interactive graphic that lets readers explore the details behind a headline.',
    33:'Combine recurring exports into one table and flag rows that need attention.',
    34:'Refresh a dashboard from the next export and highlight the changes.',
    36:'Update a scenario model and flag the assumptions that changed.',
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
    6: 'Use a dashboard to compare actual performance with the assumptions behind a pricing plan.',
    9: 'Give readers a one-page finding and the source table they need to verify it.',
    10: 'Keep the full dashboard for exploring trends and a one-page visual for the decision meeting.',
    12: 'Show where two choices break even on a single page, then adjust the assumptions in the model.',
    7: 'Use the source table to check today’s results in the dashboard and test a different scenario in the model.',
    11: 'Follow one figure from its source row through a dashboard to the chart you share.',
    13: 'Document each assumption, compare scenarios and give decision makers a one-page summary.',
    14: 'Use a chart to show how a change in the assumptions affects your target.',
    15: 'Connect the source figures to current performance, test a change and share the decision in one visual.'
  };
  const websiteTopics = new Set(['snapshot','sizing','pdfinventory','sizingdetails','pdfinventorydetails']);
  const messageRequired = key => key !== 'report' && !websiteTopics.has(key);
  function showScope() {
    const key = service.value;
    const item = catalog.get(key);
    const [terms, description, hint] = options[key] || options.other;
    combo.hidden = key !== 'other';
    if (combo.hidden) combo.open = false;
    const mask = outputs.reduce((n, box, i) => box.checked ? n | (1 << i) : n, 0);
    const chosen = outputs.filter(box => box.checked);
    const pair = outputs.reduce((result, box, i) => box.checked && chosen.indexOf(box) < 2 ? result | (1 << i) : result, 0);
    const idea = combinations[mask] || combinations[pair];
    note.textContent = idea ? 'One possibility · ' + idea + ' We’ll quote your idea by email.' : intro;
    get('project-terms').hidden = !messageRequired(key);
    get('budget-field').hidden = Boolean(item?.packageScope && item.price !== null) ||
      (!['other', 'partner', 'pdf'].includes(key) && terms !== 'Written quote');
    get('brief-hint').hidden = key !== 'other';
    combo.querySelector('summary').textContent = mask ? 'Selected outputs (' + chosen.length + ')' : 'Explore ideas for your project';
    message.placeholder = hint;
    privacy.textContent = key === 'editing'
      ? 'Use public links only. Leave out personal, medical and confidential details.'
      : defaultPrivacy;
    get('send-label').textContent = websiteTopics.has(key) && key.endsWith('details') ? 'Send order details' :
      websiteTopics.has(key) || ['report','preflight','partner','pdf'].includes(key) ? 'Send request' : 'Request a quote';
    message.required = messageRequired(key);
    get('message-label').textContent = key === 'other' ? 'What would you like to accomplish?' : message.required ? 'What do you need?' : 'Additional details (optional)';
    if (key === 'editing' && editBrief) {
      get('message-label').textContent = podcast ? 'What should listeners hear?' : 'What should the video include?';
      message.placeholder = podcast ? 'Which parts of the recording should stay or go?' : 'What should the video show?';
    }
    source.required = !message.required;
    get('optional').hidden = source.required;
    get('link-label').textContent = websiteTopics.has(key) ? 'Public website address' : key === 'report' ? 'Public PDF link' : 'Public link';
    scope.replaceChildren();
    scope.hidden = !terms;
    if (!terms) return;
    if (item?.packageScope) {
      // Keep the quote open to the buyer’s own brief. The named package is optional.
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = 'What the US$' + item.packagePrice + ' package includes';
      const contents = document.createElement('p');
      contents.textContent = item.packageScope;
      const timing = document.createElement('p');
      timing.textContent = item.packageTiming;
      details.append(summary, contents, timing);
      scope.append(description, details);
    } else {
      const title = document.createElement('strong');
      title.textContent = terms;
      const podcastScope = key === 'editing' && podcast;
      scope.append(title, podcastScope
        ? 'One mixed recording up to 45 minutes. Get up to 35 minutes of edited audio as an MP3. $75 includes one revision.'
        : description);
      if (key === 'editing') {
        const rates = document.createElement('a');
        rates.href = video ? '/film-editing/#long-form' : podcast ? '/film-editing/#podcast' : '/film-editing/#rates';
        rates.textContent = video ? 'See rates by finished length' : podcast ? 'See podcast audio rates' : 'See editing rates';
        scope.append(' ', rates);
      }
    }
  }
  form.addEventListener('change', e => {
    if (['service','output'].includes(e.target.name)) {
      showScope();
      message.setCustomValidity('');
    }
    if (e.target.name === 'encrypted_delivery' && typeof window.sfDeliverySummary === 'function') window.sfDeliverySummary();
  });
  window.addEventListener('pageshow', showScope);
  showScope();
  form.dataset.ready = 'true';
  window.sfQuoteMode = (hasItems = true) => {
    service.value = 'other';
    get('service-offer').hidden = hasItems;
    message.setCustomValidity('');
    showScope();
  };
})();

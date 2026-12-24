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
    pdf: ['Written quote', 'A $49 report lists automated accessibility failures and whether a rebuild would help. Text-based rebuilds are quoted separately. Scans and forms are eligible for checks only.', 'Which pages need work and by when? Include the paper size and who handles final testing and approval.']
  };
  // Special requests stay distinct from paid order intake.
  const topics = {
    sizing: ['pdf','PDF backlog estimate','$149 · 3 business days after payment','Get a workbook with PDF link counts, estimated pages and accessibility flags for one public website. We’ll confirm we can measure at least 20 PDFs before payment.', 'Which pages or folders matter most? Add any deadline or public brief.'],
    pdfinventory: ['pdf','PDF inventory and priority plan','$1,495 · 10 business days after payment','For one eligible city website. We’ll confirm coverage and credit any $149 sizing fee for the same site. Other websites can request a custom quote.', 'What should be prioritized? Include any deadline or relevant requirements.'],
    sizingdetails: ['pdf','PDF estimate · order details','After checkout · $149 estimate','Use your checkout email and the agreed public website. We’ll match these details to your payment. Delivery is within 3 business days of payment.', 'Include any public project link or deadline.'],
    pdfinventorydetails: ['pdf','PDF inventory · order details','After checkout · Inventory and priority plan','Use your checkout email and the agreed city website. We’ll match these details to your payment. Delivery is within 10 business days of payment.', 'Include any public project link or deadline.'],
    snapshot: ['pdf','PDF backlog snapshot','Free · Reply within two business days','We can send the results only to an email address on the site’s own domain. We’ll let you know if we can’t measure it.', 'Any specific section of the site?'],
    partner: ['pdf','Partner pilot or batch','Written quote','Share a representative public PDF and deadline. If known, include the page range or batch size, paper size, subcontract terms, who handles final accessibility testing and who approves the work.', 'What do you need and when?'],
    report: ['pdf','PDF/UA-1 report','Free check','Send one public PDF link. The report covers automated checks and cannot establish full accessibility.', 'Anything else we should know?'],
    preflight: ['pdf','PDF pre-flight question','Free written answer','Ask about fit before ordering the $49 check. This request does not start a paid order.', 'What would you like to confirm about your document?'],
    benchmark: ['other','Benchmarking brief','US$149 for one brief','We’ll confirm a usable public comparison before payment. A larger scope needs a separate quote.', 'What number do you need to compare? Include the unit, location and deadline.'],
    design: ['other','Report or visual design','Written quote','Turn a draft into a report, product catalog or graphic that fits your brand. We’ll confirm the format, length and revisions before you pay.', 'Tell us about your audience, page count, preferred file format and deadline.'],
    analysis: ['other','Data analysis','Written quote','Get the numbers and a clear explanation of what they mean. Charts, a presentation or a dashboard are optional.', 'What do you need to know? Include the available columns, date range and deadline.'],
    strategy: ['other','Business strategy and planning','Written quote','Compare pricing options, markets or business plans. We’ll agree on the assumptions and the comparisons you need before we quote.', 'What decision are you making? Tell us the options, goal and deadline.'],
    process: ['other','Business process improvement','Written quote','Map a workflow, identify repeated steps and plan a better handoff. We can also quote for automation.', 'Where does work slow down, and what should happen next? Include your deadline.'],
    motion: ['other','Short animation','Written quote','US$125 for one idea animated in up to 15 seconds. Includes on-screen copy, two silent MP4s (wide and vertical), a cover still and one round of written changes. Allow about a week after payment and approval of the brief and materials. Custom illustration and interactive websites are quoted separately.', 'What should people see change? A sketch, a few figures or a short description is enough. Include your deadline and use only public links to artwork you can share.'],
    customweb: ['other','Website or custom tool','Written quote','Describe one thing a visitor or colleague should be able to do. We’ll agree on the pages, features and checks before you pay.', 'What should visitors be able to do? Include any key pages and your deadline.'],
    deck: ['other','PowerPoint slide deck','Written quote','Turn your notes and figures into editable PowerPoint slides. We’ll confirm the outline, slide count and delivery date before payment.', 'What decision should the slides support? Include the audience, slide count, starting materials, template requirements and deadline.'],
    variance: ['other','Budget vs. actuals','Written quote','Compare budgeted and actual spending by category for the same period. We’ll confirm how to match categories and flag missing entries.', 'Which differences matter most? Include the period, currency, row counts, categories to match and deadline.'],
    mix: ['other','Sales mix analysis','Written quote','See which products account for the most units and revenue. We’ll confirm how to treat returns and discounts before comparing periods.', 'Which products and periods should we compare? Include the row count, currency, available columns and deadline.'],
    scenario: ['other','Break-even analysis','Written quote','Get an editable Excel model showing how many sales cover costs at different prices. This model doesn’t predict demand.', 'Which scenarios should we compare? Describe the price, fixed costs, cost per unit, period, currency and deadline. Fictional figures are fine.'],
    competitors: ['other','Competitor comparison','Written quote','Compare rival stores using dated public sources. We’ll confirm which products, prices or policies can be compared before payment.', 'Which stores and products should we compare? Include the market, number of items, public links if available and deadline.'],
    jobs: ['other','Job postings spreadsheet','Written quote','Compare hiring by role or location in a spreadsheet with links to employer listings. We’ll confirm which sources we can use, coverage and timing before you pay.', 'Which roles, locations and dates matter? Include how you’ll use the spreadsheet and any deadline. Leave out personal details.'],
    reporting: ['other','Monthly Excel reporting','Written quote','Get a reusable Excel report showing what changed between two periods. Order one report at a time, with no subscription.', 'What should the report track? Include the periods, files, rows per month, Excel version, update frequency and first deadline.'],
    inventory: ['other','Inventory reorder report','Written quote','See which products meet your reorder thresholds and which rows need attention. You decide what to order. No automatic purchases.', 'What triggers a reorder? Describe your stock columns, product count, thresholds, exceptions, update frequency and deadline.'],
    excel: ['other','Excel automation feasibility','Written quote','Ask whether a repeated task can be simplified in Excel. This request covers feasibility only. A VBA macro would need to be tested in your required Excel version before we could offer it.', 'Which steps do you repeat? Include your platform and Excel version, macro restrictions, file and row counts, desired output and deadline.'],
    invoices: ['other','Invoice reconciliation','Written quote','Compare two lists by invoice number and amount. Get a workbook with the differences, duplicate IDs and missing entries. No payments or changes to your records.', 'What should match? Include the row count for each file, any rules for split entries and your deadline.'],
    prices: ['other','Price list comparison','Written quote','Compare two similarly structured price lists by exact product code. See price changes, missing codes and rows that need attention. We’ll confirm the format and timing before payment.', 'How many rows are in each list? Include the product code column, currency, duplicate rules and deadline.'],
    permit: ['other','Permit-fee comparison','US$79 for up to 10 places','A comparison with sources and effective dates. We’ll confirm the scope before payment.', 'List the places, project types and any deadline.']
  };
  const requested = params.get('service');
  const topic = params.get('topic');
  if (Object.hasOwn(options, requested)) service.value = requested;
  const direct = Object.hasOwn(topics, topic) && requested === topics[topic][0];
  // Keep the main project types available to people who start from a blank brief.
  const choices = new Set(['analysis', 'strategy', 'process', 'scenario', 'deck', 'design', 'motion', 'customweb', 'excel']);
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
    message.value='I’d like an Excel dashboard like the planetarium example ('+month[1]+'), with monthly sales by product and changes from the previous month. ';
  }
  const fixed = ['dashboard','pricing','research','infographic'];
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
  const websiteTopics = new Set(['snapshot','sizing','pdfinventory','sizingdetails','pdfinventorydetails']);
  const messageRequired = key => key !== 'report' && !websiteTopics.has(key);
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
    get('budget-field').hidden = !['other', 'partner', 'pdf'].includes(key) && terms !== 'Written quote';
    get('brief-hint').hidden = key !== 'other';
    combo.querySelector('summary').textContent = mask ? 'Selected outputs (' + chosen.length + ')' : 'Explore ideas for your project';
    message.placeholder = hint;
    get('send-label').textContent = websiteTopics.has(key) && key.endsWith('details') ? 'Send order details' :
      websiteTopics.has(key) || ['report','preflight','partner','pdf'].includes(key) ? 'Send request' : 'Request a quote';
    message.required = messageRequired(key);
    get('message-label').textContent = key === 'other' ? 'What would you like to accomplish?' : message.required ? 'What do you need?' : 'Additional details (optional)';
    source.required = !message.required;
    get('optional').hidden = source.required;
    get('link-label').textContent = websiteTopics.has(key) ? 'Public website address' : key === 'report' ? 'Public PDF link' : 'Public link';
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

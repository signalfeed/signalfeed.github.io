(() => {
  const form = document.getElementById('project-request');
  const scope = document.getElementById('request-scope');
  const prompt = document.getElementById('request-prompt');
  const genericPrompt = prompt.textContent;
  const options = {
    dashboard: [
      '$75 · 5 calendar days',
      'Editable Excel dashboard and update guide. One clean table of up to 300 rows, one year, four products, four regions and one currency. No cleanup, macros or live connections.',
      'What should the dashboard answer? Include row, product and region counts and any deadline.'
    ],
    pricing: [
      '$95 · 5 calendar days',
      'An Excel model and two-page PDF compare revenue for one product at up to three discounts. This doesn’t predict demand or profit.',
      'Which price, sales volume, period and discounts should we compare? Include any deadline.'
    ],
    research: [
      '$125 · 7 calendar days',
      'Up to five published figures in Excel and a two-page PDF with one chart. Source availability must be confirmed. No interviews, paid databases or original forecasts.',
      'What’s the question, market, region and time period? Include any deadline.'
    ],
    infographic: [
      '$65 · 4 calendar days',
      'One editable PowerPoint page, a high-resolution PNG and a PDF. One clean table with up to 50 values in the same unit. No research, cleanup or custom illustration.',
      'Who will see the graphic and what should they remember? Include any deadline.'
    ],
    pdf: [
      'PDF accessibility · Written quote',
      'A pre-flight check for one PDF is $49. Rebuilds are quoted separately for text-based documents. Scans are excluded from rebuilds. Forms are eligible for checks only.',
      'Which pages need work and by when? Include the paper size, who handles final testing and approval, and a public PDF link below if available.'
    ],
    other: [
      'Custom project · Written quote',
      'We’ll let you know by email whether the project fits and what it would cost.',
      'What would you like to receive, who will use it and when do you need it?'
    ]
  };

  const descriptions = {
    "dashboard": "Desk lamps account for 52.1% of revenue in this fictional 96-transaction sample.",
    "pricing": "At $44.10 instead of $49, this fictional store needs 148 lamp sales instead of 133.",
    "research": "Five Berkeley Lab scenarios for US data center electricity use in 2030 span 578 to 782 TWh.",
    "infographic": "This fictional example shows lamp revenue rising from 33% of sales in May to 74% in June."
};
  descriptions.mix = 'In this fictional store, desk lamps account for 52.1% of revenue and 24.8% of units sold.';
  const samples = ['dashboard', 'pricing', 'mix', 'infographic', 'research'];
  const example = document.getElementById('request-example');
  let slide = 0;
  function renderSlide(step) {
    slide = (slide + step + samples.length) % samples.length;
    const key = samples[slide];
    example.querySelector('img').src = 'assets/studio/' + key + '.png';
    example.querySelector('p').textContent = descriptions[key];
    document.getElementById('sample-position').textContent = (slide + 1) + ' / ' + samples.length;
  }
  document.getElementById('sample-back').addEventListener('click', () => renderSlide(-1));
  document.getElementById('sample-next').addEventListener('click', () => renderSlide(1));
  function updateExample() {
    const key = form.elements.service.value;
    example.hidden = !Object.hasOwn(descriptions, key);
    if (example.hidden || !example.open) return;
    slide = samples.indexOf(key);
    renderSlide(0);
  }
  example.addEventListener('toggle', updateExample);
  function showScope() {
    const selection = form.elements.service.value;
    updateExample();
    scope.replaceChildren();
    prompt.textContent = genericPrompt;
    if (!Object.hasOwn(options, selection)) return;
    const [terms, description, hint] = options[selection];
    const title = document.createElement('strong');
    title.textContent = terms;
    scope.append(title, description);
    if (selection !== 'pdf' && selection !== 'other') {
      const timing = document.createElement('p');
      timing.textContent = 'Timing starts once payment and agreed inputs are in. One layout or label revision is included.';
      scope.append(timing);
    }
    prompt.textContent = hint;
  }

  const requested = new URLSearchParams(location.search).get('service');
  if (!form.elements.service.value && Object.hasOwn(options, requested)) {
    form.elements.service.value = requested;
  }
  form.addEventListener('change', event => {
    if (event.target.name === 'service') showScope();
  });
  window.addEventListener('pageshow', showScope);
  showScope();
})();

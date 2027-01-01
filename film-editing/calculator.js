(() => {
  const panel = document.getElementById('long-form');
  if (!panel || !window.sfVideoEstimate) return;
  const hours = panel.querySelector('#hours');
  const minutes = panel.querySelector('#minutes');
  const price = panel.querySelector('#estimate');
  const detail = panel.querySelector('#allowance');
  const target = panel.querySelector('#run-time');
  const link = panel.querySelector('#ask-video');
  const raw = link.getAttribute('href');
  // Without JavaScript these stay direct links to the request form.
  const choices = Array.from(panel.querySelectorAll('a[data-length]'), anchor => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.length = anchor.dataset.length;
    button.append(...anchor.childNodes);
    anchor.replaceWith(button);
    return button;
  });
  function update() {
    const h = hours.value.trim(), m = minutes.value.trim();
    const whole = /^\d*$/;
    const total = 60 * Number(h) + Number(m);
    const estimate = whole.test(h) && whole.test(m) && window.sfVideoEstimate(total);
    for (const choice of choices) {
      choice.setAttribute('aria-pressed', String(!!estimate && +choice.dataset.length === total));
    }
    if (!estimate) {
      price.textContent = '—';
      target.textContent = 'Estimated price';
      detail.textContent = 'Enter a duration of at least one minute using whole numbers.';
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      return;
    }
    price.textContent = estimate.amount;
    target.textContent = estimate.runtime + ' finished';
    detail.textContent = 'Includes up to ' + estimate.footage + ' of source footage and one round of revisions.';
    link.removeAttribute('aria-disabled');
    link.href = raw + '&edit=video&minutes=' + total;
  }
  for (const button of choices) {
    button.addEventListener('click', () => {
      hours.value = Math.floor(button.dataset.length / 60);
      minutes.value = button.dataset.length % 60;
      update();
    });
  }
  for (const field of [hours, minutes]) field.addEventListener('input', update);
  window.addEventListener('pageshow', update);
  update();
  panel.querySelector('.duration-controls').hidden = false;
})();

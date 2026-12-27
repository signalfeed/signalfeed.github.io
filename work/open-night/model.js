(() => {
  const byId = id => document.getElementById(id);
  const input = byId('cleaning');
  // The nightly fee is 15%. Both choices also cost €9 for supplies and utilities.
  const newBeforeCleaning = 11000 - 1650 - 900;
  const extension = 7000 - 1050 - 900;
  const money = cents => '€' + (cents / 100).toFixed(2);
  function update() {
    const cost = input.valueAsNumber;
    const net = newBeforeCleaning - cost * 100;
    const more = Math.abs(extension - net) / 100;
    const preferred = net > extension ? 'a new booking' : 'extending the stay';
    const setup = cost ? 'With €' + cost + ' in extra cleaning, ' : 'With no extra cleaning cost, ';
    byId('clean-value').textContent = '€' + cost;
    input.setAttribute('aria-valuetext', cost + (cost === 1 ? ' euro' : ' euros'));
    byId('new-stay').textContent = money(net);
    byId('new-bar').style.width = 100 * net / newBeforeCleaning + '%';
    byId('new-math').textContent = 'The new booking brings in €110 less €16.50 in fees, €9 in supplies and utilities, and €' + cost + ' for cleaning.';
    byId('stay-result').textContent = net === extension
      ? 'At €34 for cleaning, both options leave €50.50.'
      : setup + preferred + ' leaves €' + more + ' more.';
  }
  input.addEventListener('input', update);
  for (const button of document.querySelectorAll('.night-presets button')) {
    button.addEventListener('click', () => {
      input.value = button.dataset.clean;
      update();
    });
  }
  update();
  byId('clean-control').hidden = false;
})();

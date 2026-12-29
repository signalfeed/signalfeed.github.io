(() => {
  const byId = key => document.getElementById('gap-' + key);
  const minutes = byId('overtime');
  const total = Number(minutes.max);
  const shifts = 30, rate = 48, cost = 600 + shifts * 60;
  const breakEven = cost * 60 / (shifts * rate);
  const money = dollars => 'S$' + dollars.toLocaleString('en-US');
  const duration = n => n + (n === 1 ? ' minute' : ' minutes');

  function render() {
    const n = Number(minutes.value);
    const saved = n * shifts * rate / 60;
    const net = saved - cost;
    minutes.setAttribute('aria-valuetext', duration(n));
    byId('value').textContent = byId('paid').textContent = n + ' min';
    byId('free').textContent = (total - n) + ' min';
    byId('bar').style.width = (n / total * 100) + '%';
    byId('saved').textContent = money(saved);
    byId('net').textContent = net === 0 ? 'Break-even' :
      money(Math.abs(net)) + (net < 0 ? ' short' : ' ahead');
    byId('why').textContent = net < 0
      ? 'Cut another ' + duration(breakEven - n) + ' of overtime per shift to break even.'
      : net === 0
        ? 'The overtime savings cover the full cost of the trial.'
        : 'Overtime savings exceed the cost of the trial by ' + Math.round(net / cost * 100) + '%.';
  }

  minutes.addEventListener('input', render);
  for (const button of byId('controls').querySelectorAll('button')) {
    button.addEventListener('click', () => {
      minutes.value = button.dataset.minutes;
      render();
    });
  }
  render();
  byId('controls').hidden = false;
})();

(() => {
  const byId = id => document.getElementById(id);
  const range = byId('hours');
  const rate = pennies => '£' + (pennies / 100).toLocaleString('en-GB', {
    minimumFractionDigits: pennies % 100 ? 2 : 0
  });
  function draw() {
    const hours = range.valueAsNumber;
    const whole = byId('full').checked;
    const length = hours === 1 ? '1 hour' : hours + ' hours';
    byId('hour-less').disabled = hours <= Number(range.min);
    byId('hour-more').disabled = hours >= Number(range.max);
    byId('hour-number').textContent = hours;
    range.setAttribute('aria-valuetext', length);
    function row(id, day, price) {
      const days = Math.ceil(hours / day);
      const hourly = price / day;
      const cost = whole ? days * price : hours * hourly;
      byId('units-' + id).textContent = whole
        ? days + (days === 1 ? ' day × ' : ' days × ') + rate(price)
        : length + ' × ' + rate(hourly);
      byId('cost-' + id).textContent = rate(cost);
      return cost;
    }
    const a = row('a', 7.5, 108000);
    const b = row('b', 8, 115000);
    const comparison = a === b ? 'both rates cost the same.'
      : 'the ' + (a < b ? '£1,080' : '£1,150') + ' rate saves ' + rate(Math.abs(a - b)) + '.';
    byId('day-result').textContent = 'For ' + length + ' billed ' +
      (whole ? 'in whole days' : 'by the hour') + ', ' + comparison;
  }
  range.addEventListener('input', draw);
  for (const id of ['full','partial']) byId(id).addEventListener('change', draw);
  for (const [id, delta] of [['hour-less',-1],['hour-more',1]]) {
    byId(id).addEventListener('click', () => {
      range.valueAsNumber += delta;
      draw();
    });
  }
  draw();
  byId('day-control').hidden = false;
})();

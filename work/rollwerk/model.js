(() => {
  'use strict';
  const root = document.querySelector('.rw');
  const de = document.documentElement.lang === 'de';
  const rows = Array.from(root.querySelectorAll('.rw-row'));
  const buttons = Array.from(root.querySelectorAll('button[data-min]'));
  function show(button) {
    const minutes = Number(button.dataset.min);
    const eta = '08:' + minutes;
    const shortages = [];
    const exact = [];
    for (const row of rows) {
      const {code, stock, rate} = row.dataset;
      const balance = Number(stock) - minutes * Number(rate);
      row.dataset.state = balance < 0 ? 'short' : balance ? 'ok' : 'exact';
      const words = de ? ['fehlen', 'übrig'] : ['short', 'left'];
      row.querySelector('.rw-left').textContent = balance
        ? Math.abs(balance) + ' m ' + words[balance < 0 ? 0 : 1]
        : de ? 'Kein Puffer' : 'No buffer';
      if (balance < 0) shortages.push({code, gap: -balance});
      if (!balance) exact.push(code);
    }
    let result;
    if (!shortages.length) {
      result = de ? 'Bis ' + eta + ' Uhr reicht der Draht an allen Linien.'
                  : 'All three lines can run until ' + eta + '.';
    } else {
      const list = shortages.map(({code, gap}) =>
        de ? 'an Linie ' + code + ' ' + gap + ' m' : 'line ' + code + ' will be ' + gap + ' m short');
      result = de ? 'Bis ' + eta + ' Uhr fehlen ' + list.join(' und ') + '.'
                  : 'By ' + eta + ', ' + list.join(' and ') + '.';
    }
    for (const code of exact) {
      result += de ? ' Linie ' + code + ' hat keinen Puffer.' : ' Line ' + code + ' has no buffer.';
    }
    root.style.setProperty('--eta', minutes / 60 * 100 + '%');
    root.querySelector('#rw-eta').textContent = eta;
    root.querySelector('#rw-result').textContent = result;
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  }
  buttons.forEach(button => button.addEventListener('click', () => show(button)));
  root.querySelector('#rw-picker').hidden = false;
})();

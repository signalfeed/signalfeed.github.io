(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const rows = Array.from(document.querySelectorAll('tbody tr'));
  const sizes = rows.map(row => ({
    ordered: Number(row.cells[1].textContent),
    packed: Number(row.cells[2].textContent)
  }));
  const short = sizes[0].ordered - sizes[0].packed;
  const question = el('question'), choices = el('options'), result = el('response');
  const restart = el('restart'), next = el('next');
  let stage = window.lessonProgress.start();
  let solved = false;
  function explain(message, error = false) {
    result.className = error ? 'retry' : '';
    result.textContent = message;
  }
  function ask(text, guidance) {
    question.textContent = text;
    el('hint').textContent = guidance;
  }
  function choose(label, correct, why, wide = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice' + (wide ? ' wide' : '');
    button.textContent = label;
    button.addEventListener('click', () => {
      if (solved) return;
      choices.querySelectorAll('.retry').forEach(b => b.classList.remove('retry'));
      if (!correct) {
        button.classList.add('retry');
        explain(why, true);
        return;
      }
      if (stage === 2) { advance(); return; }
      button.classList.add('correct');
      succeed(why);
    });
    choices.append(button);
  }
  function succeed(message) {
    solved = true;
    explain(message);
    next.textContent = stage === 0 ? 'Find the difference →' : 'Choose the fix →';
    next.hidden = false;
    next.focus();
    for (const item of choices.querySelectorAll('button, input')) {
      item.disabled = true;
      if (!item.classList.contains('correct')) item.classList.add('off');
    }
  }
  function count() {
    const wrap = document.createElement('div'), box = document.createElement('input');
    wrap.className = 'quantity';
    box.type = 'text';
    box.maxLength = 5;
    box.inputMode = 'numeric';
    box.autocomplete = 'off';
    box.id = 'quantity';
    box.setAttribute('aria-label', 'Missing pairs of small gloves');
    box.setAttribute('aria-describedby', 'hint response');
    const submit = document.createElement('button');
    submit.type = 'button';
    submit.textContent = 'Check answer';
    function check() {
      if (solved) return;
      const answer = box.value.trim();
      if (!/^\d{1,3}$/.test(answer) || Number(answer) > 240) {
        box.setAttribute('aria-invalid', 'true');
        explain('Enter a whole number from 0 to 240.', true);
        box.focus();
        return;
      }
      if (Number(answer) !== short) {
        box.setAttribute('aria-invalid', 'true');
        explain('Try subtracting the 48 packed pairs from the 60 ordered.', true);
        box.focus();
        box.select();
        return;
      }
      box.removeAttribute('aria-invalid');
      succeed('Yes. 60 minus 48 leaves 12 pairs to replace. The large box has 12 extra.');
    }
    box.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); check(); }
    });
    box.addEventListener('input', () => { box.removeAttribute('aria-invalid'); explain(''); });
    submit.addEventListener('click', check);
    wrap.append(box, submit);
    choices.append(wrap);
  }
  function render(focus) {
    solved = false;
    choices.replaceChildren();
    next.hidden = true;
    explain('');
    const done = stage === 3;
    restart.hidden = stage === 0 || done;
    el('stage').textContent = done ? 'Complete' : 'Step ' + (stage+1) + ' of 3';
    document.querySelectorAll('.ticks i').forEach((tick,i) => tick.classList.toggle('on', i <= stage));
    el('listTitle').textContent = done ? 'Corrected packing list' : 'Packing list';
    rows.forEach((row,i) => {
      const cell = row.cells[2], s = sizes[i];
      cell.textContent = String(s.packed);
      if (done && s.packed !== s.ordered) {
        const old = document.createElement('s'), corrected = document.createElement('strong');
        old.setAttribute('aria-hidden','true');
        old.textContent = String(s.packed);
        corrected.textContent = String(s.ordered);
        cell.replaceChildren(old,corrected);
      }
    });
    if (stage === 0) {
      ask('Which size is short?', 'Compare the packed pairs with the order.');
      choose('Small', true, 'That’s right. Only 48 of the 60 small pairs are packed.');
      choose('Medium', false, 'The medium box has all 100 pairs. Look for a row where the packed count is lower.');
      choose('Large', false, 'There are 92 large pairs and only 80 ordered. Which box has too few?');
    } else if (stage === 1) {
      ask('How many small pairs are missing?', 'The shop ordered 60 small pairs. The box holds 48.');
      count();
    } else if (stage === 2) {
      ask('How would you fix the order?', 'Keep the total at 240 pairs and match each size.');
      choose('Add 12 small pairs.', false, 'That brings the total to 252. Which pairs can you remove?', true);
      choose('Swap 12 large pairs for 12 small pairs.', true, '', true);
      choose('Remove 12 large pairs.', false, 'That leaves 228 pairs. The order still needs 12 small pairs.', true);
    } else {
      ask('All 240 pairs match.', 'You replaced 12 large pairs with 12 small pairs. Now all three sizes match the order.');
      explain('Ready to ship. Check each size as well as the total.');
      next.textContent = 'Try again ↺';
      next.hidden = false;
    }
    if (focus) question.focus();
  }
  function advance() {
    stage = stage === 3 ? 0 : stage + 1;
    window.lessonProgress.save(stage);
    render(true);
  }
  restart.addEventListener('click', () => {
    stage = 0;
    window.lessonProgress.save(stage);
    render(true);
  });
  next.addEventListener('click', advance);
  render(false);
})();

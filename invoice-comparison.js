// The page reads no customer files. Amounts are integer cents from the fictional Lists sheet.
(() => {
  'use strict';
  const fixedMatches = 20;
  const unchangedCents = 1440078;
  const examples = [
    {
      label: 'Amounts',
      apply: 'Try the supplier amounts',
      left: [['OR-142',182575],['OR-143',84000]],
      right: [['OR-142',147575],['OR-143',119000]],
      notes: [
        'OR-142 is $350 short in the ledger. OR-143 is $350 over. The differences cancel out.',
        'Using the supplier amounts clears both differences. The ledger total stays exactly the same.'
      ]
    },
    {
      label: 'Missing IDs',
      apply: 'Try matching 45 to 0045',
      left: [['0045',28500]],
      right: [['45',28500]],
      notes: [
        'Both entries are $285. The ledger has 45 where the supplier has 0045. They could be different invoices.',
        'If the original invoice confirms the leading zeros, one match replaces two missing IDs.'
      ]
    },
    {
      label: 'Duplicates',
      apply: 'Try combining split entries',
      left: [['OR-145',36000],['OR-146',9000],['OR-146',15000]],
      right: [['OR-145',18000],['OR-145',18000],['OR-146',24000]],
      combined: [['OR-145',36000],['OR-146',24000]],
      notes: [
        'One ID repeats in each list. The amounts add up, but only the original invoices can confirm a split.',
        'If both splits are valid, combining each pair makes the IDs and amounts agree. Neither total changes.'
      ]
    }
  ];
  const use = new Set();
  const byId = id => document.getElementById(id);
  const group = byId('groups');
  const tabs = Array.from(group.querySelectorAll('button'));
  const viz = byId('viz');
  const bands = byId('bands');
  const change = byId('change');
  const reset = byId('restart');
  const format = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  let index = 0;
  function compare() {
    const lines = new Map();
    let supplier = unchangedCents, ledger = unchangedCents;
    const groups = examples.map((sample, i) => {
      const left = use.has(i) && sample.combined ? sample.combined : sample.left;
      const right = use.has(i) ? left : sample.right;
      for (const [side, rows] of [left,right].entries()) {
        for (const [id, cents] of rows) {
          if (!lines.has(id)) lines.set(id, [[],[]]);
          lines.get(id)[side].push(cents);
          if (side === 0) supplier += cents;
          else ledger += cents;
        }
      }
      return [left, right];
    });
    let matches = fixedMatches, issues = 0;
    for (const [a,b] of lines.values()) {
      if (a.length === 1 && b.length === 1 && a[0] === b[0]) matches++;
      else issues++;
    }
    return {groups, matches, issues, supplier, ledger};
  }
  function rows(parent, values) {
    parent.replaceChildren();
    for (const [id, value] of values) {
      const row = document.createElement('p');
      const key = document.createElement('span');
      const number = document.createElement('strong');
      if (id === 'OR-143' || id === 'OR-146' || id === '45') row.className = 'cool';
      key.textContent = id;
      number.textContent = format.format(value/100);
      row.append(key, ' ', number);
      parent.append(row);
    }
  }
  const ns = 'http://www.w3.org/2000/svg';
  function path(d, fill, stroke, width) {
    const p = document.createElementNS(ns,'path');
    p.setAttribute('d',d);
    p.setAttribute('fill',fill);
    if (stroke) {
      p.setAttribute('stroke',stroke);
      p.setAttribute('stroke-width',width);
    }
    bands.append(p);
    return p;
  }
  // Equal thickness represents equal amounts within one view. The orange band
  // connects the offsetting differences. It does not establish money movement.
  function ribbon(l, r, h, color) {
    const end = a => a+h;
    const curve = 'M0 '+l+' C130 '+l+' 150 '+r+' 280 '+r+
      ' V'+end(r)+' C150 '+end(r)+' 130 '+end(l)+' 0 '+end(l)+'Z';
    path(curve, 'url(#'+color+')');
    for (let j=4;j<h-1;j+=4) {
      path('M0 '+(l+j)+' C130 '+(l+j)+' 150 '+(r+j)+' 280 '+(r+j),'none','#07192544',.9);
    }
    path('M0 '+l+'v'+h+' M280 '+r+'v'+h,'none','#f5ffffa8',4);
  }
  function draw(left, right, applied) {
    bands.replaceChildren();
    if (index === 0) {
      const scale = 100 / (left[0][1]+left[1][1]);
      const top = right[0][1]*scale, bottom = left[1][1]*scale;
      ribbon(7,7,top,'aqua');
      ribbon(141-bottom,141-bottom,bottom,'sky');
      if (!applied) ribbon(9+top,139-bottom-(left[0][1]-right[0][1])*scale,(left[0][1]-right[0][1])*scale,'delta');
    } else if (index === 1) {
      if (applied) ribbon(48,48,52,'aqua');
      else {
        path('M0 48 H84 L110 74 L84 100 H0Z','url(#aqua)');
        path('M280 48 H196 L170 74 L196 100 H280Z','url(#sky)');
        path('M140 48V100','none','#ffbd79',3).setAttribute('stroke-dasharray','4 5');
      }
    } else if (applied) {
      ribbon(7,7,60,'aqua');
      ribbon(101,101,40,'sky');
    } else {
      ribbon(8,5,30,'aqua');
      ribbon(38,53,30,'aqua');
      ribbon(78,95,15,'sky');
      ribbon(126,110,25,'sky');
    }
    viz.querySelector('svg').setAttribute('aria-hidden','true');
  }
  function render(announce) {
    const {groups, matches, issues, supplier, ledger} = compare();
    const [left,right] = groups[index];
    const sample = examples[index];
    const applied = use.has(index);
    const totals = document.querySelectorAll('.two-books strong');
    totals[0].textContent = format.format(supplier/100);
    totals[1].textContent = format.format(ledger/100);
    const score = byId('score');
    score.children[0].textContent = matches + ' IDs match';
    score.children[1].textContent = issues ? issues+' to check' : 'All IDs match';
    score.classList.toggle('done', !issues);
    const meter = document.querySelector('.meter');
    meter.replaceChildren();
    for (let n=0; n<matches+issues; n++) {
      const mark = document.createElement('span');
      if (n>=matches) mark.className='check';
      meter.append(mark);
    }
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-pressed',String(i===index));
      tab.toggleAttribute('data-matched',use.has(i));
      tab.setAttribute('aria-label',examples[i].label+(use.has(i)?', matched':', two IDs to check'));
    });
    rows(byId('supplier-rows'),left);
    rows(byId('ledger-rows'),right);
    draw(left,right,applied);
    change.setAttribute('aria-pressed',String(applied));
    change.querySelector('span').textContent = sample.apply;
    byId('insight').textContent = sample.notes[Number(applied)];
    if (announce) {
      byId('announce').textContent = sample.label+'. '+byId('insight').textContent+' '+matches+' IDs match. '+issues+' to check.';
      if (viz.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        viz.getAnimations().forEach(a=>a.cancel());
        viz.animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
          {duration:320,easing:'cubic-bezier(.24,.75,.22,1)'});
      }
    }
  }
  tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{
    if (index === i) return;
    index=i;
    render(true);
  }));
  change.addEventListener('click',()=>{
    if (use.has(index)) use.delete(index);
    else use.add(index);
    render(true);
  });
  reset.addEventListener('click',()=>{
    use.clear();
    index=0;
    render(true);
  });
  render(false);
  group.hidden = false;
  reset.hidden = false;
  change.parentElement.hidden = false;
})();

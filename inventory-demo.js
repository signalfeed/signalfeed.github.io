(() => {
  'use strict';
  const stock = 84, pack = 12, cover = 7;
  function plan(daily, lead) {
    const before = stock - daily * lead;
    const cases = Math.max(0, Math.ceil((daily * cover - before) / pack));
    const units = cases * pack;
    return { before, cases, units, after: before + units,
      final: before + units - daily * cover, firstShort: Math.floor(stock / daily) + 1 };
  }
  // End-of-day balances. Separate bars show the instant before and after receipt.
  function chart(daily, lead, result) {
    const levels = Array.from({length: lead+1}, (_, i) => stock - daily*i);
    for (let i=0; i<=cover; i++) levels.push(result.after - daily*i);
    const low = Math.min(0, result.before), high = Math.max(...levels);
    const y = n => 6 + (high - n) * 98 / (high - low);
    const zero = y(0), step = 360 / levels.length;
    const bars = levels.map((n,i) => {
      const hue = n<0 ? '#ffab84' : i<=lead ? '#65e8ce' : '#dcff68';
      const height = Math.max(1, Math.abs(zero-y(n)));
      return `<rect x="${(i+.14)*step}" y="${Math.min(zero,y(n))}" width="${step*.72}" height="${height}" rx="${Math.min(2.3,height/2)}" fill="${hue}"/>`;
    });
    const receipt = (lead+1)*step;
    return `<path d="M0 30H360M0 55H360M0 80H360" stroke="#ffffff21"/>
      <path d="M0 ${zero}H360" stroke="#bcddd9"/>
      ${bars.join('')}
      <path d="M${receipt} 0V110" stroke="#e1f7f7" stroke-dasharray="3 3"/>`;
  }

  window.sfInventoryDemo = function(root) {
    root.innerHTML = `<div class="sf-stock" role="group" aria-label="Fictional reorder planner">
      <div class="stock-inner">
        <div class="stock-summary">
          <div class="stock-kicker">Inventory reorder · Fictional</div>
          <div class="stock-sku">
            <svg width="54" height="64" viewBox="0 0 54 64" aria-hidden="true">
              <circle cx="26" cy="33" r="25" fill="#164e50"/>
              <path d="M3 44 19 17 31 36 42 22 51 44" fill="#319283"/>
              <g transform="rotate(15 27 32)">
                <path fill="#e9eee6" d="M20 5Q20 3 23 3H31Q34 3 34 5V13H20Z"/>
                <path fill="#afcb59" d="M19 13H35V17L40 22V55Q40 60 35 60H19Q14 60 14 55V22L19 17Z"/>
                <path fill="#e3ff79" d="M20 13H31V17L35 22V55Q35 58 32 58H19Q15 58 15 55V22L20 17Z"/>
                <path d="M17 42 24 29 30 39 33 34 38 42Z" fill="#0a3c3c"/>
                <path d="M19 11H35M14 23H40" stroke="#123738" stroke-width="2"/>
              </g>
            </svg>
            <div><b>Alpine insulated bottle</b><div>84 in stock · 12 per case</div></div>
          </div>
          <div class="stock-controls">
            <label>Daily demand <b data-stock-rate></b>
              <input type="range" aria-label="Bottles per day" min="4" max="20" value="10" step="1" data-stock-demand>
            </label>
            <label>Delivery lead time <b data-stock-days></b>
              <input type="range" aria-label="Delivery lead time in days" min="1" max="12" value="6" step="1" data-stock-lead>
            </label>
          </div>
        </div>
        <div class="stock-results">
          <div class="stock-answer" role="status" aria-atomic="true"></div>
          <div class="stock-axis">Projected units by day</div>
          <svg class="stock-chart" viewBox="0 0 360 110" preserveAspectRatio="none" aria-hidden="true"></svg>
          <div class="stock-key"><span>Before delivery</span><span>After delivery</span><span data-stock-gap hidden>Backorders</span></div>
          <div class="stock-balance"></div>
        </div>
      </div>
      <div class="stock-note">Assume steady demand and no other deliveries. Cover backorders plus seven days after arrival, rounding up to full cases. No order is placed.</div>
    </div>`;
    const get = selector => root.querySelector(selector);
    const demand = get('[data-stock-demand]'), leadTime = get('[data-stock-lead]');
    function update() {
      const daily = Number(demand.value), lead = Number(leadTime.value);
      const result = plan(daily,lead);
      get('[data-stock-rate]').textContent = daily + ' / day';
      get('[data-stock-days]').textContent = lead + (lead===1 ? ' day' : ' days');
      get('[data-stock-gap]').hidden = result.before >= 0;
      const signal = result.units === 0 ? 'No order needed to cover this period.' : result.before < 0
        ? `Short by ${-result.before} before delivery. Bring delivery forward to the start of day ${result.firstShort}.`
        : result.before === 0 ? 'Stock reaches zero just as the delivery is due.'
        : `${result.before} left after ${lead} ${lead===1?'day':'days'} of sales.`;
      get('.stock-answer').innerHTML = `<div class="stock-kicker">Suggested reorder</div>
        <div class="stock-units"><strong>${result.units}</strong> units · ${result.cases} ${result.cases===1?'case':'cases'}</div>
        <div class="stock-signal${result.before<0?' short':''}">${signal}</div>`;
      get('.stock-chart').innerHTML = chart(daily,lead,result);
      get('.stock-balance').textContent = result.units
        ? `${result.after} after delivery · ${result.final} left a week later`
        : `${result.before} after the lead time · ${result.final} left a week later`;
    }
    demand.addEventListener('input',update);
    leadTime.addEventListener('input',update);
    update();
  };
})();

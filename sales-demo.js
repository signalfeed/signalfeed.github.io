(() => {
  'use strict';
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const regions = ['East', 'West', 'North', 'South'];
  const products = ['Moon globe', 'Star atlas', 'Sky map', 'Orbit print'];
  const prices = [4900, 1250, 900, 2450]; // AUD cents
  // Sales!A5:E100 in workbook order, grouped by month. Product index, region index, units.
  const sales = [
    [[1,0,4], [2,1,4], [3,2,7], [0,3,5], [1,1,4], [2,2,1], [3,3,2], [0,0,2]],
    [[2,2,3], [3,3,11], [0,0,1], [1,1,4], [2,3,6], [3,0,8], [0,1,6], [1,2,3]],
    [[3,0,7], [0,1,9], [1,2,10], [2,3,10], [3,1,11], [0,2,3], [1,3,2], [2,0,2]],
    [[0,2,8], [1,3,7], [2,0,10], [3,1,3], [0,3,4], [1,0,6], [2,1,2], [3,2,3]],
    [[1,0,8], [2,1,8], [3,2,5], [0,3,5], [1,1,4], [2,2,6], [3,3,8], [0,0,1]],
    [[2,2,11], [3,3,1], [0,0,9], [1,1,1], [2,3,6], [3,0,1], [0,1,5], [1,2,2]],
    [[3,0,1], [0,1,1], [1,2,8], [2,3,10], [3,1,1], [0,2,7], [1,3,4], [2,0,10]],
    [[0,2,4], [1,3,11], [2,0,11], [3,1,11], [0,3,8], [1,0,8], [2,1,2], [3,2,2]],
    [[1,0,1], [2,1,1], [3,2,8], [0,3,4], [1,1,11], [2,2,3], [3,3,1], [0,0,8]],
    [[2,2,4], [3,3,1], [0,0,1], [1,1,10], [2,3,1], [3,0,6], [0,1,9], [1,2,4]],
    [[3,0,3], [0,1,11], [1,2,1], [2,3,9], [3,1,5], [0,2,5], [1,3,11], [2,0,10]],
    [[0,2,7], [1,3,9], [2,0,8], [3,1,10], [0,3,10], [1,0,8], [2,1,4], [3,2,4]],
  ];
  const money = cents => '$' + (cents / 100).toLocaleString('en-AU', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  function filter(name, options) {
    return `<label>${name}<select>
      <option value="">All ${name.toLowerCase()}s</option>
      ${options.map(item => `<option>${item}</option>`).join('')}
    </select></label>`;
  }

  window.sfShopData = {months, regions, products, prices, sales};
  window.sfSalesDemo = function (root) {
    root.innerHTML = `<div class="sf-sales">
      <div class="sf-sales-head">
        <div class="sf-sales-name">
          <svg aria-hidden="true" width="33" height="33" viewBox="0 0 33 33" fill="currentColor">
            <rect y="18" width="8" height="15" rx="1"/><rect x="12" y="9" width="8" height="24" rx="1"/><rect x="24" width="8" height="33" rx="1"/>
          </svg>
          <div><strong>Planetarium store sales</strong><span>Fictional 2026 data in Australian dollars</span></div>
        </div>
        <div class="sf-sales-filters">${filter('Month', months)}${filter('Region', regions)}</div>
      </div>
      <div class="sf-sales-stats" role="status" aria-atomic="true"></div>
      <div class="sf-sales-body">
        <div class="sf-sales-chart">
          <div class="sf-sales-title"><strong>Monthly revenue</strong><span></span></div>
          <div class="sf-sales-plot" role="group" aria-label="Full-year revenue by month. Select a month to filter, or select it again to clear.">
            <div class="sf-sales-axis" aria-hidden="true"></div>
            <div class="sf-sales-bars">${months.map(m => `<button type="button"><i></i><span>${m}</span></button>`).join('')}</div>
          </div>
          <div class="sf-sales-hint">Select a bar to filter. Select it again to clear.</div>
        </div>
        <div class="sf-sales-products">
          <strong>Revenue by product</strong>
          <table aria-label="Product totals for the selected month and region">
            <thead><tr><th scope="col">Product</th><th scope="col">Units</th><th scope="col">Revenue</th><th scope="col">Share</th></tr></thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
      <div class="sf-sales-foot">
        <span></span>
        <a href="assets/studio/sales-example.xlsx?v=3" download>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 1v9m-4-4 4 4 4-4M2 10v4h12v-4"/></svg>
          Download full workbook (.xlsx)
        </a>
      </div>
    </div>`;
    const [month, region] = root.querySelectorAll('.sf-sales select');
    const bars = root.querySelectorAll('.sf-sales-bars button');
    const readout = root.querySelector('.sf-sales-title span');
    let monthly, highlight;
    function preview(i) {
      readout.textContent = months[i] + ' · ' + money(monthly[i]);
      bars.forEach((bar, index) => bar.classList.toggle('is-highlighted', i === index));
    }

    function update() {
      let rows = 0, total = 0, units = 0;
      const items = products.map(name => ({ name, units: 0, revenue: 0 }));
      // Retain the regional full year for comparison when a month is selected.
      monthly = sales.map((lines, i) => {
        let revenue = 0;
        for (const [p, r, n] of lines) {
          if (region.value && region.value !== regions[r]) continue;
          const amount = n * prices[p];
          revenue += amount;
          if (month.value && month.value !== months[i]) continue;
          rows++;
          total += amount;
          units += n;
          items[p].units += n;
          items[p].revenue += amount;
        }
        return revenue;
      });
      items.sort((a, b) => b.revenue - a.revenue);
      const share = item => (item.revenue / total * 100).toFixed(1);
      root.querySelector('.sf-sales-stats').innerHTML = `
        <div>Revenue<strong>${money(total)}</strong></div>
        <div>Units sold<strong>${units}</strong></div>
        <div>Top product by revenue<strong>${items[0].name} <span>${share(items[0])}%</span></strong></div>`;
      root.querySelector('.sf-sales-products tbody').innerHTML = items.map(item => `
        <tr><th scope="row">${item.name}</th><td>${item.units}</td><td>${money(item.revenue)}</td>
        <td><div><i aria-hidden="true"><b style="width:${share(item)}%"></b></i>${share(item)}%</div></td></tr>`).join('');
      const peak = Math.max(...monthly);
      const max = Math.ceil(peak / 40000) * 40000;
      root.querySelector('.sf-sales-axis').innerHTML = [4, 3, 2, 1, 0]
        .map(n => `<span>${(n * max / 400).toLocaleString('en-AU')}</span>`).join('');
      highlight = month.value ? months.indexOf(month.value) : monthly.indexOf(peak);
      bars.forEach((bar, i) => {
        bar.querySelector('i').style.height = monthly[i] / max * 100 + '%';
        bar.setAttribute('aria-label', months[i] + ', ' + money(monthly[i]));
        bar.setAttribute('aria-pressed', String(month.value === months[i]));
      });
      preview(highlight);
      root.querySelector('.sf-sales-foot span').textContent =
        `${rows} of 96 rows · ${month.value || 'Full year'} · ${region.value || 'All regions'}`;
    }
    month.addEventListener('change', update);
    region.addEventListener('change', update);
    bars.forEach((bar, i) => {
      bar.addEventListener('click', () => {
        month.value = month.value === months[i] ? '' : months[i];
        update();
      });
      for (const event of ['mouseenter', 'focus']) bar.addEventListener(event, () => preview(i));
      for (const event of ['mouseleave', 'blur']) bar.addEventListener(event, () => preview(highlight));
    });
    update();
  };
})();

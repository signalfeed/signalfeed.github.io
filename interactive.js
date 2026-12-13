/* Independent, local examples. No customer data, requests or storage. */
(() => {
  const usd = n => '$' + n.toLocaleString('en-US');
  const zones = [['Floor',1200,924,68],['Balcony',600,468,94],['Boxes',120,75,145],['Gallery',480,303,48]];
  const palette = ['#c7fa65','#68e6bf','#ffe08b','#8db6ff'];
  function evaluate(rows, target) {
    const valid = Number.isInteger(target) && target >= 1 && target <= 9999999 &&
      rows.length === 4 && rows.every(([sold,price],i) => Number.isInteger(sold) && sold >= 0 &&
        sold <= zones[i][1] && Number.isInteger(price) && price >= 1 && price <= 999);
    if (!valid) return null;
    const gross = rows.reduce((a,[count,p]) => a + count*p,0);
    const full = rows.reduce((a,[,p],i) => a + zones[i][1]*p,0);
    const tickets = rows.reduce((a,[n])=>a+n,0);
    const gap = Math.max(0,target-gross);
    const ways = rows.map(([count,p],i) => ({name:zones[i][0],needed:Math.ceil(gap/p),left:zones[i][1]-count}))
      .filter(o=>o.needed<=o.left).sort((a,b)=>a.needed-b.needed);
    const line = !gap ? (gross===target?'Right on target.':usd(gross-target)+' over target.') :
      target>full ? 'Even a sellout falls '+usd(target-full)+' short.' :
      ways.length ? 'Sell '+ways[0].needed+' more '+ways[0].name+' ticket'+(ways[0].needed===1?'':'s')+' to hit your target.' :
      'Combine sections to hit the target. No single section has enough seats left.';
    return {gross,full,tickets,gap,line};
  }
  function venue(rows) {
    // Each point corresponds to one ticket. Two SVG paths per section keep redraws light.
    const paths=zones.map(()=>['','']);
    function seat(i,n,x,y) {
      paths[i][+(n<rows[i][0])] += `M${x.toFixed(1)},${y.toFixed(1)}h.01`;
    }
    for(let n=0;n<1200;n++){
      const c=n%50,r=Math.floor(n/50);
      seat(0,n,95+c*4.85+Math.floor(c/10)*5.2,56+4.35*r+6*Math.cos((c-24.5)*.086)+Math.floor(r/8)*4);
    }
    // Separate the three tiers and leave clear aisles beside the boxes.
    function tier(i,count,across,top,step){
      for(let n=0;n<count;n++){
        const j=n%across, r=Math.floor(n/across);
        const block=across===100?10:12;
        const u=(j+Math.floor(j/block)*1.35)/(across-1+9*1.35)*2-1;
        seat(i,n,224+u*(i===1?187:209),top+step*r-37*u*u);
      }
    }
    tier(1,600,100,187,4.8); tier(3,480,120,228,5.5);
    for(let n=0;n<120;n++){
      const c=n%5, r=Math.floor(n%60/5);
      seat(2,n,n<60?54+c*5:394-c*5,57+4.8*r+Math.floor(r/4)*5);
    }
    return `<svg viewBox="0 0 448 256" role="img" aria-label="Ticket counts by section. Bright points are sold seats, dim points are available. Illustrative layout.">
      <defs><linearGradient id="showbeam" x2="0" y2="1"><stop stop-color="#9dfdd8" stop-opacity=".32"/><stop offset="1" stop-color="#9dfdd8" stop-opacity="0"/></linearGradient></defs>
      <path d="M148 23 H300 L335 88 H110Z" fill="url(#showbeam)"/>
      <rect x="148" y="9" width="152" height="19" rx="5" fill="#27433f" stroke="#91c6b0"/>
      <text x="224" y="22" font-family="sans-serif" font-size="10" letter-spacing="3" fill="#e1fff1" text-anchor="middle">STAGE</text>
      ${paths.map((pair,i)=>pair.map((d,on)=>d?`<path d="${d}" stroke="${on?palette[i]:'#3d585a'}" stroke-linecap="round" stroke-width="3.1" fill="none"/>`:'').join('')).join('')}
      </svg>`;
  }
  function tickets(root) {
    root.innerHTML=`<div class="sf-live">
      <div class="lv-title"><strong>North Pier Live</strong><span>Ticket planner · USD</span>
        <a download href="assets/studio/show-planner.xlsx">Download Excel ↓</a></div>
      <div class="lv-grid"><div class="lv-paper">
        <div class="lv-tools"><span>Change the blue cells</span><button type="button" data-reset>Reset</button></div>
        <table><caption>Ticket inventory by section</caption>
          <thead><tr><th>Section</th><th>Seats</th><th>Sold</th><th>Price $</th><th>Gross</th></tr></thead>
          <tbody>${zones.map(([name,cap,sold,price],i)=>`<tr><th scope="row"><i style="background:${palette[i]}"></i>${name}</th>
            <td>${cap.toLocaleString('en-US')}</td>${[sold,price].map((v,j)=>`<td><input aria-label="${name} ${j?'price in USD':'tickets sold'}" type="number" inputmode="numeric" min="${j?1:0}" max="${j?999:cap}" value="${v}" required></td>`).join('')}
            <td data-gross></td></tr>`).join('')}</tbody>
          <tfoot><tr><th scope="row">Total</th><td>2,400</td><td data-count></td><td></td><td data-total></td></tr></tfoot>
        </table>
        <div class="lv-target"><label>Gross target $ <input type="number" inputmode="numeric" value="150000" required min="1" max="9999999"></label>
          <div><span>Gap to target</span> <b data-gap></b></div></div>
        <p class="lv-result" role="status" data-result></p>
        <p class="lv-note">Use whole dollars. Prices apply to all tickets, including those sold. Gross excludes fees and costs.</p>
      </div><div class="lv-map">
        <div><strong data-rate></strong> sold <span data-left></span></div>
        <div data-venue></div>
        <div class="lv-legend"><span>● Sold</span><span>○ Available</span><span>1 dot per seat</span></div>
      </div></div></div>`;
    const q=s=>root.querySelector(s), inputs=[...root.querySelectorAll('input')];
    const initial=inputs.map(x=>x.value);
    function paint(){
      const vals=inputs.map(x=>x.value===''?NaN:Number(x.value));
      const rows=zones.map((z,i)=>vals.slice(i*2,i*2+2));
      const out=evaluate(rows,vals[8]);
      root.querySelectorAll('[data-gross]').forEach((el,i)=>el.textContent=out?usd(rows[i][0]*rows[i][1]):'—');
      q('[data-count]').textContent=out?out.tickets.toLocaleString('en-US'):'—';
      q('[data-total]').textContent=out?usd(out.gross):'—';
      q('[data-gap]').textContent=out?usd(out.gap):'—';
      q('[data-result]').textContent=out?out.line:'Check the highlighted cells. Use whole seats up to capacity, prices of $1–999 and a target of $1–9,999,999.';
      q('[data-venue]').innerHTML=out?venue(rows):'';
      q('[data-rate]').textContent=out?(100*out.tickets/2400).toFixed(1)+'%':'—';
      q('[data-left]').textContent=out?(2400-out.tickets).toLocaleString('en-US')+' seats left':'';
    }
    root.addEventListener('input',paint);
    q('[data-reset]').addEventListener('click',()=>{inputs.forEach((x,i)=>x.value=initial[i]);paint()});
    paint();
  }
  function poster(b) {
    const colors=b?['#baf7dc','#38a5a7','#126181','#203056','#142543']:['#ffdfac','#fb9972','#ef624f','#9c3d4c','#391e3b'];
    const ridge=(i)=>Array.from({length:165},(_,j)=>{
      const x=j*2, y=106+21*i+23*Math.sin(x*.024+i*4)+14*Math.cos(x*.039+4*i)+4*Math.sin(x*.18)+2*Math.sin(x*2.2);
      return (j?'L':'M')+x+' '+y.toFixed(1);
    }).join('');
    return `<svg aria-hidden="true" viewBox="0 0 328 218"><rect width="328" height="218" fill="${colors[0]}"/>
      <circle cx="${b?243:88}" cy="90" r="63" fill="${b?'#fff9db':'#ff5a27'}"/>
      ${[1,2,3,4].map(i=>`<path fill="${colors[i]}" d="${ridge(i-1)}L328 218H0Z"/>`).join('')}
      <g fill="${colors[4]}" font-family="Georgia,serif" font-size="34" letter-spacing="-1.1"><text x="${b?17:144}" y="45">${b?'Stay close':'Go where'}</text><text x="${b?17:144}" y="79" font-style="italic">${b?'to the wild.':'it’s quiet.'}</text></g>
      <text x="16" y="202" fill="#fff" font-family="sans-serif" font-size="10" letter-spacing="2.4">PINE RIDGE  /  CABINS</text>
      </svg>`;
  }
  const traffic=[[[20,1000],[180,3000]],[[90,3000],[70,1000]]];
  function compare(i,mode) {
    const group=traffic[i];
    const [bookings,visits]=mode===1||mode===2?group[mode-1]:group.reduce(([b,v],[n,d])=>[b+n,v+d],[0,0]);
    const rate=mode===3?group.reduce((r,[n,d])=>r+50*n/d,0):100*bookings/visits;
    return {rate,base:mode===3?'Modeled · equal device mix':bookings+' bookings / '+visits.toLocaleString('en-US')+' visits'};
  }
  function campaign(root) {
    root.innerHTML=`<div class="sf-campaign">
      <div class="cp-head"><strong>Which ad won?</strong><div class="cp-filter" role="group" aria-label="Compare bookings by device">
      ${['All visits','Mobile','Desktop','50/50 mix'].map((v,i)=>`<button type="button" data-device="${i}">${v}</button>`).join('')}</div></div>
      <div class="cp-body">${['A','B'].map((v,i)=>`<div class="cp-ad">${poster(i)}<div><b>Ad ${v}</b><strong data-rate></strong></div><p data-base></p><div class="cp-track"><i></i></div></div>`).join('')}
      <div class="cp-summary" aria-live="polite"><p>Booking rate</p><strong data-leader></strong><p data-why></p>
      <div class="cp-bars">${traffic.map(([mobile,desktop],i)=>`<div>Ad ${i?'B':'A'} · ${mobile[1]/40}% mobile<i><b style="width:${mobile[1]/40}%"></b></i></div>`).join('')}</div>
      <p>Observed traffic · 8,000 visits</p></div></div>
      <p class="cp-note">Device mix changes the comparison. These fictional results can’t establish that either ad caused more bookings.</p></div>`;
    const buttons=root.querySelectorAll('[data-device]');
    function choose(mode){
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===mode)));
      const results=traffic.map((_,i)=>compare(i,mode));
      root.querySelectorAll('.cp-ad').forEach((ad,i)=>{
        ad.querySelector('[data-rate]').textContent=results[i].rate.toFixed(1)+'%';
        ad.querySelector('[data-base]').textContent=results[i].base;
        ad.querySelector('i').style.width=(results[i].rate*12.5)+'%';
      });
      const [a,b]=results.map(r=>r.rate);
      root.querySelector('[data-leader]').textContent='Ad '+(a>b?'A':'B')+' leads by '+Math.abs(a-b)+' point';
      root.querySelector('[data-why]').textContent=[
        'Ad A had more desktop traffic. Compare mobile and desktop separately to see why the winner flips.',
        'Ad B booked 3 in 100 mobile visits. Ad A booked 2. Now check desktop.',
        'Ad B also leads on desktop. Ad A had three times as many desktop visits, lifting its combined rate.',
        'Give each ad equal parts mobile and desktop traffic at the observed rates. Ad B would lead 5% to 4%.'
      ][mode];
    }
    buttons.forEach((button,i)=>button.addEventListener('click',()=>choose(i)));
    choose(0);
  }
  window.sfInteractive={tickets,campaign,evaluate,compare,venue,poster};
})();

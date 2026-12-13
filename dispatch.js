/* One local scenario, shared with the full route example. */
(() => {
  const root = document.getElementById('dispatch');
  if (!root || !window.sfDeliveryPlan) return;
  const {routes,depot} = window.sfDeliveryPlan;
  const stops = routes.flatMap(route => route.deliveries).sort((a,b)=>a.minute-b.minute);
  const latest=stops.at(-1), deadline=9*60+30, room=deadline-latest.minute;
  const colors=['#caff50','#51efda','#90bdff'];
  const el = name => root.querySelector('[data-'+name+']');
  const slider=el('delay');
  const clock = t => Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  // The backdrop is fixed. A delay changes the markers, not the street layout.
  const line = 'M-15 135C54 133 58 255 152 251S246 219 344 168S504 106 514 195S472 349 618 415Q655 441 748 422';
  const geometry=routes.map(({path},i)=>`<path d="${path}" fill="none" stroke="${colors[i]}"/>`).join('');
  const map=el('map');
  map.innerHTML=`<svg viewBox="0 0 720 437" aria-hidden="true" focusable="false">
    <defs>
      <pattern id="streets" width="94" height="73" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)">
        <path d="M0 0H94V73H0ZM40 0V73M0 23H94M70 23V73M40 55H70" stroke="#24526a" fill="none" stroke-width="1.6"/>
        <path d="M4 4H32V16H4ZM44 4H82V17H44ZM45 27H65V44H53V50H45ZM75 27H90V66H75ZM5 28H35V45H17V68H5Z" fill="#18384b"/>
        <path d="M5 4H31M46 29V45M76 27H88M7 29H19" stroke="#2d5162" stroke-width="2"/>
        <path d="M12 8h5m54 6h5m-23 25h4M28 57h6" stroke="#498088" stroke-width="2"/>
      </pattern>
      <linearGradient id="canal"><stop stop-color="#086488"/><stop offset=".47" stop-color="#0b91b4"/><stop offset="1" stop-color="#074b71"/></linearGradient>
      <radialGradient id="shade"><stop offset=".6" stop-color="#052131" stop-opacity="0"/><stop offset="1" stop-color="#01101e" stop-opacity=".48"/></radialGradient>
    </defs>
    <rect width="720" height="437" fill="#0b2334"/><rect width="720" height="437" fill="url(#streets)"/>
    <path d="M-10 277L94 277L233 413H511L738 271 M235 458V287L524 -13 M-7 68L223 68L321 166M352 457L528 281H752" stroke="#326075" stroke-width="7" fill="none"/>
    <path d="M502 258L563 250 596 288 553 330 509 312ZM3 340H63V417H3ZM179 161H224L241 206H179Z" fill="#15524f"/>
    <path d="${line}" fill="none" stroke="#397891" stroke-width="43"/><path d="${line}" fill="none" stroke="url(#canal)" stroke-width="36"/>
    <path d="${line}" fill="none" stroke="#4eaccb" stroke-dasharray="1 8" stroke-width="2"/>
    <rect width="720" height="437" fill="url(#shade)"/>
    <g stroke-width="14" stroke-linejoin="round" opacity=".19">${geometry}</g>
    <g stroke-width="5.5" stroke-linejoin="round">${geometry}</g>
    <g class="traces" stroke-width="2.8" stroke-dasharray="14 88">${geometry}</g>
    <rect x="${depot[0]-11}" y="${depot[1]-11}" width="22" height="22" rx="4" fill="white" stroke="#082432" stroke-width="4" transform="rotate(45 ${depot.join(' ')})"/>
    <text x="282" y="366" font-size="23" font-weight="600" fill="white" stroke="#071c2b" stroke-width="6" paint-order="stroke" text-anchor="middle">Depot</text>
    ${stops.map(({point:[x,y]})=>`<g class="delivery" transform="translate(${x} ${y})"><circle r="15" stroke="#051927" stroke-width="4"/><path d="M-6 0L-2 4L6 -5" stroke="#071b29" stroke-width="3.5" fill="none"/></g>`).join('')}
    </svg>`;
  const pins=map.querySelectorAll('.delivery');
  function draw() {
    const lag=Number(slider.value);
    let late=0,parcels=0;
    stops.forEach((stop,i)=>{
      const missed=stop.minute+lag>deadline;
      if(missed){late++;parcels+=stop.parcels}
      const pin=pins[i];
      pin.setAttribute('fill',missed?'#ff9466':'#ccffdf');
      pin.querySelector('path').setAttribute('d',missed?'M-5 -5L5 5M-5 5L5 -5':'M-6 0L-2 4L6 -5');
    });
    el('mins').textContent=lag+' min';
    slider.setAttribute('aria-valuetext',lag+' minutes late leaving the depot');
    el('count').textContent=(stops.length-late)+' of '+stops.length+' on time';
    el('note').textContent=late
      ? parcels+' parcels miss the cutoff. The last stop, '+latest.place+', slips to '+clock(latest.minute+lag)+' am.'
      : 'Last stop at '+clock(latest.minute+lag)+' am. '+(lag===room?'One more minute makes '+latest.place+' late.':'Just '+(room-lag)+' more '+(room-lag===1?'minute':'minutes')+' before '+latest.place+' runs late.');
    el('preset').textContent=lag===room?'Try a 30 min delay':'Show safe delay';
  }
  slider.addEventListener('input',draw);
  el('preset').addEventListener('click',()=>{slider.value=Number(slider.value)===room?'30':String(room);draw()});
  draw();
  el('controls').hidden=false;
  map.hidden=false;
})();

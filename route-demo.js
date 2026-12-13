(() => {
  'use strict';

  // Each leg ends at its delivery pin. One hundred map units equal a mile.
  const depot = [282, 321];
  const plans = [
    { name: 'Crosstown', color: '#214fdf', tint: '#edf2ff', start: 480, stops: [
      ['Canal Press',    8, 3, [[156,321]]],
      ['Orchard Books', 12, 1, [[156,146]]],
      ['Bell Market',   13, 4, [[238,146],[292,92],[338,92]]],
      ['Quay Studios',  14, 2, [[378,92],[378,238],[431,238]]],
      ['East Arcade',   16, 3, [[603,238],[603,126]]],
    ] },
    { name: 'West End', color: '#00766b', tint: '#e4f6f2', start: 490, stops: [
      ['Elm Works',       7, 1, [[222,381],[204,381]]],
      ['Lockside Mill',  13, 2, [[93,381],[93,289]]],
      ['Willow Hall',     9, 3, [[76,272],[76,168]]],
      ['Grove Bakery',   11, 2, [[76,85],[192,85]]],
      ['Union Exchange', 15, 4, [[214,85],[249,50],[399,50]]],
    ] },
    { name: 'East Bank', color: '#68509a', tint: '#f2eefa', start: 500, stops: [
      ['Anchor Yard',    9, 4, [[421,321]]],
      ['Reed House',    13, 3, [[459,359],[595,359]]],
      ['Linen Mill',    12, 1, [[655,359],[655,233]]],
      ['Garden Café',   14, 2, [[655,73],[596,73]]],
      ['Museum Shop',   16, 2, [[456,73],[456,191]]],
    ] }
  ];
  const time = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') + ' AM';
  const miles = tenths => (tenths / 10).toFixed(1) + ' mi';

  function route({ name, color, tint, start, stops }) {
    let point = depot, distance = 0, at = start;
    const deliveries = stops.map(([place, minutes, parcels, points]) => {
      let length = 0;
      for (const [x, y] of points) {
        length += Math.hypot(x - point[0], y - point[1]);
        point = [x,y];
      }
      const leg = Math.round(length / 10);
      distance += leg;
      at += minutes;
      return { place, parcels, point, leg, eta: time(at), minute:at };
    });
    const path = 'M' + [depot, ...stops.flatMap(stop => stop[3])].join(' L');
    return { name, color, tint, departure: time(start), deliveries, distance, minutes: at - start, path };
  }

  const routes = plans.map(route);
  window.sfDeliveryPlan = {routes, depot};
  const paths = (d, stroke, width, extra = '') =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
  const road = (d, width) => paths(d, '#d4d8d8', width + 1.8) + paths(d, '#fff', width);
  const label = (x, y, name, angle = 0) =>
    `<text transform="translate(${x} ${y}) rotate(${angle})" text-anchor="middle">${name}</text>`;

  function streets() {
    // Offset neighbourhoods, inset building footprints and service lanes.
    let grid = '', blocks = '', blocksAlt = '';
    for (let x = -50; x < 750; x += 34) {
      grid += `M${x} -65v560`;
      for (let y = -40; y < 475; y += 24) {
        const offset = Math.abs((x * 3 + y * 5) % 7);
        if (!offset) continue;
        blocks += `M${x + 4} ${y + 4}h${11 + offset}v5h-7v${5 + offset}H${x + 4}Z`;
        if (offset !== 3) blocksAlt += `M${x + 21} ${y + 4 + offset}h8v${15 - offset}h-8Z`;
      }
    }
    for (let y = -40; y < 475; y += 24) grid += `M-70 ${y}h860`;
    return `<path fill="#e1e3e2" d="${blocks}"/><path fill="#dfe2e3" d="${blocksAlt}"/>` +
      paths(grid, '#fff', 2.9);
  }

  function town() {
    const river = 'M-32 135C48 135 54 248 159 251S261 222 344 168S500 102 514 195S480 365 625 418Q675 442 750 428';
    const avenue = 'M-12 300L126 300Q157 300 200 345L242 388Q256 402 276 402H490Q527 402 567 374L646 318Q676 297 740 297';
    const roads = 'M-4 85H214L249 50H449L472 73H734M-4 146H238L292 92H378V238H603V126H738M-5 321H421L459 359H735M76 -5V272L93 289V451M156 -4V444M35 381H222L282 321V264L378 168M456 -8V281L485 310M655 -9V450M603 126L557 80M378 92L455 15M298 321L361 384V450M655 201L739 117M282 321H16M603 238L654 289M421 321V238M245 139L166 60V-4M-4 35H214L249 0M192 85V212M247 449L290 406V321';
    const garden = 'M495 6H637Q646 6 646 16V54Q646 64 636 64H495Q485 64 485 54V17Q485 6 495 6Z';
    return `<svg class="sf-route-town" viewBox="0 0 720 440" preserveAspectRatio="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <rect width="720" height="440" fill="#eceeec"/>
      <g transform="rotate(-6 360 220)">${streets()}</g>
      <path fill="#c3dfc5" d="${garden}M16 161H60V263L48 273H16ZM307 184L395 172L446 198V224H387L334 277H303ZM15 341H71V427H15ZM529 269L574 252L616 291L565 342L523 311Z"/>
      <path fill="#aed4b4" d="M35 166H57V218L29 249V181ZM523 16H634V48L579 36L562 53H490ZM310 192H387L341 239L310 263ZM551 281L576 266L603 293L565 327L539 308Z"/>
      ${paths('M487 62L545 9L592 61L641 10M485 35H646M544 9L519 61M22 339L62 426M60 339L23 424M531 273L606 296L550 327M309 265L371 201H433','#f2f7e8',3)}
      <path fill="#9bcadd" d="M558 21Q576 10 594 18T607 37T579 41Q547 30 558 21Z"/>
      ${road('M-20 65L112 65L196 -20M-12 276H192L245 315H394L431 278H720M576 440V334L720 190M204 441V329L121 246L-10 246M200 181H30L-12 139M242 151L318 225M613 284L714 384M316 442L320 362L392 291',4)}
      ${paths(river,'#fff',69)}${paths(river,'#c8dfd3',62)}${paths(river,'#87bddc',49)}${paths(river,'#acd9f1',46)}
      ${paths('M2 126q25 5 39 27M122 248q20 11 80 12M195 244q46 -2 83 -32M413 143q57 -19 78 13M523 198q3 16 0 43M560 392q34 29 94 46','#d7eff9',1.7)}
      ${paths('M105 261l6 -12M117 267l5 -14M132 272l3 -13M193 227v14M206 225v12M219 223v12M490 264h13M490 276h13M490 288h13M490 300h13','#f8f8ed',5)}
      <g stroke-linejoin="round">
        ${road(avenue,12)}${paths(avenue,'#ecd6aa',7)}${paths(avenue,'#fff9ed',1.5)}
        ${road('M-2 191L222 191Q271 191 325 136L484 -14M227 451V274L293 207L537 207L724 18M408 454V394L506 296L735 296',5)}
        ${road(roads,6.5)}
        ${road('M76 147V247M156 201V298M378 93V200M456 80V179M460 238H570M465 359H602M283 288V263L330 216',9)}
      </g>
      <g font-family="Arial, sans-serif" font-size="11" font-weight="bold" letter-spacing="2" fill="#647075">
        ${label(116,44,'WEST END')}${label(342,29,'OLD TOWN')}${label(246,289,'THE QUAYS')}
        ${label(598,187,'EAST BANK')}${label(375,427,'SOUTHGATE')}${label(568,53,'LINDEN PARK')}
      </g>
      <g font-family="Georgia, serif" font-size="12" fill="#265f7d" font-style="italic" letter-spacing="1.1">
        ${label(239,245,'River Ell',-21)}
      </g>
      <g font-family="Arial, sans-serif" font-size="9" fill="#536066" letter-spacing=".6">
        ${label(339,314,'Quay St')}${label(572,289,'Reed Avenue')}${label(418,67,'King St',-45)}${label(524,143,'Mill Rd',-45)}
      </g>
      </svg>`;
  }

  const depotIcon = '<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 21V8l9-5 9 5v13H3ZM7 21V11h10v10M7 15h10M7 18h10"/></svg>';
  const vanIcon = '<svg width="25" height="25" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 16V5h12v11H8M14 9h4l4 5v2h-1M14 16h2M2 16h2"/><circle cx="6" cy="17" r="2.2"/><circle cx="18.5" cy="17" r="2.2"/></svg>';
  const position = ([x, y]) => `left:${x / 720 * 100}%;top:${y / 440 * 100}%`;

  function overlay(active) {
    const others = routes.filter(item => item !== active);
    return `<svg class="sf-route-town" aria-hidden="true" viewBox="0 0 720 440" preserveAspectRatio="none" stroke-linejoin="round" stroke-linecap="round">
      ${others.map(other => paths(other.path, 'white', 6) + paths(other.path, other.color, 3.2, 'stroke-dasharray="7 5"')).join('')}
      ${paths(active.path,'white',10)}${paths(active.path,active.color,6.4)}
      ${others.map(other => other.deliveries.map(({point:[x,y]}) =>
        `<circle cx="${x}" cy="${y}" r="4" stroke="${other.color}" stroke-width="2.6" fill="white"/>`
      ).join('')).join('')}
      </svg>
      <div class="sf-route-hub" style="${position(depot)}" title="Central depot">${depotIcon}</div>
      ${active.deliveries.map(({point, place, eta}, i) =>
        `<button type="button" class="sf-route-pin" data-stop="${i}" style="${position(point)}" aria-label="Map stop ${i+1}, ${place}, ${eta}"><span>${i+1}</span></button>`
      ).join('')}`;
  }

  function manifest(active) {
    return `<div class="sf-route-summary">
      <div class="sf-route-line"><strong>${active.name}</strong><span>${active.deliveries.length} stops</span></div>
      <div class="sf-route-stats">${miles(active.distance)} <span>·</span> ${active.minutes} min <span>·</span> ${active.deliveries.reduce((n, d) => n + d.parcels, 0)} parcels</div>
      </div>
      <div class="sf-route-origin"><span>${depotIcon} Central depot</span><span>${active.departure}</span></div>
      <ol aria-label="Delivery schedule">${active.deliveries.map(({place,leg,parcels,eta}, i) =>
        `<li><button type="button" class="sf-route-stop" data-stop="${i}">
          <span class="sf-route-index">${i+1}</span>
          <span class="sf-route-destination">${place}<span>${miles(leg)} · ${parcels} parcel${parcels === 1 ? '' : 's'}</span></span>
          <span class="sf-route-time">${eta}</span>
        </button></li>`
      ).join('')}</ol>`;
  }

  window.sfRouteDemo = function(root) {
    root.innerHTML = `<div class="sf-route" role="group" aria-label="Morning dispatch">
      <div class="sf-route-bar">
        <div class="sf-route-title">${vanIcon} Morning dispatch</div>
        <div class="sf-route-options" role="group" aria-label="Select a courier route">
          ${routes.map(({name, color}, i) =>
            `<button type="button" data-route="${i}" style="--route-color:${color}"><span aria-hidden="true">${String.fromCharCode(65+i)}</span>${name}</button>`
          ).join('')}
        </div>
      </div>
      <div class="sf-route-board">
        <div class="sf-route-map" role="group" aria-label="Map of delivery stops">${town()}
          <div class="sf-route-overlay"></div>
          <div class="sf-route-callout" aria-hidden="true"></div>
          <div class="sf-route-compass" aria-hidden="true">N<svg width="14" height="17" viewBox="0 0 14 17"><path d="M7 0 14 17 7 13 0 17Z" fill="#1f3245"/><path d="M7 0V13L0 17Z" fill="#88a1b4"/></svg></div>
        </div>
        <div class="sf-route-list"></div>
      </div>
      <div class="sf-route-sr" role="status"></div>
    </div>`;

    const panel = root.querySelector('.sf-route');
    const tip = panel.querySelector('.sf-route-callout');
    const status = panel.querySelector('[role="status"]');
    let active;

    function selectStop(index) {
      const { place, eta, point } = active.deliveries[index];
      panel.querySelectorAll('[data-stop]').forEach(button =>
        button.setAttribute('aria-pressed', String(Number(button.dataset.stop) === index)));
      tip.style.cssText = position(point);
      tip.dataset.side = point[1] <= 80 ? 'below' : 'above';
      tip.dataset.edge = point[0] < 110 ? "left" : point[0] > 620 ? "right" : "middle";
      tip.textContent = place;
      status.textContent = `${active.name}, ${miles(active.distance)}, ${active.minutes} minutes. Stop ${index + 1}, ${place} at ${eta}.`;
    }

    function selectRoute(index) {
      active = routes[index];
      panel.style.setProperty('--route-color', active.color);
      panel.style.setProperty('--route-tint', active.tint);
      panel.querySelectorAll('[data-route]').forEach(button =>
        button.setAttribute('aria-pressed', String(Number(button.dataset.route) === index)));
      panel.querySelector('.sf-route-overlay').innerHTML = overlay(active);
      panel.querySelector('.sf-route-list').innerHTML = manifest(active);
      selectStop(0);
    }

    panel.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !panel.contains(button)) return;
      if (button.hasAttribute('data-route')) selectRoute(Number(button.dataset.route));
      if (button.hasAttribute('data-stop')) selectStop(Number(button.dataset.stop));
    });
    selectRoute(0);
  };
})();

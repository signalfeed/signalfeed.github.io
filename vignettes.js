/* Each illustration is keyed to its static fallback, independent of position. */
(()=>{
  'use strict';
  const slots = document.querySelectorAll('#evidence .evidence-art');
  if (!slots.length) return;
  const star='M0-12 C1-3 3-1 11 0 C3 1 1 3 0 12 C-1 3-3 1-11 0 C-3-1-1-3 0-12Z';
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const moon=`
    <defs>
      <radialGradient id="globe-gold" cx=".66" cy=".26" r=".8">
        <stop stop-color="#fff8d1"/><stop offset=".44" stop-color="#ffc85d"/>
        <stop offset=".78" stop-color="#ea8037"/><stop offset="1" stop-color="#b33735"/>
      </radialGradient>
      <clipPath id="orb-edge"><circle r="74"/></clipPath>
      <linearGradient id="dawn-edge"><stop stop-color="#ffd76e"/><stop offset=".62" stop-color="#fff6cd"/><stop offset="1" stop-color="#fffbe7"/></linearGradient>
    </defs>
    <g transform="translate(360 140)">
      <circle r="116" fill="none" stroke="#567a80" stroke-width=".95"/>
      <g class="graduations" stroke="#81a6a5">${repeat(60,i=>`<path d="M0 -115v${i%5===0?9:4}" transform="rotate(${i*6})" stroke-width="${i%5===0?2:1}"/>`)}</g>
      <circle r="96" fill="none" stroke="#345967" stroke-width="4"/>
      <g transform="rotate(-90)">
        <circle class="year-arc" r="96" stroke="#ffbf59" stroke-width="5" fill="none" stroke-linecap="round" pathLength="100" stroke-dasharray="70 100"/>
        <circle class="month-arc" r="85" stroke="#ffffde" stroke-width="3" fill="none" stroke-linecap="round" pathLength="100" stroke-dasharray="30 100"/>
      </g>
      <g transform="rotate(-18)"><ellipse rx="150" ry="34" stroke="#ffde95" stroke-width="2" fill="none"/></g>
      <circle r="74" fill="url(#globe-gold)"/>
      <g clip-path="url(#orb-edge)">
        <g class="lunar-maria">${repeat(2,i=>`<g transform="translate(${i*172} 0)">
          ${[[9,32,12],[28,-21,22],[4,-40,6],[35,21,5],[70,42,21],[70,6,9],[89,-54,14],[111,11,10],[141,-26,15],[117,54,9],[139,43,4],[163,-4,5]].map(([x,y,r])=>`<g transform="translate(${x} ${y})"><circle r="${r}" fill="#9e3525" opacity=".19"/><path d="M${-r} 0a${r} ${r} 0 0 0 ${r*2} 0" stroke="#ffe7a0" opacity=".48" stroke-width="1.4" fill="none"/></g>`).join('')}
        </g>`)}
        </g>
        <path d="M-30-76C-88-10 -13 84 68 41L57 93H-89V-78Z" fill="#84202a" opacity=".24"/>
      </g>
      <g transform="rotate(-18)">
        <path d="M-150 0a150 34 0 0 0 300 0" stroke="url(#dawn-edge)" stroke-width="3" fill="none"/>
        <g transform="scale(1 .22666667)"><g class="orbit-plane"><g transform="translate(-150 0)"><g class="orbit-counter"><g transform="scale(1 4.4117647)"><g class="orbiter"><path d="${star}" fill="#fff6d0"/><circle r="3.5" fill="white"/></g></g></g></g></g></g>
      </g>
    </g>`;
  const tag=`
    <g transform="translate(360 140)">
      <circle r="111" stroke="#39707d" fill="none"/>
      <circle r="120" stroke="#8eb6ae" stroke-dasharray="1 8" stroke-width="2" fill="none"/>
      <path d="M-49-86h96l27 29V91H-74V-56Z" fill="#cb5641" transform="rotate(17)"/>
      <g transform="translate(-11 -61)">
        <g class="price-swing">
          <path d="M-66 11 -39 -24H39L66 11V157Q66 162 61 162H-61Q-66 162-66 157Z" fill="#061825" opacity=".4" transform="translate(5 6)"/>
          <path d="M-66 11 -39 -24H39L66 11V157Q66 162 61 162H-61Q-66 162-66 157Z" fill="#fff8eb"/>
          <circle r="10" stroke="#bf8b4d" stroke-width="4" fill="#0b2535"/>
          <text x="-1" y="86" font-size="72" font-family="Arial,sans-serif" fill="#8f0a2c" font-weight="700" text-anchor="middle" letter-spacing="-4">1¢</text>
          <path d="M-65 102H65" stroke="#c8ad97" stroke-width="2" stroke-dasharray="3 4"/>
          ${repeat(19,i=>`<rect width="${[2,3,1,4,1,2,3][i%7]}" height="25" x="${i*5-47}" y="118" fill="#112d39"/>`)}
          <g class="price-scan"><path stroke="#ff6f44" opacity=".26" stroke-width="9" d="M-53 119H53"/><path stroke="#ce4526" stroke-width="2.5" d="M-53 119H53"/></g>
        </g>
        <path d="M2 0C-89 -7 -58 -80 -10 -62Q0-59 4-45" fill="none" stroke="#ffbe49" stroke-width="4" stroke-linecap="round"/>
        <circle cx="4" cy="-45" r="4" fill="#fff0b0"/>
      </g>
    </g>`;
  const scenes=new Map([
    ['sales',[moon,'May','6 sold','June','14 sold','globe sales']],
    ['price',[tag,'Old price','$20.19','New price','$20.20','price comparison']]
  ]);
  slots.forEach((poster,i)=>{
    const scene=scenes.get(poster.dataset.scene);
    if(!scene)return;
    const [illustration,before,a,after,b,title]=scene;
    const stage=document.createElement('div');
    stage.className='evidence-scene';
    const label=(x,t,v,c)=>`<g transform="translate(${x} 122)" text-anchor="middle"><text font-family="var(--mono)" font-size="23" letter-spacing="1.4" fill="#bcd4da">${t.toUpperCase()}</text><text font-family="var(--sans)" font-weight="600" y="46" font-size="38" letter-spacing="-1" fill="${c}">${v}</text></g>`;
    const sky='night-study-'+i;
    stage.innerHTML=`<svg viewBox="0 0 720 280" width="720" height="280" focusable="false" aria-hidden="true">
      <defs>
        <radialGradient id="${sky}" cx="53%" cy="94%" r="84%"><stop stop-color="#225361"/><stop offset="1" stop-color="#081f2c"/></radialGradient>
      </defs>
      <rect width="720" height="280" fill="url(#${sky})"/>
      <g fill="#ffe4ac">${repeat(54,j=>`<circle cx="${(j*173+i*42)%720}" cy="${(j*j*23+i*147)%280}" r="${.7+(j%3)*.35}" opacity="${.28+(j%4)*.08}"/>`)}</g>
      <g fill="none">
        ${repeat(6,j=>`<path d="M-8 ${210+j*9}C174 ${289+j*6} 447 ${99+j*19} 728 ${210+j*9}" stroke="#90c9c8" stroke-width="1" opacity=".3"/>`)}
        <path class="study-ribbon" style="--phase:${-8+i*2.9}s" d="M-8 210C174 289 447 99 728 210" stroke="#ffc661" stroke-width="2.2" stroke-linecap="round" pathLength="100"/>
      </g>
      ${[[68,49],[610,221],[524,61],[202,214]].map(([x,y],j)=>`<g transform="translate(${x} ${y}) scale(${[.62,.46,.97,.64][j]})"><path class="study-star" style="--phase:-${j*1.25+i*.86}s" fill="${j%2?'#fff1cc':'#ffc557'}" d="${star}"/></g>`).join('')}
      ${illustration}
      ${label(110,before,a,'#fff5de')}${label(609,after,b,'#8ae7d0')}
    </svg><button type="button" class="film-switch" data-film="${title}" hidden>Play ${title} preview</button>`;
    poster.replaceWith(stage);
  });
})();

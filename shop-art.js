// The shop's five illustrated objects share a 320 x 300 stage. Only the lunar
// surface needs a raster layer. Copy, controls and numbers are real HTML.
(() => {
  'use strict';
  const repeat = (n, fn) => Array.from({length:n}, (_,i) => fn(i)).join('');
  const star = (x,y,r,c='#ffe4a0') => `<path fill="${c}" transform="translate(${x} ${y}) scale(${r})" d="M0-1 Q.06-.09 1 0 Q.06.09 0 1 Q-.06.09-1 0 Q-.06-.09 0-1"/>`;
  const svg = content => `<svg viewBox="0 0 320 300" aria-hidden="true" focusable="false">${content}</svg>`;
  const gold='url(#sf-brass)', ink='#112439',mint='#99e4db';
  const definitions = `<defs>
    <linearGradient id="sf-brass" x1="0" x2="1" y1=".2" y2=".35">
      <stop stop-color="#a9602c"/><stop offset=".09" stop-color="#fcce73"/><stop offset=".25" stop-color="#fff1b5"/>
      <stop offset=".48" stop-color="#d48836"/><stop offset=".67" stop-color="#85491c"/><stop offset=".85" stop-color="#eaa54c"/><stop offset="1" stop-color="#ffdf91"/>
    </linearGradient>
    <linearGradient id="sf-horizon" x2="0" y2="1"><stop stop-color="#0d435d"/><stop offset=".7" stop-color="#318387"/><stop offset="1" stop-color="#ffbd6e"/></linearGradient>
    <linearGradient id="sf-masonry"><stop stop-color="#f6d299"/><stop offset=".35" stop-color="#b27951"/><stop offset=".5" stop-color="#706467"/><stop offset="1" stop-color="#253955"/></linearGradient>
    <linearGradient id="sf-roof"><stop stop-color="#efceb0"/><stop offset=".14" stop-color="#8cd2c5"/><stop offset=".55" stop-color="#267779"/><stop offset=".94" stop-color="#0b3045"/><stop offset="1" stop-color="#50a790"/></linearGradient>
    <radialGradient id="sf-lantern" cx="28%" cy="23%" r="82%"><stop stop-color="#fff5ce"/><stop offset=".62" stop-color="#dba666"/><stop offset=".88" stop-color="#774632"/><stop offset="1" stop-color="#233e52"/></radialGradient>
    <radialGradient id="sf-halo"><stop stop-color="#ffdb93" stop-opacity=".38"/><stop offset=".5" stop-color="#ffb53b" stop-opacity=".16"/><stop offset="1" stop-color="#f89333" stop-opacity="0"/></radialGradient>
    <clipPath id="sf-glass"><circle cx="160" cy="132" r="92"/></clipPath>
    <clipPath id="sf-print"><rect x="79" y="52" width="162" height="178"/></clipPath>
    <clipPath id="sf-land"><circle cx="160" cy="154" r="119"/></clipPath>
    <clipPath id="sf-dome"><path d="M80 164a80 80 0 0 1 160 0Z"/></clipPath>
  </defs>`;

  // One rotation about a tilted polar axis, with the light fixed to the set.
  // Geometry, texture coordinates and the palette are built once per mount.
  function lunarProjection(canvas, arrived) {
    const size=canvas.width, radius=size/2, ctx=canvas.getContext('2d');
    if (!ctx) return () => {};
    const map=new Image();
    let paint=()=>{};
    map.onload=()=>{
      const w=map.naturalWidth,h=map.naturalHeight;
      const src=document.createElement('canvas');
      src.width=w;src.height=h;
      const dc=src.getContext('2d');
      if(!dc)return;
      dc.drawImage(map,0,0);
      const tex=dc.getImageData(0,0,w,h).data;
      const pixels=new Uint8Array(h*(w+1));
      for(let j=0;j<h;j++)for(let i=0;i<=w;i++)pixels[j*(w+1)+i]=tex[(j*w+i%w)*4];
      const img=ctx.createImageData(size,size),buf=img.data;
      const u=new Float32Array(size*size),v=new Int32Array(u.length),light=new Float32Array(u.length);
      const rim=new Float32Array(u.length),half=Math.PI,tilt=.34;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const i=y*size+x, a=(x+.5)/radius-1, b=(y+.5)/radius-1, zz=1-a*a-b*b;
        if(zz<0){v[i]=-1;continue;}
        const z=Math.sqrt(zz), px=a*Math.cos(tilt)+b*Math.sin(tilt), py=b*Math.cos(tilt)-a*Math.sin(tilt);
        u[i]=w*(.5+Math.atan2(px,z)/(2*half));
        v[i]=Math.min(h-1,Math.floor(h*(.5+Math.asin(py)/half)))*(w+1);
        light[i]=Math.pow(Math.max(0,-.587*a-.413*b+.695*z),.59);
        rim[i]=Math.pow(1-z,2.8);
        buf[i*4+3]=255;
      }
      paint=seconds=>{
        const spin=w*((.16+seconds/23)%1);
        for(let i=0,k=0;i<v.length;i++,k+=4) {
          if(v[i]<0)continue;
          let pos=u[i]+spin;
          if(pos>=w)pos-=w;
          const left=pos|0,off=v[i]+left;
          const rock=pixels[off]+(pixels[off+1]-pixels[off])*(pos-left);
          const lit=light[i], edge=rim[i], glow=rock*(.15+1.15*lit);
          buf[k]=5+1.33*glow+112*edge;
          buf[k+1]=15+.96*glow+.08*lit*rock+100*edge;
          buf[k+2]=28+.54*glow+.17*lit*lit*rock+78*edge;
        }
        ctx.putImageData(img,0,0);
      };
      arrived();
    };
    map.src='assets/studio/lunar-relief.webp';
    return t=>paint(t);
  }
  function globe(){
    const foot=`<ellipse cx="160" cy="274" rx="84" ry="10" fill="#02101c" opacity=".6"/>
      <path d="M108 268q52-14 104 0v6q-52 15-104 0Z" fill="${gold}"/>
      <ellipse cx="160" cy="268" rx="52" ry="7.8" fill="#915531" stroke="#ffd88e" stroke-width="1.8"/>
      <path d="M116 267c22-5 37-9 37-22l-3-8h20l-3 8c0 13 15 17 37 22q-46 10-88 0" fill="${gold}"/>
      <path d="M125 265q36 7 70 0M117 269q40 9 86 0" fill="none" stroke="#502f23" stroke-width="1.5"/>
      <rect x="148" y="242" width="24" height="5" rx="2" fill="${gold}"/>
      <path d="M160 242A110 110 0 1 1 197 28" fill="none" stroke="${gold}" stroke-width="8"/>
      <g transform="rotate(19.48 160 132)"><rect x="156" y="8" width="8" height="238" rx="4" fill="${gold}"/>
        <circle cx="160" cy="19" r="6" fill="${gold}"/><circle cx="160" cy="244" r="6" fill="${gold}"/>
      </g>
      <circle cx="160" cy="132" r="106" fill="none" stroke="#ffcf80" stroke-width="1" opacity=".45"/>
      <circle cx="160" cy="132" r="130" fill="url(#sf-halo)"/>
      <circle cx="160" cy="132" r="92" fill="url(#sf-lantern)"/>`;
    return svg(foot)+'<canvas width="400" height="400"></canvas>'+svg(`
      <g transform="rotate(19.48 160 132)" stroke="#fff3c6" fill="none" stroke-width=".65" opacity=".38">
        <g clip-path="url(#sf-glass)">
          ${[-69,-36,0,36,69].map(y=>`<path d="M50 ${132+y*.82}Q160 ${161+y*1.24} 270 ${132+y*.82}"/>`).join('')}
          ${[-106,-60,0,60,106].map(x=>`<path d="M160 40C${160+x} 58 ${160+x} 206 160 224"/>`).join('')}
        </g>
        <circle cx="160" cy="132" r="91.7" stroke-width="1.5"/>
      </g>
      <path d="M124 236A110 110 0 0 0 197 28" fill="none" stroke="#452616" stroke-width="9"/>
      <path d="M124 236A110 110 0 0 0 197 28" fill="none" stroke="${gold}" stroke-width="7"/>
      <g stroke="#543421">
      ${repeat(36,i=>`<path d="M160 24v-${i%3===0?5:2.4}" transform="rotate(${20+i*5} 160 132)" />`)}
      </g>
      <circle cx="124" cy="236" r="8" fill="${gold}"/><circle cx="124" cy="236" r="3.8" fill="#623619"/>
      <circle cx="197" cy="28" r="7" fill="${gold}"/><circle cx="197" cy="28" r="2.7" fill="#653419"/>
      <g transform="rotate(-19 160 132)" stroke-linecap="round" fill="none">
        <path d="M37 132A123 26 0 0 0 283 132" stroke="#a06429" stroke-width="5"/>
        <path d="M37 130A123 26 0 0 0 283 130" stroke="#ffde8c" stroke-width="2.7"/>
        <path d="M37 131Q38 119 70 114M283 131Q282 119 273 118" stroke="#edb962" stroke-width="3.2"/>
      </g>
      ${star(74,79,10,'#fff8da')}${star(265,186,7)}
    `);
  }
  function atlas(){
    return svg(`<rect x="73" y="41" width="179" height="224" rx="8" fill="#021624"/>
      <path d="M66 46Q66 35 77 35H248V255H76Q66 255 66 245Z" fill="#bf7636"/>
      <path d="M71 247Q71 240 81 240H244V254H81Q71 254 71 247" fill="#ffe2ac"/>
      <path d="M85 245h158M97 250h146" stroke="#916544"/>
      <path d="M66 46Q66 35 77 35H248V241H75Q68 241 66 247Z" fill="#134558" stroke="#ecb763" stroke-width="2"/>
      <path d="M78 37v204M85 37v204" stroke="#327382" stroke-width="3"/>
      <path d="M68 60h18M68 67h18M68 211h18M68 218h18" stroke="#f3b55d" stroke-width="3"/>
      <rect x="92" y="45" width="146" height="187" stroke="#deb064" fill="#0a293e"/>
      <g fill="none" stroke="#e9ba73" stroke-width="1">
        ${[25,43,53,57].map(r=>`<circle cx="165" cy="122" r="${r}"/>`).join('')}
        ${repeat(12,i=>`<path d="M165 65v114" transform="rotate(${15*i} 165 122)" opacity=".5"/>`)}
        <path stroke="${mint}" stroke-width="2" d="m128 111 18-12 16 27 27-4 6 14-17 10-16-20"/>
      </g>
      ${[[128,111,5],[146,99,8],[162,126,7],[189,122,9],[195,136,6],[178,146,5],[106,57,6],[225,57,6]].map(p=>star(...p)).join('')}
      <text x="165" y="209" font-family="Georgia,serif" fill="#ffe3a1" text-anchor="middle" font-size="19" letter-spacing="2">STAR ATLAS</text>
      <path stroke="#ffe3a1" d="M140 218h50"/>`);
  }
  function mapCard(){
    return svg(`<path d="M44 64 126 46 198 66 276 45 276 235 198 255 126 235 44 254Z" fill="#f2eaca"/>
      <path d="M51 70 126 54 198 74 269 55 269 229 198 248 126 228 51 245Z" fill="#166783"/>
      <g fill="none" stroke="#9ee1e1" stroke-width=".8" opacity=".75">
        ${repeat(5,i=>`<ellipse cx="160" cy="148" rx="${18+20*i}" ry="${16+13*i}"/>`)}
        ${repeat(9,i=>`<path d="M160 67V229" transform="rotate(${i*20} 160 148)"/>`)}
      </g>
      <path d="M73 135 130 98 145 135 199 161 215 102 246 123M145 135 128 191 104 160 73 135M199 161 230 185" stroke="#f7cf78" stroke-width="2" fill="none"/>
      ${[[73,135],[130,98],[145,135],[199,161],[215,102],[246,123],[128,191],[104,160],[230,185]].map(([x,y],i)=>star(x,y,i%2===0?9:5,'#fff4cc')).join('')}
      <path d="M126 46 198 66V255L126 235Z" fill="#051326" opacity=".23"/>
      <path stroke="#e6f6fa" d="M126 46V235M198 66V255" opacity=".48"/>
      <text x="88" y="224" transform="rotate(-12 88 224)" font-family="Georgia,serif" font-size="13" letter-spacing="1" text-anchor="middle" fill="#fff1ce">SKY MAP</text>`);
  }
  function print(){
    return svg(`<rect x="68" y="41" width="188" height="229" fill="${ink}"/><rect x="66" y="38" width="188" height="229" fill="#ffeec5"/>
      <rect x="79" y="52" width="162" height="178" fill="#da5c39"/>
      <g clip-path="url(#sf-print)">
        <circle cx="164" cy="138" r="81" fill="#fa9d46"/>
        ${repeat(13,i=>`<circle cx="161" cy="137" r="${71+i*3.3}" stroke="#ffda78" stroke-width=".8" fill="none" opacity=".8"/>`)}
        <circle cx="161" cy="132" r="52" fill="${ink}"/>
        <path d="M132 89a52 52 0 0 1 61 84Q217 105 132 89" fill="#ffeabd"/>
        <ellipse cx="161" cy="132" rx="93" ry="14" transform="rotate(-24 161 132)" stroke="#ffecca" stroke-width="5" fill="none"/>
        <path d="M116 107A51 51 0 0 1 199 98L114 133Z" fill="${ink}"/>
        <path d="M77 193 94 188 132 214 171 196 199 199 224 179 248 172V232H77Z" fill="#925349"/>
        <path d="M74 206 100 203 139 217 163 216 193 208 212 209 242 191V244H74Z" fill="${ink}"/>
        ${star(102,83,9)}${star(218,161,5)}
      </g>
      <text x="160" y="254" font-family="Georgia,serif" text-anchor="middle" font-size="17" letter-spacing="6" fill="${ink}">ORBIT</text>`);
  }
  function observatory(){
    return svg(`<circle cx="160" cy="154" r="123" stroke="${gold}" stroke-width="1.5" fill="none"/>
      <g clip-path="url(#sf-land)"><rect width="320" height="298" fill="url(#sf-horizon)"/>
      <circle cx="112" cy="167" r="83" fill="#ffc274"/>
      ${repeat(10,i=>`<path stroke="#ffe9a5" stroke-width="1" opacity=".55" d="M20 ${132+i*6}h124"/>`)}
      <path fill="#394c65" d="M0 204 61 147 108 189 156 109 214 154 272 124 320 181V280H0Z"/>
      <path fill="#153549" d="M0 175 67 196 113 178 190 215 258 165 320 196V280H0Z"/>
      <path fill="#081c2e" d="M0 232 65 208 180 214 320 193V290H0Z"/>
      ${star(94,78,6)}${star(202,64,5)}${star(66,116,4)}
      <rect x="88" y="161" width="144" height="65" fill="url(#sf-masonry)"/>
      <g fill="#14293b"><rect x="82" y="165" width="156" height="10"/>
        ${repeat(7,i=>`<path d="M${97+i*19} 217v-26a6 6 0 0 1 12 0v26Z" />`)}
      </g>
      <g data-windows fill="#ffce6c">
       ${repeat(7,i=>`<path d="M${99+i*19} 214v-21a4 4 0 0 1 8 0v21Z" /><path d="M${103+i*19} 189v25m-4-16h8" stroke="#b97732"/>`)}
      </g>
      <path d="M80 164a80 80 0 0 1 160 0Z" fill="url(#sf-roof)"/>
      <g clip-path="url(#sf-dome)" stroke="#0b4252" fill="none" stroke-width="1.4">
        ${repeat(11,i=>`<path d="M160 84Q${58+21*i} 93 ${75+i*17} 165" />`)}
        <path d="M73 128h176M73 153h176" stroke="#042a3d" stroke-width="2"/>
        <path d="M94 105h129M70 151h176" stroke="#8fc5ae" stroke-width="1"/>
        <path d="M146 80Q189 101 194 180H235Q230 94 169 80" fill="#05172a" stroke="#dbb365" stroke-width="4"/>
      </g>
      <path d="M77 162h166v7H77ZM80 219h159v9H80Z" fill="${gold}"/>
      <path fill="${ink}" d="M60 227H260V238H60Z"/>
      ${repeat(19,i=>{const x=33+i*14, y=230+Math.sin(i*.84)*11, h=14+Math.abs(i-9)*6;return `<path d="M${x} ${y-h}l-10 ${h*.54}h5l-10 ${h*.5}h8l-13 18h40l-13-18h8l-10-${h*.5}h5Z" fill="#061727"/>`})}
      <path fill="#061727" d="M0 243Q147 215 320 243V300H0Z"/>
      <path fill="#e7b56c" d="M158 228C100 244 232 252 137 278h33c81-29-44-33-3-50Z"/>
      </g>
      <g data-lens>
        <rect x="185" y="125" width="94" height="21" fill="url(#sf-masonry)" rx="4"/>
        <rect x="196" y="120" width="12" height="31" fill="${gold}"/>
        <rect x="215" y="118" width="74" height="35" rx="5" fill="url(#sf-roof)"/>
        <rect x="212" y="116" width="9" height="39" rx="2" fill="${gold}"/>
        <rect x="273" y="115" width="19" height="41" rx="4" fill="${gold}"/>
        <ellipse cx="291" cy="136" rx="7" ry="20" fill="#a5efde" stroke="#ffe697" stroke-width="3"/>
        ${star(296,129,13,'#fffdeb')}
      </g>`);
  }

  function night() {
    let seed=2788;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    return `<svg viewBox="0 0 600 300" preserveAspectRatio="none" focusable="false" aria-hidden="true">${definitions}
      <g fill="#fffbe3">${repeat(114,()=>`<circle cx="${Math.floor(600*rnd())}" cy="${Math.floor(260*rnd())}" r="${(.35+rnd()*.75).toFixed(2)}" opacity="${(.12+.69*rnd()).toFixed(2)}"/>`)}</g>
      <g fill="none" stroke="#a9dbd4" stroke-width=".7" opacity=".42" transform="rotate(-22 443 149)">
       <ellipse cx="443" cy="149" rx="215" ry="99"/><ellipse cx="443" cy="149" rx="208" ry="94" stroke-dasharray="1 6"/>
       <ellipse cx="443" cy="149" rx="179" ry="136" stroke-dasharray="3 8"/>
      </g>
      <g data-stars>${star(292,58,8)}${star(549,117,5)}${star(342,237,4)}${star(580,165,7)}${star(237,251,4)}</g>
      <g data-comet><path d="M-66 0Q-15-1.8 0 0Q-15 1.8-66 0" fill="#f9c171" opacity=".74"/>${star(0,0,6,'#fff5cc')}</g>
      <path fill="#153d52" opacity=".65" d="M0 273 33 267 78 276 127 257 177 269 230 254 288 272 343 249 385 264 421 259 485 270 556 235 600 250V300H0Z"/>
      <path fill="#0d273a" d="M0 260 49 281 129 266 156 282 207 269 256 278 290 262 346 282 458 296 539 274 600 243V300H0Z"/>
      <g fill="#071c2c">${repeat(98,i=>{const x=(i*6.3)|0,h=(6+10*rnd()+Math.pow(x/605,6)*38+Math.sin(x*.05)*4).toFixed(2);return `<path d="M${x} 302l-7 0 7-${h} 7 ${h}Z"/>`})}</g>
    </svg>`;
  }
  window.sfShopArt = (root,ready) => {
    root.innerHTML=night()+'<div class="orbits">'+
      [globe,atlas,mapCard,print,observatory].map(draw=>'<div class="orb-object">'+draw()+'</div>').join('')+'</div>';
    const parts=[...root.querySelectorAll('.orb-object')], spin=lunarProjection(root.querySelector('canvas'),ready);
    const stars=root.querySelector('[data-stars]'),comet=root.querySelector('[data-comet]');
    const lens=root.querySelector('[data-lens]'),windows=root.querySelector('[data-windows]');
    const rad=Math.PI/180;
    // Rotate the merchandise into a three-object fan or put one object on display.
    function layout(product,step,lead) {
      const row=[0,1,2,3].filter(k=>k!==product&&k!==lead);
      row.splice(1,0,lead);
      return parts.map((_,k)=>{
        const rank=row.indexOf(k);
        const fan=step===1&&rank>=0;
        const shown=step===1?fan:k===(step===2?4:product);
        if(!shown)return [65,22,.67,13,0,0];
        if(fan){
          const scale=k===0?.61:k===2?.65:.78;
          return [[-72,10,scale*.93,-18,1,1],[0,-4,scale*1.08,1,1,3],[68,11,scale*.93,20,1,2]][rank];
        }
        return [0,0,k===0?.95:1,k===0||k===4?0:-6,1,4];
      });
    }
    function draw(t,poses) {
      const theta=t*.96;
      parts.forEach((el,i)=>{
        const [x,y,s,r,o,z]=poses[i];
        if(o<=.001){el.style.visibility='hidden';return;}
        el.style.visibility='visible';
        el.style.zIndex=z;
        el.style.opacity=o;
        const drift=i===0?0:3*Math.sin(theta+i);
        const lean=i===0||i===4?0:2.5*Math.sin(.86*theta+i);
        el.style.transform=`translate3d(${x/3.2}%,${(y+drift)/3}%,0) rotate(${r+lean}deg) scale(${s})`;
      });
      if(poses[0][4]>.001)spin(t);
      const orbit=theta*.57+3.8;
      const sx=215*Math.cos(orbit),sy=99*Math.sin(orbit);
      comet.setAttribute('transform',`translate(443 149) rotate(-22) translate(${sx} ${sy}) rotate(${Math.atan2(sx*99/215,-sy*215/99)/rad})`);
      stars.setAttribute('opacity',(.76+.23*Math.sin(t*2)).toFixed(3));
      lens.setAttribute('transform',`rotate(${-37+8*Math.sin(t*1.15)} 188 136)`);
      windows.setAttribute('opacity',(.88+.12*Math.cos(t*1.6)).toFixed(3));
    }
    return {layout,draw};
  };
})();

// SignalFeed's little cinema. The transport, light and projected artwork
// have independent clocks. Controls and prices remain ordinary HTML links.
(()=>{
  'use strict';
  const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const star=(x,y,r=6,color='#ffdb8e')=>`<path fill="${color}" d="M${x} ${y-r}q1 ${r} ${r*.78} ${r}Q${x+1} ${y+1} ${x} ${y+r}Q${x-1} ${y+1} ${x-.78*r} ${y}Q${x-1} ${y-1} ${x} ${y-r}"/>`;
  const metal='url(#cinema-brass)',sea='url(#cinema-sea)',gold='#f1b754',mint='#6cdec3',red='#eb754e',cream='#fff0cb',navy='#102f3a';
  const disk=(cx,cy,r,fill,stroke='none',sw=1)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const rect=(x,y,w,h,f,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
  const line=(d,stroke,w=1)=>`<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  const screw=(x,y)=>disk(x,y,4,'#332a22',gold)+line('M'+(x-2)+' '+(y+2)+'l4-4',cream,1.1);
  const grad=(name,values,axis='')=>`<linearGradient id="cinema-${name}" ${axis}>${values.map((c,i)=>`<stop offset="${i/(values.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  function reel(x,y,r){
    return `<g transform="translate(${x} ${y}) scale(${r/50})">
      ${disk(-4,3,50,'#392619','#a67542',2)}
      ${disk(0,0,50,metal,'#ffdc8e',1)}
      ${disk(0,0,46,'url(#cinema-rim)','#75431b',2)}
      ${disk(0,0,41,'none','#fef1bb',1)}
      <g data-wheel>
        ${many(6,i=>`<g transform="rotate(${60*i})">
          ${disk(0,-27.8,11.3,'#f9ca78')}${disk(-.8,-29,11.2,'#462921')}
          ${disk(0,-28,10,'#071c26')}${disk(0,-15,1.35,'#554432')}
        </g>`)}
        ${many(36,i=>`<path transform="rotate(${i*10})" d="M0 -43v-2" stroke="#5e3918" stroke-width="1.6"/>`)}
        ${disk(0,0,11,'#99602d',cream,1.7)}${disk(0,0,7,navy,gold,2)}${screw(0,0)}
      </g>
    </g>`;
  }
  const graph=()=>`<g>${rect(12,12,206,135,'#fcf0d4',6)}
    ${rect(26,24,50,7,navy,2)}${rect(26,37,30,3,'#cd8651',1)}
    ${many(4,i=>line('M26 '+(59+i*22)+'h110','#cbd1bd',1))}
    ${[26,44,36,62,47,70].map((n,i)=>`<g data-column>${rect(27+19*i,126-n,12,n,[red,'#29958c'][i%2],1)}${rect(27+19*i,126-n,12,7,i%2?navy:gold,1)}</g>`).join('')}
    ${line('M26 126h111',navy,1.25)}
    ${disk(177,70,26,'none','#e7be82',10)}
    <circle cx="177" cy="70" r="26" stroke="#095b62" stroke-width="10" fill="none" stroke-dasharray="104 200" transform="rotate(-90 177 70)"/>
    ${many(3,i=>rect(153,108+i*8,51-i*7,3,['#216265',red,'#adbda8'][i],1))}
  </g>`;
  function scale(){
    return `<g>${rect(0,0,230,158,'#16475a')}${disk(115,77,65,'#123c50','#527680')}
    ${star(36,40)}${star(180,27)}${star(201,65,4)}
    <path d="M108 130l5-84h4l5 84z" fill="${gold}"/>${rect(83,131,64,6,metal,3)}
    <g data-balance>
      ${line('M42 50H188',metal,5)}
      ${[50,180].map((x,i)=>`<g transform="translate(${x} 50)"><g data-tray>${line('M-32 50L0 0l32 50',cream,1.6)}
      ${many(i?4:2,j=>rect(-14,43-7*j,28,6,i?gold:mint,3))}
      <path d="M-34 50h68q-34 36-68 0" fill="${i?red:mint}"/></g></g>`).join('')}
    </g>${disk(115,50,6,navy,gold,3)}</g>`;
  }
  const research=()=>`<g>${rect(0,0,230,158,'#eac888')}
    <path d="M17 30L82 17l69 13 62-12v111l-62 13-69-12-65 12z" fill="#fdf3d6"/>
    <path d="M82 17l69 13v112L82 130Z" fill="#d6e4cc"/>
    ${many(10,i=>line('M'+(18+18*i)+' 53q34 18 11 65','#aac6b4',1.2))}
    ${line('M17 58q56 55 85 12t51 6 59 24','#68b4bf',7)}
    ${line('M30 117l39-17 23-42 31 13 41-18 29-4','#ad4b2a',2)}
    ${[30,69,92,123,164,193].map((x,i)=>disk(x,[117,100,58,71,53,49][i],5,red,cream,2)).join('')}
    <g data-loupe>${line('M23 22l35 34',navy,10)}${line('M28 27l29 29',metal,4)}${disk(0,0,36,'#95e8f149',navy,7)}${disk(0,0,32,'none',gold,2)}
    ${line('M-21 -9Q-14 -23 0 -23','white',4)}</g></g>`;
  const info=()=>`<g>${rect(0,0,230,158,'#f6e8c8')}${rect(20,20,114,7,navy,2)}${rect(20,33,61,3,'#c49161')}
    ${many(4,i=>rect(136,57+21*i,11,11,[navy,'#289888',red,gold][i],2)+rect(154,59+i*21,50-i*5,5,'#184b58',1))}
    <g data-iris>${[navy,'#289888',red,gold].map((c,i)=>`<path transform="rotate(${90*i} 71 92)" d="M71 92v-${[40,51,33,47][i]}A${[40,51,33,47][i]} ${[40,51,33,47][i]} 0 0 1 ${71+[40,51,33,47][i]} 92Z" fill="${c}"/>`).join('')}${disk(71,92,16,cream)}${disk(71,92,5,navy)}</g></g>`;
  function sail(){
    return `<g>${rect(0,0,230,158,'url(#cinema-sky)')}${disk(164,73,48,'#ffdd86')}
    ${many(8,i=>line('M113 '+(79+i*5)+'h102','#e97845',.5+i*.36))}
    <path d="M0 92L30 62l43 37 83-12 24 -10 50 23v58H0Z" fill="#a34d39"/>
    <path d="M0 76l14 5 48 23 65 5 50-10 53-37v96H0Z" fill="#183a46"/>
    <path d="M0 109H230V158H0Z" fill="#146779"/>
    <g data-boat><path fill="#102b39" d="M49 108h97l-19 13H61Z"/>
    <path fill="${cream}" d="M95 23Q62 49 53 101l42-7Z"/><path fill="${gold}" d="M99 48l40 52H99Z"/>
    ${line('M97 20v91',cream,2)}<path d="M96 19l-23 4 23 5z" fill="${red}"/></g>
    <g data-waves>${many(7,i=>line('M-35 '+(116+i*7)+'q16-5 32 0t32 0t32 0t32 0t32 0t32 0t32 0t32 0t32 0',i%2?mint:'#11465d',1+i*.15))}</g>
    ${line('M148 36q4-3 8 1 4-5 9-4m13-6q3-2 6 1 3-4 8-3',navy,1.2)}</g>`;
  }
  function projector(){
    return `<svg viewBox="0 0 620 270" xmlns="http://www.w3.org/2000/svg" focusable="false" role="presentation">
      <defs>
        ${grad('brass',['#9f5523','#f0ab4b','#ffe2a3','#d78d36','#844220','#edb969'],'x2=".4" y2="1"')}
        ${grad('rim',['#fdf0b8','#c48039','#f8c078','#fff0ac'],'x2=".9" y2=".53"')}
        ${grad('sea',['#567f87','#203f47','#0d303f','#286474'],'x2=".2" y2="1"')}
        ${grad('sky',['#cb6748','#ffb661','#fcd98a'],'x2="0" y2="1"')}
        <linearGradient id="cinema-beam"><stop stop-color="#ffefaf" stop-opacity=".82"/><stop offset=".22" stop-color="#f2d588" stop-opacity=".3"/><stop offset="1" stop-color="#fff3c9" stop-opacity=".05"/></linearGradient>
        <radialGradient id="cinema-bulb"><stop stop-color="#fff5cf"/><stop offset=".12" stop-color="#ffdc74" stop-opacity=".68"/><stop offset="1" stop-color="#ec993d" stop-opacity="0"/></radialGradient>
        <clipPath id="cinema-gate"><rect width="230" height="158" rx="3"/></clipPath>
      </defs>
      <ellipse cx="134" cy="249" rx="123" ry="9" fill="#03151e"/>
      ${line('M7 249H584','#36575e',.8)}
      <g data-light>
        <path d="M240 146L358 41l230-7v169l-230 6-118-46z" fill="url(#cinema-beam)"/>
        ${line('M243 147L358 40M244 161l113 48','#b49153',1)}
        ${line('M243 147L358 73M244 161l113 39','#a9844b',.6)}
        ${many(29,i=>`<circle data-speck cx="${255+(i*79)%101}" cy="${149+(i*17%43-24)*(1+(i*79%101)/80)}" r="${i%5===0?1.9:.9}" fill="#ffda8e"/>`)}
      </g>
      <g transform="translate(359 45)">
        ${rect(-6,-6,244,172,'#132b38',8)}
        <rect x="-6" y="-6" width="242" height="170" rx="7" fill="none" stroke="#efbb6c" stroke-width="2"/>
        <g clip-path="url(#cinema-gate)">${[graph(),scale(),research(),info(),sail()].map((scene,i)=>`<g data-scene="${i}" opacity="${i?0:1}">${scene}</g>`).join('')}</g>
        ${many(5,i=>disk(92+i*11,185,2,'none','#a9c6c3',1.2))}
        ${disk(92,185,3,gold).replace('<circle','<circle data-dot')}
      </g>
      ${star(295,54,8)}${star(327,208,4)}${star(265,77,3)}${star(313,23,3)}${star(18,124,5)}
      <path d="M43 223h138l14 22H28Z" fill="${sea}" stroke="#be8549" stroke-width="2"/>
      ${rect(24,242,175,6,metal,2)}
      ${rect(33,109,159,119,sea,13)}
      ${rect(46,116,151,108,'#102c36',11)}
      <rect x="44" y="111" width="152" height="113" rx="11" fill="none" stroke="url(#cinema-brass)" stroke-width="3"/>
      ${rect(52,121,135,93,sea,7)}
      ${line('M57 133h125M57 207h125','#92a396')}
      ${many(9,i=>line('M'+(62+i*5)+' 147v35','#091d29',2.9))}
      ${rect(60,192,51,8,metal,1)}${line('M65 196h40',navy,2)}
      ${disk(143,170,27,'#091b25',metal,2)}${disk(143,170,21,'#276275',metal,2)}
      ${many(12,i=>`<path transform="rotate(${i*30} 143 170)" d="M143 150v5" stroke="#fae2ad" stroke-width="1"/>`)}
      <g data-shutter>${disk(143,170,11,metal)}${screw(143,170)}${disk(143,162,2,navy)}</g>
      ${screw(55,125)}${screw(184,125)}${screw(55,213)}${screw(184,213)}
      ${line('M49 135L68 64M138 124l38-60',metal,14)}
      ${line('M30 137L27 76Q28 29 72 28L180 17Q233 30 214 93L200 119','#b89865',2)}
      ${reel(69,74,47)}${reel(174,66,53)}
      ${rect(195,137,33,35,metal,4)}${rect(202,134,20,41,sea,3)}
      ${many(5,i=>line('M'+(204+i*4)+' 136v37','#061e2a',1.5))}
      <path d="M222 138l19-11v55l-19-11Z" fill="${metal}"/>${rect(237,127,8,55,metal,3)}
      <ellipse cx="244" cy="154" rx="5" ry="24" fill="#fff4b9"/>
      ${disk(246,154,50,'url(#cinema-bulb)')}${star(247,154,14,'#fffbd8')}
    </svg>`;
  }
  window.sfLantern=root=>{
    root.innerHTML=projector();
    const all=k=>[...root.querySelectorAll('[data-'+k+']')];
    const wheels=all('wheel'),specks=all('speck'),scenes=all('scene'),columns=all('column'),trays=all('tray');
    const [lamp,shutter,beam,loupe,iris,boat,waves,dot]=['light','shutter','balance','loupe','iris','boat','waves','dot'].map(k=>all(k)[0]);
    const move=(el,value)=>el.setAttribute('transform',value);
    const {sin,cos}=Math;
    let target=0,theta=0;
    const shelf=root.closest('#request');
    const rows=Array.from(shelf.querySelectorAll('li a'));
    const highlight=selected=>rows.forEach((el,i)=>el.classList.toggle('now-showing',selected===i));
    highlight(target);
    let mix=scenes.map((_,i)=>i?0:1), lastMix=mix.slice(),since=0,marker=0;
    return (time,focus)=>{
      const index=focus??[4,0,1,2,3][Math.floor(time/3.6)%5];
      if(index!==target){
        since=time;
        target=index;
        highlight(index);
        lastMix=mix.slice();
        marker=theta;
      }
      const p=Math.min(1,(time-since)/.64),e=p*p*p*(p*(p*6-15)+10);
      theta=marker+(target-marker)*e;
      move(dot,'translate('+theta*11+' 0)');
      scenes.forEach((g,i)=>{
        const a=lastMix[i]+((i===target?1:0)-lastMix[i])*e;
        if(mix[i]===a)return;
        mix[i]=a;g.setAttribute('opacity',a);
        move(g,'translate(0 '+((1-a)*(i===target?7:-7))+')');
      });
      wheels.forEach((g,i)=>move(g,'rotate('+(time*(i?25:29))+')'));
      move(shutter,'rotate('+time*80+' 143 170)');
      lamp.setAttribute('opacity',.92+.065*sin(time*3));
      specks.forEach((q,i)=>move(q,'translate('+5*cos(i+time*.85)+' '+9*sin(31*i+time*.8)+')'));
      if(mix[0])columns.forEach((b,i)=>{
        const s=.86+.17*sin(1.8*time+i*.7);move(b,'translate(0 '+(126*(1-s))+') scale(1 '+s+')');
      });
      if(mix[1]){
        const angle=10*sin(1.7*time);
        move(beam,'rotate('+angle+' 115 50)');trays.forEach(x=>move(x,'rotate('+-angle+')'));
      }
      if(mix[2])move(loupe,'translate('+(110+39*sin(time*1.5))+' '+(74+12*cos(time*2))+')');
      if(mix[3])move(iris,'rotate('+(26*sin(time*1.24))+' 71 92)');
      if(mix[4]){
        move(boat,'translate('+9*sin(time*.78)+' '+2*sin(time*1.8)+') rotate('+3*sin(time*1.5)+' 94 115)');
        move(waves,'translate('+12*sin(time*1.74)+' 0)');
      }
    };
  };
})();

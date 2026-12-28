import {render, formats, euros, standard} from './scene.js';

const byId = id => document.getElementById(id);
const photo = new Image();
photo.src = 'brioche.webp';
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const screens = byId('screens');
const modes = [...document.querySelectorAll('[data-mode]')];
const rates = [...document.querySelectorAll('[data-rate]')];
const player = byId('play'), edit = byId('edit'), change = byId('change');
const amount = byId('price'), info = byId('status'), note = byId('note'), link = byId('mp4');
const panel = [byId('wide'),byId('narrow')];
let cents = standard, mode = 'comptoir', landscape = mode;
let paused = reduce.matches, visible = true, elapsed = 0, lastTick = null, frame;

function draw() {
  for (const screen of panel) {
    if (!screen.clientWidth) continue;
    const which = screen.id === 'narrow' ? 'vitrine' : landscape;
    const [w,h] = formats[which].size;
    const density = Math.min(1,screen.clientWidth * Math.min(2,window.devicePixelRatio || 1.5)/w);
    const pixels = Math.round(w*density);
    if(screen.width !== pixels) {
      screen.width = pixels;
      screen.height = Math.round(h*density);
    }
    render(screen.getContext('2d',{alpha:false}),photo,which,cents,elapsed/8000);
  }
}
function tick(now) {
  if(lastTick === null) lastTick = now;
  if(now-lastTick >= 39) {
    elapsed = (elapsed+now-lastTick)%8000;
    lastTick = now;
    draw();
  }
  frame = requestAnimationFrame(tick);
}
function animate(){
  cancelAnimationFrame(frame);
  lastTick = null;
  player.innerHTML = paused ? '<span aria-hidden="true">▶</span> Lire' : '<span aria-hidden="true">Ⅱ</span> Pause';
  player.setAttribute('aria-label', paused?'Lire les animations':'Mettre les animations en pause');
  draw();
  if(!paused && visible && !document.hidden) frame = requestAnimationFrame(tick);
}
function update() {
  const {name, size, purpose} = formats[mode], preset = rates.some(r=>Number(r.dataset.rate)===cents);
  screens.classList.toggle('portrait',mode==='vitrine');
  modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  rates.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.rate)===cents)));
  const label = 'Brioche à l’orange et café crème à '+euros(cents)+'.';
  panel[0].setAttribute('aria-label',(landscape==='carte'?'Croissant 2,60 €, brioche à l’orange 4,40 €, expresso 2,40 €, café crème 3,60 €. Formule. ':'Au comptoir. ')+label);
  panel[1].setAttribute('aria-label','En vitrine. '+label);
  info.textContent = name+' · '+euros(cents)+' · '+size.join(' × ')+' · 8 s';
  note.textContent = preset ? purpose : 'Aperçu et image fixe à votre prix. Vidéos disponibles à 7,50 € et 6,90 €.';
  link.hidden=!preset;
  if(preset){
    link.href = mode==='comptoir' && cents===standard?'/work/media/demi-jour.mp4':mode+'-'+cents+'.mp4';
    link.download = 'Demi-jour-'+mode+'-'+cents+'.mp4';
  } else link.removeAttribute('href');
  draw();
}
function toggleEntry(open) {
  edit.setAttribute('aria-expanded',String(open));
  change.hidden = !open;
  if(open){
    amount.value=euros(cents).split(' ')[0];
    amount.setCustomValidity('');
    amount.focus();
    amount.select();
  }
}
async function start() {
  const fonts = await Promise.all(['DJdisplay','DJitalic','DJtext'].map(k=>document.fonts.load('64px '+k)));
  if(fonts.some(matches=>!matches.length))return;
  await photo.decode();
  modes.forEach(b=>b.addEventListener('click',()=>{
    mode = b.dataset.mode;
    if(mode!=='vitrine')landscape = mode;
    update();
  }));
  rates.forEach(b=>b.addEventListener('click',()=>{
    cents = Number(b.dataset.rate);
    toggleEntry(false);
    update();
  }));
  edit.addEventListener('click',()=>toggleEntry(change.hidden));
  amount.addEventListener('input',()=>amount.setCustomValidity(''));
  change.addEventListener('submit',e=>{
    e.preventDefault();
    const s = amount.value.trim().replace(',','.');
    const value = Math.round(Number(s)*100);
    if(!/^[0-8](?:\.\d{1,2})?$/.test(s) || value<1 || value>800) {
      amount.setCustomValidity('Indiquez un montant compris entre 0,01 € et 8,00 €.');
      amount.reportValidity();
      return;
    }
    cents = value;
    update();
    toggleEntry(false);
    edit.focus();
  });
  change.addEventListener('keydown',e=>{if(e.key==='Escape'){toggleEntry(false);edit.focus();}});
  player.addEventListener('click',()=>{paused=!paused;animate();});
  reduce.addEventListener('change',()=>{if(reduce.matches){paused=true;animate();}});
  byId('still').addEventListener('click',()=>{
    const out = document.createElement('canvas');
    const filename = 'Demi-jour-'+mode+'-'+cents+'.png';
    [out.width,out.height]=formats[mode].size;
    render(out.getContext('2d'),photo,mode,cents,0);
    out.toBlob(blob=>{
      if(!blob)return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);a.download=filename;
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    },'image/png');
  });
  document.addEventListener('visibilitychange',animate);
  window.addEventListener('resize',draw);
  const observer = new IntersectionObserver(([e])=>{visible=e.isIntersecting;animate();});
  byId('fallback').hidden=true;
  for(const q of ['.edit','.bar','.info','#screens'])document.querySelector(q).hidden=false;
  update();animate();observer.observe(screens);
}
start().catch(()=>{
  byId('hint').textContent='Le duo du matin au comptoir, en boucle et sans son.';
  byId('fallback').hidden=false;
  for(const q of ['.edit','.bar','.info','#screens'])document.querySelector(q).hidden=true;
});

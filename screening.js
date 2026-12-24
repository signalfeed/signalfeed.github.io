// The print, price and contact information are fully usable without motion.
// The native video posters also serve as the reduced-motion version.
(()=>{
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const media=new Map();
  const observer='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    for(const e of entries){
      const item=media.get(e.target);
      item.visible=e.isIntersecting&&e.intersectionRatio>=.12;
      item.sync();
    }
  },{threshold:[0,.12]}) : null;
  function register(el,start,stop){
    const button=el.closest('.short, .projection, .evidence-scene, .ledger-plot')?.querySelector('.film-switch');
    if(!button)return;
    const label=button.dataset.film+' preview';
    const item={visible:!observer,wanted:!reduced.matches,active:false};
    function readout(){
      const verb=item.wanted?'Pause':'Play';
      button.dataset.state=item.wanted?'playing':'paused';
      button.setAttribute('aria-label',verb+' '+label);
      button.title=verb+' '+label;
    }
    item.sync=()=>{
      const on=item.visible&&item.wanted&&!document.hidden;
      if(item.active===on)return;
      item.active=on;
      if(on)start(()=>{
        if(item.active){item.wanted=false;item.sync();readout();}
      });
      else stop();
    };
    button.addEventListener('click',()=>{item.wanted=!item.wanted;readout();item.sync()});
    reduced.addEventListener?.('change',()=>{
      if(reduced.matches){
        item.wanted=false;readout();item.sync();
        el.classList.remove('has-reel');
      }
    });
    button.textContent='';
    button.hidden=false;
    media.set(el,item);
    readout();
    if(observer)observer.observe(el);
    else item.sync();
  }
  document.addEventListener('visibilitychange',()=>media.forEach(s=>s.sync()));
  window.addEventListener('pageshow',()=>media.forEach(s=>s.sync()));
  for(const v of document.querySelectorAll('[data-loop]')){
    let attempt=0;
    register(v,fail=>{
      const id=++attempt;
      v.muted=true;
      if(!v.hasAttribute('src'))v.src=v.dataset.loop;
      v.play()?.catch(()=>{if(attempt===id)fail()});
    },()=>{++attempt;v.pause()});
  }
  for (const stage of document.querySelectorAll('.evidence-scene, .ledger-plot')){
    register(stage,()=>stage.classList.add('has-reel','in-frame'),()=>stage.classList.remove('in-frame'));
  }
  const screen=document.querySelector('[data-lantern]');
  if(screen&&window.sfLantern){
    const draw=window.sfLantern(screen);
    let time=0, id=0, last, pointer=null, focus=null;
    const tick=now=>{
      if(last!==undefined)time+=Math.min(70,now-last)/1000;
      last=now;draw(time,focus??pointer);
      id=requestAnimationFrame(tick);
    };
    for(const [i,link] of [...document.querySelectorAll('#request li a')].entries()){
      link.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')pointer=i});
      link.addEventListener('pointerleave',()=>{pointer=null});
      link.addEventListener('focus',()=>{focus=i});
      link.addEventListener('blur',()=>{focus=null});
    }
    screen.parentElement.hidden=false;
    draw(0,0);
    register(screen,()=>{last=undefined;id=requestAnimationFrame(tick)},()=>cancelAnimationFrame(id));
  }
  // These are short, one-time readings. No scroll listener, lock or
  // choreography on text, inputs or keyboard focus.
  if(!reduced.matches && observer){
    const once=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){
        e.target.classList.add('sf-entered');
        once.unobserve(e.target);
      }
    },{rootMargin:'0px 0px -5% 0px'});
    document.querySelectorAll('.stat-copy, .service, .scope-list, .promise, #home-planner, .guide, .cta, .step').forEach(e=>once.observe(e));
  }
})();

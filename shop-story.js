// A continuous story of the selected month. Only Pause or a reduced-motion
// preference stops playback. Offscreen frames consume no animation time.
(() => {
  'use strict';
  const names='January February March April May June July August September October November December'.split(' ');
  const plurals=['moon globes','star atlases','sky maps','orbit prints'];
  const dollars=n=>'$'+(Math.abs(n)/100).toLocaleString('en-AU',{minimumFractionDigits:n%100?2:0,maximumFractionDigits:2});
  const signed=n=>(n>0?'+':n<0?'−':'')+dollars(n);
  // Each chapter has an editorial focus, a counterpoint and a payoff.
  // All headline numbers and comparisons still use the same workbook rows.
  const chapters=[
    [1, 'Eight atlases sold, one shy of the top spot.', 'Prints led with nine. Globes earned the most.', 'Track units and sales separately.'],
    [3, 'Ten extra prints made up 91% of the gain.', 'Four more maps, one fewer atlas.', 'Prints drove nearly all the growth.'],
    [1, 'A three-way tie. Atlases, maps and globes sold 12 each.', 'Five extra globes brought in $245.', 'Same units, different sales. Check the mix.'],
    [3, 'Print sales fell from 18 to just six.', 'One extra atlas was the only gain.', 'Check why print sales slowed.'],
    [2, 'Maps led with 14 sold, yet earned just $126.', 'Six globes brought in more than twice that.', 'More items, less money. Check the mix.'],
    [0, 'Eight extra globes kept June ahead.', 'Print sales fell from 13 to just two.', 'Nine fewer items sold. Globes lifted sales.'],
    [2, '20 maps sold, their best month all year.', 'Nine extra atlases couldn’t cover six fewer globes.', 'Six more items, less revenue per item.'],
    [3, 'Prints jumped from two sold to 13.', 'Globes gained $196. Maps lost $63.', 'Prints led the year’s biggest rebound.'],
    [1, 'Seven fewer atlases sold after a record 19.', 'Prints and maps fell. Globes held steady.', 'Globe sales held. Check the other lines.'],
    [0, 'Two fewer globes cost the shop $98 in sales.', 'Maps and atlases gained $34. Prints lost $49.', 'Map gains couldn’t offset fewer globes.'],
    [2, 'Map sales jumped from five to 19.', 'Six more globes brought in $294.', 'Globes earned more. Maps led in units.'],
    [3, 'Print sales grew from eight to 14.', 'Globes and atlases tied at 17 each.', 'Prints drove 75% of the final gain.']
  ];
  window.sfShopFocus=month=>chapters[month][0];
  function scenes({rows,products,months},month,p) {
    const row=rows[month], prior=rows[month-1];
    const changes=row.revenue.map((v,i)=>v-(prior?.revenue[i]||0));
    const net=row.total-(prior?.total||0), rest=net-changes[p];
    const other=changes.map((v,i)=>({i,v})).filter(x=>x.i!==p).sort((a,b)=>Math.abs(b.v)-Math.abs(a.v))[0];
    const units=row.units[other.i]-(prior?.units[other.i]||0);
    const change=units===0?'Unit sales held steady.':`${Math.abs(units)} ${units>0?'more':'fewer'} ${Math.abs(units)===1?products[other.i].toLowerCase():plurals[other.i]} sold.`;
    const amount=prior?signed:dollars;
    const [focus,first,second,third]=chapters[month];
    const items=[
      [products[p],products[p]+' sales',amount(changes[p]),prior?
        `${prior.units[p]} sold in ${names[month-1]}. ${row.units[p]} in ${names[month]}.`:
        `${row.units[p]} of ${row.count} items sold.`],
      ['Other items','Other products',amount(rest),prior?change:`${row.count-row.units[p]} items across three products.`],
      [prior?'Net change':'All sales',prior?'Shop sales':'January sales',amount(net),prior?
        `From ${dollars(prior.total)} to ${dollars(row.total)}.`:'First month on record.']
    ];
    if(p===focus) [first,second,third].forEach((phrase,i)=>{items[i][3]=phrase;});
    return {lead:other.i,items};
  }
  const ease=x=>x*x*x*(10+x*(-15+6*x));
  const phases=[0,4.2,8.4,13];
  window.sfShopStory=(sheet,source)=>{
    const get=k=>sheet.querySelector('[data-'+k+']');
    const stage=get('theatre'),play=get('play'),tabs=[...get('beats').querySelectorAll('button')];
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible=false, running=!motion.matches, frame=0, last=null;
    let world=0, clock=0, step=0, product=0, lead=1, story, pose, transition;
    const art=window.sfShopArt(get('art'),()=>{if(pose)art.draw(world,pose);});
    function text() {
      const [,title,number,detail]=story[step];
      get('subject').textContent=title;
      get('amount').textContent=number;
      get('amount').dataset.sign=number[0]==='−'?'negative':'positive';
      get('amount').dataset.length=number.length;
      get('detail').textContent=detail;
    }
    function readout() {
      play.dataset.state=running?'pause':'play';
      const label=running?'Pause':'Play';
      play.setAttribute('aria-label',label+' sales story');
      get('action').textContent=label;
      tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===step)));
    }
    function progress() {
      const pct=Math.max(0,Math.min(1,(clock-phases[step])/(phases[step+1]-phases[step])));
      tabs.forEach((tab,i)=>tab.style.setProperty('--elapsed',String(i===step?pct:i<step?1:0)));
    }
    function schedule() {
      if(frame || !visible || document.hidden || (!running&&!transition))return;
      frame=requestAnimationFrame(tick);
    }
    function setPose(r) {
      const {from,to}=transition;
      const a=ease(r);
      pose=to.map((end,i)=>{
        const start=from[i];
        const entering=start[4]<end[4], leaving=start[4]>end[4];
        const delay=step===1 ? .12+.065*end[5] : .15;
        const h=entering?ease(Math.max(0,(r-delay)/(1-delay))):leaving?ease(Math.min(1,r/.76)):a;
        return end.map((value,k)=>{
          if(k===5)return entering||!leaving?value:start[k];
          // A departing object continues off to the left of its track.
          if(leaving&&k===0)value=start[0]-55;
          if(entering&&start[4]===0&&step===1&&k===0)return value*h;
          if(entering&&start[4]===0&&step===1&&k===3)return value*h;
          if(entering&&start[4]===0&&step===1&&k===2)return value*(.5+.5*h);
          if(leaving&&k===3)value=-13;
          return start[k]+h*(value-start[k]);
        });
      });
      // No position jump in the reading area when digit counts change.
      const caption=get('caption');
      if(r>=.42&&!transition.swapped){text();transition.swapped=true;}
      const f=r<.42?1-ease(r/.42):ease((r-.42)/.58);
      caption.style.opacity=f;
      caption.style.transform='translateY('+((r<.42?-1:1)*8*(1-f))+'px)';
      if(r>=1){pose=to;transition=null;}
    }
    function go(i,immediate=false,direct=false) {
      step=i;
      const to=art.layout(product,step,lead);
      stage.dataset.beat=step;
      if(!pose||immediate||motion.matches||!visible){
        pose=to;transition=null;
        get('caption').style.opacity=1;get('caption').style.transform='none';
        text();art.draw(world,pose);
      }else{
        transition={from:pose,to,elapsed:0,duration:direct?.56:1.06,swapped:false};
      }
      progress();readout();schedule();
    }
    function tick(time) {
      frame=0;
      if(!visible||document.hidden){last=null;return;}
      const dt=last===null?0:Math.min(.07,(time-last)/1000);
      last=time;
      if(running) {
        clock+=dt;
        if(clock>=phases[3]){
          clock-=phases[3];
          go(0);
        }else if(step<2 && clock>=phases[step+1])go(step+1);
        if(!motion.matches)world+=dt;
        progress();
      }
      if(transition){
        transition.elapsed+=dt;
        setPose(Math.min(1,transition.elapsed/transition.duration));
      }
      if(!motion.matches)art.draw(world,pose);
      if(!transition&&!running)last=null;
      schedule();
    }
    function halt() {
      if(frame)cancelAnimationFrame(frame);
      frame=0;last=null;
    }
    function manual(i) {
      clock=phases[i];
      go(i,false,true);
      get('narration').textContent=story[i].slice(1).join(' ');
    }
    play.addEventListener('click',()=>{
      if(running){
        running=false;halt();readout();schedule();return;
      }
      running=true;
      readout();schedule();
    });
    tabs.forEach((b,i)=>b.addEventListener('click',()=>manual(i)));
    motion.addEventListener?.('change',()=>{
      if(motion.matches){running=false;halt();go(step,true);}
    });
    document.addEventListener('visibilitychange',()=>document.hidden?halt():schedule());
    if ('IntersectionObserver' in window) {
      const observer=new IntersectionObserver(entries=>{
        visible=entries[entries.length-1].intersectionRatio>=.32;
        if(!visible){halt();return;}
        schedule();
      },{threshold:[0,.32]});
      observer.observe(stage);
    }else visible=true;
    return (i,p)=>{
      product=p;
      ({lead,items:story}=scenes(source,i,p));
      const range=i?source.months[i-1]+' → '+source.months[i]:names[i];
      get('range').textContent=range;
      stage.dataset.month=source.months[i];
      get('beats').setAttribute('aria-label','Sales in Australian dollars, '+range);
      tabs.forEach((tab,k)=>{
        tab.querySelector('span').textContent=story[k][0];
        tab.querySelector('b').textContent=story[k][2];
        tab.setAttribute('aria-label',story[k].slice(1).join(' '));
      });
      if(pose)manual(0);
      else go(0,true);
      get('theatre').hidden=get('beats').hidden=false;
      sheet.classList.add('illustrated');
    };
  };
})();

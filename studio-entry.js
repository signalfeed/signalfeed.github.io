(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const form = el('project-request');
  if (!form.dataset.ready) return;
  const params = new URLSearchParams(location.search);
  const catalog = window.sfCatalog || [];
  const byId = id => catalog.find(item => item.id === id);
  const mode = el('entry-mode'), basketRoot = el('basket'), pane = el('quote-pane');
  const dialog = el('samples'), open = el('open-samples');
  const initial = form.elements.service.value;
  const examples = [
    ['campaign','Ad results','Ad performance analysis','Compare existing booking figures by device. All figures and ads are fictional.',window.sfInteractive?.campaign],
    ['tickets','Ticket model','Concert ticket planner','Edit seats or prices to see what it would take to hit a sales target. Fictional concert.',window.sfInteractive?.tickets],
    ['routes','Dispatch','Delivery planner','Choose a route, then select a stop on the map or in the list. Fictional routes and times.',window.sfRouteDemo],
    ['sales','Sales','Sales dashboard','Filter 96 fictional sales by month and region. Download the Excel workbook to explore the rows.',window.sfSalesDemo],
    ['pricing','Pricing','Discount analysis','At A$44.10 instead of A$49, a fictional store needs 148 lamp sales instead of 133 to protect revenue.'],
    ['mix','Product mix','Product mix','In this fictional store, desk lamps account for 52.1% of revenue and 24.8% of units sold.'],
    ['infographic','Visual','Monthly sales graphic','This fictional example shows lamp revenue rising from 33% of sales in May to 74% in June.'],
    ['research','Research','Scenario comparison','Five Berkeley Lab scenarios for US data center electricity use in 2030 span 578 to 782 TWh.'],
    ['dashboard','Workbook','Sales workbook','Desk lamps generated 52.1% of revenue across 96 fictional transactions.'],
    ['city','Illustration','City illustration','Concept illustration of a fictional city and its transit connections.']
  ].filter(item => item.length === 4 || typeof item[4] === 'function');
  let reference, basket, selected = [], carriedService = false;
  function summary() {
    el('reference-block').hidden = !reference;
    el('reference-name').textContent = reference ? 'Example · ' + reference : '';
    el('selection-block').hidden = !selected.length;
    el('brief-summary').hidden = !reference && !selected.length;
    const list = el('selection-list');
    list.replaceChildren();
    selected.forEach(id => {
      const item = byId(id);
      const li = document.createElement('li');
      li.textContent = item.title + (item.price ? ' · $'+item.price : ' · custom quote');
      list.append(li);
    });
  }
  window.sfBriefExtras = () => {
    const result = {};
    if (reference) result.reference = reference;
    if (selected.length) result.basket = selected.map(id => {
      const item=byId(id);
      return item.title + (item.price ? ' ($'+item.price+' USD)' : ' (custom quote)');
    }).join('\n');
    return result;
  };
  function changeMode(build, focus=false) {
    if (form.dataset.sent || (build && !basket)) return;
    if (build && !carriedService) {
      const item=byId(form.elements.service.value);
      if (item && item.price && !item.ready && !basket.items().includes(item.id)) basket.toggle(item.id);
      carriedService=true;
    }
    if (!build && basket) {
      selected=basket.items();
      if (selected.length || (carriedService && byId(form.elements.service.value))) window.sfQuoteMode();
      summary();
    }
    el('mode-build').setAttribute('aria-pressed',String(build));
    el('mode-quote').setAttribute('aria-pressed',String(!build));
    pane.hidden=build;
    basketRoot.hidden=!build;
    if (focus) {
      el(build?'mode-build':'brief-title').focus({preventScroll:true});
      mode.scrollIntoView({block:'nearest'});
    }
  }
  el('remove-reference').addEventListener('click',()=>{reference=null;summary();form.elements.message.focus()});
  el('edit-basket').addEventListener('click',()=>changeMode(true,true));
  const freeze = () => { if (form.elements.message.disabled) return true; return Boolean(form.dataset.sent); };
  if (window.sfBasket && catalog.length) {
    basket=window.sfBasket(basketRoot,()=>{if(!freeze())changeMode(false,true)});
    mode.hidden=false;
    el('mode-build').addEventListener('click',()=>{if(!freeze())changeMode(true)});
    el('mode-quote').addEventListener('click',()=>{if(!freeze())changeMode(false)});
    const counter=el('basket-count');
    const sync=()=>{
      const ids=basket.items();
      counter.textContent=String(ids.length);
      counter.hidden=!ids.length;
    };
    new MutationObserver(sync).observe(basketRoot,{attributes:true,attributeFilter:['data-count']});
    const ideas=[
      ['Plan a promotion', 'See the sales lift you’d need before you change a price.', 'dashboard','pricing'],
      ['Make the case', 'Compare published figures, then show the finding that matters.', 'research','infographic'],
      ['Share the results', 'Explore the sales numbers and take one clear visual into the meeting.', 'dashboard','infographic']
    ];
    const starter=document.createElement('div');
    starter.className='starter';
    starter.innerHTML='<p>Add two related deliverables at their standard prices. Shared items count once.</p>';
    const pairs=[];
    for (const [title,why,a,b] of ideas) {
      const button=document.createElement('button');
      button.type='button';
      const first=byId(a),second=byId(b);
      button.innerHTML=`<span class="pair-art"><img src="assets/studio/item-${a}.svg" alt=""><img src="assets/studio/item-${b}.svg" alt=""></span><span><b>${title}</b>${why}<small>${first.title} + ${second.title}</small></span><strong>$${first.price+second.price}</strong>`;
      pairs.push({button,first,second});
      button.addEventListener('click',()=>{
        for(const key of [a,b]) if(!basket.items().includes(key))basket.toggle(key);
        refreshPairs();
      });
      starter.append(button);
    }
    function refreshPairs() {
      for(const {button,first,second} of pairs) {
        const left=[first,second].filter(x=>!basket.items().includes(x.id));
        button.querySelector('strong').textContent=left.length ? '+ $'+left.reduce((n,i)=>n+i.price,0) : 'Added ✓';
        button.setAttribute('aria-disabled',String(!left.length));
        button.setAttribute('aria-label',left.length ? 'Add '+left.map(i=>i.title).join(' and ')+' for $'+left.reduce((n,i)=>n+i.price,0) : 'Both items added. Remove individual items in your basket.');
      }
    }
    const options=basketRoot.querySelector('.sb-list');
    const groups=[...basketRoot.querySelectorAll('.sb-group')];
    const filter=document.createElement('div');
    filter.className='browse';
    filter.setAttribute('role','group');
    filter.setAttribute('aria-label','Filter basket options');
    const guide=basketRoot.querySelector('.sb-guide');
    const names=['Services','Custom','Buy now','Pairs'];
    const prompts=['Select a title for scope and timing. Prices in USD.','Choose what fits. We’ll quote the exact scope and timing by email.','Pay for an individual item on Stripe or request one quote for the set. Prices in USD.',''];
    function groupAt(i) {
      groups.forEach((group,n)=>{group.hidden=i!==n});
      guide.hidden=i===3;
      guide.textContent=prompts[i];
      starter.hidden=i!==3;
      [...filter.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      transition(i===3?starter:groups[i]);
    }
    names.forEach((text,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=text;
      b.addEventListener('click',()=>groupAt(i));filter.append(b);
    });
    options.append(starter);
    basketRoot.prepend(filter);
    refreshPairs();
    new MutationObserver(refreshPairs).observe(basketRoot,{attributes:true,attributeFilter:['data-count']});
    groupAt(params.get('mode')==='buy'?2:0);
    if (['basket','buy'].includes(params.get('mode'))) {
      document.documentElement.setAttribute('data-buy-first','');
      changeMode(true);
    }
  }
  const stories = {
    tickets:['Pricing × Planning','Can we reach <em>$150,000?</em>'],
    campaign:['Marketing × Statistics','Which ad led <em>on bookings?</em>'],
    routes:['Operations × Mapping','Where’s the <em>next stop?</em>'],
    sales:['Sales × Visualization','Which product <em>carries sales?</em>']
  };
  const storyKeys=Object.keys(stories).filter(k=>examples.some(e=>e[0]===k));
  let scene=initial==='dashboard'?'sales':initial==='infographic'?'campaign':'tickets';
  let current=0, split=false;
  const pad=n=>String(n).padStart(2,'0');
  function transition(box, direction=1) {
    if (box.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      box.getAnimations?.().forEach(a=>a.cancel());
      box.animate([{opacity:.22,transform:'translateX('+direction*7+'px) scale(.995)'},{opacity:1,transform:'none'}],
        {duration:365,easing:'cubic-bezier(.22,.75,.24,1)'});
    }
  }
  function feature(dir) {
    if(!storyKeys.length)return;
    const ix=(Math.max(0,storyKeys.indexOf(scene))+dir+storyKeys.length)%storyKeys.length;
    scene=storyKeys[ix];
    const [discipline,title]=stories[scene];
    el('feature-field').textContent=pad(ix+1)+' / '+discipline;
    const box=el('feature-story');
    let content;
    if (scene==='campaign') {
      content=`<div class="ad-pair">${[0,1].map(i=>`<div>${window.sfInteractive.poster(i)}<p>Ad ${i?'B':'A'}<b data-book></b></p></div>`).join('')}</div>
        <div class="ad-switch" role="group" aria-label="Booking rate comparison"><button type="button">All visits</button><button type="button">Equal device mix</button></div>
        <p id="takeaway" aria-live="polite"></p>`;
    } else if (scene==='tickets') {
      content=`<div class="mini-venue" aria-hidden="true"></div>
        <div class="venue-totals"><span>Gross ticket sales</span><b id="gross-readout"></b></div>
        <div class="ad-switch" role="group" aria-label="Concert sales scenario"><button type="button">Current sales</button><button type="button">Add 262 Floor tickets</button></div>
        <p id="takeaway" aria-live="polite"></p>`;
    } else if(scene==='routes'){
      content=`<div class="mini-city"><span>3 routes · 15 stops</span></div>
        <p class="proof">Select a stop on a courier’s route to see the arrival time and the number of parcels due.</p>`;
    } else {
      content=`<div class="mini-sales">${[['Revenue',52.1],['Units',24.8]].map(([label,n])=>`<div>${label} <b>${n}%</b><div><i style="width:${n}%"></i></div></div>`).join('')}</div><p class="proof">Desk lamps bring in over half of revenue on fewer than a quarter of units. Filter the sales to see where that changes.</p>`;
    }
    box.innerHTML='<h2>'+title+'</h2>'+content;
    if (scene==='campaign') {
      const buttons=box.querySelectorAll('button');
      function flip(which) {
        split=which;
        box.querySelectorAll('[data-book]').forEach((b,i)=>b.textContent=window.sfInteractive.compare(i,split?3:0).rate.toFixed(1)+'%');
        buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===split)));
        el('takeaway').textContent=split?'Ad B takes the lead when both ads get equal shares of mobile and desktop visits.':'Ad A had the higher booking rate. Compare both ads with the same share of desktop and mobile traffic.';
        transition(box.querySelector('.ad-pair'),split?1:-1);
      }
      buttons.forEach((b,i)=>b.addEventListener('click',()=>flip(!!i)));
      flip(split);
    }
    if (scene==='tickets') {
      const buttons=box.querySelectorAll('button');
      function project(add) {
        const rows=[[924+(add?262:0),68],[468,94],[75,145],[303,48]];
        const result=window.sfInteractive.evaluate(rows,150000);
        const plan=box.querySelector('.mini-venue');
        plan.innerHTML=window.sfInteractive.venue(rows);
        el('gross-readout').textContent='$'+result.gross.toLocaleString('en-US');
        el('takeaway').textContent=add?'At $68 each, those tickets put the show $59 over target with 14 Floor seats left.':'The show is $17,757 short. Only the Floor has enough seats left to close that gap on its own.';
        buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===add)));
        transition(plan,add?1:-1);
      }
      buttons.forEach((button,i)=>button.addEventListener('click',()=>project(!!i)));
      project(false);
    }
    el('feature').hidden=false;
    if(dir)transition(box,dir);
  }
  el('feature-back').addEventListener('click',()=>feature(-1));
  el('feature-next').addEventListener('click',()=>feature(1));
  feature(0);
  if (typeof dialog.showModal !== 'function') return;
  const buttons=[],mounted=new Map(), stage=el('demo-work'), art=el('art-work'), scroller=el('lab-scroll');
  function show(index,direction=1) {
    current=(index+examples.length)%examples.length;
    const [key,,title,desc,fn]=examples[current];
    el('sample-position').textContent=pad(current+1)+' / '+pad(examples.length)+'  ·  '+title;
    el('sample-text').textContent=desc;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)));
    const rail=el('lab-tabs');
    const active=buttons[current];
    if (active.offsetLeft < rail.scrollLeft || active.offsetLeft+active.offsetWidth>rail.scrollLeft+rail.clientWidth)
      rail.scrollLeft=active.offsetLeft-(rail.clientWidth-active.offsetWidth)/2;
    stage.hidden=!fn;art.hidden=!!fn;
    if (fn) {
      if (!mounted.has(key)) {
        const view=document.createElement('div');
        fn(view);mounted.set(key,view);
      }
      stage.replaceChildren(mounted.get(key));
    } else {
      const img=el('sample-art');
      img.alt=desc;
      img.src=key==='city'?'assets/studio/night-network.webp':'assets/studio/'+key+'.png';
    }
    scroller.scrollTop=0;
    transition(fn?stage:art,direction);
  }
  examples.forEach(([key,label],i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.addEventListener('click',()=>show(i,i<current?-1:1));
    buttons.push(b);el('lab-tabs').append(b);
  });
  function launch(key) {
    dialog.showModal();
    show(Math.max(0,examples.findIndex(e=>e[0]===key)));
  }
  open.hidden=false;
  el('small-demo').addEventListener('click',()=>launch(scene));
  open.addEventListener('click',()=>launch(scene));
  el('sample-close').addEventListener('click',()=>dialog.close());
  el('sample-use').addEventListener('click',()=>{
    if(freeze())return;
    reference=examples[current][2];dialog.close();
    changeMode(false,true);summary();
    form.elements.message.focus();
  });
  el('sample-back').addEventListener('click',()=>show(current-1,-1));
  el('sample-next').addEventListener('click',()=>show(current+1));
  dialog.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,select,textarea,#demo-work'))return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      const step=e.key==='ArrowLeft'?-1:1;
      show(current+step,step);
      if(el('lab-tabs').contains(e.target))buttons[current].focus();
    }
  });
  const demo=params.get('example');
  if(examples.some(e=>e[0]===demo))launch(demo);
})();

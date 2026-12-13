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
  const serviceItem = () => {
    const key=form.elements.service.value;
    const names={deck:'presentation',reporting:'monthly',prices:'cleanup',excel:'automation'};
    return byId(Object.hasOwn(names,key)?names[key]:key);
  };
  const examples = [
    ['campaign','Ad results','Ad performance analysis','Compare existing booking figures by device. All figures and ads are fictional.',window.sfInteractive?.campaign],
    ['tickets','Ticket model','Concert ticket planner','Edit seats or prices to see what it would take to hit a sales target. Fictional concert.',window.sfInteractive?.tickets],
    ['routes','Dispatch','Delivery planner','Choose a route, then select a stop on the map or in the list. Fictional routes and times.',window.sfRouteDemo],
    ['sales','Sales','Sales dashboard','Filter 96 fictional sales by month and region. Download the Excel workbook to explore the rows.',window.sfSalesDemo],
    ['inventory','Stock planner','Inventory reorder planner','Fictional product. Change the time to delivery or daily demand to see how many cases to order.',window.sfInventoryDemo],
    ['pricing','Pricing','Discount analysis','A 10% discount means selling 15 more units to match the original revenue. Fictional sales in Australian dollars.'],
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
      const item=serviceItem();
      if (item && !item.ready && !basket.items().includes(item.id)) basket.toggle(item.id);
      carriedService=true;
    }
    if (!build && basket) {
      selected=basket.items();
      if (selected.length || (carriedService && serviceItem())) window.sfQuoteMode();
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
      ['Present a monthly review', 'Show where results diverged from budget and turn the main exceptions into slides.', 'variance','presentation'],
      ['Set stock targets', 'Pair reorder quantities with a monthly report so you can update your next order.', 'inventory','monthly'],
      ['Make the case', 'Compare published figures, then show the finding that matters.', 'research','infographic'],
      ['Share the results', 'Explore the sales numbers and take one clear visual into the meeting.', 'dashboard','infographic']
    ];
    const starter=document.createElement('div');
    starter.className='starter';
    starter.innerHTML='<p>Choose a pair to add both items. Shared items count once.</p>';
    const pairs=[];
    for (const [title,why,a,b] of ideas) {
      const button=document.createElement('button');
      button.type='button';
      const first=byId(a),second=byId(b);
      button.innerHTML=`<span class="pair-art"><img src="assets/studio/item-${a}.svg" alt=""><img src="assets/studio/item-${b}.svg" alt=""></span><span><b>${title}</b>${why}<small>${first.title} + ${second.title}</small></span><strong></strong>`;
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
        const quoted=left.some(i=>i.price===null);
        const amount=quoted?'By quote':'$'+left.reduce((n,i)=>n+i.price,0);
        button.querySelector('strong').textContent=left.length ? (quoted?amount:'+ '+amount) : 'Added ✓';
        button.setAttribute('aria-disabled',String(!left.length));
        button.setAttribute('aria-label',left.length ? 'Add '+left.map(i=>i.title).join(' and ')+(quoted?' for a written quote':' for '+amount) : 'Both items added. Remove individual items in your selection.');
      }
    }
    const options=basketRoot.querySelector('.sb-list');
    const groups=[...basketRoot.querySelectorAll('.sb-group')];
    const filter=document.createElement('div');
    filter.className='browse';
    filter.setAttribute('role','group');
    filter.setAttribute('aria-label','Filter services');
    const guide=basketRoot.querySelector('.sb-guide');
    const names=['Services','Operations','PDF check','Pairs'];
    const prompts=['Select a service to add it. Select again to remove it. Prices in US dollars.','Choose the work you need. We’ll quote the scope and timing by email.','Select the report to pay by card or include it in a quote.',''];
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
    const inventoryFirst=params.get('mode')==='operations' || ['reporting','prices','inventory','excel'].includes(initial);
    groupAt(params.get('mode')==='buy'?2:inventoryFirst?1:0);
    if (['services','basket','buy','operations'].includes(params.get('mode'))) {
      changeMode(true);
    }
  }
  const scene=initial==='dashboard'?'sales':initial==='inventory'?'inventory':initial==='scenario'?'tickets':'routes';
  let current=0;
  const pad=n=>String(n).padStart(2,'0');
  function transition(box, direction=1) {
    if (box.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      box.getAnimations?.().forEach(a=>a.cancel());
      box.animate([{opacity:.22,transform:'translateX('+direction*7+'px) scale(.995)'},{opacity:1,transform:'none'}],
        {duration:365,easing:'cubic-bezier(.22,.75,.24,1)'});
    }
  }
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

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
  // The order-details link is for an existing checkout, with payment verified separately.
  if (initial === 'sizingdetails' || initial === 'pdfinventorydetails') {
    el('page-title').textContent = initial === 'sizingdetails' ? 'PDF estimate details' : 'PDF inventory details';
    el('brief-title').textContent = 'Send your website details';
    for (const id of ['entry-mode','intro-copy','service-picker','service-label','expectations','open-samples']) el(id).hidden = true;
    return;
  }
  const serviceItem = () => {
    const key=form.elements.service.value;
    const names={deck:'presentation',reporting:'monthly',prices:'cleanup',excel:'automation'};
    return byId(Object.hasOwn(names,key)?names[key]:key);
  };
  const examples = [
    ['sales','Sales dashboard','Excel sales dashboard','Filter 96 fictional planetarium shop sales by month and region. The workbook includes the source rows.',window.sfSalesDemo],
    ['slides','PowerPoint','Supplier update for a meeting','One slide from a fictional price review. Of four matched products, two rose in price, one fell and one stayed flat.'],
    ['inventory','Inventory','Inventory reorder report','Adjust daily demand and delivery time to see how many cases to order. Fictional inventory.',window.sfInventoryDemo],
    ['prices','Price lists','Supplier price comparison','Two fictional price lists. Four matches cost $2.48 less in total for one of each item. Three issues need a decision before updating prices.'],
    ['research','Research','Market research brief','Five Berkeley Lab scenarios for US data center electricity use in 2030 range from 578 to 782 TWh.'],
    ['infographic','Infographic','Monthly sales infographic','In this fictional shop, moon globe sales rose by $392 while other sales fell by $355. The net gain was $37.']
  ].filter(item => item.length === 4 || typeof item[4] === 'function');
  let reference, basket, selected = [], carriedService = false;
  function summary() {
    el('reference-block').hidden = !reference;
    el('reference-name').textContent = reference ? 'Example · ' + reference : '';
    el('selection-block').hidden = !selected.length;
    el('delivery-summary').hidden = !selected.length || !form.elements.encrypted_delivery?.checked;
    el('delivery-summary').textContent = 'Encrypted package requested · format and password handoff to be agreed.';
    el('invoice-preview').hidden = !selected.includes('invoices');
    el('brief-summary').hidden = !reference && !selected.length;
    const list = el('selection-list');
    list.replaceChildren();
    selected.forEach(id => {
      const item = byId(id);
      const li = document.createElement('li');
      li.textContent = item.title + (item.price ? ' · $'+item.price+(item.packageScope?' package':'') : ' · custom quote');
      list.append(li);
    });
  }
  // Accept only a published catalogue key. Arbitrary links never supply a buyer's text.
  const workKey = params.get('work');
  const fromWork = workKey && window.sfWork && Object.hasOwn(window.sfWork,workKey);
  if (fromWork && !params.has('mode')) {
    reference = window.sfWork[workKey];
    summary();
  }
  window.sfDeliverySummary = summary;
  window.sfBriefExtras = () => {
    const result = {};
    if (reference) result.reference = reference;
    if (fromWork && reference === window.sfWork[workKey]) result.entry = 'Portfolio / ' + workKey;
    if (initial==='jobs' && params.get('from')==='jobs-guide') result.entry='Job data guide';
    if (initial==='invoices' && params.get('from')==='invoice-example') result.entry='Invoice comparison example';
    if (initial==='reporting' && params.get('from')==='monthly-guide') result.entry='Monthly Excel guide';
    if (selected.length) result.basket = selected.map(id => {
      const item=byId(id);
      return item.title + (item.price ? ' ($'+item.price+' USD'+(item.packageScope?' package':'')+')' : ' (custom quote)');
    }).join('\n');
    return result;
  };
  let guide;
  function changeMode(build, focus=false) {
    if (freeze() || (build && !basket)) return;
    guide?.leave();
    // Mirror only when crossing modes. Never send an inquiry on selection.
    if (basket && build !== pane.hidden) {
      for (const name of ['message','email']) {
        const field=el('selection-'+name);
        if (build) field.value=form.elements[name].value;
        else {
          form.elements[name].value=field.value;
          form.elements[name].setCustomValidity('');
          field.value='';
        }
      }
    }
    if (basket && build !== pane.hidden) {
      const encrypted=el('selection-encrypted-delivery');
      if (build) {
        encrypted.checked=Boolean(form.elements.encrypted_delivery?.checked);
        basket.refresh();
      } else if (form.elements.encrypted_delivery) form.elements.encrypted_delivery.checked=encrypted.checked;
    }
    if (build && !carriedService) {
      const item=serviceItem();
      if (item && !item.ready && !basket.items().includes(item.id)) basket.toggle(item.id);
      carriedService=true;
    }
    if (!build && basket) {
      selected=basket.items();
      if (carriedService && (serviceItem() || form.elements.service.value === 'other')) {
        window.sfQuoteMode(selected.length > 0);
      }
      summary();
    }
    el('mode-build').setAttribute('aria-pressed',String(build));
    el('mode-quote').setAttribute('aria-pressed',String(!build));
    const area=el('request-area');
    const reviewing=!build && selected.length>0 && form.elements.service.value==='other';
    area.classList.toggle('choosing',build);
    area.classList.toggle('reviewing',reviewing);
    // Show timing and budget in place if the buyer already provided either.
    const terms=el('project-terms'), extra=el('project-details');
    if (reviewing && !form.elements.deadline.value && !form.elements.budget.value) {
      extra.querySelector('.info-fields').prepend(terms);
    } else if (extra.contains(terms)) {
      extra.before(terms);
    }
    pane.hidden=build;
    basketRoot.hidden=!build;
    if (focus) {
      el(build?'mode-build':'brief-title').focus({preventScroll:true});
      const target=reviewing?el('brief-summary'):mode;
      target.scrollIntoView({block:'nearest'});
    }
  }
  el('remove-reference').addEventListener('click',()=>{if(freeze())return;reference=null;summary();form.elements.message.focus()});
  el('edit-basket').addEventListener('click',()=>changeMode(true,true));
  const freeze = () => { if (form.elements.message.disabled) return true; return Boolean(form.dataset.sent); };
  if (window.sfBasket && catalog.length) {
    basket=window.sfBasket(basketRoot,()=>{if(!freeze())changeMode(false,true)});
    mode.hidden=false;
    el('mode-build').addEventListener('click',()=>{if(!freeze())changeMode(true)});
    el('mode-quote').addEventListener('click',()=>{if(!freeze() && (pane.hidden || guide?.active()))changeMode(false)});
    const counter=el('basket-count');
    const sync=()=>{
      const ids=basket.items();
      counter.textContent=String(ids.length);
      counter.hidden=!ids.length;
    };
    new MutationObserver(sync).observe(basketRoot,{attributes:true,attributeFilter:['data-count']});
    const groups=[...basketRoot.querySelectorAll('.sb-group')];
    const filter=document.createElement('div');
    filter.className='browse';
    filter.setAttribute('role','group');
    filter.setAttribute('aria-label','Filter services');
    const names=['Reports','Analysis','Tools','PDFs'];
    function groupAt(i) {
      groups.forEach((group,n)=>{group.hidden=i!==n});
      [...filter.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      transition(groups[i]);
    }
    names.forEach((text,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=text;
      b.addEventListener('click',()=>groupAt(i));filter.append(b);
    });
    basketRoot.prepend(filter);
    const active=serviceItem();
    const category=active ? [...new Set(catalog.map(item=>item.group))].indexOf(active.group) : 0;
    const entry=params.get('mode');
    groupAt((entry==='buy'||initial==='pdf'||initial==='preflight')?3:entry==='operations'?2:entry==='analysis'?1:category);

    if (['services','basket','buy','operations','analysis'].includes(params.get('mode'))) {
      changeMode(true);
    }
  }
  if (!mode.hidden && window.sfBriefGuide) {
    guide=window.sfBriefGuide(el,form,()=>changeMode(false),freeze);
    const emptyStart = initial==='other' && !reference && !params.has('work') &&
      !params.has('topic') && !form.elements.message.value && !location.hash;
    if (params.get('mode')==='guide' || (!params.has('mode') && emptyStart)) guide.open();
  }
  const scene=({deck:'slides',inventory:'inventory',prices:'prices',research:'research',infographic:'infographic'})[initial] || 'sales';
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
      img.src='assets/studio/'+({slides:'supplier-brief.png',prices:'supplier-review.png',research:'research.png',infographic:'orbit-infographic.svg'})[key];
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
  if (demo && examples.some(e=>e[0]===demo)) launch(demo);
  else if (['routes','tickets','delay','city','campaign','mix','dashboard','pricing'].includes(demo)) launch('sales');
})();

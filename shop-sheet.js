// This view and the full sales dashboard use the same 96 fictional transactions.
(() => {
  'use strict';
  const sheet=document.getElementById('signal-demo');
  if (!sheet || !window.sfShopData) return;
  const {months,products,sales,prices}=window.sfShopData;
  const get=name=>sheet.querySelector('[data-'+name+']');
  const money=cents=>'$'+(cents/100).toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2});
  const delta=n=>!n?'—':(n>0?'+':'−')+money(Math.abs(n));
  const rows=sales.map(month=>{
    const units=products.map(()=>0);
    for(const [product,,count] of month)units[product]+=count;
    const revenue=units.map((count,i)=>count*prices[i]);
    const sum=a=>a.reduce((x,y)=>x+y,0);
    return {units,revenue,total:sum(revenue),count:sum(units)};
  });
  const max=Math.max(...rows.map(x=>x.total));
  const prefersStill=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const fields=[...sheet.querySelectorAll('tbody tr')];
  const june=5, moonGlobe=0;
  let activeMonth=june, activeProduct=moonGlobe;
  let tellStory;
  const picker=get('select');
  if (window.sfShopStory && window.sfShopArt) {
    tellStory=window.sfShopStory(sheet,{rows,products,months});
    products.forEach((name,k)=>{
      const option=document.createElement('option');
      option.value=k;
      option.textContent=name;
      picker.append(option);
    });
    picker.hidden=false;
    get('product').hidden=true;
    picker.addEventListener('change',()=>{
      activeProduct=Number(picker.value);
      choose(activeMonth,true);
    });
    sheet.querySelector('.shop-ledger').open=false;
    sheet.querySelector('.shop-hint').hidden=true;
  }
  const productButtons=fields.map((tr,k)=>{
    const cell=tr.querySelector('th');
    const button=document.createElement('button');
    button.type='button';
    button.textContent=products[k];
    button.setAttribute('aria-label','Highlight '+products[k]+' sales');
    button.addEventListener('click',()=>{activeProduct=k;choose(activeMonth,true)});
    cell.replaceChildren(button);
    return button;
  });
  const bars=rows.map(({total},i)=>{
    const cell=document.createElement('button');
    cell.type='button';
    cell.innerHTML='<i><b></b></i><span>'+months[i]+'</span>';
    cell.style.setProperty('--height', (total/max*72)+'%');
    cell.setAttribute('aria-label',months[i]+', sales '+money(total));
    cell.addEventListener('click',()=>choose(i));
    cell.addEventListener('keydown',event=>{
      const target={ArrowLeft:(i+11)%12,ArrowRight:(i+1)%12,Home:0,End:11}[event.key];
      if(Number.isInteger(target)){event.preventDefault(); choose(target); bars[target].focus()}
    });
    get('chart').append(cell);
    return cell;
  });
  let timer;
  function stop(){clearTimeout(timer);sheet.classList.remove('sheet-playing')}
  function choose(i,fromProduct=false) {
    stop();
    // A month opens its own finding. Picking a product overrides the focus
    // for this month, keeping the legend, the chart and the story in sync.
    if(tellStory&&!fromProduct)activeProduct=window.sfShopFocus(i);
    render(i);
  }
  function render(i) {
    activeMonth=i;
    const current=rows[i], previous=rows[i-1], diff=previous && current.total-previous.total;
    get('period').textContent=months[i]+' sales';
    get('total').textContent=money(current.total);
    get('change').textContent=previous ? delta(diff)+' vs '+months[i-1] : current.count+' units sold';
    get('product').textContent=products[activeProduct];
    productButtons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===activeProduct)));
    get('share').textContent=(current.revenue[activeProduct]/current.total*100).toFixed(1)+'%';
    get('col').textContent=months[i];
    get('prior').textContent=previous?'vs '+months[i-1]:'Change';
    const base=previous || rows[11];
    fields.forEach((tr,k)=>{
      const cells=tr.querySelectorAll('td');
      cells[0].textContent=current.units[k];
      cells[1].textContent=money(current.revenue[k]);
      const change=current.revenue[k]-base.revenue[k];
      cells[2].textContent=previous?delta(change):'—';
      cells[2].dataset.up=String(previous? Math.sign(change) : 0);
    });
    bars.forEach((bar,k)=>{
      bar.setAttribute('aria-pressed',String(i===k));
      bar.style.setProperty('--share',rows[k].revenue[activeProduct]/rows[k].total*100+'%');
    });
    get('brief').href='request.html?service=dashboard#shop-'+months[i];
    get('spoken').textContent=months[i]+', '+money(current.total)+', '+current.count+' units. '+products[activeProduct]+' accounted for '+get('share').textContent+' of sales.';
    if(tellStory) {
      picker.value=String(activeProduct);
      tellStory(i,activeProduct);
    }
  }
  function animateBars(){
    stop();
    if(prefersStill)return;
    sheet.classList.add('sheet-playing');
    timer=setTimeout(()=>sheet.classList.remove('sheet-playing'),650);
  }
  // Open the comparison shown in the restocking example, even after exploring other months.
  document.getElementById('june-sales')?.addEventListener('click',()=>{
    activeProduct=moonGlobe;
    choose(june,true);
  });
  sheet.addEventListener('pointerdown',stop);
  sheet.addEventListener('focusin',stop);
  render(activeMonth);
  get('controls').hidden=false;
  if(!prefersStill && 'IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return;
      observer.disconnect();
      if(!sheet.contains(document.activeElement))animateBars();
    },{threshold:.45});
    observer.observe(sheet);
    for(const event of ['pointerdown','focusin'])sheet.addEventListener(event,()=>observer.disconnect(),{once:true});
  }
})();

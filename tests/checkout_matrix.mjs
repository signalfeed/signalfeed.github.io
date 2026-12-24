// Exercise the real basket and checkout renderer together. Links are inspected
// as data; this test never opens Stripe or creates a checkout session.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag) {
    this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.handlers={};this.classes=new Set();
    this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};
  }
  set className(value){this.classes=new Set(value.split(' '));}
  set textContent(value){this.copy=String(value);this.children=[];}
  get textContent(){return (this.copy||'')+this.children.map(child=>child.textContent).join('');}
  append(node){this.children.push(node);}
  replaceChildren(){this.copy='';this.children=[];}
  setAttribute(name,value){this.attrs[name]=String(value);}
  addEventListener(name,handler){this.handlers[name]=handler;}
  click(){this.handlers.click();}
  focus(){}
  scrollIntoView(){}
  get all(){return [this,...this.children.flatMap(child=>child.all)];}
  querySelectorAll(selector){return this.all.slice(1).filter(node=>selector.startsWith('.')?node.classes.has(selector.slice(1)):node.tag===selector);}
  one(name){const matches=this.querySelectorAll('.'+name);assert.equal(matches.length,1,name);return matches[0];}
}
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const window={},context=vm.createContext({window,document:{createElement:tag=>new Element(tag)},fetch:()=>assert.fail('Offline checkout test attempted network')});
for(const file of ['catalog.js','checkout-options.js','basket.js'])vm.runInContext(read(file),context,{filename:file});
const catalog=Array.from(window.sfCatalog),ids=catalog.map(item=>item.id),root=new Element('div'),quotes=[];
const basket=window.sfBasket(root,selection=>quotes.push(Array.from(selection)));
const fixed=catalog.filter(item=>item.price!==null).map(item=>item.id),custom=catalog.filter(item=>item.price===null).map(item=>item.id);
const card='https://buy.stripe.com/dRm7sLfpx1XQ3EEcr23ks06';
const configurations=[[],...ids.map(id=>[id])];
for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)configurations.push([ids[i],ids[j]]);
configurations.push(ids,ids.filter(id=>id!=='pdfcheck'),fixed,custom);
assert.equal(configurations.length,356);
root.one('sb-contact').querySelectorAll('textarea')[0].value='My complete basket details';
root.one('sb-contact').querySelectorAll('input')[0].value='buyer@example.invalid';

const paymentLinks=()=>root.one('sb-checkout').querySelectorAll('a').filter(node=>node.href.startsWith('https://buy.stripe.com/'));
const checkbox=()=>root.one('sb-checkout').querySelectorAll('input').find(node=>node.type==='checkbox');
function verifyPaymentGate(selection){
  assert.equal(paymentLinks().length,0,'Every basket edit must reset payment consent');
  const report=selection.includes('pdfcheck');
  assert.equal(Boolean(checkbox()),report);
  if(!report){assert.equal(root.one('sb-checkout').children.length,0);return;}
  const mixed=selection.length>1;
  assert.equal(root.one('sb-checkout').querySelectorAll('details').length,mixed?1:0);
  if(mixed){
    assert(root.one('sb-checkout').textContent.includes('full selection'));
    assert(root.one('sb-checkout').textContent.includes('only the PDF report'));
    assert(!root.one('sb-checkout').querySelectorAll('details')[0].open);
  }
  checkbox().checked=true;checkbox().handlers.change();
  const [link]=paymentLinks();assert.equal(paymentLinks().length,1);
  assert.equal(link.href,card);assert.equal(link.target,'_blank');assert.equal(link.rel,'noopener noreferrer');
  assert(link.textContent.includes('Pay $49 USD by card on Stripe'));
  assert(link.attrs['aria-label'].includes('PDF accessibility report'));
  assert(root.one('sb-contact-note').textContent.includes('Card payment does not send this message'));
  checkbox().checked=false;checkbox().handlers.change();assert.equal(paymentLinks().length,0);
}
for(const selection of configurations){
  for(const id of basket.items())basket.toggle(id);
  for(const id of selection)basket.toggle(id);
  assert.deepEqual(Array.from(basket.items()),selection);
  const subtotal=selection.reduce((sum,id)=>sum+(catalog.find(item=>item.id===id).price||0),0);
  const byQuote=selection.filter(id=>catalog.find(item=>item.id===id).price===null).length;
  const expected=selection.length&&byQuote===selection.length?'By quote':'$'+subtotal.toLocaleString('en-US')+(byQuote?' + quote':'');
  assert.equal(root.one('sb-amount').textContent,expected);
  assert.equal(root.querySelectorAll('.sb-line').length,selection.length);
  assert.equal(root.dataset.count,String(selection.length));
  if(byQuote&&byQuote<selection.length)assert(root.one('sb-totals').textContent.includes('excludes '+byQuote+' item'));
  verifyPaymentGate(selection);
  root.one('sb-quote').click();assert.deepEqual(quotes.at(-1),selection,'Quote action must include the complete basket');
  assert.equal(root.one('sb-contact').querySelectorAll('textarea')[0].value,'My complete basket details');
  assert.equal(root.one('sb-contact').querySelectorAll('input')[0].value,'buyer@example.invalid');
}
// Closing an uncompleted Stripe tab has no site callback. A later basket edit
// must remove the old payment control, require consent again, and keep answers.
for(const id of basket.items())basket.toggle(id);
basket.toggle('pdfcheck');checkbox().checked=true;checkbox().handlers.change();
assert.equal(paymentLinks().length,1);
basket.toggle('dashboard');assert.equal(paymentLinks().length,0);assert(!checkbox().checked);
checkbox().checked=true;checkbox().handlers.change();basket.toggle('pdfcheck');
assert.equal(paymentLinks().length,0);assert(!checkbox());
basket.toggle('pdfcheck');assert.equal(paymentLinks().length,0);assert(!checkbox().checked);
assert.equal(root.one('sb-contact').querySelectorAll('textarea')[0].value,'My complete basket details');
console.log('Verified 356 actual basket/checkout combinations: exact subtotals, complete quote handoff, $49-only gated payment, mixed-basket disclosure, consent reset and answer preservation. No Stripe sessions or charges created.');

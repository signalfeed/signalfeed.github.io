import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { recordFromSession, SIZING_PAYMENT_LINK_ID, SIZING_PRICE_ID, SIZING_PRODUCT_ID } from '../data-portal/src/sizing-intake-core.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const script = (file, marker) => [...read(file).matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).find(code => code.includes(marker));
const sizing = script('pdf-backlog-sizing.html', 'sizing-order');
const receipt = script('sizing-intake.html', 'retry-intake');
const gate = JSON.parse(read('data/sizing-qualified.json'));

async function route(slug, config = {checkout_url:'https://example.invalid/buy'}) {
  const action = {replaceChildren(node){this.node=node}};
  const box = {dataset:{}};
  const nodes = {'sizing-order':box, 'sizing-order-status':{}, 'sizing-order-action':action};
  const document = {getElementById:id=>nodes[id], createElement:()=>({})};
  const location = new URL('https://example.invalid/?city=' + encodeURIComponent(slug));
  const fetch = async file => ({ok:true,json:()=>file==='data/sizing-qualified.json' ? gate : config});
  vm.runInNewContext(sizing,{document, location, URL, URLSearchParams, fetch});
  await new Promise(resolve => setImmediate(resolve));
  return {state:box.dataset.state, href:action.node.href};
}

test('Only previously qualified sites get their own direct payment route', async () => {
  const ask = {state:'unqualified',href:'request.html?service=pdf&topic=sizing'};
  for (const input of ['', 'unlisted-site','not a site']) assert.deepEqual(await route(input),ask);
  let success = 0;
  for (const city of gate.cities) {
    const result = await route(city.slug);
    if (!city.qualified || city.crawl_status !== 'ok' || city.pdf_links_found < 20 || !city.address_on_city_domain) {
      assert.deepEqual(result, ask);
    } else {
      const target = new URL(result.href);
      assert.equal(result.state,'qualified');
      assert.equal(target.origin,'https://example.invalid');
      assert.equal(target.searchParams.get('client_reference_id'), city.slug);
      // Follow the actual page's advertised client_reference_id into the
      // paid-order validator. A client-only city used to fail after payment.
      const recorded = recordFromSession({
        id:'cs_live_offline_fixture',livemode:true,mode:'payment',status:'complete',payment_status:'paid',
        currency:'usd',amount_total:14900,amount_subtotal:14900,payment_link:SIZING_PAYMENT_LINK_ID,
        client_reference_id:target.searchParams.get('client_reference_id')
      },{data:[{quantity:1,amount_subtotal:14900,amount_total:14900,price:{
        id:SIZING_PRICE_ID,product:SIZING_PRODUCT_ID,type:'one_time',currency:'usd',unit_amount:14900
      }}]});
      assert(!recorded.error,city.slug+': '+recorded.error);
      assert.equal(recorded.record.city,city.city);
      if (!success++) assert.deepEqual(await route(city.slug,{}),ask);
    }
  }
  assert.ok(success);
});

test('Missing or pending sizing records keep an order-details route and never confirm receipt', async () => {
  for (const search of ['', '?session_id=example&payment_status=paid']) {
    const target = {};
    const document = {getElementById:id=>id==='record' ? target : {addEventListener(){}}};
    const location = new URL('https://example.invalid/' + search);
    const fetch = async () => ({ok:false,json:async()=>({})});
    await vm.runInNewContext(receipt,{location,document,fetch,URL,URLSearchParams});
    assert.match(target.innerHTML,/request\.html\?service=pdf&amp;topic=sizingdetails/);
    assert.doesNotMatch(target.innerHTML,/we received|payment confirmed|buy\.stripe/i);
  }
});

test('An existing sizing record displays an escaped order reference and status', async () => {
  const target = {};
  const document = {getElementById:()=>target};
  const location = new URL('https://example.invalid/?session_id=mock');
  const record = {order_reference:'order<001>',city:'Example',status:'pending',mode:'test',currency:'usd',amount_display:'149.00'};
  const fetch = async () => ({ok:true,json:async()=>({record})});
  await vm.runInNewContext(receipt,{location,document,fetch,URL,URLSearchParams});
  assert.match(target.innerHTML,/order&lt;001&gt;/);
  assert.match(target.innerHTML,/149.00 USD/);
  assert.match(target.innerHTML,/pending/);
});

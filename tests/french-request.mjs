import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = fs.readFileSync('work/projet/projet.js', 'utf8');
const route = fs.readFileSync('request-send.js', 'utf8').match(/const endpoint = '([^']+)'/)[1];
function fake(search, reply) {
  const controls = ['email','message','website','consent','submit'].map(name => ({
    name, disabled:false, value:'', checked:false, validity:{valid:true},
    setCustomValidity(v) { this.error = v; }
  }));
  for (const c of controls) controls[c.name] = c;
  const listeners = {}, calls = [];
  const form = {hidden:true, elements:controls, addEventListener(type,fun) { listeners[type] = fun; },
    reportValidity() { return controls.every(c => !c.error); },
    reset() { this.wasReset = true; }
  };
  const els = {projet:form, intro:{}, status:{focus(){}}, back:{}, english:{}};
  const document = {getElementById:id => els[id]};
  vm.runInNewContext(code,{document,location:{search},setTimeout,clearTimeout,URLSearchParams,AbortController,
    fetch:async (url,o) => {
      calls.push({url,o});
      if (!reply) throw new Error('offline');
      return {status:reply[0],text:async () => reply[1]};
    }});
  return {els,form,calls,controls,send:() => listeners.submit({preventDefault(){}})};
}
const newFrench = ['bec-bain','ligne-d-or','et-derriere','a-ton-tour','elevation','heron-song','sunnow','lantern-quay'];
for (const slug of ['entracte','demi-jour',...newFrench,'__proto__']) {
  const f = fake('?work='+slug+'&email=never-in-url', [200,'']);
  assert.equal(f.form.hidden,false);
  const subpage = newFrench.includes(slug) ? 'fr/' : '';
  assert.equal(f.els.back.href,slug==='__proto__' ? undefined : '/work/'+slug+'/'+subpage);
  if (slug !== '__proto__') {
    const topic = ['elevation','ligne-d-or','et-derriere','a-ton-tour'].includes(slug) ? 'editing' : ['bec-bain','heron-song','sunnow'].includes(slug) ? 'design' : 'motion';
    assert.equal(f.els.english.href,'/request.html?service=other&topic='+topic+'&work='+slug);
  }
  await f.send();
  assert.equal(f.calls.length,0);
  f.controls.email.value='test@example.org';
  f.controls.message.value='  ';
  f.controls.consent.checked=true;
  await f.send();
  assert.equal(f.calls.length,0);
  f.controls.message.value='Un menu pour le cinéma.';
  f.controls.consent.checked=false;
  await f.send();
  assert.equal(f.calls.length,0);
  f.controls.consent.checked=true;
  f.controls.website.value='bot';
  await f.send();
  assert.equal(f.calls.length,0);
  f.controls.website.value='';
  await Promise.all([f.send(),f.send()]);
  await f.send();
  assert.equal(f.calls.length,1);
  const {url,o}=f.calls[0];
  assert.equal(url,route);
  assert.equal(o.method,'POST');
  assert.equal(o.credentials,'omit');
  assert.equal(o.redirect,'error');
  const data=JSON.parse(o.body);
  assert.doesNotMatch(o.body,/never-in-url|__proto__/);
  assert.deepEqual(data.fields.map(field=>field.name),['email','message']);
  assert.equal(data.context.pageUri,'https://signalfeed.dev/work/projet/');
  assert.match(data.fields[1].value,/menu pour le cinéma/);
  if (slug !== '__proto__') {
    const title = {
      'bec-bain':'Bec & Bain', 'demi-jour':'Demi-jour', entracte:'Entracte',
      'ligne-d-or':'Ligne d’or', 'et-derriere':'Et derrière ?', 'a-ton-tour':'À ton tour', elevation:'Élévation', 'heron-song':'Heron Song', sunnow:'Sunnow', 'lantern-quay':'Lantern Quay'
    }[slug];
    assert.ok(data.fields[1].value.includes('Exemple\n' + title + '\n\n'));
  }
  assert.equal(f.form.wasReset,true);
  assert.equal(f.form.hidden,true);
  assert.match(f.els.status.textContent,/bien été reçue/);
}
for(const reply of [null,[502,''],[200,'invalid JSON'],[200,'{"success":false}'],[200,'{"status":"error"}'],[200,'{"errors":[1]}']]) {
  const f=fake('?work=entracte',reply);
  f.controls.email.value='test@example.org';
  f.controls.message.value='Un écran.';
  f.controls.consent.checked=true;
  await f.send();
  assert.equal(f.form.hidden,false);
  assert.equal(f.form.wasReset,undefined);
  assert.equal(f.controls.message.value,'Un écran.');
  assert.ok(f.controls.every(c=>!c.disabled));
  assert.match(f.els.status.textContent,/pas pu être confirmé/);
}
const picker = fs.readFileSync('work/language.js', 'utf8');
function pick(language, path) {
  let dest = null;
  const location = {href:'https://signalfeed.dev'+path, replace(u) {dest = u;}};
  vm.runInNewContext(picker, {location, navigator:{language}, URL});
  return dest;
}
for (const slug of newFrench) {
  const path = '/work/'+slug+'/';
  assert.equal(pick('en-US', path), null);
  assert.equal(pick('fr-CA', path+'?lang=en'), null);
  assert.equal(pick('fr-FR', path+'fr/'), null);
  for(const lang of ['fr','fr-FR','fr-BE','fr-CA']) {
    assert.equal(pick(lang, path+'index.html?utm_source=case#play'), 'https://signalfeed.dev'+path+'fr/?utm_source=case#play');
  }
  assert.equal(pick('en',path+'?lang=fr'),'https://signalfeed.dev'+path+'fr/');
}
assert.equal(pick('fr','/work/entracte/'),null);
console.log('French project form passed offline checks. All requests mocked.');

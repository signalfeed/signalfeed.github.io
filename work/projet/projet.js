(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const f = byId('projet'), state = byId('status'), fields = f.elements;
  const work = new URLSearchParams(location.search).get('work');
  const [ref,topic,subpage] = new Map([
    ['the-intern',['Le stagiaire','editing','fr/']],
    ['ecume',['Écume','design','fr/']],
    ['bec-bain',['Bec & Bain','design','fr/']],
    ['a-ton-tour',['À ton tour','editing','fr/']],
    ['ligne-d-or',['Ligne d’or','editing','fr/']],
    ['et-derriere',['Et derrière ?','editing','fr/']],
    ['elevation',['Élévation','editing','fr/']],
    ['entracte',['Entracte','motion','']],
    ['demi-jour',['Demi-jour','motion','']],
    ['heron-song',['Heron Song','design','fr/']],
    ['sunnow',['Sunnow','design','fr/']],
    ['lantern-quay',['Lantern Quay','motion','fr/']]
  ]).get(work) || [];
  const endpoint = 'https://api.hsforms.com/submissions/v3/integration/submit/248364436/b1ef5dee-e057-4fe8-836e-68f6f256f1af';
  if (ref) {
    byId('back').href = '/work/' + work + '/' + subpage;
    byId('back').textContent = '← Retour à ' + ref;
    byId('english').href = '/request.html?service=other&topic=' + topic + '&work=' + work;
    if (work === 'the-intern') {
      fields.message.placeholder = 'Par exemple, un teaser de 45 secondes à partir de deux interviews déjà filmées.';
    } else if (work === 'ecume') {
      fields.message.placeholder = 'Par exemple, un maillot pour notre équipe, avec notre logo et six pseudos différents.';
    } else if (work === 'bec-bain') {
      fields.message.placeholder = 'Par exemple, un catalogue de huit pages avec une grille tarifaire.';
    } else if (work === 'ligne-d-or') {
      fields.message.placeholder = 'Par exemple, une vidéo de quinze secondes à partir de nos rushes, en version verticale et carrée.';
    } else if (work === 'et-derriere') {
      fields.message.placeholder = 'Par exemple, un montage vertical de quinze secondes à partir des vidéos du salon.';
    } else if (work === 'a-ton-tour') {
      fields.message.placeholder = 'Par exemple, un clip de deux minutes à partir de trois prises et du morceau final.';
    } else if (topic === 'editing') {
      fields.message.placeholder = 'Par exemple, un montage vertical de nos vidéos avec des sous-titres en français.';
    } else if (subpage) fields.message.placeholder = topic === 'design'
      ? 'Par exemple, une affiche à décliner sur un billet et une invitation.'
      : 'Par exemple, une animation pour les écrans d’une exposition.';
  }
  let locked = false;
  function validate() {
    fields.message.setCustomValidity(fields.message.value.trim() ? '' : 'Décrivez votre projet en quelques mots.');
    fields.email.setCustomValidity('');
    if (!fields.email.validity.valid) fields.email.setCustomValidity('Indiquez une adresse e-mail valide.');
    fields.consent.setCustomValidity(fields.consent.checked ? '' : 'Merci de confirmer votre accord avant l’envoi.');
  }
  f.addEventListener('input',validate);
  f.addEventListener('submit', async event => {
    event.preventDefault();
    if (locked || fields.website.value) return;
    validate();
    if (!f.reportValidity()) return;
    const email = fields.email.value.trim();
    const brief = ['SignalFeed.dev — Demande en français', ref && 'Exemple\n'+ref,
      'Message\n'+fields.message.value.trim(), 'E-mail\n'+email,
      'Autorisation de conserver la demande et d’y répondre accordée.'].filter(Boolean).join('\n\n');
    const body = {fields:[
      {objectTypeId:'0-1',name:'email',value:email},
      {objectTypeId:'0-1',name:'message',value:brief}
    ],context:{pageUri:'https://signalfeed.dev/work/projet/',pageName:'Votre projet'}};
    locked = true;
    for (const item of fields) item.disabled = true;
    state.textContent = 'Envoi en cours…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const res = await fetch(endpoint, {
        method:'POST', credentials:'omit', referrerPolicy:'origin', redirect:'error',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:controller.signal
      });
      if (res.status !== 200) throw new Error();
      const data = (await res.text()).trim();
      const reply = data ? JSON.parse(data) : {};
      if (reply?.status === 'error' || reply?.errors?.length || reply?.success === false) throw new Error();
    } catch {
      locked = false;
      for (const item of fields) item.disabled = false;
      state.textContent = 'L’envoi n’a pas pu être confirmé. Votre message est toujours dans le formulaire. Gardez-en une copie. Si vous avez reçu un e-mail de notre part, vous pouvez y répondre directement.';
      state.focus();
      return;
    } finally { clearTimeout(timer); }
    f.reset();
    f.hidden = true;
    byId('intro').hidden = true;
    state.textContent = 'Merci, votre demande a bien été reçue. Nous vous répondrons en français par e-mail sous deux jours ouvrés.';
    state.focus();
  });
  f.noValidate = true;
  state.textContent = '';
  f.hidden = false;
})();

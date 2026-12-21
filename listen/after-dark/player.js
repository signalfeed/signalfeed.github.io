(() => {
  'use strict';
  const waves = {"diner": [28, 35, 30, 23, 15, 24, 15, 8, 15, 17, 15, 7, 27, 36, 25, 24, 20, 26, 18, 13, 18, 21, 24, 15, 28, 46, 31, 25, 21, 25, 17, 10, 13, 16, 17, 8, 20, 35, 31, 29, 19, 23, 20, 13, 17, 19, 29, 19, 20, 43, 28, 23, 21, 24, 19, 13, 18, 16, 22, 14, 13, 43, 29, 21, 19, 22, 18, 10, 15, 14, 24, 11, 5, 4, 4, 4], "platform": [22, 37, 35, 28, 30, 18, 18, 15, 19, 15, 11, 18, 10, 17, 11, 46, 41, 37, 32, 26, 20, 11, 30, 20, 17, 17, 18, 14, 14, 34, 40, 32, 23, 26, 17, 13, 22, 18, 16, 10, 21, 10, 17, 21, 46, 40, 33, 35, 24, 20, 16, 26, 17, 16, 20, 12, 16, 13, 41, 38, 30, 27, 22, 18, 11, 24, 14, 15, 13, 16, 9, 7, 4, 4, 4, 4], "harbour": [22, 41, 35, 34, 30, 25, 21, 17, 13, 9, 16, 11, 11, 10, 6, 44, 40, 33, 30, 25, 24, 15, 14, 14, 15, 13, 11, 13, 8, 30, 46, 33, 28, 26, 25, 17, 12, 12, 12, 17, 10, 11, 13, 12, 45, 41, 31, 27, 24, 21, 12, 11, 11, 14, 12, 10, 13, 9, 33, 42, 34, 29, 27, 27, 18, 12, 12, 12, 19, 9, 7, 7, 4, 4, 4, 4]};
  const episodes = {
    diner: {
      title: 'Rain at the diner', number:'03', seconds:24,
      text: 'The last table by the window. A few soft piano chords drift through the rain as the city settles down.',
      alt: 'A diner with amber windows on a rainy street, illustrated at night.'
    },
    platform: {
      title:'The last train home', number:'02', seconds:20,
      text:'The lights in each carriage slide across the river. A rising keyboard figure picks up the rhythm of the wheels.',
      alt:'An illustrated train crosses a bridge in front of the setting sun.'
    },
    harbour: {
      title:'Harbour lights', number:'01', seconds:22,
      text:'A little boat heads for open water. High, glassy notes hang above the sound of waves against the harbour wall.',
      alt:'An illustrated lighthouse above a sailboat in a moonlit harbour.'
    }
  };
  const $ = id => document.getElementById(id);
  const audio = $('audio'), range = $('seek'), play = $('play'), cards = [...document.querySelectorAll('.episode')];
  let current, instance = 0;
  const fromURL = () => Object.hasOwn(episodes, location.hash.slice(1)) ? location.hash.slice(1) : 'diner';
  const time = value => '0:' + String(Math.floor(value)).padStart(2,'0');
  const failed = () => { $('notice').textContent='Playback is unavailable here. Use Download MP3 to listen.'; };
  const sync = () => {
    const running=!audio.paused && !audio.ended;
    document.body.classList.toggle('playing',running);
    const act = running ? 'Pause ' : 'Play ';
    play.setAttribute('aria-label',act+episodes[current].title);
    for (const card of cards) {
      const id=card.dataset.id,selected=id===current;
      if (selected) card.setAttribute('aria-current','true');
      else card.removeAttribute('aria-current');
      card.setAttribute('aria-label',(selected ? act : 'Play ')+episodes[id].title+', '+episodes[id].seconds+' seconds');
    }
  };
  const progress=() => {
    const duration=episodes[current].seconds;
    const now=Math.min(audio.ended ? duration : audio.currentTime,duration);
    range.value=String(now);
    range.setAttribute('aria-valuetext',Math.floor(now)+' seconds of '+duration);
    $('fill').setAttribute('width',String(now*304/duration));
    $('elapsed').textContent=time(now);
  };
  function select(id) {
    if (current===id) return;
    instance++;
    const next=episodes[id];
    const prior=current;
    current=id;
    if (prior || id!=='diner') {
      audio.pause();
      audio.src=id+'.mp3';
      audio.load();
    }
    $('art').src=id+'.svg'; $('art').alt=next.alt;
    $('number').textContent='Episode '+next.number;
    $('title').textContent=next.title;
    $('description').textContent=next.text;
    document.title=next.title+' · After Dark | SignalFeed';
    audio.setAttribute('aria-label',next.title);
    $('length').textContent=time(next.seconds);
    range.max=String(next.seconds);
    $('file').href=id+'.mp3';
    $('file').download='After-Dark-'+next.title.split(' ').join('-')+'.mp3';
    $('url').hidden=true;
    $('notice').textContent='';
    $('peaks').setAttribute('d',waves[id].map((v,i)=>'M'+(2+4*i)+' '+(24-v/2)+'v'+v).join(' '));
    sync();progress();
  }
  async function toggle() {
    if (!audio.paused) {audio.pause();return;}
    const ver=instance;
    if (audio.error) audio.load();
    if (audio.ended) audio.currentTime=0;
    $('notice').textContent='';
    try {await audio.play();}
    catch(e) { if (ver===instance && e.name!=='AbortError') failed(); }
  }
  play.addEventListener('click',toggle);
  for (const event of ['play','pause','ended']) audio.addEventListener(event,sync);
  for (const event of ['timeupdate','ended','loadedmetadata','seeked']) audio.addEventListener(event,progress);
  audio.addEventListener('error',failed);
  range.addEventListener('input',()=>{audio.currentTime=Number(range.value);progress();});
  for (const card of cards) {
    const id=card.dataset.id;
    card.href='#'+id;
    card.addEventListener('click',e=>{
      if (e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || e.button!==0) return;
      e.preventDefault();
      if (location.hash!==card.hash) history.pushState(null,'',card.hash);
      select(id);
      toggle();
    });
  }
  window.addEventListener('hashchange',()=>select(fromURL()));
  $('share').addEventListener('click',async()=>{
    const link = new URL(location.pathname+'#'+current,location.origin).href;
    const ver=instance;
    try {
      await navigator.clipboard.writeText(link);
      if (ver===instance) $('notice').textContent='Episode link copied.';
    } catch {
      if (ver!==instance) return;
      $('notice').textContent='Select and copy this episode link.';
      $('url').value=link; $('url').hidden=false; $('url').select();
    }
  });
  select(fromURL());
  audio.controls=false;
  $('share').hidden=false;
  document.querySelector('.deck').hidden=false;
})();

(() => {
  const host = document.getElementById('studio-examples');
  const tools = document.getElementById('gallery-tools');
  const viewer = document.getElementById('gallery-view');
  const sections = [...host.querySelectorAll('section')];
  const examples = sections.flatMap(section => [...section.querySelectorAll('figure')].map(figure => ({
    figure, title: figure.dataset.example, section
  })));
  if (!tools || examples.length < 2) return;

  const links = [...document.querySelectorAll('.choices a')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const gallery = document.createElement('div');
  gallery.className = 'showcase';
  const bar = tools.content.firstElementChild.cloneNode(true);
  const stage = document.createElement('div');
  stage.className = 'showcase-stage';
  const rail = document.createElement('div');
  rail.className = 'showcase-rail';
  const play = bar.querySelector('[data-play]');
  const label = bar.querySelector('.showcase-label');
  const expand = bar.querySelector('[data-expand]');
  const choices = examples.map(({figure, title}, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Show ' + title);
    const thumb = figure.querySelector('img').cloneNode();
    thumb.alt = '';
    thumb.loading = 'lazy';
    button.append(thumb);
    button.addEventListener('click', () => select(i));
    rail.append(button);
    return button;
  });

  const slideDuration = 8500;
  stage.style.setProperty('--slide-duration', slideDuration + 'ms');
  let index = 0;
  let timer;
  function pause() {
    clearInterval(timer);
    timer = undefined;
    stage.removeAttribute('data-playing');
    play.textContent = 'Play';
    label.setAttribute('aria-live','polite');
  }
  function setMotion() {
    pause();
    play.hidden = reduced.matches || Boolean(viewer?.open);
  }
  function show(i) {
    index = (i + examples.length) % examples.length;
    const {section, figure, title} = examples[index];
    sections.forEach(item => { item.hidden = item !== section; });
    links.forEach(link => {
      if (new URLSearchParams(link.search).get('service') === section.id) link.setAttribute('data-example-active','true');
      else link.removeAttribute('data-example-active');
    });
    const frame = figure.cloneNode(true);
    frame.querySelector('img').alt = ''; // The caption supplies the finding.
    frame.querySelector('img').loading = 'eager';
    stage.replaceChildren(frame);
    label.querySelector('span').textContent = '0' + (index + 1) + ' / 0' + examples.length;
    label.querySelector('strong').textContent = title;
    choices.forEach((button, n) => button.setAttribute('aria-pressed', String(n === index)));
  }
  function select(i) {
    pause();
    show(i);
    history.replaceState(null, '', '#' + examples[index].section.id);
  }
  function navigate(scroll) {
    const i = examples.findIndex(item => '#' + item.section.id === location.hash);
    if (i < 0) return;
    pause();
    show(i);
    if (scroll) {
      host.scrollIntoView({block:'start'});
      host.focus({preventScroll:true});
    }
  }
  bar.querySelector('[data-back]').addEventListener('click', () => select(index - 1));
  bar.querySelector('[data-next]').addEventListener('click', () => select(index + 1));
  play.addEventListener('click', () => {
    if (timer !== undefined || reduced.matches || viewer?.open) return pause();
    label.setAttribute('aria-live','off');
    play.textContent = 'Pause';
    stage.setAttribute('data-playing','true');
    const advance = () => show(index + 1);
    advance();
    timer = setInterval(advance, slideDuration);
  });
  host.addEventListener('focusin', e => { if (e.target !== play) pause(); });
  host.addEventListener('pointerdown', e => { if (e.target !== play) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  reduced.addEventListener?.('change', setMotion);
  setMotion();

  if (viewer?.showModal) {
    const full = viewer.querySelector('.showcase');
    expand.addEventListener('click', () => {
      pause();
      full.append(gallery);
      expand.hidden = play.hidden = true;
      viewer.showModal();
    });
    viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
    viewer.addEventListener('close', () => {
      host.append(gallery);
      expand.hidden = false;
      setMotion();
      expand.focus({preventScroll:true});
    });
  } else expand.hidden = true;

  function keys(event) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const targets = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:examples.length-1};
    if (!Object.hasOwn(targets,event.key)) return;
    event.preventDefault();
    const moveFocus = rail.contains(event.target) || stage.contains(event.target) ||
      (!viewer?.open && examples[index].section.contains(event.target));
    select(targets[event.key]);
    if (moveFocus) choices[index].focus({preventScroll:true});
  }
  host.addEventListener('keydown', keys);
  viewer?.addEventListener('keydown', keys);
  let origin;
  stage.addEventListener('touchstart', e => {
    pause();
    origin = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { origin = null; });
  stage.addEventListener('touchend', e => {
    if (!origin || !e.changedTouches.length) return;
    const x = e.changedTouches[0].clientX - origin.clientX;
    const y = e.changedTouches[0].clientY - origin.clientY;
    origin = null;
    if (Math.abs(x) > Math.max(45, Math.abs(y) * 1.6)) select(index + (x < 0 ? 1 : -1));
  }, {passive:true});
  show(0);
  gallery.append(bar,stage,rail);
  host.setAttribute('role','region');
  host.setAttribute('aria-roledescription','carousel');
  host.setAttribute('aria-label','Data studio projects');
  host.tabIndex = -1;
  sections.forEach(section => section.querySelector('.showcase').remove());
  host.append(gallery);
  host.classList.add('studio-live');
  window.addEventListener('hashchange', () => navigate(true));
  navigate(Boolean(location.hash));
})();

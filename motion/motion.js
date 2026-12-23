(() => {
  const container = document.querySelector('.films');
  const films = [...container.querySelectorAll('figure')];
  const choices = [...document.querySelectorAll('.cinema nav a')];
  function select() {
    const film = films.find(item => '#' + item.id === location.hash) || films[0];
    for (const item of films) {
      item.hidden = item !== film;
      if (item.hidden) item.querySelector('video').pause();
    }
    for (const link of choices) {
      if (link.hash === '#' + film.id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    return film.querySelector('video');
  }
  container.classList.add('enhanced');
  select();
  window.addEventListener('hashchange', select);
  for (const link of choices) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button !== 0) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      const player = select();
      if (event.detail === 0) player.focus({preventScroll: true});
      if (player.getBoundingClientRect().top < 0) player.scrollIntoView({block: 'start', behavior: 'instant'});
    });
  }
})();

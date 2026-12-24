(() => {
  const nav = document.querySelector('.filters');
  const groups = [...nav.querySelectorAll('[data-group]')];
  const pieces = [...document.querySelectorAll('[data-groups]')];
  const status = document.getElementById('status');
  function update() {
    const active = groups.find(link => link.hash === location.hash) || groups[0];
    const current = active.dataset.group;
    for (const link of groups) {
      if (link === active) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
    let count = 0;
    for (const item of pieces) {
      item.hidden = current !== 'all' && !item.dataset.groups.split(' ').includes(current);
      if (!item.hidden) count++;
    }
    status.textContent = active.textContent + ', ' + count + ' examples';
  }
  update();
  nav.hidden = false;
  window.addEventListener('hashchange',update);
  window.addEventListener('pageshow',update);
})();

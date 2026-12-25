(() => {
  const nav = document.querySelector('.filters');
  const groups = [...nav.querySelectorAll('[data-group]')];
  const pieces = [...document.querySelectorAll('[data-groups]')];
  const status = document.getElementById('status');
  const note = document.getElementById('format-note');
  const formats = [...note.querySelectorAll('[data-format]')];
  function update() {
    const format = formats.find(item => '#' + item.dataset.format === location.hash);
    const hash = format ? '#design' : location.hash;
    const active = groups.find(link => link.hash === hash) || groups[0];
    const current = active.dataset.group;
    if (!format && note.contains(document.activeElement)) active.focus({preventScroll:true});
    for (const label of formats) label.hidden = label !== format;
    note.hidden = !format;
    for (const link of groups) {
      if (link === active) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
    let count = 0;
    for (const item of pieces) {
      item.hidden = format
        ? !(item.dataset.formats || '').split(' ').includes(format.dataset.format)
        : current !== 'all' && !item.dataset.groups.split(' ').includes(current);
      if (!item.hidden) count++;
    }
    status.textContent = (format || active).textContent + ', ' + count + ' examples';
  }
  update();
  nav.hidden = false;
  window.addEventListener('hashchange',update);
  window.addEventListener('pageshow',update);
})();

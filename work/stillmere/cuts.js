(() => {
  const choices = document.querySelector('.openings');
  const player = document.querySelector('.stage video');
  if (!choices || !player || typeof player.play !== 'function') return;
  const links = choices.querySelectorAll('a[data-poster]');
  // The links go straight to each film if scripts or video playback are unavailable.
  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.button || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
      if (player.error && player.src === link.href) return;
      event.preventDefault();
      const newSource = player.src !== link.href;
      for (const item of links) {
        if (item === link) item.setAttribute('aria-current', 'true');
        else item.removeAttribute('aria-current');
      }
      if (newSource) {
        player.poster = link.dataset.poster;
        player.src = link.href;
        player.setAttribute('aria-label', link.dataset.label);
      } else {
        player.currentTime = 0;
      }
      // Always leave the native controls available for playback and replay.
      const play = player.play();
      if (play) play.catch(() => {});
    });
  }
})();

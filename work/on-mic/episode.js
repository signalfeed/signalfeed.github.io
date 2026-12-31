(() => {
  const player = document.querySelector('#air-main');
  if (!player) return;
  const notice = document.querySelector('#air-status');
  const tracks = document.querySelectorAll('video,audio');
  const links = Array.from(document.querySelectorAll('.air-marks a'));
  const cues = links.map(link => Number(link.dataset.in));
  const progress = document.querySelector('.air-sweep');
  let latest = -1;
  function update() {
    if (!Number.isFinite(player.duration) || player.duration <= 0) return;
    progress.setAttribute('width', String(Math.min(960, Math.max(0, 960 * player.currentTime / player.duration))));
    let i = 0;
    while (i + 1 < cues.length && player.currentTime >= cues[i + 1]) i++;
    if (i === latest) return;
    latest = i;
    for (const [index, link] of links.entries()) {
      if (index === i) link.setAttribute('aria-current', 'time');
      else link.removeAttribute('aria-current');
    }
  }
  for (const track of tracks) {
    track.addEventListener('play', () => {
      for (const other of tracks) if (other !== track && !other.paused) other.pause();
    });
  }
  for (const [i, link] of links.entries()) {
    link.addEventListener('click', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
      if (!player.canPlayType('audio/mp4') || player.error) return;
      event.preventDefault();
      notice.textContent = '';
      player.currentTime = cues[i];
      const play = player.play();
      if (play) play.catch(e => {
        if (e.name !== 'AbortError') notice.textContent = 'Use the audio controls to start listening, or download the episode.';
      });
    });
  }
  for (const event of ['loadedmetadata', 'timeupdate', 'seeked', 'ended']) player.addEventListener(event, update);
  const transcript = document.getElementById('episode-text');
  function showText() {
    if (location.hash === '#episode-text') transcript.open = true;
  }
  window.addEventListener('hashchange', showText);
  showText();
})();

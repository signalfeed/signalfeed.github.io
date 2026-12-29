// Only one interview cut should be audible at a time.
const cuts = document.querySelectorAll('.study video');
for (const active of cuts) {
  active.addEventListener('play', () => {
    for (const other of cuts) {
      if (active !== other && !other.paused) other.pause();
    }
  });
}

function revealCredits() {
  if (location.hash === '#film-credits') {
    document.getElementById('film-credits').open = true;
  }
}
window.addEventListener('hashchange', revealCredits);
revealCredits();

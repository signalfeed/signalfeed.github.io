/* Standalone preview. No accounts, analytics or form submissions. */
(() => {
  'use strict';
  const key = 'sf-packing-v1';
  let stage = 0;
  const note = document.querySelector('#note');
  const fallback = () => { note.textContent = 'Fictional order · Progress is temporary'; };
  window.lessonProgress = {
    start() {
      try {
        const saved = sessionStorage.getItem(key);
        if (/^[0-3]$/.test(saved)) stage = Number(saved);
        sessionStorage.setItem(key, String(stage));
        note.textContent = 'Fictional order · Progress saved in this tab';
      } catch { fallback(); }
      return stage;
    },
    save(n) {
      try { sessionStorage.setItem(key, String(n)); } catch { fallback(); }
    }
  };
})();

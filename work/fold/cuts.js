'use strict';
const cuts = document.querySelectorAll('#films video');
for (const clip of cuts) {
  clip.addEventListener('play', () => {
    for (const other of cuts) {
      if (other !== clip) other.pause();
    }
  });
}
for (const jump of document.querySelectorAll('#films figcaption a')) {
  jump.addEventListener('click', () => {
    for (const clip of cuts) clip.pause();
  });
}

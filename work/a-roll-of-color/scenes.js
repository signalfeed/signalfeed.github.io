(() => {
    const list = document.querySelector('.chapter-scenes');
    const player = document.querySelector('.stage video');
    if (!list || !player) return;
    const scenes = Array.from(list.querySelectorAll('a[data-seconds]'));
    const status = list.querySelector('[role="status"]');
    let request = 0;
    const displayTime = () => {
        const now = player.currentTime;
        for (const scene of scenes) {
            const start = Number(scene.dataset.seconds);
            if (!player.ended && now >= start - .05 && now < start + 13)
                scene.setAttribute('aria-current', 'time');
            else scene.removeAttribute('aria-current');
        }
    };
    for (const scene of scenes) {
        scene.addEventListener('click', (event) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            if (player.error) return;
            event.preventDefault();
            const id = ++request;
            const move = () => {
                if (id === request) player.currentTime = Number(scene.dataset.seconds);
            };
            status.textContent = '';
            if (player.readyState) move();
            else player.addEventListener('loadedmetadata', move, { once: true });
            const playing = player.play();
            player.focus({ preventScroll: true });
            player.scrollIntoView({ block: 'nearest' });
            if (playing) playing.catch(() => {
                if (id === request && !player.error) status.textContent = 'Press play to start this scene.';
            });
        });
    }
    ['timeupdate', 'ended', 'seeked'].forEach(type => player.addEventListener(type, displayTime));
    player.addEventListener('error', () => {
        status.textContent = 'Use a scene link to open the film directly.';
    });
})();

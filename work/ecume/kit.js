// Independently drawn, 100-unit block lettering for the jersey proof.
(() => {
  'use strict';
  const panel = document.getElementById('kit');
  if (!panel) return;
  const name = panel.querySelector('input');
  const label = panel.querySelector('.kit-name');
  const field = panel.querySelector('.kit-controls');
  const live = panel.querySelector('.kit-error');
  const board = panel.querySelector('.kit-photo');
  const detail = panel.querySelector('.kit-close');
  const french = document.documentElement.lang === 'fr';
  const paths = {
    E:'M0 0H70L65 20H22V40H60V58H22V80H70L65 100H0Z',
    C:'M17 0H70L65 20H28L22 26V74L28 80H70L65 100H17L0 83V17Z',
    U:'M0 0H22V73L29 80H43L50 73V0H72V83L55 100H17L0 83Z',
    M:'M0 0H23L41 47L59 0H82V100H61V43L46 81H36L21 43V100H0Z',
    N:'M0 0H21L50 56V0H71V100H50L21 45V100H0Z',
    A:'M0 100L21 0H52L73 100H51L48 82H25L22 100ZM29 64H44L36 23Z',
    O:'M17 0H55L72 17V83L55 100H17L0 83V17ZM28 20L22 26V74L28 80H44L50 74V26L44 20Z',
    B:'M0 0H51L68 17V40L58 49L70 61V83L53 100H0ZM22 19V40H42L47 35V24L42 19ZM22 59V81H43L48 76V64L43 59Z',
    R:'M0 0H54L70 16V49L56 63L74 100H49L33 66H22V100H0ZM22 20V47H42L48 41V26L42 20Z',
    I:'M0 0H22V100H0Z',
    S:'M16 0H69L64 20H27L22 25V36L55 42L70 56V83L53 100H0L5 80H43L48 75V63L15 57L0 43V16Z',
    L:'M0 0H22V80H62L57 100H0Z',
    D:'M0 0H48L71 22V78L49 100H0ZM22 20V80H39L49 70V30L39 20Z',
    F:'M0 0H69L64 20H22V42H58V62H22V100H0Z',
    G:'M17 0H69L64 20H28L22 26V74L28 80H49V61H37V42H70V100H17L0 83V17Z',
    H:'M0 0H22V39H49V0H71V100H49V60H22V100H0Z',
    J:'M45 0H67V82L49 100H16L0 84V61H21V74L27 80H39L45 74Z',
    K:'M0 0H22V40L47 0H73L40 47L73 100H46L22 59V100H0Z',
    P:'M0 0H54L70 16V51L54 67H22V100H0ZM22 20V48H42L48 42V26L42 20Z',
    Q:'M17 0H55L72 17V78L64 86L77 100H51L46 95H17L0 78V17ZM28 20L22 26V69L28 75H44L50 69V26L44 20Z',
    T:'M0 0H70V20H46V100H24V20H0Z',
    V:'M0 0H23L38 71L52 0H75L53 100H22Z',
    W:'M0 0H21L31 65L44 14H59L72 65L82 0H103L85 100H63L51 55L40 100H18Z',
    X:'M0 0H25L39 30L53 0H78L51 49L79 100H54L39 69L24 100H0L27 49Z',
    Y:'M0 0H25L39 38L54 0H78L50 61V100H28V61Z',
    Z:'M0 0H70V19L26 80H70V100H0V80L43 20H0Z',
    0:'M16 0H52L68 16V84L52 100H16L0 84V16ZM26 20L21 25V75L26 80H42L47 75V25L42 20Z',
    1:'M0 18L22 0H40V100H18V28L0 39Z',
    2:'M0 16L16 0H51L67 16V41L23 80H67V100H0V74L45 34V25L40 20H27L22 25V32H0Z',
    3:'M0 0H51L67 16V39L57 49L67 59V84L51 100H0V80H39L45 74V65L39 59H16V40H39L45 34V26L39 20H0Z',
    4:'M22 0H44L20 59H45V20H65V59H75L70 78H65V100H45V78H0V59Z',
    5:'M0 0H66V20H21V36H51L67 52V84L51 100H0V80H40L46 74V61L40 55H0Z',
    6:'M16 0H66L61 20H27L21 26V39H51L67 55V84L51 100H16L0 84V16ZM21 58V74L27 80H40L46 74V64L40 58Z',
    7:'M0 0H69V20L37 100H14L46 20H0Z',
    8:'M16 0H52L68 16V39L58 49L68 59V84L52 100H16L0 84V59L10 49L0 39V16ZM27 19L21 25V34L27 40H41L47 34V25L41 19ZM27 59L21 65V75L27 81H41L47 75V65L41 59Z',
    9:'M0 16L16 0H51L67 16V84L51 100H0V80H40L46 74V61H16L0 45ZM27 20L21 26V36L27 42H46V26L40 20Z',
    '-':'M0 45H45V61H0Z', '_':'M0 87H57V100H0Z', '.':'M0 79H21V100H0Z',
    ' ':''
  };
  const accents = {
    '\u0301':'M-12 -7L0 -24H22L5 -7Z',
    '\u0300':'M12 -7L0 -24H-22L-5 -7Z',
    '\u0302':'M-23 -7L-9 -23H9L23 -7H7L0 -13L-7 -7Z',
    '\u0308':'M-21 -7V-22H-5V-7ZM5 -7V-22H21V-7Z',
    '\u0327':'M-6 98H7V114L1 120H-14V111H-6Z'
  };
  const widths = {A:73,B:70,C:70,D:71,E:70,F:69,G:70,H:71,I:22,J:67,K:73,L:62,M:82,N:71,
    O:72,P:70,Q:77,R:74,S:70,T:70,U:72,V:75,W:103,X:79,Y:78,Z:70,
    0:68,1:40,2:67,3:67,4:75,5:67,6:67,7:69,8:68,9:67,'-':45,'_':57,'.':21,' ':21};
  function shape(data, x) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', data);
    p.setAttribute('transform', 'translate(' + x + ')');
    return p;
  }
  function repaint() {
    const entered = name.value.trim().normalize('NFC').toUpperCase();
    const valid = /^[A-ZÉÈÊËÀÂÎÏÔÙÛÜÇŸ0-9._ -]{0,12}$/u.test(entered) && (!entered || /[A-ZÉÈÊËÀÂÎÏÔÙÛÜÇŸ0-9]/u.test(entered));
    live.hidden = valid;
    name.setAttribute('aria-invalid', String(!valid));
    const player = valid && entered ? entered : 'BRISELAME';
    const glyphs = [...player].map(c => c.normalize('NFD'));
    const gap = 15;
    const length = glyphs.reduce((s, g) => s + widths[g[0]] + gap, -gap);
    const sx = Math.min(.52, 360 / length);
    const nodes = [];
    let x = -length / 2;
    for (const glyph of glyphs) {
      const base = glyph[0], mark = glyph[1];
      if (base !== ' ') nodes.push(shape(paths[base], x));
      if (mark) nodes.push(shape(accents[mark], x + widths[base] / 2));
      x += widths[base] + gap;
    }
    label.setAttribute('transform', 'scale(' + sx + ' .52)');
    label.replaceChildren(...nodes);
    board.setAttribute('aria-label', (board.classList.contains('is-close') ? (french ? 'Écume, dos. Numéro 47, pseudo ' : 'Écume, back. Number 47, player ') : (french ? 'Écume, face et dos. Numéro 47, pseudo ' : 'Écume, front and back. Number 47, player ')) + player);
    field.querySelectorAll('[data-tag]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tag === player)));
  }
  field.querySelectorAll('[data-tag]').forEach(b => b.addEventListener('click', () => {
    name.value = b.dataset.tag;
    repaint();
  }));
  name.addEventListener('input', repaint);
  name.addEventListener('focus', () => name.select());
  detail.addEventListener('click', () => {
    const zoom = board.classList.toggle('is-close');
    detail.setAttribute('aria-pressed', String(zoom));
    repaint();
    detail.textContent = zoom ? detail.dataset.all : detail.dataset.back;
  });
  repaint();
  field.hidden = false;
})();
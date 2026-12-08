/* APZ – Scroll-Film aus echten Videoclips: Szenen wischen mit Glanzstreifen ineinander */
(() => {
  'use strict';
  const scenes = [...document.querySelectorAll('#scenes .scene')];
  const vids = scenes.map((s) => s.querySelector('video'));
  const froms = scenes.map((s) => parseFloat(s.dataset.from));
  const portrait = () => matchMedia('(max-aspect-ratio: 1/1)').matches;
  let mode = '';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setSources(force) {
    const m = portrait() ? 'm' : 'd';
    if (m === mode && !force) return;
    mode = m;
    vids.forEach((v, i) => {
      v.poster = v.dataset['p' + m];
      if (v.dataset.loaded || i === 0) { v.src = v.dataset[m]; v.dataset.loaded = '1'; if (i === 0) v.play().catch(() => {}); }
    });
  }
  function ensure(i) {
    const v = vids[i]; if (!v || v.dataset.loaded) return;
    v.preload = 'auto'; v.src = v.dataset[mode]; v.dataset.loaded = '1';
  }
  setSources(true);
  addEventListener('resize', () => setSources(false));

  const W = 0.07; // Länge des Wischübergangs (Anteil am Film)
  let shown = 0;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  function tick() {
    const target = window.__apzP || 0;
    shown += (target - shown) * (reduced ? 1 : 0.14);
    const p = shown;
    let top = 0;
    scenes.forEach((s, i) => {
      const from = froms[i], to = froms[i + 1] ?? 1.0001;
      const r = i === 0 ? 1 : clamp((p - (from - W)) / W);
      if (i > 0) {
        s.style.clipPath = r >= 1 ? 'none' : `inset(0 0 0 ${((1 - r) * 100).toFixed(2)}%)`;
        s.style.setProperty('--edge', `${((1 - r) * 100).toFixed(2)}%`);
        s.style.setProperty('--go', r > 0 && r < 1 ? Math.sin(r * Math.PI).toFixed(3) : 0);
      }
      const lp = clamp((p - (from - W)) / (to - from + W));
      s.querySelector('video').style.setProperty('--z', (1.14 - 0.12 * lp).toFixed(4));
      if (r > 0) top = i;
      if (p > from - W - 0.12) ensure(i); // nächste Szene rechtzeitig laden
    });
    vids.forEach((v, i) => {
      const visible = i === top || (i === top - 1) || (i === top + 1 && p > froms[top + 1] - W);
      if (visible && v.dataset.loaded) { if (v.paused) v.play().catch(() => {}); }
      else if (!v.paused) v.pause();
    });
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
/* Testhilfe: ?at=0.5 springt an diese Stelle im Film */
(() => { const at = parseFloat(new URLSearchParams(location.search).get('at'));
  if (isNaN(at)) return; addEventListener('load', () => { const f = document.querySelector('.film');
    const y = f.offsetTop + at * (f.offsetHeight - innerHeight); scrollTo(0, y); dispatchEvent(new Event('scroll')); }); })();

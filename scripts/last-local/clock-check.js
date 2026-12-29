// Included only by build.mjs --check-clock. Use a fresh local origin.
// Count real frames independently of the game, without replacing any clock.
(() => {
  const panel = document.createElement('output');
  panel.style.cssText =
    'position:fixed;left:4px;bottom:4px;max-width:95vw;z-index:10000;pointer-events:none;background:#171820ed;color:white;font:12px/1.5 monospace;padding:4px';
  document.body.append(panel);
  const field = document.querySelector('.ll-field');
  const overlay = document.querySelector('.ll-overlay');
  let frames = 0;
  let ticks = 0;
  let reading = '';
  let lastEvent = 'load';
  const start = performance.now();
  const text = (selector) => document.querySelector(selector)?.textContent || '';
  function report() {
    // Reading a paused match does not step the simulation.
    const paused = !overlay.hidden && overlay.querySelector('.ll-paused');
    if (paused) reading = text('.ll-stats div:last-child b');
    panel.textContent = [
      document.visibilityState,
      document.hasFocus() ? 'focused' : 'unfocused',
      lastEvent,
      'wall ' + Math.floor((performance.now() - start) / 1000) + 's',
      'timers ' + ticks,
      'frames ' + frames,
      field.hidden ? 'menu' : field.dataset.renderer + ' ' + field.dataset.map,
      field.hidden ? '' : text('[data-ammo]'),
      reading ? 'last pause ' + reading : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function frame() {
    frames++;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  setInterval(() => {
    ticks++;
    report();
  }, 250);
  for (const type of ['visibilitychange', 'focus', 'blur', 'pagehide', 'pageshow']) {
    window.addEventListener(type, () => {
      lastEvent = type;
      report();
    });
  }
  report();
})();

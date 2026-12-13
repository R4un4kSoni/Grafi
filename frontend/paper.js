/**
 * Grafi — paper texture and theme controls
 * A dotted page that warms up under the pointer, plus the light/dark switch.
 */
(() => {
  'use strict';

  const root = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  const THEME_COLORS = { light: '#f4f0e6', dark: '#191816' };

  function currentTheme() {
    return root.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function syncToggle(theme) {
    if (metaTheme) metaTheme.setAttribute('content', THEME_COLORS[theme] || THEME_COLORS.light);
    if (!themeToggle) return;
    const isDark = theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(isDark));
    themeToggle.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
  }

  function applyTheme(theme, persist) {
    root.dataset.theme = theme;
    if (persist) {
      try {
        localStorage.setItem('grafi_theme', theme);
      } catch (error) {
        /* Storage can be unavailable; the theme still applies for this page. */
      }
    }
    syncToggle(theme);
    window.dispatchEvent(new CustomEvent('grafi:themechange', { detail: { theme } }));
  }

  syncToggle(currentTheme());

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
    });
  }

  if (window.matchMedia) {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event) => {
      let stored = null;
      try {
        stored = localStorage.getItem('grafi_theme');
      } catch (error) {
        stored = null;
      }
      if (stored !== 'light' && stored !== 'dark') stored = null;
      if (!stored) applyTheme(event.matches ? 'dark' : 'light', false);
    };
    if (query.addEventListener) query.addEventListener('change', onChange);
    else if (query.addListener) query.addListener(onChange);
  }

  /* Interactive dotted paper */
  const layer = document.querySelector('.paper-dots');
  if (!layer) return;

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;

  let pointerX = window.innerWidth * 0.72;
  let pointerY = Math.min(260, window.innerHeight * 0.32);
  let frame = 0;

  function paint() {
    frame = 0;
    layer.style.setProperty('--dot-x', `${pointerX}px`);
    layer.style.setProperty('--dot-y', `${pointerY}px`);
  }

  function onPointerMove(event) {
    pointerX = event.clientX;
    pointerY = event.clientY;
    layer.classList.add('is-active');
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function onPointerLeave() {
    layer.classList.remove('is-active');
  }

  layer.style.setProperty('--dot-x', `${pointerX}px`);
  layer.style.setProperty('--dot-y', `${pointerY}px`);

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('blur', onPointerLeave);
})();

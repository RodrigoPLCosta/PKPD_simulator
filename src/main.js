// @ts-check

/**
 * Main entry point — imports all CSS and initialises UI modules.
 */

/* ── Styles ── */
import './styles/tokens.css';
import './styles/base.css';
import './styles/chart.css';
import './styles/controls.css';

/* ── UI bootstrap ── */
import { initControls, getChartRef } from './ui/controls.js';
import { initTheme } from './ui/theme.js';

/* ── Init ── */
// The chart needs the stylesheet's colors and layout before its first render.
if (getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()) {
  initControls();
  initTheme(getChartRef());
  document.getElementById('startup').remove();
}

/* ── Service Worker registration ── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {
      /* SW registration failed — app still works without offline support */
    });
  });
}

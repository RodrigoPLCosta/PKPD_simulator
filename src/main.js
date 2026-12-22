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
initControls();
initTheme(getChartRef());
document.getElementById('startup').remove();

/* ── Service Worker registration ── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {
      /* SW registration failed — app still works without offline support */
    });
  });
}

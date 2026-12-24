// @ts-check

/**
 * Share the five CSS colors with the canvas.
 */

import { icon, setIcon } from './icons.js';

/**
 * @typedef {import('../types/contracts.js').ThemeTokens} ThemeTokens
 */

const DEFAULT_THEME = 'light';
let currentTheme = DEFAULT_THEME;

function syncThemeToggle() {
  const lightBtn = document.getElementById('btn-theme-light');
  const darkBtn = document.getElementById('btn-theme-dark');
  if (lightBtn) {
    lightBtn.setAttribute('aria-pressed', currentTheme === 'light' ? 'true' : 'false');
    lightBtn.innerHTML = icon('sun', { size: 16 });
  }
  if (darkBtn) {
    darkBtn.setAttribute('aria-pressed', currentTheme === 'dark' ? 'true' : 'false');
    darkBtn.innerHTML = icon('moon', { size: 16 });
  }
}

function syncThemeMeta() {
  const meta = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="theme-color"]'));
  if (meta) {
    meta.content = readThemeTokens().themeColor;
  }
}

function injectHeaderIcons() {
  setIcon(document.getElementById('btn-undo'), 'undo', { size: 16 });
  setIcon(document.getElementById('btn-snap'), 'save', { size: 16 });
  setIcon(document.getElementById('btn-clear'), 'trash', { size: 16 });
}

/**
 * @returns {ThemeTokens}
 */
export function readThemeTokens() {
  const style = getComputedStyle(document.body);
  const root = getComputedStyle(document.documentElement);
  const color = name => (style.getPropertyValue(name) || root.getPropertyValue(name)).trim();
  const paper = color('--paper');
  const ink = color('--ink');
  return {
    theme: currentTheme === 'light' ? 'light' : 'dark',
    themeColor: paper,
    accent: color('--accent'),
    axisColor: ink,
    gridColor: ink + '18',
    borderColor: ink + '45',
    tooltipBackground: paper,
    tooltipTitle: ink,
    tooltipBody: ink,
    tooltipBorder: ink,
    success: color('--success'),
    warning: color('--alert'),
    error: color('--alert')
  };
}

export function colorSeries(datasets, tokens) {
  for (const series of datasets) {
    switch (series.label) {
      case 'Total':
        series.borderColor = tokens.accent;
        break;
      case 'Livre':
      case 'Comparação':
        series.borderColor = tokens.axisColor;
        break;
      case 'MIC':
        series.borderColor = tokens.error;
        break;
      case 'Limiar do avibactam':
      case 'Avibactam livre':
      case 'Hi':
      case 'Lo':
        series.borderColor = tokens.success;
        break;
      case 'Fill':
        series.fill.above = tokens.accent + '30';
        break;
      case 'AUC24':
        series.backgroundColor = tokens.accent + '24';
        break;
      case 'Cmax/Cmin':
        series.pointBackgroundColor = [tokens.accent, tokens.axisColor];
        series.pointBorderColor = tokens.themeColor;
    }
  }
}

export function applyChartTheme(chart) {
  if (!chart) return;

  const tokens = readThemeTokens();
  colorSeries(chart.data.datasets, tokens);
  chart.options.scales.x.grid.color = tokens.gridColor;
  chart.options.scales.y.grid.color = tokens.gridColor;
  chart.options.scales.x.border.color = tokens.borderColor;
  chart.options.scales.y.border.color = tokens.borderColor;
  chart.options.scales.x.ticks.color = tokens.axisColor;
  chart.options.scales.y.ticks.color = tokens.axisColor;
  chart.options.scales.x.title.color = tokens.axisColor;
  chart.options.scales.y.title.color = tokens.axisColor;
  chart.options.plugins.tooltip.backgroundColor = tokens.tooltipBackground;
  chart.options.plugins.tooltip.titleColor = tokens.tooltipTitle;
  chart.options.plugins.tooltip.bodyColor = tokens.tooltipBody;
  chart.options.plugins.tooltip.borderColor = tokens.tooltipBorder;
  chart.update('none');
}

function applyTheme(nextTheme, chartRef) {
  currentTheme = nextTheme;
  document.body.dataset.theme = currentTheme;
  syncThemeToggle();
  syncThemeMeta();

  if (chartRef && chartRef.chart) {
    applyChartTheme(chartRef.chart);
  }
}

export function initTheme(chartRef) {
  injectHeaderIcons();

  currentTheme = document.body.dataset.theme || DEFAULT_THEME;
  document.body.dataset.theme = currentTheme;
  syncThemeToggle();
  syncThemeMeta();

  const lightBtn = document.getElementById('btn-theme-light');
  const darkBtn = document.getElementById('btn-theme-dark');
  if (lightBtn) lightBtn.addEventListener('click', function () { if (currentTheme !== 'light') applyTheme('light', chartRef); });
  if (darkBtn) darkBtn.addEventListener('click', function () { if (currentTheme !== 'dark') applyTheme('dark', chartRef); });

  if (chartRef && chartRef.chart) {
    applyChartTheme(chartRef.chart);
  }
}

export function getIsLight() { return currentTheme === 'light'; }
export function getThemeName() { return currentTheme; }

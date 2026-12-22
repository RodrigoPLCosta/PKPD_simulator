// @ts-check

/**
 * Metric cards — status badges, subtitles and icon mapping.
 *
 * Pure helpers (no DOM access) plus a one-time icon-injection helper used
 * during init. The render-on-update logic lives in controls.js but delegates
 * status computation here so clinicalPanel and the cards stay in sync.
 */

import { icon, setIcon } from './icons.js';

const FAMILY_BY_CAT = {
  Carbapenem: 'Beta-lactâmico',
  Cefalosporina: 'Beta-lactâmico',
  Penicilina: 'Beta-lactâmico',
  Aminoglicosídeo: 'Aminoglicosídeo',
  Glicopeptídeo: 'Glicopeptídeo',
  Fluoroquinolona: 'Fluoroquinolona',
  Antifúngico: 'Antifúngico',
  Lipopeptídeo: 'Lipopeptídeo',
  Nitroimidazol: 'Nitroimidazol',
  Oxazolidinona: 'Oxazolidinona',
  Polimixina: 'Polimixina'
};

const METRIC_ICONS = {
  class: 'clock',
  cmax: 'curve',
  cmin: 'arrowDown',
  tmic: 'target',
  auc: 'arrowUp',
  cmaxmic: 'bell'
};

/**
 * Map a drug category to its broader chemical/clinical family.
 * @param {string} cat
 * @returns {string}
 */
export function familyForCat(cat) {
  return FAMILY_BY_CAT[cat] || cat || '';
}

export { primaryMetric } from '../engine/pkpdTargets.js';

/**
 * Render a status object as the inner HTML for a `.msb` container.
 * Returns an empty string when the status is null.
 * @param {{ level: 'ok'|'warn'|'danger'|'info', text: string } | null} status
 * @returns {string}
 */
export function renderStatusBadge(status) {
  if (!status || status.level === 'info') return '';
  const ic = status.level === 'ok' ? 'check' : status.level === 'warn' ? 'alertTriangle' : 'alertTriangle';
  return `<span class="badge ${status.level}">${icon(ic, { size: 12 })}${status.text}</span>`;
}

/**
 * Inject the icon for each metric card once during init.
 */
export function injectMetricIcons() {
  for (const [metric, name] of Object.entries(METRIC_ICONS)) {
    const card = document.querySelector(`.mc[data-metric="${metric}"] .mc-icon`);
    if (card instanceof HTMLElement) setIcon(card, name, { size: 16 });
  }
}

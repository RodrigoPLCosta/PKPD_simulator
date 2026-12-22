// @ts-check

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
  return status ? `<span class="badge ${status.level}">${status.text}</span>` : '';
}

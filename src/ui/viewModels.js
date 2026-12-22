// @ts-check

/**
 * @typedef {import('../types/contracts.js').AlertViewModel} AlertViewModel
 * @typedef {import('../types/contracts.js').Drug} Drug
 * @typedef {import('../types/contracts.js').PkInfoViewModel} PkInfoViewModel
 * @typedef {import('../types/contracts.js').SimulationResult} SimulationResult
 */

/**
 * @param {{ ms: string[], lv: 'warn' | 'danger' | 'ok' }} alertResult
 * @returns {AlertViewModel}
 */
export function buildAlertViewModel(alertResult) {
  return {
    level: alertResult.lv,
    sections: alertResult.ms
  };
}

/**
 * @param {AlertViewModel} alertViewModel
 * @returns {string}
 */
export function renderAlertHtml(alertViewModel) {
  return alertViewModel.sections.join('<div class="al-sep"></div>');
}

/**
 * @param {Drug} drug
 * @param {SimulationResult} result
 * @param {number} weight
 * @returns {PkInfoViewModel}
 */
export function buildPkInfoViewModel(drug, result, weight) {
  const vdL = Number((drug.vdkg * weight).toFixed(2));
  const binding = drug.bindingPoints
    ? drug.bindingPoints.map(([c, fraction]) => `${Math.round(fraction * 100)}% a ${c} mg/L`).join(' · ')
    : `${Math.round(drug.pb * 100)}%`;

  const secondary = drug.avibactam && result.avibactam
    ? [{ key: 'Avibactam · Vd / clearance', value: `${(drug.avibactam.vdkg * weight).toFixed(1)} L / ${result.avibactam.clearance.toFixed(2)} L/h` },
       { key: 'Avibactam · t½ efetiva / ligação', value: `${result.avibactam.adjHL} h / ${Math.round(drug.avibactam.pb * 100)}%` }]
    : [];
  return {
    title: drug.activeName || drug.l,
    cells: [
      { key: 'Vd', value: `${vdL} L (${Number(drug.vdkg.toFixed(3))} L/kg × ${weight} kg)` },
      { key: 'Clearance simulado', value: `${result.clearance.toFixed(2)} L/h` },
      { key: 't½ efetiva', value: `${result.adjHL} h` },
      { key: 'Lig. proteica', value: drug.noFree ? 'Não modelada' : binding },
      { key: 'Dependência renal do clearance', value: drug.fixedClearance ? 'Desativada' : `${Math.round(drug.fr * 100)}% a 120 mL/min` },
      ...secondary
    ],
    target: drug.tgt,
    reference: drug.info,
    warning: drug.warn
  };
}

/**
 * @param {PkInfoViewModel} pkInfoViewModel
 * @returns {string}
 */
export function renderPkInfoHtml(pkInfoViewModel) {
  const cells = pkInfoViewModel.cells
    .map(function (cell) {
      return `<div class="pk-cell"><div class="pk-k">${cell.key}</div><div class="pk-v">${cell.value}</div></div>`;
    })
    .join('');

  let html = `<div class="pk-title">${pkInfoViewModel.title}</div>`;
  html += `<div class="pk-grid">${cells}</div>`;
  html += `<div class="pk-tgt">Referência PK/PD · ${pkInfoViewModel.target}</div>`;
  html += `<div class="pk-ref">${pkInfoViewModel.reference}</div>`;

  if (pkInfoViewModel.warning) {
    html += `<div class="warn-model">${pkInfoViewModel.warning}</div>`;
  }

  return html;
}

// @ts-check

import EDU from '../drugs/educContent.js';
import { ADV } from '../drugs/index.js';
import { getAlerts } from '../engine/pkpdTargets.js';

/**
 * Strip the leading bold "label" (e.g. "<b>Limitações do modelo:</b>") from
 * a piece of HTML so the same string can be reused inside a card without
 * repeating the section title.
 * @param {string} sel
 */
export function modelLimit(sel) {
  return ADV[sel].model.replace(/^\s*<b>[^<]*<\/b>\s*/, '');
}

/**
 * Announce the result and show only applicable observations.
 */
export function updateClinicalCards(sel, drug, r, gfr, state, summary) {
  // Static adverse effects and references already have dedicated disclosures.
  const alerts = getAlerts(sel, drug, r, gfr, {}, state);
  const alert = document.getElementById('info-alert');
  alert.hidden = !alerts.ms.length;
  alert.dataset.level = alerts.lv;
  const text = alerts.ms.join(' ');
  const message = alert.querySelector('.info-card-text');
  if (message.textContent !== text) message.textContent = text;

  const announcement = [drug.l, summary, text].filter(Boolean).join(' · ');
  const live = document.querySelector('#info-status .info-card-text');
  if (live.textContent !== announcement) live.textContent = announcement;
}

/** Refresh educational content without changing which sections are open. */
export function updateClinicalTabs(sel, drug, metric) {
  const classKey = {
    day4Trough: '_trough', cmaxTotalMic: '_cmax', sampleMic: '_sample',
    aucSS24: '_steady', pctMIC: '_tmic'
  }[metric.field] || '_auc';
  const adv = ADV[sel];
  document.getElementById('tab-interp').innerHTML = EDU[classKey].why + (EDU[sel]?.extra || '');
  document.querySelector('#info-model .info-card-text').innerHTML =
    modelLimit(sel);
  document.getElementById('tab-limits').innerHTML = '<p>' + adv.adv + '</p>';
  const refs = document.getElementById('tab-refs');
  refs.innerHTML = '<p><b>Fontes PK/PD</b> · ' + drug.info + '</p>'
    + '<p><b>Efeitos adversos</b> · ' + adv.advRef + '</p>';
  refs.querySelectorAll('a').forEach(link => {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  });
}

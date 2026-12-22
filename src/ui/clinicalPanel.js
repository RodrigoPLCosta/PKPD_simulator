// @ts-check

import EDU from '../drugs/educContent.js';
import { ADV } from '../drugs/index.js';
import { avibactamPercent, getAlerts, primaryMetric, formatMetricValue } from '../engine/pkpdTargets.js';

/**
 * Strip the leading bold "label" (e.g. "<b>Limitações do modelo:</b>") from
 * a piece of HTML so the same string can be reused inside a card without
 * repeating the section title.
 * @param {string} html
 */
function stripLeadingLabel(html) {
  return html.replace(/^\s*<b>[^<]*<\/b>\s*/, '');
}

/**
 * Announce the result and show only applicable observations.
 */
export function updateClinicalCards(sel, drug, r, gfr, context) {
  const adv = ADV[sel];
  const alerts = getAlerts(sel, drug, r, gfr, ADV, context);
  const dynamicAlerts = alerts.ms.slice(adv ? 3 : 0);

  const summary = primaryMetric(sel, drug, r, context);
  const joint = r.avibactam && context === 'joint';
  const value = (joint ? 'Ceftazidima ' : '') + summary.label + ' = ' + formatMetricValue(summary);
  const secondary = joint ? 'Avibactam fT>1 mg/L = ' + avibactamPercent(r) + '%' : '';
  if (joint) {
    document.querySelector('#mc-tmic .ml').prepend('Ceftazidima ');
    const extra = document.createElement('div');
    extra.textContent = secondary;
    document.getElementById('m-tmic-s').prepend(extra);
  }
  const announcement = [value, secondary, summary.status.text].filter(Boolean).join(' · ');
  const live = document.querySelector('#info-status .info-card-text');
  if (live.textContent !== announcement) live.textContent = announcement;

  const alert = document.getElementById('info-alert');
  alert.hidden = !dynamicAlerts.length;
  alert.dataset.level = alerts.lv;
  const text = dynamicAlerts.join(' ').replace(/<b>|<\/b>/g, '');
  const message = alert.querySelector('.info-card-text');
  if (message.textContent !== text) message.textContent = text;

  document.querySelector('#info-model .info-card-text').innerHTML =
    adv?.model ? stripLeadingLabel(adv.model) : 'Modelo IV de um compartimento.';
}

/** Refresh educational content without changing which sections are open. */
export function updateClinicalTabs(sel, drug, metric) {
  const classKey = { cmin: '_trough', cmaxmic: '_cmax', auc: '_auc', tmic: '_tmic' }[metric.card];
  const base = EDU[classKey] || { why: '', ref: '' };
  const specific = EDU[sel] || {};
  const adv = ADV[sel];
  const interpEl = document.getElementById('tab-interp');
  if (interpEl) {
    let html = base.why || '<p>Selecione um antimicrobiano para ver a interpretação.</p>';
    if (specific.extra) html += specific.extra;
    interpEl.innerHTML = html;
  }

  const limitsEl = document.getElementById('tab-limits');
  limitsEl.innerHTML = adv ? '<p>' + adv.adv + '</p>' : '<p>Sem limitações específicas registradas.</p>';

  const refsEl = document.getElementById('tab-refs');
  if (refsEl) {
    const parts = [];
    if (base.ref) parts.push('<p><b>Consensos da classe</b> · ' + base.ref + '</p>');
    if (drug.info) parts.push('<p><b>Fontes PK/PD:</b> ' + drug.info + '</p>');
    if (adv && adv.advRef) parts.push('<p><b>Efeitos adversos:</b> ' + adv.advRef + '</p>');
    if (parts.length === 0) parts.push('<p>Sem referências disponíveis.</p>');
    refsEl.innerHTML = parts.join('');
    refsEl.querySelectorAll('a').forEach(link => {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
  }
}

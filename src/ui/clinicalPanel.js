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

/** Model limitations and exposure warnings remain visible above all tabs. */
export function updateClinicalTabs(sel, drug, metric) {
  const classKey = { cmin: '_trough', cmaxmic: '_cmax', auc: '_auc', tmic: '_tmic' }[metric.card];
  const base = EDU[classKey] || { why: '', ref: '' };
  const specific = EDU[sel] || {};
  const adv = ADV[sel];
  // Interpretação tab
  const interpEl = document.getElementById('tab-interp');
  if (interpEl) {
    let html = base.why || '<p>Selecione um antimicrobiano para ver a interpretação.</p>';
    if (specific.extra) html += specific.extra;
    interpEl.innerHTML = html;
  }

  const limitsEl = document.getElementById('tab-limits');
  limitsEl.innerHTML = adv ? '<p>' + adv.adv + '</p>' : '<p>Sem limitações específicas registradas.</p>';

  // Referências tab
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

/**
 * Wire tab buttons (one-time).
 */
export function initClinicalPanel() {
  const bar = document.getElementById('tabs-bar');
  if (!bar) return;
  bar.addEventListener('click', function (ev) {
    const target = ev.target instanceof Element ? ev.target.closest('.tab') : null;
    if (!target) return;
    const tabId = target.getAttribute('data-tab');
    if (!tabId) return;
    bar.querySelectorAll('.tab').forEach(function (t) {
      const on = t === target;
      t.tabIndex = on ? 0 : -1;
      t.classList.toggle('on', on);
      t.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('.tab-pane').forEach(function (p) {
      p.classList.toggle('on', p.getAttribute('data-pane') === tabId);
    });
  });

  bar.addEventListener('keydown', ev => {
    const tabs = Array.from(bar.querySelectorAll('button'));
    const current = tabs.findIndex(tab => tab === ev.target);
    const next = {
      ArrowLeft: (current + tabs.length - 1) % tabs.length,
      ArrowRight: (current + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[ev.key];
    if (next === undefined) return;
    ev.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  });
}

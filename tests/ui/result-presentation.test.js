import { fireEvent } from '@testing-library/dom';
import { expect, it } from 'vitest';
import { D, SCENARIOS } from '../../src/drugs/index.js';
import { formatMetricValue } from '../../src/engine/pkpdTargets.js';
import { renderApp } from './helpers/renderApp.js';

const el = id => document.getElementById(id);
const select = key => document.querySelector(`.db[data-k="${key}"]`).click();

function checkResult(chart, key) {
  const { metric, r } = chart._pkAnnotations;
  const primary = document.querySelector('.primary');
  expect(el('ms').firstElementChild).toBe(primary);
  expect(primary.nextElementSibling).toBe(el('mc-class'));
  expect(el('m-class')).toHaveTextContent(D[key].pk);
  expect(el('pkC').compareDocumentPosition(primary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(primary.id).toBe('mc-' + metric.card);
  expect(primary.querySelector('.mv')).toHaveTextContent(formatMetricValue(metric));
  expect(el('info-status')).toHaveTextContent(D[key].l);
  expect(el('info-status')).toHaveTextContent(formatMetricValue(metric));
  expect(el('info-status')).toHaveTextContent(metric.context);
  if (metric.card === 'tmic') {
    expect(el('target-label')).toHaveTextContent(metric.context.match(/≥\d+%/)[0]);
  } else expect(el('target-label')).toHaveTextContent(metric.context);
  const area = chart.data.datasets.find(d => d.label === 'Fill' || d.label === 'AUC24');
  expect(el('lg-fill').hidden).toBe(!area);
  if (area) {
    const period = `${area.data[0].x}–${area.data.at(-1).x} h`;
    expect(el('lg-fill-text')).toHaveTextContent(period);
    expect(el('info-status')).toHaveTextContent(period);
  }
  expect(el('info-status')).toHaveTextContent('0–' + r.totalH + ' h');
  expect(document.querySelectorAll('.badge')).toHaveLength(metric.classifiable ? 1 : 0);
  expect(el('pk-info').querySelector('a')).toBeNull();
  expect(el('tab-refs').querySelectorAll('a').length).toBeGreaterThanOrEqual(2);
  expect(el('ms')).not.toHaveTextContent(/NaN|undefined|null/);
}

it.each(Object.keys(D))('presents the same primary result for %s and its presets', async key => {
  const { chart } = await renderApp();
  select(key);
  checkResult(chart, key);
  for (const scenario of SCENARIOS.filter(s => s.d === key)) {
    [...document.querySelectorAll('.sc-btn')].find(b => b.textContent === scenario.l).click();
    checkResult(chart, key);
  }
});

it('distinguishes a sample from a peak and omits an ineligible ratio without a badge', async () => {
  await renderApp();
  select('amikacin');
  expect(el('target-label')).toHaveTextContent('30 min após');
  expect(el('model-note')).toHaveTextContent('Coleta em 25 h');
  expect(el('target-label')).toHaveTextContent('total');
  fireEvent.input(el('inf-n'), { target: { value: '1440' } });
  expect(el('mc-cmaxmic')).toHaveTextContent('Sem coleta válida');
  expect(el('mc-cmaxmic').querySelector('.badge')).toBeNull();
  expect(el('info-status')).toHaveTextContent('indisponível');
  expect(el('model-note')).not.toHaveTextContent('Coleta em');
});

it('reports the lack of a complete AUC window once, without adding a unit to missing data', async () => {
  await renderApp();
  select('linezolid');
  fireEvent.input(el('ldc-n'), {target: {value:'4'}});
  expect(el('m-aucmic').textContent).toBe('—');
  expect(el('info-status')).toHaveTextContent('indisponível');
  expect(el('mc-auc').querySelector('.badge')).toBeNull();
  expect(el('lg-fill')).not.toBeVisible();
  expect(el('lg-fill-text')).toBeEmptyDOMElement();
  el('btn-undo').click();
  expect(el('lg-fill')).toBeVisible();
  expect(el('lg-fill-text')).toHaveTextContent('AUC total · 24–48 h');
});

it('announces the result and applicable alerts once while the mobile drawer is open', async () => {
  await renderApp({ width: 390 });
  el('fab-params').click();
  select('polymyxinB');
  fireEvent.input(el('dose'), {target: {value: 100}});
  expect(document.querySelector('main').inert).toBe(true);
  expect(el('info-status').closest('main')).toBeNull();
  expect(el('info-status')).toHaveTextContent(el('info-alert').querySelector('.info-card-text').textContent);
  expect(el('info-alert')).not.toHaveAttribute('role', 'status');
  expect(el('pk-info')).not.toHaveTextContent(el('info-model').querySelector('.info-card-text').textContent);
  el('btn-undo').click();
  expect(el('info-status')).not.toHaveTextContent('107.17');
});

it('keeps the descriptive threshold only once and labels the component of secondary readings', async () => {
  await renderApp();
  select('levofloxacin');
  expect(el('info-status').textContent.match(/30–35 h/g)).toHaveLength(1);
  select('ceftazAvi');
  el('show-pk').click();
  expect(el('secondary-context')).toBeVisible();
  expect(el('secondary-context')).toHaveTextContent('Ceftazidima total');
  select('meropenem');
  expect(el('secondary-context')).not.toBeVisible();
});

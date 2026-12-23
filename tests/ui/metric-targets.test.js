import { describe, it, expect } from 'vitest';
import { D } from '../../src/drugs/index.js';
import { simulate } from '../../src/engine/pkEngine.js';
import { getAlerts, primaryMetric } from '../../src/engine/pkpdTargets.js';
import { buildDatasets } from '../../src/ui/chart.js';
import { fireEvent } from '@testing-library/dom';
import { renderApp } from './helpers/renderApp.js';

function run(key, mic, dose = D[key].dose) {
  const d = D[key];
  return simulate(dose, d.int, d.inf, d, 120, mic, 70, 0, 0, 12, key);
}

describe('G06 — drug-specific PK/PD targets', () => {
  it.each([
    ['imipenem', { pctMIC: 44 }, 44],
    ['linezolid', { aucMic: 103 }, 103],
    ['fluconazole', { aucMic: 118, freeAucMic: 105 }, 105]
  ])('%s reaches its contextual target', (key, result, value) => {
    expect(primaryMetric(key, D[key], { ...result, aucStart: 0 })).toMatchObject({ value, status: { level: 'ok' } });
  });

  it('uses descriptive amphotericin peak, total maintenance aminoglycoside peak and daptomycin AUC', () => {
    const r = { cmaxTotalMic: 12, cmaxMic: 9, sampleTime: 25, sampleMic: 5, aucStart: 24, aucMic: 480 };
    expect(primaryMetric('amphoB_lipo', D.amphoB_lipo, r)).toMatchObject({ value: 12, label: 'Cmax/MIC', status: { level: 'info' } });
    expect(primaryMetric('amikacin', D.amikacin, r)).toMatchObject({ value: 5, label: 'C₊₃₀/MIC', status: { level: 'danger' } });
    expect(primaryMetric('daptomycin', D.daptomycin, r)).toMatchObject({ value: 480, status: { level: 'info' } });
  });
});

it('G07 — only absolute exposure triggers the vancomycin exposure warning', () => {
  const warnings = r => getAlerts('vancomycin', D.vancomycin, r, 120, {}).ms;
  const baseline = run('vancomycin', 1);
  const changed = run('vancomycin', 0.5);
  expect(changed.auc24).toBe(baseline.auc24);
  expect(changed.aucMic).toBeGreaterThan(600);
  expect(warnings(changed)).toEqual([]);
  expect(primaryMetric('vancomycin', D.vancomycin, changed).status.text).not.toMatch(/toxicidade/);
  const high = run('vancomycin', 2, 2000);
  expect(high.aucMic).toBeLessThan(600);
  expect(warnings(high)).toEqual([]);
  expect(warnings(run('vancomycin', 1, 2000)).join('')).toContain('AUC₂₄');
});

it('M05 — polymyxin B shows and grades the same equilibrium exposure regardless of MIC', async () => {
  const r = run('polymyxinB', 4, 100);
  expect(r.auc24).toBeLessThan(100);
  expect(r.aucSS24).toBeCloseTo(107.17, 2);
  expect(primaryMetric('polymyxinB', D.polymyxinB, r)).toMatchObject({ value: r.aucSS24, status: { level: 'danger' } });
  expect(getAlerts('polymyxinB', D.polymyxinB, r, 120, {}).ms.join('')).toContain('107.17');
  expect(buildDatasets('polymyxinB', D.polymyxinB, r, 4, 12).ds.some(d => d.label === 'AUC24')).toBe(false);
  await renderApp();
  document.querySelector('.db[data-k="polymyxinB"]').click();
  fireEvent.input(document.getElementById('dose'), {target: {value: 100}});
  for (const selector of ['#mc-auc', '#info-status']) {
    const el = document.querySelector(selector);
    expect(el.querySelector('.ml, .info-card-text')).toHaveTextContent('AUC₂₄,ss');
    expect(el).toHaveTextContent('107.17');
  }
});

it('G03 — the chart and alert use the pre-dose trough, not the initial concentration', () => {
  const drug = D.amikacin;
  const r = simulate(1500, 48, 30, drug, 10, 8, 70);
  expect(buildDatasets('amikacin', drug, r, 8, 48).cminPt).toEqual({ x: 48, y: r.raw.cmin });
  expect(r.raw.cmin).toBeCloseTo(15.5, 1);
  expect(getAlerts('amikacin', drug, r, 10, {}).ms.join('')).toContain('15.5 mg/L');
});

it.each([
  ['meropenem', 40], ['imipenem', 40], ['ertapenem', 40],
  ['cefepime', 60], ['ceftazidime', 60], ['ceftriaxone', 60], ['oxacillin', 50]
])('G06 — %s uses its own initial threshold', (key, limit) => {
  const status = pctMIC => primaryMetric(key, D[key], { pctMIC }).status.level;
  expect(status(limit + 1)).toBe('ok');
  expect(status(limit)).toBe('ok');
  expect(status(limit - 1)).toBe('danger');
});

it('M05 — changing MIC preserves absolute exposure and switching drugs restores the observed exposure', async () => {
  await renderApp();
  document.querySelector('.db[data-k="polymyxinB"]').click();
  const card = document.querySelector('#mc-auc');
  const mic = document.querySelector('#mic-n');
  const previous = mic.value;
  document.querySelector('#mic-btns [data-v="6"]').click();
  expect(mic.value).not.toBe(previous);
  expect(card).toHaveTextContent('93.78 mg·h/L');
  fireEvent.input(document.getElementById('dose'), {target: {value: 100}});
  expect(document.querySelector('#info-alert')).toHaveTextContent('107.17 mg·h/L');
  document.querySelector('.db[data-k="vancomycin"]').click();
  expect(card.querySelector('.ml')).toHaveTextContent(/^AUC₂₄$/);
  expect(card.querySelector('.mv')).toHaveTextContent('mg·h/L');
});

it('shows the first day-four predose instead of the last cycle and restores it on undo', async () => {
  const { chart } = await renderApp();
  const data = label => chart.data.datasets.find(ds => ds.label === label)?.data;
  document.querySelector('.db[data-k="teicoplanin"]').click();
  expect(data('Lo')[0].y).toBe(15);
  expect(data('Cmax/Cmin')[1].x).toBe(72);
  document.querySelector('.sc-btn[data-drug="teicoplanin"]').click();
  expect(data('Lo')).toBeUndefined();
  expect(document.getElementById('mc-cmin')).toHaveTextContent(/37\.9.*não aplicável a este ataque/);
  document.getElementById('btn-undo').click();
  expect(data('Lo')[0].y).toBe(15);
  fireEvent.input(document.getElementById('int'), {target: {value:48}});
  expect(data('Lo')).toBeUndefined();
  expect(data('Cmax/Cmin')).toHaveLength(1);
  expect(document.getElementById('m-cmin')).toHaveTextContent('—');
});

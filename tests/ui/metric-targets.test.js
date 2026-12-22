import { describe, it, expect } from 'vitest';
import { D } from '../../src/drugs/index.js';
import { simulate } from '../../src/engine/pkEngine.js';
import { getAlerts, primaryMetric } from '../../src/engine/pkpdTargets.js';
import { buildDatasets, pkLabelPlugin } from '../../src/ui/chart.js';
import { readThemeTokens } from '../../src/ui/theme.js';
import { renderApp } from './helpers/renderApp.js';

function run(key, mic, dose = D[key].dose) {
  const d = D[key];
  return simulate(dose, d.int, d.inf, d, 120, mic, 70, 0, 0, 12, key);
}

describe('G06 — drug-specific PK/PD targets', () => {
  it.each([
    ['imipenem', 4, 500, 44],
    ['linezolid', 2, 600, 103],
    ['fluconazole', 4, 600, 118]
  ])('%s reaches its catalog minimum', (key, mic, dose, value) => {
    const result = run(key, mic, dose);
    expect(primaryMetric(key, D[key], result)).toMatchObject({ value, status: { level: 'ok' } });
  });

  it('uses total amphotericin peak, free aminoglycoside peak, and no arbitrary threshold for daptomycin', () => {
    const r = { cmaxTotalMic: 5, cmaxMic: 1 };
    expect(primaryMetric('amphoB_lipo', D.amphoB_lipo, r)).toMatchObject({ value: 5, label: 'Cmax/MIC', status: { level: 'ok' } });
    expect(primaryMetric('amikacin', D.amikacin, r)).toMatchObject({ value: 1, label: 'fCmax/MIC', status: { level: 'danger' } });
    expect(primaryMetric('daptomycin', D.daptomycin, r).status.level).toBe('info');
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
  expect(warnings(high).join('')).toContain('AUC₂₄');
});

it('M05 — polymyxin B shows and grades the same equilibrium exposure regardless of MIC', async () => {
  const r = run('polymyxinB', 4);
  expect(r.auc24).toBeLessThan(100);
  expect(r.aucSS24).toBeCloseTo(107.17, 2);
  expect(primaryMetric('polymyxinB', D.polymyxinB, r)).toMatchObject({ value: r.aucSS24, status: { level: 'danger' } });
  expect(getAlerts('polymyxinB', D.polymyxinB, r, 120, {}).ms.join('')).toContain('107.17');
  expect(buildDatasets('polymyxinB', D.polymyxinB, r, 4, 12).ds.some(d => d.label === 'AUC24')).toBe(false);
  await renderApp();
  document.querySelector('.db[data-k="polymyxinB"]').click();
  for (const selector of ['#mc-auc', '#info-status']) {
    const el = document.querySelector(selector);
    expect(el.querySelector('.ml, .info-card-text')).toHaveTextContent('AUC₂₄,ss');
    expect(el).toHaveTextContent('107.17');
  }
});

it.each([[1.9, 'error'], [2, 'success'], [5.5, 'success'], [15, 'error']])(
  'M07 — the voriconazole chart interprets a trough of %s with its own limits', (value, color) => {
    const labels = new Map();
    const ctx = {
      save() {}, restore() {}, fillRect() {}, strokeRect() {},
      measureText: () => ({ width: 120 }),
      fillText(text) { labels.set(text, this.fillStyle); }
    };
    const scale = { getPixelForValue: n => n };
    pkLabelPlugin.afterDraw({
      ctx, scales: { x: scale, y: scale }, chartArea: { left: 0, top: 0, right: 400, bottom: 250 },
      _pkAnnotations: {
        sel: 'voriconazole', drug: D.voriconazole, r: { cmin: value },
        cmax: { x: 1, y: 25 }, cmin: { x: 12, y: value }
      }
    });
    expect(labels.get('Vale = ' + value + ' mg/L')).toBe(readThemeTokens()[color]);
  }
);

it('G03 — the chart and alert use the pre-dose trough, not the initial concentration', () => {
  const drug = D.amikacin;
  const r = simulate(1500, 48, 30, drug, 10, 8, 70);
  expect(buildDatasets('amikacin', drug, r, 8, 48).cminPt).toEqual({ x: 48, y: 15.5 });
  expect(getAlerts('amikacin', drug, r, 10, {}).ms.join('')).toContain('15.5 mg/L');
});

it('G06 — beta-lactam thresholds follow the minimum printed in each catalog entry', () => {
  for (const [key, drug] of Object.entries(D)) {
    if (drug.tt !== 'tmic') continue;
    const limit = Number(drug.tgt.match(/≥\s*(\d+)/)[1]);
    const status = pctMIC => primaryMetric(key, drug, { pctMIC }).status.level;
    expect(status(limit), key).toBe('ok');
    expect(status(limit - 1), key).toBe('danger');
  }
});

it('M05 — changing MIC preserves absolute exposure and switching drugs restores the ratio', async () => {
  await renderApp();
  document.querySelector('.db[data-k="polymyxinB"]').click();
  const card = document.querySelector('#mc-auc');
  const mic = document.querySelector('#mic-n');
  const previous = mic.value;
  document.querySelector('#mic-up').click();
  expect(mic.value).not.toBe(previous);
  expect(card).toHaveTextContent('107.17 mg·h/L');
  expect(document.querySelector('#info-alert')).toHaveTextContent('107.17 mg·h/L');
  document.querySelector('.db[data-k="vancomycin"]').click();
  expect(card.querySelector('.ml')).toHaveTextContent('AUC₂₄/MIC');
  expect(card.querySelector('.mv')).not.toHaveTextContent('mg·h/L');
});

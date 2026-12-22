import { expect, it } from 'vitest';
import { D } from '../../../src/drugs/index.js';
import { targetOptions, primaryMetric, getAlerts, UNCERTAINTY_DRUGS } from '../../../src/engine/pkpdTargets.js';

const metric = (key, result, context) => primaryMetric(key, D[key], result, context);
const alerts = (key, result, context, gfr = 120) => getAlerts(key, D[key], result, gfr, {}, context).ms.join(' ');

it('distinguishes the three time targets, testing unrounded values and strict comparisons', () => {
  const r = { pctMIC: 100, pct4MIC: 55, raw: { pctMIC: 99.999, pct4MIC: 55 } };
  expect(metric('meropenem', r).status.level).toBe('ok');
  expect(metric('meropenem', r, 'consensus').status.level).toBe('danger');
  expect(metric('meropenem', { pctMIC: 100 }, 'consensus').status.level).toBe('ok');
  expect(metric('meropenem', r, 'fourfold')).toMatchObject({ value: 55, multiplier: 4, status: { level: 'danger' } });
  expect(metric('cefepime', { pctMIC: 60, raw: { pctMIC: 60.01 } }).status.level).toBe('ok');
});

it.each(['piptazo', 'ampicSulb', 'ceftazAvi'])('%s never claims success without the second component', key => {
  for (const option of targetOptions(key, D[key])) {
    const m = metric(key, { pctMIC: 100, pct4MIC: 100 }, option.id);
    expect(m.status.level).toBe('info');
    expect(m.status.text).toContain(D[key].activeName);
  }
  expect(alerts(key, {})).toContain('parcial');
});

it.each([
  ['piptazo', 'bacteremia', 60.68], ['ampicSulb', 'tissue', 70], ['ampicSulb', 'experimental', 50]
])('%s strict %s threshold', (key, id, limit) => {
  expect(metric(key, { pctMIC: limit }, id).status.text).toContain('Abaixo');
  expect(metric(key, { pctMIC: limit + 0.01 }, id).status.text).toContain('Atingido');
});

it('vancomycin uses observed absolute exposure with a separate descriptive ratio', () => {
  const r = { auc24: 600, raw: { auc24: 600.01 }, aucMic: 300 };
  expect(metric('vancomycin', r)).toMatchObject({ absolute: true, value: 600.01, status: { level: 'danger' } });
  expect(metric('vancomycin', r, 'ratio')).toMatchObject({ value: 300, status: { level: 'info' } });
  expect(alerts('vancomycin', r, 'ratio')).toContain('acima');
});

it('teicoplanin changes the plot, classification and alert for complicated MRSA', () => {
  const r = { cmin: 16 };
  expect(metric('teicoplanin', r)).toMatchObject({ range: { lo: 15, hi: 30 }, status: { level: 'ok' } });
  expect(metric('teicoplanin', r, 'severe')).toMatchObject({ range: { lo: 20, hi: 40 }, status: { level: 'danger' } });
  expect(alerts('teicoplanin', r)).toBe('');
  expect(alerts('teicoplanin', r, 'severe')).toContain('20–40');
});

it.each([['amikacin', 200, 300, 5, 2.5], ['gentamicin', 80, 120, 1, 0.5]])(
  '%s uses total maintenance peak, contextual accumulation limits and IDSA absolute AUC',
  (key, lo, hi, trough, icu) => {
    const r = { maintenancePeakMic: 8, cmaxMic: 7, cmaxTotalMic: 14, auc24: lo, aucMic: 0 };
    expect(metric(key, r)).toMatchObject({ value: 8, card: 'cmaxmic', status: { level: 'ok' } });
    expect(metric(key, { ...r, maintenancePeakMic: null }).status.level).toBe('info');
    expect(metric(key, r, 'idsa')).toMatchObject({ value: lo, absolute: true, card: 'auc', status: { level: 'ok' } });
    expect(metric(key, { auc24: hi + 1 }, 'idsa').status.level).toBe('danger');
    expect(alerts(key, { cmin: trough }, 'idsa')).toContain('Vale');
    expect(alerts(key, { cmin: trough - 0.01 }, 'idsa')).toBe('');
    expect(alerts(key, { cmin: icu }, 'icu')).toContain('Vale');
  }
);

it('gentamicin empirical AUC requires ≥24 h intervals', () => {
  expect(metric('gentamicin', { auc24: 90, intH: 12 }, 'empirical').status.level).toBe('info');
  expect(metric('gentamicin', { auc24: 90, intH: 24 }, 'empirical').status.level).toBe('ok');
});

it('linezolid compares relative exposure with both boundaries independently from the trough', () => {
  for (const aucMic of [80,120]) expect(metric('linezolid', { aucMic }).status.level).toBe('ok');
  expect(metric('linezolid', { aucMic: 79 }).status.level).toBe('danger');
  expect(metric('linezolid', { aucMic: 121 }).status.level).toBe('warn');
  expect(alerts('linezolid', { aucMic: 150, cmin: 8 })).toBe('');
  expect(alerts('linezolid', { cmin: 8.1 })).toContain('2–8');
  expect(metric('linezolid', { cmin: 1.9 }, 'trough').status.level).toBe('danger');
});

it('levofloxacin distinguishes unbound pneumococcal exposure from total pneumonia exposure', () => {
  const r = { freeAucMic: 33.7, aucMic: 87 };
  expect(metric('levofloxacin', r)).toMatchObject({ free: true, value: 33.7, status: { level: 'danger' } });
  expect(metric('levofloxacin', { freeAucMic: 33.71 }).status.level).toBe('ok');
  expect(metric('levofloxacin', r, 'pneumonia')).toMatchObject({ value: 87, status: { level: 'ok' } });
});

it('ciprofloxacin separates historical total AUC from the additional peak index', () => {
  const r = { aucMic: 125, cmaxTotalMic: 10 };
  expect(metric('ciprofloxacin', r).status.level).toBe('ok');
  expect(metric('ciprofloxacin', r, 'peak').status.level).toBe('danger');
});

it('fluconazole does not grade the experimental total threshold as clinical efficacy', () => {
  const r = { aucMic: 112, freeAucMic: 100, raw: { freeAucMic: 99.9 } };
  expect(metric('fluconazole', r)).toMatchObject({ free: true, status: { level: 'danger' } });
  expect(metric('fluconazole', r, 'experimental').status.level).toBe('info');
});

it('polymyxin B grades equilibrium exposure independently of filtration', () => {
  expect(alerts('polymyxinB', { aucSS24: 80 }, '', 10)).toBe('');
  expect(alerts('polymyxinB', { aucSS24: 101 })).not.toMatch(/nefrotox/);
});

it('metronidazole keeps both indices descriptive', () => {
  const r = { cmaxTotalMic: 20, aucMic: 300 };
  for (const id of ['peak', 'exposure']) expect(metric('metronidazole', r, id).status.level).toBe('info');
});

it('avoids invented uncertainty intervals and diagnoses from simulated voriconazole troughs', () => {
  for (const item of Object.values(UNCERTAINTY_DRUGS)) expect(Object.keys(item)).toEqual(['reason']);
  for (const cmin of [1, 7]) expect(alerts('voriconazole', { cmin })).not.toMatch(/toxicidade|falha|mortalidade/);
});

it.each([[50,50,'ok'], [100,49.9,'danger'], [49.9,100,'danger'], [49,48,'danger']])(
  'requires both ceftazidime %s and avibactam %s to reach their own threshold',
  (pctMIC, inhibitor, level) => {
    const result = { raw: { pctMIC }, avibactam: { raw: { pctMIC: inhibitor }, pctMIC: Math.round(inhibitor) } };
    expect(metric('ceftazAvi', result).status.level).toBe(level);
    expect(alerts('ceftazAvi', result)).toContain(inhibitor + '%');
    expect(metric('ceftazAvi', result, 'experimental').status.level).toBe('info');
  }
);

it('preserves meaningful precision in target labels and warnings', () => {
  expect(metric('meropenem', { pctMIC: 100, raw: { pctMIC: 99.8 } }, 'consensus').value).toBe(99.8);
  expect(metric('voriconazole', { cmin: 5.5, raw: { cmin: 5.51 } }).value).toBe(5.51);
  expect(alerts('vancomycin', { auc24: 600, raw: { auc24: 600.4 } })).toContain('600.4');
  expect(alerts('linezolid', { cmin: 8, raw: { cmin: 8.01 } })).toContain('8.01');
  expect(alerts('polymyxinB', { aucSS24: 100, raw: { aucSS24: 100.001 } })).toContain('100.001');
});

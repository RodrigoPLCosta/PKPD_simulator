import { describe, expect, it } from 'vitest';
import { D } from '../../../src/drugs/index.js';
import {
  avibactamPercent, displayTrough, formatMetricValue, getAlerts, primaryMetric, UNCERTAINTY_DRUGS
} from '../../../src/engine/pkpdTargets.js';

const metric = (key, result) => primaryMetric(key, D[key], result);
const alerts = (key, result, state) => getAlerts(key, D[key], result, 120, {}, state).ms.join(' ');

// Isolate the comparisons from the PK calculation. For each boundary the UI
// number rounds to the cut while the raw value can be on either side.
describe('one educational reference per drug', () => {
  it.each([
    ['meropenem', 40], ['imipenem', 40], ['ertapenem', 40],
    ['cefepime', 60], ['ceftazidime', 60], ['ceftriaxone', 60],
    ['oxacillin', 50], ['piptazo', 50], ['ampicSulb', 50]
  ])('%s includes the lower time boundary of %s%%', (key, cut) => {
    const assess = pctMIC => metric(key, { pctMIC: cut, raw: { pctMIC } });
    expect(assess(cut - 0.001).status.text).toContain('Abaixo');
    expect(assess(cut - 0.001).value).toBe(cut - 0.001);
    for (const n of [cut, cut + 0.001]) {
      const m = assess(n);
      if (D[key].activeFraction) {
        expect(m.status.level).toBe('info');
        expect(m.status.text).toContain('Atingido · só ' + D[key].activeName);
      } else {
        expect(m.status.level).toBe('ok');
      }
    }
  });

  it.each([
    ['amikacin', 'sampleMic', 8], ['gentamicin', 'sampleMic', 8],
    ['ciprofloxacin', 'aucMic', 125], ['fluconazole', 'freeAucMic', 100],
    ['vancomycin', 'auc24', 400, 600], ['linezolid', 'aucMic', 80, 120],
    ['polymyxinB', 'aucSS24', 50, 100], ['teicoplanin', 'day4Trough', 15, 30]
  ])('%s checks %s before rounding and includes exact limits', (key, field, lo, hi) => {
    const assess = (x, shown) => metric(key, {
      sampleTime: 25, aucStart: 0, day4Time: 72, mic: 1,
      [field]: shown, raw: { [field]: x }
    });
    expect(assess(lo, lo)).toMatchObject({ field, value: lo, status: { level: 'ok' } });
    expect(assess(lo - 1e-6, lo)).toMatchObject({ value: '< ' + lo, status: { level: 'danger' } });
    expect(assess(lo + 1e-6, lo)).toMatchObject({ value: '> ' + lo, status: { level: 'ok' } });
    if (hi == null) {
      expect(assess(lo * 2, lo * 2).status.level).toBe('ok');
    } else {
      expect(assess(hi - 1e-6, hi)).toMatchObject({ value: '< ' + hi, status: { level: 'ok' } });
      expect(assess(hi, hi).status.level).toBe('ok');
      expect(assess(hi + 1e-6, hi)).toMatchObject({ value: '> ' + hi, status: { text: 'Acima da faixa' } });
    }
  });

  it.each([
    ['daptomycin', 'aucMic', 666], ['metronidazole', 'aucMic', 10], ['amphoB_lipo', 'cmaxTotalMic', 10]
  ])('keeps %s descriptive even at proposed cutoffs', (key, field, x) => {
    const m = metric(key, { [field]: x, aucStart: 0 });
    expect(m).toMatchObject({ field, value: x, classifiable: false, status: { level: 'info' } });
    expect(formatMetricValue(m)).toBe(key === 'amphoB_lipo' ? '10' : x + ' h');
  });

  it.each([29.999999, 30, 33.7, 35, 35.000001, 80])('levofloxacin has no upper limit or verdict at %s h', x => {
    const m = metric('levofloxacin', { freeAucMic: x, aucMic: 100, aucStart: 0 });
    expect(m).toMatchObject({ free: true, value: x, unit: 'h', classifiable: false,
      range: null, status: { level: 'info', text: 'Limiar aproximado de 30–35 h' } });
  });

  it('does not invent numerical uncertainty bounds', () => {
    for (const item of Object.values(UNCERTAINTY_DRUGS)) expect(Object.keys(item)).toEqual(['reason']);
  });
});

describe('conventional joint target', () => {
  const data = (a, b) => ({
    pctMIC: 50, raw: { pctMIC: a },
    avibactam: { pctMIC: 50, raw: { pctMIC: b } }
  });

  it.each([
    [50, 50, 'ok'], [50.001, 50.001, 'ok'],
    [49.999, 50, 'danger', 'ceftazidima'], [50, 49.999, 'danger', 'avibactam'],
    [49.999, 49.999, 'danger', 'ambos']
  ])('checks ceftazidime %s and avibactam %s separately', (a, b, level, missing) => {
    const r = data(a, b);
    const m = metric('ceftazAvi', r);
    expect(m).toMatchObject({ value: a, joint: true, classifiable: true, status: { level } });
    if (missing) expect(m.status.text).toContain(missing);
    expect(avibactamPercent(r)).toBe(b);
  });

  it.each([data(50, null), data(null, 50), data(50, NaN), { pctMIC: 80 }])(
    'never infers joint success from a single component', r => {
      const m = metric('ceftazAvi', r);
      expect(m).toMatchObject({ classifiable: false, status: { level: 'info' } });
      expect(m.status.text).toContain('indisponível');
    }
  );
});

describe('timing and context', () => {
  it.each(['amikacin', 'gentamicin'])('%s never uses a global peak or an end-of-infusion substitute', key => {
    const r = { maintenancePeakMic: 10, cmaxTotalMic: 14, sampleMic: 7.3, sampleTime: 25 };
    expect(metric(key, r)).toMatchObject({ value: 7.3, status: { level: 'danger' } });
    expect(metric(key, { ...r, sampleTime: null }).classifiable).toBe(false);
    expect(metric(key, { ...r, sampleMic: null }).value).toBe('—');
    expect(metric(key, { ...r, continuous: true }).classifiable).toBe(false);
  });

  it('uses day 4 rather than the last trough and avoids grading the high loading regimen', () => {
    const r = { day4Time: 72, day4Trough: 30, cmin: 16, raw: { day4Trough: 30.001, cmin: 16 } };
    expect(metric('teicoplanin', r)).toMatchObject({ value: 30.001, range: { lo: 15, hi: 30 }, status: { level: 'danger' } });
    expect(displayTrough('teicoplanin', D.teicoplanin, r)).toBe(30.001);
    expect(alerts('teicoplanin', r)).toContain('30.001');
    const high = { ...r, loadingCount: 5, loadingMgKg: 12, loadingInterval: 12 };
    expect(metric('teicoplanin', high)).toMatchObject({ value: 30.001, range: null, classifiable: false });
    expect(alerts('teicoplanin', high)).toBe('');
    expect(metric('teicoplanin', { ...high, loadingMgKg: 10 }).classifiable).toBe(true);
    expect(metric('teicoplanin', { ...high, loadingCount: 4 }).classifiable).toBe(true);
    expect(metric('teicoplanin', { ...r, day4Time: null }).range).toBeNull();
    expect(metric('teicoplanin', { ...r, continuous: true }).classifiable).toBe(false);
  });

  it('requires a complete compatible window and a reference MIC of 1 for vancomycin', () => {
    const r = { raw: { auc24: 600.01, aucMic: 300 }, auc24: 600, aucStart: 24, mic: 1 };
    expect(metric('vancomycin', r)).toMatchObject({ absolute: true, value: 600.01, status: { level: 'danger' } });
    expect(alerts('vancomycin', r)).toContain('600.01');
    for (const patch of [{ mic: 2 }, { mic: 0.5 }, { aucStart: null }, { overlap: true }, { intH: 48 }]) {
      const other = { ...r, ...patch };
      expect(metric('vancomycin', other)).toMatchObject({ classifiable: false, status: { level: 'info' } });
      expect(alerts('vancomycin', other)).toBe('');
    }
    expect(metric('vancomycin', { ...r, raw: { auc24: null } }).value).toBe('—');
    expect(metric('vancomycin', { ...r, intH: 48, continuous: true }).classifiable).toBe(true);
  });

  it('keeps equilibrium exposure independent of the finite window, MIC and attack', () => {
    const r = { aucStart: null, aucSS24: 100, raw: { aucSS24: 100.001, aucMic: 20 }, mic: 8, continuous: true };
    expect(metric('polymyxinB', r)).toMatchObject({ value: 100.001, absolute: true, status: { level: 'danger' } });
    expect(alerts('polymyxinB', r)).toContain('100.001');
    expect(alerts('polymyxinB', r)).not.toMatch(/nefrotox/);
  });
});

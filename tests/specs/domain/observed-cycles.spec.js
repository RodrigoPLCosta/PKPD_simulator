import { describe, expect, it } from 'vitest';
import { D } from '../../../src/drugs/index.js';
import { simulate } from '../../../src/engine/pkEngine.js';

describe('Observed maintenance intervals and steady-state exposure', () => {
  it('G01 uses the complete 33–44 h cycle despite a dose at 44 h', () => {
    const r = simulate(2000, 11, 30, D.ceftriaxone, 120, 1, 70);
    expect(r.schedule.at(-1).t).toBe(44);
    expect(r.ssStart).toBe(33);
    expect(r.cminTime).toBe(44);
    expect(r.pctMIC).toBe(100);
  });

  it('G02 separates observed exposure from steady-state daily exposure', () => {
    const result = simulate(100, 12, 60, D.polymyxinB, 120, 1, 70);
    const loaded = simulate(100, 12, 60, D.polymyxinB, 120, 1, 70, 175, 1);
    expect(result.auc24).toBe(95);
    expect(result.aucSS24).toBeCloseTo(107.17, 2);
    expect(loaded.aucSS24).toBe(result.aucSS24);
    expect(loaded.auc24).not.toBe(result.auc24);
  });

  it('G03 uses the 48 h pre-dose value instead of the baseline', () => {
    const r = simulate(1500, 48, 30, D.amikacin, 10, 8, 70);
    expect(r.pts[0].y).toBe(0);
    expect(r.cminTime).toBe(48);
    expect(r.cmin).toBe(15.5);
    expect(r.pts.at(-1)).toEqual({ x: 48, y: r.raw.cmin });
    expect(r.raw.cmin).toBeCloseTo(15.502185426397, 9);
  });

  it.each([1000, 2000])('G04 includes a complete maintenance cycle after six %i mg loading doses', (loading) => {
    const r = simulate(1000, 8, 30, D.meropenem, 120, 2, 70, loading, 6, 12);
    expect(r.schedule[6]).toEqual({ t: 68, d: 1000 });
    expect(r.ssStart).toBe(68);
    expect(r.pts.at(-1).x).toBe(76);
    // The first maintenance dose at 68 h has only 8 h of follow-up.
    expect(r.aucStart).toBeNull();
    expect(r.raw).toMatchObject({ auc24: null, aucMic: null, freeAucMic: null });
    expect(r.auc24).toBeNull();
    expect(r.raw.aucSS24).toBeGreaterThan(0);
    // At 0.25 L/kg, sum each 30-minute infusion's residual at hour 76.
    const residual = (mg, t) => mg * (1 - 2 ** -0.5) / (0.5 * Math.LN2 * 17.5) * 2 ** (t + 0.5 - 76);
    let expected = residual(1000, 68);
    for (let t = 0; t <= 60; t += 12) expected += residual(loading, t);
    expect(r.raw.cmin).toBeCloseTo(expected, 9);
    expect(r.cmin).toBe(0.3);
    expect(r.pctMIC).toBeGreaterThan(50);
  });

  it('G09 treats an explicit count of zero as no loading doses', () => {
    const r = simulate(1000, 12, 60, D.vancomycin, 120, 1, 70, 2000, 0);
    expect(r.schedule[0]).toEqual({ t: 0, d: 1000 });
  });
});

describe('Automatic dose-anchored windows', () => {
  it.each([
    [24, 24, 98.9274837520],
    [36, 0, 98.7909246978],
    [48, 0, 98.7909246978]
  ])('integrates 24 h from the last eligible maintenance dose every %i h', (interval, from, area) => {
    // Independent mass balance: dose minus increase in body content, divided by clearance.
    const r = simulate(480, interval, 30, D.gentamicin, 120, 2, 70);
    expect(r.aucStart).toBe(from);
    expect(r.raw.auc24).toBeCloseTo(area, 8);
    expect(r.raw.aucMic).toBeCloseTo(area / 2, 8);
    expect(r.raw.freeAucMic).toBeCloseTo(0.95 * area / 2, 8);
  });

  it('counts residual loading drug and all subsequent infusions up to the exact window end', () => {
    const r = simulate(500, 11, 120, D.vancomycin, 120, 1, 70, 1500, 1, 12, 'vancomycin', 240);
    expect(r.aucStart).toBe(22);
    expect(r.cminTime).toBe(44);
    const volume = 30.1, cl = 4.06;
    // Total residual mass at the endpoints (all included infusions have ended).
    const mass = (dose, hours, sinceEnd) =>
      dose * volume / (hours * cl) * (1 - Math.exp(-cl * hours / volume)) * Math.exp(-cl * sinceEnd / volume);
    const before = mass(1500, 4, 18) + mass(500, 2, 9);
    const after = before * Math.exp(-24 * cl / volume) + mass(500, 2, 22) + mass(500, 2, 11) + mass(500, 2, 0);
    expect(r.raw.auc24).toBeCloseTo((before + 1500 - after) / cl, 8);
    expect(r.pts.find(p => p.x === 4).y).toBeCloseTo(mass(1500, 4, 0) / volume, 9);
    expect(r.pts.find(p => p.x === 46).y).toBeCloseTo(after / volume, 9);
  });

  it.each([
    ['amikacin', 1250, 8, 8.34806744937, 7.26741482048],
    ['gentamicin', 320, 2, 8.54842106815, 7.44183277617]
  ])('%s uses the +30 min total concentration rather than the infusion-end peak', (key, dose, mic, end, sample) => {
    const r = simulate(dose, 24, 30, D[key], 120, mic, 70);
    expect(r.raw.maintenancePeakMic).toBeCloseTo(end, 8);
    expect(r.sampleTime).toBe(25);
    expect(r.raw.sampleMic).toBeCloseTo(sample, 8);
    expect(r.raw.sample).toBeCloseTo(sample * mic, 8);
    expect(r.pts.find(p => p.x === 25).y).toBe(r.raw.sample);
  });

  it('samples the latest eligible infusion even in a partial maintenance cycle', () => {
    const r = simulate(320, 36, 17, D.gentamicin, 120, 2, 70);
    expect(r.cminTime).toBe(36);
    expect(r.sampleTime).toBeCloseTo(36 + 47 / 60, 10);
    expect(r.pts.find(p => p.x === r.sampleTime).y).toBe(r.raw.sample);
    // At 47 h, a 60-minute infusion cannot be followed by 30 min before the horizon.
    expect(simulate(320, 47, 60, D.gentamicin, 120, 2, 70).sampleTime).toBe(1.5);
  });

  it.each([1410, 1440, 1800])('suppresses sampling when %i min leaves no isolated +30 min point', minutes => {
    const r = simulate(1500, 24, minutes, D.amikacin, 120, 8, 70);
    expect(r.sampleTime).toBeNull();
    expect(r.raw.sample).toBeNull();
    expect(r.raw.sampleMic).toBeNull();
    expect(r.continuous).toBe(minutes === 1440);
    expect(r.overlap).toBe(minutes > 1440);
  });

  it('uses the first pre-dose of day 4, not the last trough shown on the chart', () => {
    const r = simulate(420, 24, 30, D.teicoplanin, 120, 2, 70, 840, 5, 12, 'teicoplanin');
    expect(r).toMatchObject({ day4Time: 72, loadingMgKg: 12, loadingCount: 5, loadingInterval: 12 });
    expect(r.raw.day4Trough).toBeCloseTo(37.9244744452, 8);
    expect(r.raw.cmin).toBeCloseTo(28.4134279332, 8);
  });

  it.each([[13, 30, 78], [48, 30, null], [24, 1440, null], [24, 1500, null]])(
    'looks for a real pause before the first dose in [72,96) with %i h / %i min',
    (interval, minutes, expected) => {
      const r = simulate(420, interval, minutes, D.teicoplanin, 120, 2, 70, 0, 0, 12, 'teicoplanin');
      expect(r.day4Time).toBe(expected);
      expect(r.raw.day4Trough).toBe(expected === null ? null : r.pts.find(p => p.x === expected).y);
    }
  );
});

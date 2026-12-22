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
    expect(r.pts.at(-1)).toEqual({ x: 48, y: 15.5 });
  });

  it.each([1000, 2000])('G04 includes a complete maintenance cycle after six %i mg loading doses', (loading) => {
    const r = simulate(1000, 8, 30, D.meropenem, 120, 2, 70, loading, 6, 12);
    expect(r.schedule[6]).toEqual({ t: 68, d: 1000 });
    expect(r.ssStart).toBe(68);
    expect(r.pts.at(-1).x).toBe(76);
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

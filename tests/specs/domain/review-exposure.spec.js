import { describe, expect, it } from 'vitest';
import { D } from '../../../src/drugs/index.js';
import { simulate } from '../../../src/engine/pkEngine.js';

describe('Active mass and exposure in the reviewed model', () => {
  it.each([
    ['piptazo', 4500, 4000], ['ampicSulb', 3000, 2000], ['ceftazAvi', 2500, 2000]
  ])('%s splits maintenance and loading mass before calculating any exposure', (key, mass, active) => {
    const d = D[key];
    const result = simulate(mass, d.int, d.inf, d, 120, d.mic, 70, mass / 2, 1);
    const reference = simulate(active, d.int, d.inf, { ...d, activeFraction: 1 }, 120, d.mic, 70, active / 2, 1);
    expect(result.schedule[0].d).toBeCloseTo(active / 2);
    expect(result.schedule[1].d).toBeCloseTo(active);
    expect(result.raw).toEqual(reference.raw);
    expect(result.pts).toEqual(reference.pts);
  });

  it('matches specified baseline clearance and scales only the renal component', () => {
    const d = { ...D.vancomycin, clPerKg: 0.058, fr: 0.83, vdkg: 0.70 };
    const baseline = simulate(1000, 12, 60, d, 120, 1, 70);
    const lower = simulate(1000, 12, 60, d, 60, 1, 70);
    expect(baseline.baseHL).toBeCloseTo(Math.LN2 * 0.70 / 0.058, 8);
    expect(baseline.raw.aucSS24).toBeCloseTo(2000 / 4.06, 8);
    expect(lower.clearance).toBeCloseTo(4.06 * (0.17 + 0.83 / 2), 8);
  });

  it('keeps polymyxin B clearance independent of the renal input', () => {
    const run = gfr => simulate(100, 12, 60, D.polymyxinB, gfr, 1, 70);
    expect(run(5).raw).toEqual(run(250).raw);
    expect(run(5).pts).toEqual(run(250).pts);
  });

  it('does not infer an unbound concentration from total liposomal drug', () => {
    const r = simulate(350, 24, 120, D.amphoB_lipo, 120, 1, 70, 0, 0, 12, 'amphoB_lipo');
    expect(r.fpts).toEqual([]);
    expect(r.cmaxTotalMic).toBeGreaterThan(0);
    for (const metric of ['pctMIC', 'pct4MIC', 'freeAucMic', 'cmaxMic']) {
      expect(r[metric]).toBeNull();
      expect(r.raw[metric]).toBeNull();
    }
  });

  it('uses unrounded observed AUC for both total and free AUC ratios', () => {
    const d = D.fluconazole;
    const r = simulate(400, 24, 60, d, 120, 0.125, 70, 0, 0, 12, 'fluconazole');
    const ke = Math.LN2 / d.hl;
    const peak = 400 / (ke * d.vdkg * 70) * (1 - Math.exp(-ke));
    const expected = (400 - peak * Math.exp(-ke * 95) * d.vdkg * 70) / (ke * d.vdkg * 70);
    expect(r.raw.auc24).toBeCloseTo(expected, 8);
    expect(r.raw.aucMic).toBeCloseTo(expected / 0.125, 8);
    expect(r.raw.freeAucMic).toBeCloseTo(expected * 0.89 / 0.125, 8);
    expect(r.aucMic).toBe(Math.round(expected / 0.125));
  });

  it('distinguishes the last maintenance peak from loading, including off-grid infusion ends', () => {
    const r = simulate(500, 24, 17, D.amikacin, 120, 2, 70, 1500, 1);
    expect(r.cmaxTime).toBe(17 / 60);
    expect(r.pts.some(p => p.x === 24 + 17 / 60)).toBe(true);
    expect(r.raw.cmaxTotalMic).toBeGreaterThan(2 * r.raw.maintenancePeakMic);
    expect(r.raw.maintenancePeakMic).toBeCloseTo(r.raw.maintenancePeak / 2, 9);
    expect(simulate(500, 8, 600, D.amikacin, 120, 2, 70).maintenancePeakMic).toBeNull();
  });

  it('locates both MIC crossings analytically, independently of plotting step', () => {
    const d = { ...D.meropenem, vdkg: 1, pb: 0, hl: Math.LN2 };
    const r = simulate(100, 48, 60, d, 120, 10, 1);
    // A one-hour infusion with equilibrium level 100 and k = 1.
    for (const [threshold, actual] of [[10, r.raw.pctMIC], [40, r.raw.pct4MIC]]) {
      const up = -Math.log(1 - threshold / 100);
      const down = 1 + Math.log(100 * (1 - Math.exp(-1)) / threshold);
      expect(actual).toBeCloseTo((down - up) / 48 * 100, 9);
    }
  });

  it.each([['ertapenem', 100], ['ceftriaxone', 25]])('%s clips and interpolates binding for points, free AUC and crossings', (key, lo) => {
    const d = { ...D[key], vdkg: 1, hl: Math.LN2, clPerKg: undefined };
    const r = simulate(600, 24, 60, d, 120, 10, 1);
    const free = c => c * (0.05 + 0.10 * Math.max(0, Math.min(1, (c - lo) / (300 - lo))));
    const c = t => t < 1 ? 600 * (1 - Math.exp(-t)) : 600 * (Math.E - 1) * Math.exp(-t);
    for (const x of [0.5, 1, 2, 5]) expect(r.fpts.find(p => p.x === x).y).toBeCloseTo(free(c(x)), 7);
    let area = 0, above = 0;
    // Independent midpoint quadrature of the second interval.
    const steps = 120000;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) * 24 / steps;
      const y = free(c(t) + c(t + 24));
      area += y * 24 / steps;
      if (y > 10) above++;
    }
    expect(r.raw.freeAucMic).toBeCloseTo(area / 10, 5);
    expect(r.raw.pctMIC).toBeCloseTo(above / steps * 100, 2);
    expect(r.raw.cmaxMic).toBeCloseTo(free(r.raw.cmax) / 10, 8);
  });
});

describe('Avibactam exposure at the fixed inhibitor threshold', () => {
  it('tracks separate masses and binding for both components, including loading doses', () => {
    const r = simulate(1250, 8, 120, D.ceftazAvi, 120, 8, 70, 2500, 1, 12, 'ceftazAvi');
    const av = r.avibactam;
    expect(r.schedule.slice(0, 2).map(s => s.d)).toEqual([2000, 1000]);
    expect(av.schedule.slice(0, 2).map(s => s.d)).toEqual([500, 250]);
    expect(av.clearance).toBeCloseTo(13.1, 8);
    expect(av.raw.aucSS24).toBeCloseTo(750 / 13.1, 8);
    const peak = 250 / 13.1 * (1 - Math.exp(-2 * 13.1 / 22.2));
    expect(av.fpts.find(p => p.x === 2).y).toBeCloseTo(0.93 * peak, 8);
    expect(av.avibactam).toBeUndefined();
  });

  it('evaluates free time above 1 mg/L independently of the antibiotic MIC', () => {
    const run = mic => simulate(2500, 8, 120, D.ceftazAvi, 120, mic, 70, 0, 0, 12, 'ceftazAvi');
    const a = run(1), b = run(64);
    expect(a.raw.pctMIC).toBeGreaterThan(b.raw.pctMIC);
    expect(a.avibactam.raw).toEqual(b.avibactam.raw);
    const av = a.avibactam;
    const k = 13.1 / 22.2, level = 250 / 13.1 * 0.93;
    const up = Math.log((level - av.fpts.find(p => p.x === 40).y) / (level - 1)) / k;
    const down = 2 + Math.log(av.fpts.find(p => p.x === 42).y) / k;
    expect(av.raw.pctMIC).toBeCloseTo((down - up) * 100 / 8, 8);
  });
});

describe('Strict thresholds and continuous infusion', () => {
  it.each([[1178, 0], [1179, 0], [1180, 100]])(
    'compares avibactam at %i mg against 1 mg/L without rounding the concentration',
    (dose, expected) => {
      // Free input at 1179 mg = 1179 × 1/5 × 0.93 / 8 = 27.41175 mg/h.
      // Clearance = 13.1 × 84/70 × (0.15 + 0.85 × 225/120) = 27.41175 L/h.
      const r = simulate(dose, 8, 480, D.ceftazAvi, 225, 4, 84);
      expect(r.ssStart).toBe(40);
      expect(r.raw.pctMIC).toBe(100);
      expect(r.avibactam.raw.css * 0.93).toBeCloseTo(dose / 1179, 12);
      expect(r.avibactam.raw.pctMIC).toBe(expected);
      expect(r.avibactam.raw.maintenancePeak).toBeNull();
      expect(r.avibactam.raw.aucSS24).toBeCloseTo(r.avibactam.raw.css * 24, 10);
    }
  );

  it('retains strict equality for other weights, renal inputs and intervals', () => {
    // At 93 kg and 216 mL/min, CL = 13.1 × 93/70 × 1.68 = 29.2392 L/h.
    // Each of these bags supplies exactly 29.2392 mg/h free avibactam.
    for (const hours of [5, 10, 20]) {
      const r = simulate(786 * hours / 5, hours, hours * 60, D.ceftazAvi, 216, 4, 93);
      expect(r.avibactam.raw.pctMIC).toBe(0);
      expect(r.avibactam.fpts.at(-1).y).toBeLessThanOrEqual(1);
    }
  });

  it('preserves approach from above after loading at an asymptotic threshold', () => {
    const r = simulate(1179, 8, 480, D.ceftazAvi, 225, 4, 84, 2500, 1);
    expect(r.avibactam.fpts.find(p => p.x === 8).y).toBeGreaterThan(1);
    expect(r.avibactam.raw.pctMIC).toBe(100);
  });

  it('distinguishes a falling continuous profile from a maintenance peak', () => {
    const r = simulate(500, 24, 1440, D.amikacin, 120, 1, 70, 2000, 1);
    expect(r.cmaxTime).toBe(24);
    expect(r.raw.cmax).toBeCloseTo(17.1528096441, 8);
    expect(r.raw.cmin).toBeCloseTo(4.3103052118, 8);
    expect(r.raw.maintenancePeak).toBeNull();
    expect(r.raw.css).toBeCloseTo(500 / (24 * 17.5 * Math.LN2 / 2.5), 9);
    expect(r.raw.css).toBeLessThan(r.raw.cmin);
  });

  it.each([[2, 4, 300], [1, 12, 540]])(
    'detects overlap across loading and maintenance phases (%i doses every %i h, %i min)',
    (count, interval, minutes) => {
      const r = simulate(500, 8, 60, D.vancomycin, 120, 1, 70, 1000, count, interval, 'vancomycin', minutes);
      expect(r.overlap).toBe(true);
      expect(r.continuous).toBe(false);
      expect(r.raw).toMatchObject({ css: null, sample: null, day4Trough: null });
    }
  );
});

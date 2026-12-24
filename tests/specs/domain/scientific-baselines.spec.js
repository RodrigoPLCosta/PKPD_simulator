import { describe, expect, it } from 'vitest';
import { D, SCENARIOS } from '../../../src/drugs/index.js';
import { simulate } from '../../../src/engine/pkEngine.js';
import { primaryMetric } from '../../../src/engine/pkpdTargets.js';
import { getDefaultDrugState } from '../../../src/ui/drugState.js';
import { applyScenarioPatch } from '../../../src/ui/scenarioState.js';

// Independent decimal references for 70 kg. Per constant-rate segment:
// C(t) = Q/CL + (C0 − Q/CL) exp(−CL × t / V). Locate threshold crossings by
// inversion. AUC = (infused mass − V × ΔC) / CL. The 24 h steady-state
// mean area is 24 × maintenance mass / (CL × interval). No chart sampling.
// Fields: dose mg, interval h, infusion min, MIC mg/L, quantity, expected value.
const openings = {
  meropenem:   [1000, 8, 30, 2, 'pctMIC', 63.18239185715],
  imipenem:    [500, 6, 30, 2, 'pctMIC', 61.68677704935],
  ertapenem:   [1000, 24, 30, 0.5, 'pctMIC', 60.83815329151],
  cefepime:    [2000, 8, 30, 8, 'pctMIC', 91.83214768012],
  ceftazidime: [2000, 8, 30, 8, 'pctMIC', 100],
  ceftriaxone: [2000, 24, 30, 1, 'pctMIC', 100],
  ceftazAvi:   [2500, 8, 120, 8, 'pctMIC', 94.27768336806],
  piptazo:     [4500, 6, 30, 16, 'pctMIC', 60.35758395176],
  ampicSulb:   [3000, 6, 30, 8, 'pctMIC', 59.06623119067],
  oxacillin:   [2000, 4, 30, 1, 'pctMIC', 46.03254171690],
  amikacin:    [1400, 24, 30, 8, 'sampleMic', 8.13950459894],
  gentamicin:  [490, 24, 30, 2, 'sampleMic', 11.39530643852],
  vancomycin:  [1050, 12, 120, 1, 'auc24', 514.47299945216],
  teicoplanin: [420, 24, 30, 2, 'day4Trough', 11.43050212568],
  ciprofloxacin: [400, 12, 60, 0.5, 'aucMic', 45.69368097300],
  levofloxacin: [750, 24, 90, 1, 'freeAucMic', 68.64493813644],
  linezolid: [600, 12, 60, 2, 'aucMic', 81.07517925345],
  daptomycin: [700, 24, 30, 1, 'aucMic', 1135.72601722792],
  polymyxinB: [87.5, 12, 60, 1, 'aucSS24', 93.77517765778],
  metronidazole: [500, 8, 30, 4, 'aucMic', 79.36804737502],
  fluconazole: [400, 24, 60, 2, 'freeAucMic', 139.91617044123],
  amphoB_lipo: [350, 24, 120, 1, 'cmaxTotalMic', 28.71321622807]
};

// Only differences from the opening state. The loading infusion has its
// own duration. A correct exposure alone cannot prove that a dose is right.
const shortcuts = [
  ['Mero IE 3h', 'meropenem', { inf: 180 }, 81.16234225247],
  ['Mero IC-like q8h', 'meropenem', { inf: 480 }, 100],
  ['Vanco ataque', 'vancomycin', { dose: 1000, ld: 2000, ldc: 1, ldInf: 240 }, 503.94522232688],
  ['Pipe/Tazo IE', 'piptazo', { inf: 240 }, 96.41728261603],
  ['Amika ODD', 'amikacin', { dose: 1500 }, 8.72089778458],
  ['Sepse + ARC', 'meropenem', { dose: 2000, inf: 180, gfr: 160 }, 80.93588282547],
  ['Vanco renal 20', 'vancomycin', { dose: 1000, int: 24, gfr: 20 }, 682.65484186450],
  ['Teico loading', 'teicoplanin', { ld: 840, ldc: 5, ldi: 12, ldInf: 30 }, 37.92447444522],
  ['PoliB loading', 'polymyxinB', { ld: 175, ldc: 1, ldInf: 60 }, 93.77517765778],
  ['Levo 750 q24h', 'levofloxacin', {}, 68.64493813644],
  ['Cipro Pseudo', 'ciprofloxacin', { int: 8 }, 68.51918388077],
  ['Fluco 800 D1', 'fluconazole', { ld: 800, ldc: 1, ldInf: 60 }, 152.74325713354]
];

function checkProfile(key, state, changes, expected) {
  const [dose, int, inf, mic, field] = openings[key];
  expect(state).toMatchObject({ wt: 70, gfr: 120, ld: 0, ldc: 0, dose, int, inf, mic, ...changes });
  const s = state;
  const r = simulate(s.dose, s.int, s.inf, D[key], s.gfr, s.mic, s.wt, s.ld, s.ldc, s.ldi, key, s.ldInf);
  expect(r.overlap).toBe(false);
  const metric = primaryMetric(key, D[key], r);
  expect(metric.field).toBe(field);
  expect(Number.isFinite(r.raw[field])).toBe(true);
  expect(Math.abs(r.raw[field] - expected)).toBeLessThan(1e-8);
  if (key === 'ceftazAvi') expect(r.avibactam.raw.pctMIC).toBeCloseTo(77.54839645659, 8);
  const descriptive = ['levofloxacin', 'daptomycin', 'metronidazole', 'amphoB_lipo'].includes(key);
  expect(metric.classifiable).toBe(!descriptive && !(key === 'teicoplanin' && s.ldc === 5));
}

describe('Scientific baselines at 70 kg', () => {
  it('covers each active drug and shortcut exactly once', () => {
    expect(Object.keys(D).sort()).toEqual(Object.keys(openings).sort());
    expect(SCENARIOS.map(s => s.l).sort()).toEqual(shortcuts.map(([label]) => label).sort());
  });

  it.each(Object.keys(openings))('%s opening', key => {
    const state = getDefaultDrugState(key, D[key], 70, { gfr: 120 });
    checkProfile(key, state, {}, openings[key][5]);
  });

  it.each(shortcuts)('%s shortcut', (label, key, changes, expected) => {
    const scenario = SCENARIOS.find(s => s.l === label);
    expect(scenario.d).toBe(key);
    const opening = getDefaultDrugState(key, D[key], 70, { gfr: 120 });
    checkProfile(key, applyScenarioPatch(opening, scenario.p), changes, expected);
  });
});

// Fraction of model clearance that scales with the renal input. Zero here
// means a fixed model clearance, not an absence of renal excretion.
const renal = {
  meropenem: 0.70, imipenem: 0.70, ertapenem: 0.38, cefepime: 0.85,
  ceftazidime: 0.85, ceftriaxone: 0.50, ceftazAvi: 0.80, piptazo: 0.68,
  ampicSulb: 0.75, oxacillin: 0, amikacin: 0.95, gentamicin: 0.95,
  ciprofloxacin: 0.65, levofloxacin: 0.87, vancomycin: 24 / 29, teicoplanin: 0.80,
  linezolid: 40 / 123, daptomycin: 0.52, polymyxinB: 0, metronidazole: 0.10,
  fluconazole: 0.80, amphoB_lipo: 0
};

it.each(Object.keys(openings))('%s scales clearance across renal boundaries without changing the schedule', key => {
  const [dose, interval, duration, mic] = openings[key];
  const run = input => simulate(dose, interval, duration, D[key], input, mic, 70, 0, 0, 12, key);
  const base = run(120);
  const cuts = [5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 90, 120, 130, 250];
  if (key === 'teicoplanin') cuts.push(35, 85);
  for (const cut of cuts) {
    for (const input of [cut - 1, cut, cut + 1]) {
      if (input < 5 || input > 250) continue;
      const result = run(input);
      const ratio = fraction => (1 - fraction) + fraction * input / 120;
      expect(result.clearance / base.clearance).toBeCloseTo(ratio(renal[key]), 12);
      expect(result.schedule).toEqual(base.schedule);
      if (key === 'ceftazAvi') {
        expect(result.avibactam.clearance / base.avibactam.clearance).toBeCloseTo(ratio(0.85), 12);
      }
    }
  }
});

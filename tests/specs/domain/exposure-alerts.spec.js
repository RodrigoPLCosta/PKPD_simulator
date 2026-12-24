import { expect, it } from 'vitest';
import { D, ADV } from '../../../src/drugs/index.js';
import { getAlerts } from '../../../src/engine/pkpdTargets.js';

const alerts = (key, result, state) => getAlerts(key, D[key], result, 120, {}, state).ms.join(' ');

it.each([
  ['amikacin', 2.5, true], ['gentamicin', 0.5, true], ['cefepime', 20, false], ['linezolid', 8, false]
])('%s alerts only for relevant pre-dose concentrations', (key, cut, inclusive) => {
  const run = (x, patch = {}) => alerts(key, { cmin: cut, raw: { cmin: x }, ...patch });
  expect(run(cut - 0.001)).toBe('');
  expect(!!run(cut)).toBe(inclusive);
  expect(run(cut + 0.001)).toContain((cut + 0.001) + ' mg/L');
  expect(run(cut + 0.001, { continuous: true })).toBe('');
  expect(run(cut + 0.001, { overlap: true })).toBe('');
  expect(run(cut + 0.001)).not.toMatch(/suspend|trocar|diagnóstico/i);
});

it.each([
  [500, 59, true], [500, 60, false],
  [900, 89, true], [900, 90, false],
  [1000, 100, true], [1000, 119, true], [1000, 120, false],
  [1050, 120, false], [2000, 199, true], [2000, 240, false]
])('Vancocina CP checks both %s mg and %s min for each phase', (mg, min, expected) => {
  const state = { dose: mg, inf: min, ld: 2000, ldInf: 240, ldc: 1 };
  const maintenance = alerts('vancomycin', {}, state);
  expect(maintenance.includes('Manutenção')).toBe(expected);
  expect(maintenance).not.toContain('Ataque');
  const loading = alerts('vancomycin', {}, { ...state, dose: 1000, inf: 120, ld: mg, ldInf: min });
  expect(loading.includes('Ataque')).toBe(expected);
  expect(loading).not.toContain('Manutenção');
  if (expected) expect(loading).toContain('Vancocina CP');
});

it('Zoltec at 2 mg/mL permits 10 mL/min, including the 800 mg attack over 60 min', () => {
  const state = { dose: 400, inf: 60, ld: 800, ldInf: 60, ldc: 1 };
  const run = patch => alerts('fluconazole', {}, { ...state, ...patch });
  expect(run({})).toBe('');
  expect(run({ ldInf: 40, inf: 20 })).toBe('');
  expect(run({ ldInf: 39 })).toMatch(/Ataque.*10 mL\/min.*Zoltec 2 mg\/mL/);
  expect(run({ inf: 19 })).toMatch(/Manutenção.*Zoltec/);
  expect(run({ ldInf: 39, ldc: 0 })).toBe('');
});

it('keeps the three static sections separate from dynamic notices without issuing renal advice', () => {
  const r = { aucStart: 24, mic: 1, auc24: 500 };
  const state = { dose: 1000, inf: 60, ld: 2000, ldInf: 60, ldc: 1 };
  const { ms } = getAlerts('vancomycin', D.vancomycin, r, 5, ADV, state);
  expect(ms).toHaveLength(5);
  expect(ms[3]).toContain('Ataque');
  expect(ms[4]).toContain('Manutenção');
  expect(ms.slice(3).join(' ')).not.toMatch(/ajuste|diálise|DRC/i);
});

it.each([[250, 60], [500, 60], [750, 90]])(
  'applies the levofloxacin premix minimum for %i mg only below %i minutes',
  (mg, min) => {
    const run = (dose, inf, ldInf) => alerts('levofloxacin', {}, { dose, inf, ld: dose, ldc: 1, ldInf });
    expect(run(mg, min, min)).toBe('');
    expect(run(mg, min + 1, min + 1)).toBe('');
    const fast = run(mg, min - 1, min);
    expect(fast).toContain('Manutenção');
    expect(fast).toContain('5 mg/mL em glicose 5%');
    expect(fast).toContain('pelo menos ' + min + ' min');
    expect(fast).not.toContain('Ataque');
    expect(run(mg, min, min - 1)).toContain('Ataque');
    expect(run(mg + 1, min - 1, min - 1)).toBe('');
  }
);

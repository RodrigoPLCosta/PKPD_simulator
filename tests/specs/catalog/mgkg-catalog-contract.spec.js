import { describe, expect, it } from 'vitest';
import { D } from '../../../src/drugs/index.js';
import { getWeightBasedDose } from '../../../src/ui/controlLogic.js';

describe('catalog contract: mg/kg defaults stay deterministic', () => {
  it('keeps every weight-based default aligned with the canonical 70 kg calculation', () => {
    Object.entries(D).forEach(([drugKey, drug]) => {
      if (!drug.mgkg) return;

      const canonicalDose = getWeightBasedDose(drug, 70);
      expect(canonicalDose, drugKey).toBe(drug.mgkg * 70);
      expect(drug.dose, drugKey).toBe(canonicalDose);
    });
  });

  it.each([
    ['vancomycin', 1065], ['teicoplanin', 426], ['amikacin', 1420],
    ['gentamicin', 497], ['daptomycin', 710], ['polymyxinB', 88.75],
    ['amphoB_lipo', 355]
  ])('does not round the %s dose at 71 kg to a commercial presentation', (key, expected) => {
    expect(getWeightBasedDose(D[key], 71)).toBe(expected);
  });
});

it('keeps the approved maintenance shortcuts independent of the opening dose', () => {
  expect(Object.fromEntries(Object.entries(D).map(([key, drug]) => [key, drug.doses]))).toEqual({
    amikacin: [500, 1000, 1500],
    gentamicin: [240, 320, 400],
    vancomycin: [500, 1000, 1500],
    teicoplanin: [400, 600, 800],
    polymyxinB: [75, 100, 150],
    amphoB_lipo: [250, 350, 500],
    daptomycin: [350, 500, 700],
    piptazo: [2250, 3375, 4500],
    ampicSulb: [1500, 3000],
    oxacillin: [500, 1000, 2000],
    meropenem: [500, 1000, 2000],
    imipenem: [250, 500, 1000],
    ertapenem: [500, 1000],
    linezolid: [300, 600],
    levofloxacin: [250, 500, 750],
    ciprofloxacin: [200, 400],
    metronidazole: [250, 500],
    fluconazole: [200, 400, 800],
    cefepime: [1000, 2000],
    ceftazidime: [1000, 2000],
    ceftazAvi: [1250, 2500],
    ceftriaxone: [1000, 2000]
  });
});

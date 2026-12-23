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
      expect(drug.doses, `${drugKey} quick doses must expose the canonical default`).toContain(canonicalDose);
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

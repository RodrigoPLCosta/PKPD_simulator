import { describe, expect, it } from 'vitest';
import { D, SCENARIOS } from '../../../src/drugs/index.js';

describe('catalog contract: scenario copy matches the real patch', () => {
  it('describes infusion and interval overrides in human-readable copy', () => {
    expect(new Set(SCENARIOS.map(s => s.l)).size).toBe(12);
    SCENARIOS.forEach((scenario) => {
      const copy = scenario.desc.toLowerCase().replace(/\s/g, '');

      if (typeof scenario.p.int === 'number') {
        expect(copy, `${scenario.l} should mention the patched interval`).toContain(`${scenario.p.int}h`);
      }

      if (typeof scenario.p.inf === 'number') {
        if (scenario.p.inf % 60 === 0) {
          expect(copy, `${scenario.l} should mention the patched infusion duration`).toContain(`${scenario.p.inf / 60}h`);
        } else {
          expect(copy, `${scenario.l} should mention the patched infusion duration`).toContain(`${scenario.p.inf}min`);
        }
      }

      if (scenario.p.ldInf) {
        expect(copy).toContain(`${scenario.p.ldInf / 60}h`);
      }

      if (typeof scenario.p.gfr === 'number' && scenario.p.gfr >= 130) {
        expect(copy, `${scenario.l} should mention ARC when patching high GFR`).toContain('arc');
      }

      if (typeof scenario.p.gfr === 'number' && scenario.p.gfr < 30) {
        expect(copy, `${scenario.l} should mention renal dysfunction when patching low GFR`).toMatch(/drc|renal/);
      }
    });
  });

  it('uses independent phase durations in examples of Vancocina CP and Zoltec IV', () => {
    const attack = SCENARIOS.find(s => s.l === 'Vanco ataque').p;
    const renal = SCENARIOS.find(s => s.d === 'vancomycin' && s.p.gfr === 20).p;
    const fluco = SCENARIOS.find(s => s.d === 'fluconazole').p;
    expect(attack).toMatchObject({ ld: 2000, ldInf: 240, dose: 1000, inf: 120 });
    expect(renal).toMatchObject({ dose: 1000, inf: 120 });
    for (const [mg, minutes] of [[attack.ld, attack.ldInf], [attack.dose, attack.inf],
      [renal.dose, renal.inf], [D.vancomycin.dose, D.vancomycin.inf]]) {
      expect(mg / minutes).toBeLessThanOrEqual(10);
      expect(minutes).toBeGreaterThanOrEqual(60);
    }
    expect(fluco).toMatchObject({ ld: 800, dose: 400, inf: 60 });
    for (const mg of [fluco.ld, fluco.dose]) {
      expect(mg / 2 / fluco.inf).toBeLessThanOrEqual(10);
    }
  });
});

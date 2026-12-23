import { describe, expect, it } from 'vitest';
import { D, SCENARIOS } from '../../../src/drugs/index.js';
import { simulate } from '../../../src/engine/pkEngine.js';
import { getAlerts, primaryMetric } from '../../../src/engine/pkpdTargets.js';
import { getDefaultDrugState } from '../../../src/ui/drugState.js';
import { applyScenarioPatch } from '../../../src/ui/scenarioState.js';

function run(key, patch = {}) {
  const drug = D[key];
  const initial = getDefaultDrugState(key, drug, 70, { gfr: 120 });
  const s = applyScenarioPatch(initial, patch);
  const result = simulate(s.dose, s.int, s.inf, drug, s.gfr, s.mic, s.wt, s.ld, s.ldc, s.ldi, key, s.ldInf);
  return {
    state: s, result,
    metric: primaryMetric(key, drug, result),
    alerts: getAlerts(key, drug, result, s.gfr, {}, s).ms
  };
}

describe('regimen and scientific eligibility', () => {
  it('increases meropenem fT>MIC in the 3 h scenario at MIC 2', () => {
    const standard = run('meropenem');
    const extended = run('meropenem', { inf: 180 });
    expect(extended.result.raw.pctMIC).toBeGreaterThan(standard.result.raw.pctMIC);
  });

  it('increases vancomycin AUC24 when only simulated renal function declines', () => {
    const baseline = run('vancomycin');
    const impaired = run('vancomycin', { gfr: 30 });
    expect(impaired.result.raw.auc24).toBeGreaterThan(baseline.result.raw.auc24);
    expect(impaired.state.dose).toBe(baseline.state.dose);
  });

  it('separates a high AUC from the indication for the vancomycin reference', () => {
    const { p } = SCENARIOS.find(s => s.d === 'vancomycin' && s.p.gfr === 20);
    const matched = run('vancomycin', p);
    const changed = run('vancomycin', { ...p, mic: 2 });
    expect(matched.result.raw.auc24).toBeGreaterThan(600);
    expect(matched.metric.status.text).toContain('Acima');
    expect(matched.alerts.join(' ')).toContain('600 mg·h/L');
    expect(changed.result.raw.auc24).toBe(matched.result.raw.auc24);
    expect(changed.metric.value).toBe(matched.metric.value);
    expect(changed.metric.classifiable).toBe(false);
    expect(changed.alerts).toEqual([]);
  });

  it('keeps the first day-4 trough separate from the later AUC and the high-loading scenario', () => {
    const regular = run('teicoplanin');
    expect(regular.result).toMatchObject({ aucStart: 144, day4Time: 72, totalH: 168 });
    expect(regular.result.raw.day4Trough).toBeLessThan(15);
    expect(regular.metric.status.text).toContain('Abaixo');
    const high = run('teicoplanin', SCENARIOS.find(s => s.d === 'teicoplanin').p);
    expect(high.result.raw.day4Trough).toBeGreaterThan(30);
    expect(high.result.raw.cmin).toBeLessThan(30);
    expect(high.metric).toMatchObject({ field: 'day4Trough', classifiable: false, range: null });
    expect(high.alerts).toEqual([]);
  });
});

// @ts-check

/**
 * @typedef {import('../types/contracts.js').ScenarioPatch} ScenarioPatch
 * @typedef {import('../types/contracts.js').UIState} UIState
 */

/**
 * Applies a scenario patch to an existing UI state.
 *
 * @param {UIState} baseState
 * @param {ScenarioPatch} patch
 * @returns {UIState}
 */
export function applyScenarioPatch(baseState, patch) {
  const { ldMgKg, doseMgKg, ...fixed } = patch;
  const next = { ...baseState, ...fixed };
  if (ldMgKg !== undefined) {
    next.ldSource = ldMgKg;
    next.ld = ldMgKg * next.wt;
  } else if (patch.ld !== undefined) next.ldSource = 'fixed';
  if (doseMgKg !== undefined) {
    next.doseSource = doseMgKg;
    next.dose = doseMgKg * next.wt;
  } else if (patch.dose !== undefined) next.doseSource = 'fixed';

  // Only the catalog's full-interval preset encodes IC as a pair of times.
  // Ordinary edits never infer a mode from a numerical coincidence.
  if (patch.inf !== undefined) {
    next.infusionMode = patch.int && patch.inf === patch.int * 60 ? 'continuous' : 'fixed';
  }
  if (next.ld > 0 || next.ldc > 0) next.ldOpen = true;
  return next;
}

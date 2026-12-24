// @ts-check
import { getInfusionMinutes, getWeightBasedDose } from './controlLogic.js';

/**
 * @typedef {import('../types/contracts.js').UIState} UIState
 * @typedef {import('../types/contracts.js').Drug} Drug
 * @typedef {'wt'|'gfr'|'mic'|'int'|'inf'|'dose'|'ld'|'ldInf'|'ldc'|'ldi'} Parameter
 */

/**
 * All previews of a gesture start from the same confirmed state. A transient
 * zero or a partial interval must not change how the final value is applied.
 * @param {UIState} state
 * @param {Drug} drug
 * @param {Parameter} key
 * @param {number} value
 * @param {UIState['infusionMode']} [mode]
 * @returns {UIState}
 */
export function editParameter(state, drug, key, value, mode = 'fixed') {
  if (key === 'inf') value = getInfusionMinutes(value, mode, state.int);
  const changesRule = (key === 'inf' && state.infusionMode !== mode)
    || (key === 'dose' && state.doseSource !== 'fixed')
    || (key === 'ld' && state.ldSource !== 'fixed');
  if (state[key] === value && !changesRule) return state;
  const next = { ...state, [key]: value, scenario: undefined };
  switch (key) {
    case 'wt':
      if (state.doseSource === 'catalog') next.dose = getWeightBasedDose(drug, value);
      if (typeof state.doseSource === 'number') next.dose = state.doseSource * value;
      if (typeof state.ldSource === 'number') next.ld = state.ldSource * value;
      break;
    case 'dose':
      next.doseSource = 'fixed';
      break;
    case 'ld':
      next.ldSource = 'fixed';
      next.ldc = value ? state.ldc || drug.defLd || 1 : 0;
      break;
    case 'ldc':
      if (!value || !state.ld) {
        next.ld = value ? state.dose : 0;
        next.ldSource = 'fixed';
      }
      break;
    case 'int':
      next.inf = getInfusionMinutes(state.inf, state.infusionMode, value);
      break;
    case 'inf':
      next.infusionMode = mode;
      break;
  }
  return next;
}

/**
 * @param {UIState} left
 * @param {UIState} right
 */
export function uiStatesEqual(left, right) {
  return Object.keys({ ...left, ...right }).every(key => left[key] === right[key]);
}

/** @param {UIState} state */
export function infusionConflict(state) {
  if (state.inf > state.int * 60) {
    return 'Infusão maior que o intervalo. Reduza a duração ou aumente o intervalo.';
  }
  // Repeated loading doses precede maintenance by its own interval.
  const gap = state.ldc > 1 ? Math.min(state.ldi, state.int) : state.int;
  if (state.ldc && state.ldInf > gap * 60) {
    return 'O ataque ultrapassa o início da próxima dose. Reduza a duração ou aumente o intervalo.';
  }
  return '';
}

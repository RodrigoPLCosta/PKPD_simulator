import { micFromSlider } from './micScale.js';

export const parameters = ['wt', 'gfr', 'dose', 'int', 'inf', 'ld', 'ldInf', 'ldc', 'ldi', 'mic'];

// Keep unfinished text in the field. Only a confirmed, normalized number
// crosses into history. Pointer drags and held keys follow the same rule.
export function bindParameterInputs({ preview, confirm, cancel, onLimit }) {
  let draft;

  function finish() {
    if (!draft) return;
    const { id, field, range, value, startValue } = draft;
    draft = null;
    if (field) {
      if (field.value === '') return cancel();
      // The paired range applies the current drug's bounds and step.
      const requested = field.valueAsNumber;
      range.value = field.value;
      const normalized = range.valueAsNumber;
      confirm(id, normalized);
      if (requested !== normalized) onLimit(field, normalized);
    } else if (value !== undefined) {
      if (value === startValue) cancel();
      else confirm(id, value);
    }
  }

  for (const id of parameters) {
    const range = document.getElementById(id);
    const slider = document.getElementById(id + '-scale') || range;
    const field = document.getElementById(id + '-n');

    if (id !== 'mic') {
      let stepping = false;
      field.addEventListener('input', () => {
        if (draft?.field !== field) {
          if (draft) {
            const raw = field.value;
            finish();
            field.value = raw;
          }
          draft = { id, field, range };
        }
        if (field.validity.valid && field.value !== '') {
          if (document.activeElement === field) preview(id, field.valueAsNumber, field);
          else finish();
        } else cancel(field);
      });
      field.addEventListener('change', () => {
        if (stepping) return;
        if (draft?.field === field) finish();
        else if (field.value !== range.value) {
          draft = { id, field, range };
          finish();
        }
      });
      function endStep() {
        stepping = false;
        if (draft?.field === field) finish();
      }
      field.addEventListener('blur', endStep);
      field.addEventListener('keyup', event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') endStep();
      });
      field.addEventListener('keydown', event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') stepping = true;
        if (draft?.field !== field) return;
        if (event.key === 'Enter') finish();
        if (event.key === 'Escape') {
          event.stopPropagation();
          draft = null;
          cancel();
        }
      });
    }

    const read = () => id === 'mic' ? micFromSlider(range.value) : range.valueAsNumber;
    function start() {
      finish();
      draft = { id, slider, startValue: read() };
    }
    function end() {
      if (draft?.slider === slider) finish();
    }
    slider.addEventListener('pointerdown', start);
    slider.addEventListener('pointerup', end);
    slider.addEventListener('pointercancel', end);
    slider.addEventListener('lostpointercapture', end);
    slider.addEventListener('blur', end);
    // Capture before a custom time scale forwards its first key to the range.
    slider.addEventListener('keydown', event => {
      if (!event.repeat && /^(Arrow|Home|End|Page)/.test(event.key)) start();
    }, true);
    slider.addEventListener('keyup', end);
    range.addEventListener('input', () => {
      const value = read();
      if (draft?.slider === slider) {
        draft.value = value;
        if (value === draft.startValue) cancel();
        else preview(id, value);
      } else {
        finish();
        confirm(id, value);
      }
    });
  }
  return finish;
}

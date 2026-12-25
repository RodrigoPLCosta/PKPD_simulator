import { micFromSlider } from './micScale.js';

const TOUCH_SLOP = 8; // CSS pixels of tolerance for a tap
export const parameters = ['wt', 'gfr', 'dose', 'int', 'inf', 'ld', 'ldInf', 'ldc', 'ldi', 'mic'];

// A native number input can silently drop a comma before the first input event.
// Read the complete text, leaving incomplete or ambiguous drafts out of previews.
function readField(field, range) {
  const text = field.value.trim();
  if (!/^[+-]?(?:\d+[.,]?\d*|[.,]\d+)$/.test(text)) return;
  const requested = Number(text.replace(',', '.'));
  if (!Number.isFinite(requested)) return;
  const min = Number(range.min), max = Number(range.max), step = Number(range.step);
  const rounded = min + Math.round((requested - min) / step) * step;
  const value = Math.max(min, Math.min(max, rounded));
  return { requested, value, min, max, step };
}

// Only a completed gesture can promote a preview to the undo history.
export function bindParameterInputs({ preview, confirm, cancel, onMessage }) {
  let draft;

  function confirmSlider({ id, value, startValue }) {
    if (value === undefined) return;
    if (value === startValue) cancel();
    else confirm(id, value);
  }

  function finish() {
    if (!draft) return;
    const edit = draft;
    const { id, field, range } = edit;
    draft = null;
    if (field) {
      const parsed = readField(field, range);
      if (!parsed) {
        const empty = field.value === '';
        cancel();
        if (!empty) onMessage(field, 'Número inválido.');
        return;
      }
      const { requested, value, min, max, step } = parsed;
      confirm(id, value);
      if (requested !== value) {
        const unit = field.nextElementSibling?.textContent || '';
        const label = requested < min ? 'Mínimo' : requested > max ? 'Máximo' : 'Passo';
        const amount = requested < min || requested > max ? value : step;
        onMessage(field, `${label} de ${String(amount).replace('.', ',')}${unit ? ' ' + unit : ''}.`);
      }
    } else confirmSlider(edit);
  }

  // A touch may be scrolling over a different, still unfinished edit. Keep it
  // separate until a horizontal drag or a completed tap establishes intent.
  let pointer;
  const ownsPointer = event => pointer && pointer.pointerId === event.pointerId;
  function abortPointer() {
    if (!pointer || pointer.aborted) return;
    pointer.aborted = true;
    if (pointer.started) cancel();
  }
  function direction(event) {
    if (!ownsPointer(event) || !pointer.touch || pointer.aborted) return;
    const dx = Math.abs(event.clientX - pointer.x);
    const dy = Math.abs(event.clientY - pointer.y);
    if (dy >= TOUCH_SLOP && dy >= dx) abortPointer();
    else if (dx >= TOUCH_SLOP) pointer.horizontal = true;
  }
  // Capture can move to another element while native input keeps arriving on
  // the original range. Consume those inputs until the pointer really ends.
  document.addEventListener('pointerup', event => {
    if (!ownsPointer(event)) return;
    direction(event);
    const gesture = pointer;
    pointer = null;
    if (gesture.aborted || gesture.value === undefined) return;
    finish();
    confirmSlider(gesture);
  }, true);
  document.addEventListener('pointercancel', event => {
    if (!ownsPointer(event)) return;
    abortPointer();
    pointer = null;
  }, true);
  document.addEventListener('blur', event => {
    // WebKit moves focus from the range to its focusable ancestor on mousedown.
    if (pointer && event.target.contains(pointer.slider) && !event.relatedTarget?.contains(pointer.slider)) {
      abortPointer();
    }
  }, true);
  window.addEventListener('blur', abortPointer);

  // Blur can move a shortcut or replace its label before mouseup. Keep the
  // draft focused until the browser actually activates the button. Moving
  // focus on click commits the field before the shortcut's own handler runs.
  for (const group of document.querySelectorAll('.marks')) {
    group.addEventListener('mousedown', event => {
      if (event.button === 0 && draft?.field && event.target.closest('button')) event.preventDefault();
    });
    group.addEventListener('click', event => {
      if (draft?.field) event.target.closest('button')?.focus({ preventScroll: true });
    }, true);
  }

  for (const id of parameters) {
    const range = document.getElementById(id);
    const slider = document.getElementById(id + '-scale') || range;
    const field = document.getElementById(id + '-n');

    if (id !== 'mic') {
      function edit() {
        if (draft?.field !== field) {
          const raw = field.value;
          finish();
          field.value = raw;
          draft = { id, field, range };
        }
        const parsed = readField(field, range);
        if (document.activeElement !== field) finish();
        else if (parsed && parsed.requested === parsed.value) preview(id, parsed.value, field);
        else cancel(field);
      }
      function endStep() {
        if (draft?.field === field) finish();
      }
      field.addEventListener('input', edit);
      field.addEventListener('blur', endStep);
      field.addEventListener('keyup', event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') endStep();
      });
      field.addEventListener('keydown', event => {
        if (event.isComposing) return;
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          const parsed = readField(field, range);
          if (!parsed) return;
          const { requested, min, max, step } = parsed;
          const index = (requested - min) / step;
          const next = event.key === 'ArrowUp' ? Math.floor(index) + 1 : Math.ceil(index) - 1;
          const value = Math.max(min, Math.min(max, min + next * step));
          if (value !== requested) {
            field.value = value;
            edit();
          }
        }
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
    slider.addEventListener('pointerdown', event => {
      abortPointer();
      const touch = event.pointerType === 'touch';
      if (!touch) finish();
      pointer = {
        id, slider, pointerId: event.pointerId, touch, x: event.clientX, y: event.clientY,
        startValue: read(), rangeValue: range.value, sliderValue: slider.value
      };
    });
    slider.addEventListener('pointermove', direction);
    slider.addEventListener('lostpointercapture', event => {
      if (ownsPointer(event)) abortPointer();
    });
    function endKey() {
      if (draft?.slider === slider) finish();
    }
    slider.addEventListener('blur', endKey);
    // Capture before a custom time scale forwards its first key to the range.
    slider.addEventListener('keydown', event => {
      if (!event.repeat && /^(Arrow|Home|End|Page)/.test(event.key)) {
        finish();
        draft = { id, slider, startValue: read() };
      }
    }, true);
    slider.addEventListener('keyup', endKey);
    range.addEventListener('input', () => {
      const value = read();
      const gesture = pointer?.slider === slider ? pointer : draft;
      if (gesture?.slider !== slider) {
        finish();
        confirm(id, value);
        return;
      }
      gesture.value = value;
      if (gesture.aborted || (gesture.touch && !gesture.horizontal)) {
        if (gesture.started) cancel();
        else {
          // Restore both the native range and the visible custom time scale.
          range.value = gesture.rangeValue;
          slider.value = gesture.sliderValue;
        }
        return;
      }
      if (gesture === pointer && !gesture.started) {
        finish();
        gesture.started = true;
      }
      if (value === gesture.startValue) cancel();
      else preview(id, value);
    });
  }
  return () => {
    abortPointer();
    finish();
  };
}

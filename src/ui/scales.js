// Time presets need room for touch even when their numeric values are close.
// Interpolate between the marks, retaining the full range on both ends.
function timeStops(input, marks) {
  const low = Number(input.min), high = Number(input.max);
  const values = [...new Set(marks.map(mark => mark.value))];
  const start = values[0] === low ? 0 : 0.16;
  const last = values[values.length - 1];
  const end = last === high ? 1 : 0.84;
  const stops = values.map((value, i) => ({
    value, x: values.length === 1 ? 0.5 : start + i * (end - start) / (values.length - 1)
  }));
  if (values[0] !== low) stops.unshift({ x: 0, value: low });
  if (last !== high) stops.push({ x: 1, value: high });
  return stops;
}

function interpolate(stops, n, from, to) {
  const i = stops.findIndex(stop => stop[from] >= n);
  if (i === 0) return stops[0][to];
  if (i < 0) return stops[stops.length - 1][to];
  const a = stops[i - 1], b = stops[i];
  return a[to] + (n - a[from]) / (b[from] - a[from]) * (b[to] - a[to]);
}

function createTimeSlider(scale) {
  const { input } = scale;
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = input.id + '-scale';
  slider.max = '10000';
  slider.setAttribute('aria-label', input.getAttribute('aria-label'));
  input.after(slider);
  function commit(value) {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  slider.addEventListener('input', () => {
    const x = slider.valueAsNumber / 10000;
    const near = slider.clientWidth && scale.stops.find(stop => Math.abs(stop.x - x) * slider.clientWidth <= 5);
    commit(near?.value ?? Math.round(interpolate(scale.stops, x, 'x', 'value')));
  });
  slider.addEventListener('keydown', event => {
    const now = input.valueAsNumber;
    const previous = scale.stops.findIndex(stop => stop.value >= now) - 1;
    const value = {
      ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1,
      Home: input.min, End: input.max,
      PageUp: scale.stops.find(stop => stop.value > now)?.value ?? input.max,
      PageDown: scale.stops[previous]?.value ?? input.min
    }[event.key];
    if (value === undefined) return;
    event.preventDefault();
    commit(value);
  });
  return slider;
}

function positionMarks({ group, marks }) {
  const width = group.clientWidth;
  if (!width) return;
  const inset = parseFloat(getComputedStyle(group).marginLeft) || 8;
  const rowHeight = Math.max(34, inset * 4.25);
  const rows = [];
  for (const { button, ratio } of marks) {
    const x = width * ratio;
    const half = button.offsetWidth / 2;
    const left = Math.max(half - inset + 2, Math.min(x, width - half + inset - 2));
    let row = rows.findIndex(end => end + 4 < left - half);
    if (row < 0) row = rows.length;
    rows[row] = left + half;
    button.style.left = left + 'px';
    button.style.top = row * rowHeight + 'px';
    button.style.setProperty('--tick', (half + x - left) + 'px');
  }
  group.style.height = rows.length * rowHeight + 'px';
}

let scales = [];
export function initScales() {
  scales = Array.from(document.querySelectorAll('.cr > input[type=range]'), input => {
    const group = input.parentElement.querySelector('.scale-marks');
    const scale = { input, group, marks: [] };
    if (input.id === 'int' || input.id === 'inf') scale.slider = createTimeSlider(scale);
    const track = document.createElement('div');
    track.className = 'track';
    input.before(track);
    track.append(input);
    if (scale.slider) track.append(scale.slider);
    if (group && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => positionMarks(scale)).observe(group);
    }
    return scale;
  });
}

export function refreshScales() {
  const hours = document.getElementById('int').valueAsNumber;
  for (const scale of scales) {
    const { input, slider, group } = scale;
    if (group) {
      scale.marks = Array.from(group.children, button => {
        if (button.dataset.v === 'ci') {
          const label = 'IC · ' + hours + ' h';
          if (button.textContent !== label) button.textContent = label;
          button.setAttribute('aria-label', 'Infusão contínua de ' + hours + ' h');
          return { button, value: hours * 60 };
        }
        const value = Number(button.dataset.v);
        if (input.id === 'mic') button.setAttribute('aria-pressed', String(value === input.valueAsNumber));
        return { button, value };
      }).sort((a, b) => a.value - b.value);
    }
    if (slider) scale.stops = timeStops(input, scale.marks);
    const fraction = value => slider ? interpolate(scale.stops, value, 'value', 'x')
      : (value - input.min) / (input.max - input.min);
    const ratio = fraction(input.valueAsNumber);
    if (slider) {
      slider.value = Math.round(ratio * 10000);
      slider.setAttribute('aria-valuetext', input.value + (input.id === 'int' ? ' h' : ' min'));
    }
    input.parentElement.style.setProperty('--progress', 'calc(' + ratio * 100 + '% + ' + (1 - ratio * 2) + ' * var(--s2))');
    if (group) {
      for (const mark of scale.marks) {
        mark.ratio = fraction(mark.value);
        // Measure the current label in both weights before assigning rows.
        const { button } = mark;
        if (button.dataset.label !== button.textContent) button.dataset.label = button.textContent;
      }
      positionMarks(scale);
    }
  }
}

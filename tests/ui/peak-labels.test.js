import { fireEvent } from '@testing-library/dom';
import { expect, it } from 'vitest';
import { renderApp } from './helpers/renderApp.js';

function edit(id, value) {
  const input = document.getElementById(id + '-n');
  if (id === 'mic') fireEvent.change(input, { target: { value: String(value) } });
  else {
    fireEvent.input(input, { target: { value: String(value) } });
    fireEvent.keyDown(input, { key: 'Enter' });
  }
}

async function labels(chart, width) {
  const { pkLabelPlugin } = await import('../../src/ui/chart.js');
  const labels = [];
  const { maxT, yMax } = chart._pkAnnotations;
  chart._pkAnnotations.schedule = null;
  chart.chartArea.right = width;
  chart.scales.x.getPixelForValue = t => t * width / maxT;
  chart.scales.y.getPixelForValue = c => 280 * (1 - c / yMax);
  chart.ctx = {
    save() {}, restore() {},
    measureText: text => ({ width: text.length * 7 }),
    fillText(text, x, y) {
      const w = this.measureText(text).width;
      const left = this.textAlign === 'right' ? x - w : x;
      labels.push({ text, left, right: left + w, y });
    }
  };
  pkLabelPlugin.afterDatasetsDraw(chart);
  return labels;
}

it('shows the same positive ciprofloxacin peak on the chart and card', async () => {
  const { chart } = await renderApp();
  document.querySelector('.db[data-k="ciprofloxacin"]').click();
  edit('wt', 200);
  edit('dose', 200);
  edit('int', 48);
  edit('inf', 2880);
  expect(document.getElementById('m-cmax')).toHaveTextContent('0.0417 mg/L');
  expect((await labels(chart, 960))[0].text).toBe('Cmax 0.0417');
});

it('preserves small secondary ratios without changing true zero time above MIC', async () => {
  await renderApp();
  edit('dose', 250);
  edit('mic', 256);
  expect(document.getElementById('m-tmic')).toHaveTextContent('0%');
  expect(document.getElementById('m-cmaxmic')).toHaveTextContent('0.0473');
  expect(document.getElementById('m-aucmic')).toHaveTextContent('0.242 h');
});

it.each([300, 960])('keeps both labels legible at %i px with a compressed curve', async width => {
  const { chart } = await renderApp();
  edit('mic', 256);
  edit('inf', 420);
  const drawn = await labels(chart, width);
  const peak = drawn.find(label => label.text.startsWith('Cmax'));
  const trough = drawn.find(label => label.text.startsWith('Vale'));
  expect(peak.text).toBe(width < 480 ? 'Cmax' : 'Cmax 11.7');
  expect(trough.text).toBe(width < 480 ? 'Vale' : 'Vale 5.9');
  expect(peak.right <= trough.left || trough.right <= peak.left || Math.abs(peak.y - trough.y) >= 16).toBe(true);
  for (const label of [peak, trough]) {
    expect(label.y).toBeGreaterThan(12);
    expect(label.y).toBeLessThan(280);
  }
});

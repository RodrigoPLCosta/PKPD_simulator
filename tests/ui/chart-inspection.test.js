import { fireEvent } from '@testing-library/dom';
import { expect, it, vi } from 'vitest';
import { renderApp } from './helpers/renderApp.js';

const el = id => document.getElementById(id);
const select = key => document.querySelector(`.db[data-k="${key}"]`).click();

async function inspect() {
  const { chart } = await renderApp();
  chart.tooltip = { setActiveElements: vi.fn() };
  chart.draw = vi.fn();
  const slider = el('chart-time');
  return {
    chart,
    at(x) {
      const index = chart.data.datasets[0].data.findIndex(point => point.x === x);
      expect(index).toBeGreaterThanOrEqual(0);
      fireEvent.input(slider, { target: { value: String(index) } });
      return slider.getAttribute('aria-valuetext');
    }
  };
}

it('reads the drawn comparison between saved samples and keeps small MICs distinct', async () => {
  const { chart, at } = await inspect();
  select('teicoplanin');
  el('btn-snap').click();
  select('meropenem');
  const saved = chart.data.datasets.find(d => d.label === 'Comparação').data;
  expect(saved[1].x).toBe(0.25);
  const estimate = Number((saved[1].y / 5).toPrecision(5));
  for (const mic of ['0.0625', '0.125']) {
    fireEvent.change(el('mic-n'), { target: { value: mic } });
    const between = at(0.05);
    expect(between).toContain('MIC: ' + mic + ' mg/L');
    expect(between).toContain('Comparação total: ≈ ' + estimate + ' mg/L');
    expect(at(0.25)).toContain('Comparação total: ' + Number(saved[1].y.toPrecision(5)) + ' mg/L');
  }
  expect(saved[1].x).toBe(0.25);
});

it('does not extrapolate past the saved period and removes the comparison on clear', async () => {
  const { at } = await inspect();
  el('btn-snap').click();
  select('teicoplanin');
  expect(at(48)).toContain('Comparação total:');
  expect(at(72)).toMatch(/Comparação fora da curva salva$/);
  el('btn-clear').click();
  expect(at(72)).not.toContain('Comparação');
  expect(el('pkC')).not.toHaveAccessibleDescription(/sem ataque/);
  expect(el('cmp-tag')).toBeEmptyDOMElement();
});

it('includes both joint thresholds at an interior point and omits unavailable free concentrations', async () => {
  const { at } = await inspect();
  select('ceftazAvi');
  const joint = at(1);
  expect(joint).toMatch(/Ceftazidima total: .*Ceftazidima livre: .*Avibactam livre: .*MIC da associação: .*Limiar do avibactam: 1 mg\/L/);
  select('amphoB_lipo');
  expect(at(1)).not.toMatch(/livre|avibactam/i);
});

it('keeps the inspected hour across sampling grids and refreshes the accessible value off focus', async () => {
  const { at } = await inspect();
  at(1);
  select('teicoplanin');
  const slider = el('chart-time');
  expect(slider).toHaveAttribute('aria-valuetext', expect.stringMatching(/^1 h, Total:/));
  slider.focus();
  expect(slider).toHaveAttribute('aria-valuetext', expect.stringMatching(/^1 h, Total:/));
  slider.blur();
  select('ceftazAvi');
  expect(slider).toHaveAttribute('aria-valuetext', expect.stringMatching(/^1 h, Ceftazidima total:/));
});

it('uses one time anchor and the same readings for pointer, touch and keyboard', async () => {
  // Keep the callbacks omitted by the JSON clone in the usual Chart double.
  let tooltip;
  vi.doMock('../../src/ui/chartRuntime.js', () => ({
    default: class extends globalThis.Chart {
      constructor(canvas, config) {
        super(canvas, config);
        tooltip = config.options.plugins.tooltip;
      }
    }
  }));
  try {
    const { chart, at } = await inspect();
    select('teicoplanin');
    el('btn-snap').click();
    select('meropenem');
    const item = { chart, parsed: { x: 0.05 } };
    expect([item, item].filter(tooltip.filter)).toHaveLength(1);
    expect(tooltip.callbacks.title([item])).toBe('t = 0.05 h');
    expect(tooltip.callbacks.label(item).join(', ')).toBe(at(0.05).split(', ').slice(1).join(', '));
  } finally {
    vi.doUnmock('../../src/ui/chartRuntime.js');
  }
});

it('anchors the keyboard reading to the resized scale without reopening a dismissed tooltip', async () => {
  const { chart, at } = await inspect();
  const { pkLabelPlugin } = await import('../../src/ui/chart.js');
  const slider = el('chart-time');
  slider.focus();
  const reading = at(48);
  slider.scrollIntoView = vi.fn();
  const active = [{ datasetIndex: 0, index: slider.valueAsNumber }];
  chart.tooltip.getActiveElements = () => active;
  chart.tooltip.setActiveElements.mockClear();

  for (const right of [1028, 489]) {
    chart.scales.x.getPixelForValue = x => right * x / 48;
    pkLabelPlugin.afterUpdate(chart, { mode: 'resize' });
    expect(chart.tooltip.setActiveElements).toHaveBeenLastCalledWith(active, { x: right, y: chart.chartArea.top });
    expect(slider.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    slider.scrollIntoView.mockClear();
    expect(slider).toHaveFocus();
    expect(slider).toHaveAttribute('aria-valuetext', reading);
  }

  fireEvent.keyDown(slider, { key: 'Escape' });
  chart.tooltip.getActiveElements = () => [];
  chart.tooltip.setActiveElements.mockClear();
  pkLabelPlugin.afterUpdate(chart, { mode: 'resize' });
  expect(chart.tooltip.setActiveElements).not.toHaveBeenCalled();
  expect(slider.scrollIntoView).not.toHaveBeenCalled();
});

import { expect, it, vi } from 'vitest';
import { renderApp } from './helpers/renderApp.js';

it('lets keyboard users inspect plotted samples within the selected time window', async () => {
  const { chart } = await renderApp();
  chart.tooltip = { setActiveElements: vi.fn() };
  chart.draw = vi.fn();
  const view = document.getElementById('chart-view');
  view.value = '24';
  view.dispatchEvent(new Event('change'));
  const slider = document.getElementById('chart-time');
  expect(slider.type).toBe('range');
  expect(slider).toHaveAccessibleName(/concentrações/);
  slider.focus();
  expect(slider.getAttribute('aria-valuetext')).toContain('0 h');
  slider.value = slider.max;
  slider.dispatchEvent(new Event('input'));
  expect(slider.getAttribute('aria-valuetext')).toMatch(/^24 h, Total: .* mg\/L/);
  expect(chart.tooltip.setActiveElements).toHaveBeenLastCalledWith(
    expect.arrayContaining([{ datasetIndex: 0, index: slider.valueAsNumber }]), expect.anything());
  slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(chart.tooltip.setActiveElements).toHaveBeenLastCalledWith([], expect.anything());
  slider.blur();
  expect(chart.tooltip.setActiveElements).toHaveBeenCalledTimes(4);
});

it('keeps metric explanations in view when returning from the disclosures', async () => {
  await renderApp({ width: 390 });
  const card = document.getElementById('mc-cmin');
  const tip = card.querySelector('.tip');
  tip.scrollIntoView = vi.fn();
  document.getElementById('show-interp').focus();
  card.focus();
  expect(tip.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  expect(card).toHaveFocus();
});

it('refreshes the focused point when undo restores a different set of curves', async () => {
  const { chart } = await renderApp({ width: 390 });
  chart.tooltip = { setActiveElements: vi.fn() };
  chart.draw = vi.fn();
  document.getElementById('btn-snap').click();
  document.querySelector('[data-k="ceftazAvi"]').click();
  const slider = document.getElementById('chart-time');
  slider.focus();
  expect(slider.getAttribute('aria-valuetext')).toContain('Avibactam livre');
  slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  expect(slider).toHaveFocus();
  expect(slider.getAttribute('aria-valuetext')).not.toContain('Avibactam livre');
  expect(slider.getAttribute('aria-valuetext')).toContain('Comparação');
});

it('skips unchanged numeric fields in the undo history and groups a real edit', async () => {
  await renderApp();
  const undo = document.getElementById('btn-undo');
  const weight = document.getElementById('wt-n');
  weight.focus();
  document.getElementById('dose-n').focus();
  expect(undo).toBeDisabled();
  weight.focus();
  for (const value of ['80', '81']) {
    weight.value = value;
    weight.dispatchEvent(new Event('input'));
  }
  weight.blur();
  undo.click();
  expect(weight).toHaveValue(70);
  expect(undo).toBeDisabled();
});

import { expect, it, vi } from 'vitest';
import { fireEvent } from '@testing-library/dom';
import { renderApp, readCssFixture } from './helpers/renderApp.js';

it('shows one explanation across focus and hover, and dismisses it without losing focus', async () => {
  await renderApp();
  const style = document.createElement('style');
  style.textContent = readCssFixture('src/styles/chart.css');
  document.head.append(style);
  const peak = document.getElementById('mc-cmax');
  const trough = document.getElementById('mc-cmin');
  for (const card of [peak, trough]) card.querySelector('.tip').scrollIntoView = vi.fn();
  const visible = () => [peak, trough].filter(card =>
    getComputedStyle(card.querySelector('.tip')).display !== 'none');
  trough.focus();
  expect(visible()).toEqual([trough]);
  fireEvent.mouseEnter(peak);
  expect(visible()).toEqual([peak]);
  fireEvent.keyDown(trough, { key: 'Escape' });
  expect(visible()).toEqual([]);
  expect(trough).toHaveFocus();
  fireEvent.click(trough);
  expect(visible()).toEqual([trough]);
  peak.focus();
  expect(visible()).toEqual([peak]);
  peak.blur();
  expect(visible()).toEqual([]);
});

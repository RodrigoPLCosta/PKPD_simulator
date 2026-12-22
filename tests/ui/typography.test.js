import { expect, it } from 'vitest';
import { readCssFixture } from './helpers/renderApp.js';

it('uses a scalable type ramp for text, controls, titles and numeric results', () => {
  const tokens = readCssFixture('src/styles/tokens.css');
  const base = readCssFixture('src/styles/base.css');
  const controls = readCssFixture('src/styles/controls.css');
  const chart = readCssFixture('src/styles/chart.css');
  expect([...tokens.matchAll(/--\w+: ([.\d]+)rem/g)].map(m => Number(m[1]) * 16)).toEqual([12, 14, 16, 20, 24]);
  expect(base).toMatch(/\.hd h1\s*\{[^}]*var\(--title\)/);
  expect(base).toMatch(/body\s*\{[^}]*var\(--body\)/);
  expect(controls).toMatch(/\.drug-card-name\s*\{[^}]*var\(--label\)/);
  expect(chart).toMatch(/\.primary .mv\s*\{[^}]*var\(--value\)/);
  expect(chart).toMatch(/\.cmp-bar[^}]*var\(--caption\)/);
  expect(base + controls + chart).not.toMatch(/font(?:-size)?:[^;}]*\dpx/);
});

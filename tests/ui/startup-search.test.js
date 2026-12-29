import { fireEvent } from '@testing-library/dom';
import { expect, it } from 'vitest';
import { readCssFixture, renderApp } from './helpers/renderApp.js';

it('keeps provisional results out of view until initialization completes', async () => {
  const page = new DOMParser().parseFromString(readCssFixture('index.html'), 'text/html');
  const status = page.querySelector('#startup');
  expect(status.nextElementSibling.matches('.ly')).toBe(true);
  expect(page.querySelector('style').textContent).toMatch(/#startup \+ \.ly[^{]*\{\s*visibility: hidden/);
  await renderApp();
  expect(document.querySelector('#startup')).toBeNull();
  expect(document.getElementById('m-cmax')).not.toHaveTextContent('—');
});

it.each([
  ['piperacilina', 'piptazo'],
  ['ampicilina', 'ampicSulb'],
  ['avibactam', 'ceftazAvi'],
  ['anfotericina', 'amphoB_lipo'],
  [' Anfotericina B lipossomal ', 'amphoB_lipo'],
  ['TAZOBACTAM', 'piptazo'],
  ['piperacilina/tazobactam', 'piptazo'],
  ['sulbactam', 'ampicSulb'],
  ['ampicilina + sulbactam', 'ampicSulb'],
  ['aminoglicosideo', 'gentamicin'],
  ['aminoglicosídeo', 'amikacin']
])('finds a drug by name, class or component %s', async (query, key) => {
  await renderApp();
  document.getElementById('btn-select-drug').click();
  fireEvent.input(document.getElementById('drug-search'), { target: { value: query } });
  expect(document.querySelector('.db[data-k="' + key + '"]')).toBeVisible();
});

it('aligns metric explanations by visible grid positions when a card is hidden', () => {
  const css = readCssFixture('src/styles/chart.css');
  for (const position of ['3n', '3n+1', 'odd', 'even']) {
    expect(css).toContain(`.mc:nth-child(${position} of :not([hidden])) .tip`);
  }
});

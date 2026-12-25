import { fireEvent } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { renderApp } from '../../ui/helpers/renderApp.js';

const el = id => document.getElementById(id);
const input = (id, value) => fireEvent.input(el(id), { target: { value: String(value) } });
const drug = key => document.querySelector(`.db[data-k="${key}"]`).click();
const preset = label => [...document.querySelectorAll('.sc-btn')].find(b => b.textContent === label).click();
function checkPair(id, expected) {
  expect(el(id).valueAsNumber).toBe(expected);
  expect(el(id + '-n')).toHaveValue(String(expected));
  expect(el(id + '-n').validity.valid).toBe(true);
}
beforeEach(async () => { await renderApp(); });

it('G05 preserves digits while entering dose, weight and interval', async () => {
  const user = userEvent.setup();
  for (const [id, value] of [['dose', 1000], ['wt', 80], ['int', 12]]) {
    await user.clear(el(id + '-n'));
    await user.type(el(id + '-n'), String(value));
    await user.tab();
    checkPair(id, value);
  }
  input('dose-n', 9999);
  fireEvent.blur(el('dose-n'));
  checkPair('dose', 3000);
  expect(el('dose-n')).toHaveAccessibleDescription(/máximo.*3000/i);
});

it('G08 updates mg/kg after shortcuts and computes weighted scenarios from current weight', () => {
  drug('amikacin');
  document.querySelector('.dose-btn[data-v="500"]').click();
  expect(el('mgkg-badge')).toHaveTextContent('7.143 mg/kg');
  input('wt-n', 100);
  drug('teicoplanin');
  preset('Teico loading');
  checkPair('ld', 1200);
  checkPair('dose', 600);
  input('wt', 130);
  checkPair('ld', 1560);
  checkPair('dose', 780);
  drug('polymyxinB');
  preset('PoliB loading');
  checkPair('ld', 325);
  checkPair('dose', 162.5);
  expect(el('mgkg-badge')).toHaveTextContent('1.25 mg/kg');
});

it('G09 keeps loading count coherent with loading amount and enables one vancomycin dose', () => {
  drug('teicoplanin');
  checkPair('ld', 0);
  checkPair('ldc', 0);
  input('ld-n', 400);
  checkPair('ldc', 5);
  input('ldc', 0);
  checkPair('ld', 0);
  drug('vancomycin');
  preset('Vanco ataque');
  checkPair('ld', 2000);
  checkPair('ldc', 1);
});

it('M01 keeps continuous infusion synchronized with typed interval and shortcuts', async () => {
  const user = userEvent.setup();
  const ci = document.querySelector('.inf-btn[data-v="ci"]');
  ci.click();
  await user.clear(el('int-n'));
  await user.type(el('int-n'), '12');
  checkPair('inf', 720);
  expect(ci).toHaveClass('on');
  input('int-n', 48);
  checkPair('inf', 2880);
  document.querySelector('.int-btn[data-v="8"]').click();
  checkPair('inf', 480);
});

it('M02 supports the full GFR range through edits and scenario restoration', () => {
  input('gfr-n', 220);
  checkPair('gfr', 220);
  input('gfr', 250);
  preset('Mero IE 3h');
  checkPair('gfr', 250);
});

it('M03 represents teicoplanin loading exactly within the slider limits', () => {
  drug('teicoplanin');
  preset('Teico loading');
  checkPair('ld', 840);
  checkPair('dose', 420);
  input('wt-n', 200);
  checkPair('ld', 2400);
  checkPair('dose', 1200);
});

it('M04 restores scenario highlights on undo and clears stale selections on edits', () => {
  preset('Mero IE 3h');
  el('btn-undo').click();
  expect(document.querySelector('.sc-btn.active')).toBeNull();
  preset('Mero IE 3h');
  fireEvent.change(el('mic-n'), { target: { value: '4' } });
  expect(document.querySelector('.sc-btn.active')).toBeNull();
  el('btn-undo').click();
  expect(document.querySelector('.sc-btn.active')).toHaveTextContent('Mero IE 3h');
  input('inf-n', 30);
  expect(document.querySelector('.sc-btn.active')).toBeNull();
});

it('G05 and G09 preserve decimal entry and activate a positive loading amount', async () => {
  const user = userEvent.setup();
  drug('polymyxinB');
  await user.clear(el('dose-n'));
  await user.type(el('dose-n'), '87.5');
  await user.tab();
  checkPair('dose', 87.5);
  el('ld-toggle').click();
  await user.clear(el('ld-n'));
  await user.type(el('ld-n'), '175');
  await user.tab();
  checkPair('ld', 175);
  checkPair('ldc', 1);
});

it('keeps time marks, custom times and continuous infusion in sync', () => {
  document.querySelector('#inf-btns [data-v="ci"]').click();
  fireEvent.keyDown(el('int-scale'), { key: 'PageUp' });
  checkPair('int', 12);
  checkPair('inf', 720);
  expect(el('inf-scale')).toHaveAttribute('aria-valuetext', '720 min');
  expect(el('inf-btns')).toHaveTextContent('IC · 12 h');
  input('inf-scale', 5000);
  checkPair('inf', 180);
  fireEvent.keyDown(el('inf-scale'), { key: 'ArrowLeft' });
  checkPair('inf', 179);
  input('inf-n', 45);
  expect(el('inf-scale')).toHaveAttribute('aria-valuetext', '45 min');
});

it('uses only MIC dilutions across marks, range and select', () => {
  expect(el('mic-n').options).toHaveLength(13);
  fireEvent.change(el('mic-n'), { target: { value: '0.125' } });
  expect(el('mic').value).toBe('1');
  input('mic', 0);
  expect(el('mic-n').value).toBe('0.0625');
  document.querySelector('#mic-btns [data-v="12"]').click();
  expect(el('mic-n').value).toBe('256');
  expect(el('mic')).toHaveAttribute('aria-valuetext', '256 mg/L');
});

it('refreshes time scales and steps back without newer Array methods', () => {
  const { at, findLast } = Array.prototype;
  try {
    Array.prototype.at = undefined;
    Array.prototype.findLast = undefined;
    input('int-n', 12);
    fireEvent.keyDown(el('int-scale'), { key: 'PageDown' });
  } finally {
    Array.prototype.at = at;
    Array.prototype.findLast = findLast;
  }
  checkPair('int', 8);
  expect(el('int-scale')).toHaveAttribute('aria-valuetext', '8 h');
});

it.each([
  ['gentamicin', 490], ['amikacin', 1400], ['teicoplanin', 420],
  ['vancomycin', 1050], ['polymyxinB', 87.5]
])('keeps %s doses outside the shortcuts exact and unselected', (key, dose) => {
  drug(key);
  const selected = () => el('dose-btns').querySelector('[aria-pressed="true"]');
  checkPair('dose', dose);
  expect(selected()).toBeNull();
  const button = el('dose-btns').firstElementChild;
  button.click();
  expect(selected()).toBe(button);
  input('dose-n', String(dose).replace('.', ','));
  checkPair('dose', dose);
  expect(selected()).toBeNull();
  el('btn-undo').click();
  expect(selected()).toBe(button);
  el('btn-undo').click();
  checkPair('dose', dose);
  expect(selected()).toBeNull();
});

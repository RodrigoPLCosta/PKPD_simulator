import { fireEvent } from '@testing-library/dom';
import { beforeEach, expect, it } from 'vitest';
import { renderApp } from '../../ui/helpers/renderApp.js';

const el = id => document.getElementById(id);
const input = (id, value) => fireEvent.input(el(id), { target: { value: String(value) } });
const undo = () => el('btn-undo').click();
const drug = key => document.querySelector(`.db[data-k="${key}"]`).click();

beforeEach(async () => { await renderApp(); });

it('keeps the manually edited phase fixed and restores its weight rule on undo', () => {
  drug('polymyxinB');
  document.querySelector('.sc-btn[data-drug="polymyxinB"]').click();
  input('ldc', 2);
  input('dose', 90);
  input('wt', 80);
  expect(el('ldc-n')).toHaveValue('2');
  expect(el('ld-n')).toHaveValue('200');
  expect(el('dose-n')).toHaveValue('90');
  undo();
  undo();
  input('ld-n', 160);
  input('wt', 80);
  expect(el('ld-n')).toHaveValue('160');
  expect(el('dose-n')).toHaveValue('100');
  input('ldc', 0);
  input('wt', 90);
  expect(el('ld-n')).toHaveValue('0');
});

it('keeps a manual shortcut across weight changes and restores the catalog rule', () => {
  drug('amikacin');
  document.querySelector('.dose-btn[data-v="500"]').click();
  input('wt', 90);
  expect(el('dose-n')).toHaveValue('500');
  undo();
  undo();
  input('wt', 90);
  expect(el('dose-n')).toHaveValue('1800');
});

it('cancels incomplete edits and commits successive Enter gestures without blur', () => {
  const field = el('int-n');
  field.focus();
  input('int-n', 4);
  input('int-n', '');
  field.blur();
  expect(field).toHaveValue('8');
  expect(el('btn-undo')).toBeDisabled();
  field.focus();
  input('int-n', 6);
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(field).toHaveValue('8');
  for (const value of [12, 24]) {
    input('int-n', value);
    fireEvent.keyDown(field, { key: 'Enter' });
  }
  field.blur();
  undo();
  expect(field).toHaveValue('12');
  undo();
  expect(field).toHaveValue('8');
  expect(el('btn-undo')).toBeDisabled();
});

it('records only net changes from marks, pointer drags and repeated scale keys', () => {
  document.querySelector('.int-btn[data-v="8"]').click();
  const mic = el('mic');
  fireEvent.pointerDown(mic);
  input('mic', 8);
  input('mic', 5);
  fireEvent.pointerUp(mic);
  expect(el('btn-undo')).toBeDisabled();
  fireEvent.pointerDown(mic);
  input('mic', 6);
  input('mic', 7);
  fireEvent.pointerUp(mic);
  const scale = el('int-scale');
  scale.focus();
  fireEvent.keyDown(scale, { key: 'ArrowUp' });
  fireEvent.keyDown(scale, { key: 'ArrowUp', repeat: true });
  fireEvent.keyUp(scale, { key: 'ArrowUp' });
  expect(el('int-n')).toHaveValue('10');
  fireEvent.keyDown(scale, { key: 'z', ctrlKey: true });
  expect(el('int-n')).toHaveValue('8');
  expect(el('mic-n')).toHaveValue('8');
  undo();
  expect(el('mic-n')).toHaveValue('2');
  expect(el('btn-undo')).toBeDisabled();
});

it('distinguishes a confirmed fixed amount from a matching weight-based dose', () => {
  drug('amikacin');
  const field = el('dose-n');
  field.focus();
  field.blur();
  fireEvent.pointerDown(el('dose'));
  input('dose', 1200);
  input('dose', 1400);
  fireEvent.pointerUp(el('dose'));
  input('wt', 90);
  expect(field).toHaveValue('1800');
  undo();
  document.querySelector('.dose-btn[data-v="1500"]').click();
  input('wt', 90);
  expect(field).toHaveValue('1500');
  undo();
  undo();
  field.focus();
  input('dose-n', '');
  input('dose-n', 1400);
  field.blur();
  input('wt', 90);
  expect(field).toHaveValue('1400');
});

it('preserves IC at the end of the scale and after returning to the same duration', () => {
  document.querySelector('.inf-btn[data-v="ci"]').click();
  input('int-n', 48);
  const slider = el('inf-scale');
  fireEvent.keyDown(slider, { key: 'ArrowUp' });
  fireEvent.keyUp(slider, { key: 'ArrowUp' });
  fireEvent.pointerDown(slider);
  input('inf-scale', 5000);
  input('inf-scale', 10000);
  fireEvent.pointerUp(slider);
  expect(document.querySelector('.inf-btn[data-v="ci"]')).toHaveAttribute('aria-pressed', 'true');
  undo();
  expect(el('int-n')).toHaveValue('8');
  expect(el('inf-n')).toHaveValue('480');
});

it('groups field changes during a held arrow key and exposes the current value', () => {
  const field = el('wt-n');
  field.focus();
  for (const value of [71, 72]) {
    fireEvent.keyDown(field, { key: 'ArrowUp', repeat: value === 72 });
    expect(field).toHaveAttribute('aria-valuenow', String(value));
  }
  fireEvent.keyUp(field, { key: 'ArrowUp' });
  expect(field).toHaveValue('72');
  undo();
  expect(field).toHaveValue('70');
});

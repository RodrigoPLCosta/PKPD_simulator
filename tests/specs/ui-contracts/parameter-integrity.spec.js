import { fireEvent } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { renderApp } from '../../ui/helpers/renderApp.js';

const el = id => document.getElementById(id);
const input = (field, value) => fireEvent.input(field, { target: { value: String(value) } });
const undo = () => el('btn-undo').click();
const selectPolymyxin = () => document.querySelector('.db[data-k="polymyxinB"]').click();
const touch = (slider, type, x, y) => fireEvent(slider, Object.assign(new Event(type, { bubbles: true }), {
  pointerType: 'touch', pointerId: 1, clientX: x, clientY: y
}));

beforeEach(async () => { await renderApp({ width: 390 }); });

it.each(['pointercancel', 'lostpointercapture', 'blur'])('discards the entire preview on %s', event => {
  const slider = el('dose');
  const peak = el('m-cmax').textContent;
  slider.focus();
  fireEvent.pointerDown(slider);
  input(slider, 2258);
  expect(el('m-cmax').textContent).not.toBe(peak);
  fireEvent(slider, new Event(event));
  fireEvent.pointerUp(slider);
  expect(slider.value).toBe('1000');
  expect(el('dose-n').value).toBe('1000');
  expect(el('m-cmax').textContent).toBe(peak);
  expect(el('btn-undo')).toBeDisabled();
});

it.each([['dose', 2258], ['wt', 150], ['gfr', 82], ['mic', 9], ['int-scale', 7302], ['inf-scale', 5000]])
('waits for intent before applying the initial touch input on %s', (id, value) => {
  el('fab-params').click();
  const slider = el(id);
  const start = slider.value;
  const fields = () => [...document.querySelectorAll('.ci')].map(field => field.value);
  const initial = fields();
  touch(slider, 'pointerdown', 273, 426);
  fireEvent.touchStart(slider, { touches: [{ clientY: 426 }] });
  input(slider, value);
  expect(fields()).toEqual(initial);
  expect(slider.value).toBe(start);
  touch(slider, 'pointermove', 273, 440);
  fireEvent.touchMove(slider, { touches: [{ clientY: 546 }] });
  input(slider, value);
  touch(slider, 'pointerup', 273, 546);
  expect(fields()).toEqual(initial);
  expect(el('btn-undo')).toBeDisabled();
  expect(el('sidebar')).toHaveClass('drawer-open');

  touch(slider, 'pointerdown', 273, 426);
  input(slider, value);
  touch(slider, 'pointerup', 273, 426);
  touch(slider, 'lostpointercapture', 273, 426);
  expect(fields()).not.toEqual(initial);
  undo();
  expect(fields()).toEqual(initial);
  expect(el('btn-undo')).toBeDisabled();
});

it.each([
  ['scrolling back to the top', 88, 0, 260, true],
  ['swiping mostly sideways', 0, 210, 100, true],
  ['swiping down from the top', 0, 5, 142, false],
])('handles %s outside a control', (_, scrollTop, dx, dy, staysOpen) => {
  el('fab-params').click();
  const sidebar = el('sidebar');
  sidebar.scrollTop = scrollTop;
  fireEvent.touchStart(sidebar, { touches: [{ clientX: 9, clientY: 86 }] });
  sidebar.scrollTop = 0;
  fireEvent.touchMove(sidebar, { touches: [{ clientX: 9 + dx, clientY: 86 + dy }] });
  expect(sidebar.classList.contains('drawer-open')).toBe(staysOpen);
  expect(el('fab-params')).toHaveAttribute('aria-expanded', String(staysOpen));
});

it('previews a horizontal touch drag and reverts it when interrupted', () => {
  const slider = el('int-scale');
  touch(slider, 'pointerdown', 273, 426);
  touch(slider, 'pointermove', 160, 428);
  input(slider, 5000);
  expect(el('int-n').value).not.toBe('8');
  touch(slider, 'pointercancel', 160, 428);
  expect(el('int-n').value).toBe('8');
  expect(slider).toHaveAttribute('aria-valuetext', '8 h');
  expect(el('btn-undo')).toBeDisabled();
});

it.each(['25,5', '25.5'])('keeps the separator in %s while typing and commits once on Tab', async text => {
  selectPolymyxin();
  const user = userEvent.setup();
  const field = el('dose-n');
  await user.clear(field);
  await user.keyboard(text);
  expect(field.value).toBe(text);
  expect(el('dose').value).toBe('25.5');
  await user.tab();
  expect(field.value).toBe('25.5');
  undo();
  expect(field.value).toBe('87.5');
});

it('handles pasted quarters, Escape and invalid separators without guessing digits', async () => {
  selectPolymyxin();
  const user = userEvent.setup();
  const field = el('dose-n');
  await user.clear(field);
  await user.paste('88,75');
  await user.keyboard('{Enter}');
  expect(field.value).toBe('88.75');
  await user.clear(field);
  await user.paste('25,5');
  await user.keyboard('{Escape}');
  expect(field.value).toBe('88.75');
  await user.clear(field);
  await user.paste('25,5.5');
  field.blur();
  expect(field.value).toBe('88.75');
  expect(field).toHaveAccessibleDescription(/inválido/i);
  undo();
  expect(field.value).toBe('87.5');
});

it('associates a single local reason with the edited field and keeps conflicts separate', () => {
  for (const [id, raw, applied, reason] of [
    ['wt', '300', '200', /máximo.*200 kg/i], ['gfr', '0', '5', /mínimo.*5 mL\/min/i],
    ['dose', '2999.5', '3000', /passo.*1 mg/i]
  ]) {
    const field = el(id + '-n');
    field.focus();
    input(field, raw);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(field.value).toBe(applied);
    expect(field).toHaveAccessibleDescription(reason);
    expect(field.closest('.cr').querySelector('[role=status]')).toHaveTextContent(reason);
    expect(document.querySelectorAll('.cr [role=status]:not(:empty)')).toHaveLength(1);
    expect(el('inf-conflict')).toBeEmptyDOMElement();
  }
  input(el('inf-n'), 3000);
  expect(el('inf-conflict')).toHaveTextContent(/maior que o intervalo/);
  expect(document.querySelector('.cr [role=status]:not(:empty)')).toBeNull();
});

it('does not confirm unfinished text when scrolling across another slider', () => {
  const field = el('wt-n');
  field.focus();
  input(field, '300');
  const slider = el('dose');
  touch(slider, 'pointerdown', 273, 426);
  input(slider, 2258);
  touch(slider, 'pointermove', 273, 406);
  touch(slider, 'pointercancel', 0, 0);
  expect(field.value).toBe('300');
  expect(el('wt').value).toBe('70');
  expect(el('btn-undo')).toBeDisabled();
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(field.value).toBe('70');
});

it('ignores native inputs after capture moves elsewhere until release', () => {
  const slider = el('dose');
  touch(slider, 'pointerdown', 273, 426);
  touch(slider, 'pointermove', 186, 426);
  input(slider, 1895);
  touch(slider, 'lostpointercapture', 186, 426);
  input(slider, 1387);
  touch(el('sidebar'), 'pointerup', 165, 426);
  expect(slider.value).toBe('1000');
  expect(el('btn-undo')).toBeDisabled();
  input(slider, 1200);
  expect(el('dose-n').value).toBe('1200');
});

it('groups a mouse drag when WebKit transfers focus to the slider ancestor', () => {
  const slider = el('dose');
  slider.focus();
  fireEvent.pointerDown(slider);
  input(slider, 2345);
  el('sidebar').focus();
  input(slider, 1326);
  fireEvent.pointerUp(slider);
  expect(el('dose-n').value).toBe('1326');
  undo();
  expect(el('dose-n').value).toBe('1000');
  expect(el('btn-undo')).toBeDisabled();
});

it('keeps a blur adjustment readable through the shortcut that caused it', async () => {
  const user = userEvent.setup();
  const weight = el('wt-n');
  const mark = el('dose-btns').querySelector('[data-v="2000"]');
  weight.focus();
  input(weight, 300);
  await user.click(mark);
  expect(weight).toHaveValue('200');
  expect(el('dose-n')).toHaveValue('2000');
  expect(weight).toHaveAccessibleDescription(/máximo.*200 kg/i);
  undo();
  expect(weight).not.toHaveAttribute('aria-describedby');
  expect(weight).toHaveValue('200');
  expect(el('dose-n')).toHaveValue('1000');
  undo();
  expect(weight).toHaveValue('70');
  expect(el('btn-undo')).toBeDisabled();
});

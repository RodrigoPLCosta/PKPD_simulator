import { fireEvent } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { renderApp } from '../../ui/helpers/renderApp.js';

const el = id => document.getElementById(id);
const drug = key => document.querySelector(`.db[data-k="${key}"]`).click();
const mark = (id, value) => el(id + '-btns').querySelector(`[data-v="${value}"]`);
const undo = () => el('btn-undo').click();
function edit(id, value) {
  const field = el(id + '-n');
  field.focus();
  fireEvent.input(field, { target: { value: String(value) } });
  field.blur();
}

beforeEach(async () => { await renderApp(); });

it.each(['MIC', 'weight'])('keeps both PoliB rates when editing %s first', first => {
  drug('polymyxinB');
  document.querySelector('.sc-btn[data-drug="polymyxinB"]').click();
  const mic = () => fireEvent.change(el('mic-n'), { target: { value: '2' } });
  const weight = () => edit('wt', 71);
  for (const change of first === 'MIC' ? [mic, weight] : [weight, mic]) change();
  expect(el('mic-n')).toHaveValue('2');
  expect(el('ld-n')).toHaveValue('177.5');
  expect(el('dose-n')).toHaveValue('88.75');
  expect(el('m-aucmic')).toHaveTextContent('93.78');
  undo();
  undo();
  expect(el('wt-n')).toHaveValue('70');
  expect(el('mic-n')).toHaveValue('1');
  expect(el('scenarios').querySelector('.active')).toHaveTextContent('PoliB loading');
});

it.each(['mark', 'field', 'scale'])('rejects overlapping fixed linezolid infusions when switching to 8 h via %s', path => {
  drug('linezolid');
  edit('dose', 480);
  edit('inf', 720);
  if (path === 'mark') mark('int', 8).click();
  if (path === 'field') edit('int', 8);
  if (path === 'scale') fireEvent.keyDown(el('int-scale'), { key: 'PageDown' });
  expect(el('int-n')).toHaveValue('12');
  expect(el('inf-n')).toHaveValue('720');
  expect(el('inf-conflict')).toHaveTextContent(/maior que o intervalo/);
  expect(el('mc-cmin')).toHaveTextContent('Fim do intervalo');
  undo();
  expect(el('int-n')).toHaveValue('12');
  expect(el('inf-n')).toHaveValue('60');
  expect(el('inf-conflict')).toBeEmptyDOMElement();
});

it.each(['type', 'paste'])('does not infer continuous infusion from the 4 in 48 h (%s)', async path => {
  const user = userEvent.setup();
  edit('inf', 240);
  await user.clear(el('int-n'));
  if (path === 'paste') await user.paste('48');
  else await user.keyboard('48');
  await user.tab();
  expect(el('int-n')).toHaveValue('48');
  expect(el('inf-n')).toHaveValue('240');
  expect(el('m-tmic')).toHaveTextContent('15%');
  expect(mark('inf', 'ci')).toHaveAttribute('aria-pressed', 'false');
  undo();
  expect(el('int-n')).toHaveValue('8');
  expect(el('inf-n')).toHaveValue('240');
});

it('distinguishes Pipe/Tazo IE and IC at 4 h and restores the mode on undo', () => {
  drug('piptazo');
  edit('int', 4);
  const fixed = mark('inf', 240);
  const continuous = mark('inf', 'ci');
  fixed.click();
  expect(fixed).toHaveAttribute('aria-pressed', 'true');
  expect(continuous).toHaveAttribute('aria-pressed', 'false');
  mark('int', 6).click();
  expect(el('inf-n')).toHaveValue('240');
  expect(el('m-tmic')).toHaveTextContent('96%');
  undo();
  continuous.click();
  expect(fixed).toHaveAttribute('aria-pressed', 'false');
  expect(continuous).toHaveAttribute('aria-pressed', 'true');
  fixed.click();
  undo();
  expect(continuous).toHaveAttribute('aria-pressed', 'true');
  mark('int', 6).click();
  expect(el('inf-n')).toHaveValue('360');
  expect(el('m-tmic')).toHaveTextContent('100%');
});

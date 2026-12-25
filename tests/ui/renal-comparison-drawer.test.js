import { fireEvent } from '@testing-library/dom';
import { expect, it } from 'vitest';
import { readCssFixture, renderApp } from './helpers/renderApp.js';

const byId = id => document.getElementById(id);

it('hides the repeated baseline but retains the renal effect and fixed-clearance caveat', async () => {
  await renderApp();
  expect(byId('renal-pill')).not.toBeVisible();
  expect(byId('gfr-n')).toHaveAccessibleName(/referência de 120/);
  fireEvent.input(byId('gfr-n'), { target: { value: '160' } });
  expect(byId('renal-pill')).toBeVisible();
  byId('btn-undo').click();
  expect(byId('renal-pill')).not.toBeVisible();
  document.querySelector('[data-k="polymyxinB"]').click();
  expect(byId('renal-pill')).toBeVisible();
  expect(byId('renal-rec')).toHaveTextContent('não altera a depuração');
});

it('M06 — preserves drug-specific renal information even at high filtration', async () => {
  await renderApp();
  fireEvent.input(byId('gfr'), { target: { value: '160' } });
  expect(byId('gfr-b')).toHaveTextContent('Depuração simulada');
  expect(byId('renal-rec')).toHaveTextContent('23.33% maior');
  for (const key of ['polymyxinB', 'oxacillin', 'amphoB_lipo']) {
    document.querySelector(`[data-k="${key}"]`).click();
    expect(byId('renal-rec')).toHaveTextContent(/não altera a depuração/);
  }
  document.querySelector('[data-k="ceftazAvi"]').click();
  for (const value of [50,30,15,5]) {
    fireEvent.input(byId('gfr'), {target: {value}});
    expect(byId('renal-rec')).toHaveTextContent(/ceftazidima.*menor.*avibactam.*menor/i);
    expect(byId('renal-pill')).not.toHaveTextContent(/ajust|DRC|diálise|dose|mg/i);
    expect(byId('dose-n')).toHaveValue('2500');
  }
});

it('M08 — saves the patient and loading schedule with the reference curve', async () => {
  const { chart } = await renderApp();
  const save = () => byId('btn-snap').click();
  const label = byId('cmp-tag');
  save();
  expect(label).toHaveTextContent(/70 kg.*função renal 120 mL\/min.*sem ataque/i);
  for (const [id, value] of [['wt',80], ['gfr',40], ['ld',2000], ['ldc',3], ['ldi',8]]) {
    fireEvent.input(byId(id), {target: {value: String(value)}});
  }
  fireEvent.change(byId('mic-n'), { target: { value: '4' } });
  expect(label).toHaveTextContent('70 kg');
  expect(label).toHaveTextContent('MIC 2 mg/L');
  save();
  expect(label).toHaveTextContent(/Meropenem.*1000 mg.*8 h.*30 min.*80 kg.*função renal 40 mL\/min.*3 × 2000 mg.*8 h/);
  expect(label).toHaveTextContent('MIC 4 mg/L');
  const reference = () => chart.data.datasets.find(ds => ds.label === 'Comparação');
  const before = reference().data;
  fireEvent.input(byId('wt'), { target: { value: '90' } });
  expect(label).toHaveTextContent('80 kg');
  expect(reference().data).toEqual(before);
  byId('btn-clear').click();
  expect(reference()).toBeUndefined();
  expect(label).not.toBeVisible();
});

it('distinguishes the saved curve by stroke pattern and matches its legend', async () => {
  const { chart } = await renderApp();
  document.querySelector('[data-k="ceftazAvi"]').click();
  byId('btn-snap').click();
  const series = chart.data.datasets;
  const comparison = series.find(ds => ds.label === 'Comparação');
  expect(comparison.borderDash?.length).toBeGreaterThan(0);
  for (const other of series.filter(ds => ds !== comparison && ds.borderWidth)) {
    expect(comparison.borderDash).not.toEqual(other.borderDash);
  }
  expect(byId('lg-cmp-item').querySelector('path')).toHaveAttribute(
    'stroke-dasharray', comparison.borderDash.join(' ')
  );
});

it('M09 — mobile controls reopen after crossing the desktop breakpoint', async () => {
  await renderApp({width:390});
  const button = byId('fab-params');
  const drawer = byId('sidebar');
  button.click();
  expect(drawer).toHaveClass('drawer-open');
  for (const width of [850,390]) {
    window.innerWidth = width;
    window.dispatchEvent(new Event('resize'));
  }
  expect(drawer).not.toHaveClass('drawer-open');
  expect(byId('sb-overlay')).not.toHaveClass('show');
  expect(button).not.toHaveClass('hidden');
  button.click();
  expect(drawer).toHaveClass('drawer-open');
});

it('keeps the clear button in the toolbar layout while comparison is unavailable', async () => {
  await renderApp();
  const style = document.createElement('style');
  style.textContent = readCssFixture('src/styles/base.css');
  document.head.append(style);
  const save = byId('btn-snap');
  const weight = getComputedStyle(save).fontWeight;
  const clear = byId('btn-clear');
  expect(clear).toBeVisible();
  expect(clear).toBeDisabled();
  byId('btn-snap').click();
  expect(clear).toBeEnabled();
  expect(getComputedStyle(save).fontWeight).toBe(weight);
  clear.click();
  expect(clear).toBeDisabled();
  expect(clear).toBeVisible();
});

it('positions only proportional marks when the hidden drawer gains a width', async () => {
  await renderApp({ width: 390 });
  const groups = ['dose', 'int', 'inf', 'mic'].map(id => byId(id + '-btns'));
  for (const group of groups) {
    Object.defineProperty(group, 'clientWidth', {
      get: () => byId('sidebar').classList.contains('drawer-open') ? 320 : 0
    });
  }
  byId('fab-params').click();
  const [dose, ...scales] = groups;
  expect(dose.style.height).toBe('');
  for (const button of dose.children) expect(button.style.left).toBe('');
  for (const group of scales) {
    expect(parseFloat(group.style.height)).toBeGreaterThan(0);
    expect(parseFloat(group.lastElementChild.style.left)).toBeGreaterThan(0);
  }
});

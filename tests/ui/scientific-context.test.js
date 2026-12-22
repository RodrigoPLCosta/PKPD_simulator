import { fireEvent } from '@testing-library/dom';
import { expect, it } from 'vitest';
import { renderApp } from './helpers/renderApp.js';

const el = id => document.getElementById(id);
const select = key => document.querySelector(`.db[data-k="${key}"]`).click();
const change = value => fireEvent.change(el('target-context'), {target: {value}});
const series = (chart, label) => chart.data.datasets.find(d => d.label === label);

it('shows coordinated active amounts and both independent results for ceftazidime/avibactam', async () => {
  const { chart } = await renderApp();
  select('ceftazAvi');
  expect(el('model-note')).toHaveTextContent('2000 mg de ceftazidima + 500 mg de avibactam');
  expect(el('info-status')).toHaveTextContent(/Ceftazidima.*Avibactam fT>1 mg\/L/);
  const inhibitor = series(chart, 'Avibactam livre').data;
  fireEvent.change(el('mic-n'), { target: { value: '4' } });
  expect(series(chart, 'Avibactam livre').data).toEqual(inhibitor);
  expect(el('pk-info')).toHaveTextContent('22.2 L / 13.10 L/h');
  change('experimental');
  expect(series(chart, 'Avibactam livre')).toBeUndefined();
  expect(el('lg-avi')).not.toBeVisible();
  expect(el('info-status')).toHaveTextContent('só Ceftazidima');
  for (const [key, component] of [['piptazo','Piperacilina'], ['ampicSulb','Ampicilina']]) {
    select(key);
    expect(el('model-note')).toHaveTextContent('Curva parcial de ' + component);
    el('btn-snap').click();
    expect(el('cmp-tag')).toHaveTextContent('curva de ' + component);
  }
});

it('plots the selected MIC multiplier and shades only the evaluated interval', async () => {
  const { chart } = await renderApp();
  change('fourfold');
  expect(series(chart, '4 × MIC').data[0].y).toBe(8);
  expect(el('mc-tmic')).toHaveTextContent('fT>4×MIC');
  expect(el('lg-mic')).toHaveTextContent('4 × MIC');
  const points = series(chart,'Fill').data;
  expect(points[0].x).toBe(40);
  expect(points.at(-1).x).toBe(48);
  expect(points.every(p => p.y >= 8)).toBe(true);
  el('btn-undo').click();
  expect(series(chart, 'MIC').data[0].y).toBe(2);
});

it('omits unbound liposomal indices, removes arbitrary bands and restores free series on drug change', async () => {
  const { chart } = await renderApp();
  select('amphoB_lipo');
  expect(el('mc-tmic')).not.toBeVisible();
  expect(el('lg-free')).not.toBeVisible();
  expect(el('pk-info')).toHaveTextContent('Não modelada');
  expect(series(chart, 'Livre')).toBeUndefined();
  expect(el('info-status')).toHaveTextContent('Sem corte universal');
  for (const key of ['amphoB_lipo', 'teicoplanin', 'voriconazole']) {
    select(key);
    expect(chart.data.datasets.some(d => d.label.startsWith('Unc-'))).toBe(false);
    expect(el('info-model')).not.toHaveTextContent(/faixa de incerteza/i);
  }
  expect(el('lg-free')).toBeVisible();
  expect(el('mc-tmic')).toBeVisible();
});

it('keeps AUC shading, interpretation and the primary card in sync when switching fractions or indices', async () => {
  const { chart } = await renderApp();
  select('levofloxacin');
  expect(el('inf-n')).toHaveValue(90);
  expect(el('mc-auc')).toHaveTextContent('fAUC₂₄/MIC');
  const last = label => series(chart,label).data.at(-1).y;
  expect(last('AUC24')).toBe(last('Livre'));
  change('pneumonia');
  expect(last('AUC24')).toBe(last('Total'));
  select('amikacin');
  expect(el('mc-cmaxmic')).toHaveClass('primary');
  expect(el('model-note')).toHaveTextContent('Pico de manutenção');
  change('idsa');
  expect(el('mc-auc')).toHaveClass('primary');
  expect(el('mc-auc')).toHaveTextContent('mg·h/L');
  expect(el('tab-interp')).toHaveTextContent('A área sob a curva');
  expect(el('tab-refs').querySelectorAll('a[href^="https://"]').length).toBeGreaterThanOrEqual(2);
});

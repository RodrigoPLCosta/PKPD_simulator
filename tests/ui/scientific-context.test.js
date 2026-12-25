import { fireEvent } from '@testing-library/dom';
import { expect, it } from 'vitest';
import { renderApp } from './helpers/renderApp.js';

const el = id => document.getElementById(id);
const select = key => document.querySelector(`.db[data-k="${key}"]`).click();
const series = (chart, label) => chart.data.datasets.find(d => d.label === label);

it('shows coordinated active amounts and both independent results for ceftazidime/avibactam', async () => {
  const { chart } = await renderApp();
  select('ceftazAvi');
  expect(el('target-label')).toHaveTextContent('Ceftazidima fT>MIC e avibactam fT>1 mg/L · cada um ≥50% do mesmo intervalo');
  el('show-pk').click();
  expect(el('secondary-context')).toBeVisible();
  expect(el('secondary-context')).toHaveTextContent('2000 mg de ceftazidima + 500 mg de avibactam');
  expect(el('info-status')).toHaveTextContent(/Ceftazidima.*Avibactam fT>1 mg\/L/);
  const inhibitor = series(chart, 'Avibactam livre').data;
  fireEvent.change(el('mic-n'), { target: { value: '4' } });
  expect(series(chart, 'Avibactam livre').data).toEqual(inhibitor);
  expect(el('pk-info')).toHaveTextContent('22.2 L / 13.10 L/h');
  expect(series(chart, 'Limiar do avibactam').data[0].y).toBe(1);
  expect(el('lg-avi')).toBeVisible();
  expect(el('mic-n')).toHaveAccessibleName('MIC da associação em mg/L');
  expect(el('target-context')).toBeNull();
  for (const [key, component] of [['piptazo','Piperacilina'], ['ampicSulb','Ampicilina']]) {
    select(key);
    expect(el('model-note')).toHaveTextContent('Curva parcial de ' + component);
    el('btn-snap').click();
    expect(el('cmp-tag')).toHaveTextContent('curva de ' + component);
  }
});

it('plots the selected MIC and shades only the evaluated interval', async () => {
  const { chart } = await renderApp();
  fireEvent.change(el('mic-n'), {target: {value:'8'}});
  expect(series(chart, 'MIC').data[0].y).toBe(8);
  expect(el('mc-tmic')).toHaveTextContent('fT>MIC');
  expect(el('lg-mic')).toHaveTextContent('MIC');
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
  expect(el('info-status')).toHaveTextContent('sem alvo adulto universal');
  for (const key of ['amphoB_lipo', 'teicoplanin']) {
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
  expect(el('inf-n')).toHaveValue('90');
  expect(el('mc-auc')).toHaveTextContent('fAUC₂₄/MIC');
  const last = label => series(chart,label).data.at(-1).y;
  expect(last('AUC24')).toBe(last('Livre'));
  expect(el('target-label')).toHaveTextContent('limiar aproximado de 30–35 h');
  select('ciprofloxacin');
  expect(last('AUC24')).toBe(last('Total'));
  select('amikacin');
  expect(el('mc-cmaxmic')).toHaveClass('primary');
  expect(el('target-label')).toHaveTextContent('30 min após');
  expect(el('mc-cmaxmic')).toHaveTextContent('C₊₃₀/MIC');
  expect(el('mc-auc')).not.toHaveClass('primary');
  expect(el('tab-refs').querySelectorAll('a[href^="https://"]').length).toBeGreaterThanOrEqual(2);
});

function set(id, value) {
  fireEvent.input(el(id + '-n'), { target: { value: String(value) } });
}

it('reports the same joint verdict in the card, chart and live region on either side of free Css = 1', async () => {
  const { chart } = await renderApp();
  select('ceftazAvi');
  set('wt', 84);
  set('gfr', 225);
  fireEvent.change(el('mic-n'), { target: { value: '4' } });
  set('inf', 480);
  for (const [dose, percent, level] of [[1178, 0, 'danger'], [1179, 0, 'danger'], [1180, 100, 'ok']]) {
    set('dose', dose);
    const message = 'Avibactam fT>1 mg/L = ' + percent + '%';
    expect(el('mc-tmic')).toHaveTextContent(message);
    expect(el('info-status')).toHaveTextContent(message);
    expect(el('model-note')).toHaveTextContent('avibactam livre ' + Number((dose / 1179).toPrecision(5)) + ' mg/L');
    expect(chart._pkAnnotations.metric.status.level).toBe(level);
    expect(el('mc-tmic').querySelector('.badge')).toHaveClass(level);
  }
  el('btn-undo').click();
  expect(el('info-status')).toHaveTextContent('Alvo conjunto não atingido');
});

it('keeps loading and maintenance times independent and rejects overlaps before changing history', async () => {
  const { chart } = await renderApp();
  select('vancomycin');
  document.querySelector('.sc-btn[data-drug="vancomycin"]').click();
  expect(el('ldInf-n')).toHaveValue('240');
  expect(el('inf-n')).toHaveValue('120');
  expect(chart._pkAnnotations.r.raw.auc24).toBeCloseTo(503.9452, 3);
  expect(el('info-alert')).not.toBeVisible();
  set('ldInf', 60);
  expect(el('info-alert')).toHaveTextContent('Ataque de 2000 mg');
  expect(el('info-alert')).not.toHaveTextContent('Manutenção');
  set('ldInf', 721);
  expect(el('inf-conflict')).toHaveTextContent('ataque ultrapassa');
  expect(el('ldInf-n')).toHaveValue('60');
  el('btn-undo').click();
  expect(el('ldInf-n')).toHaveValue('240');
  expect(el('info-alert')).not.toBeVisible();
  set('ldc', 2);
  set('ldi', 4);
  set('ldInf', 241);
  expect(el('ldInf-n')).toHaveValue('240');
  expect(el('inf-conflict')).toHaveTextContent('ataque ultrapassa');
});

it('clears the area when the first maintenance dose is too late and restores it on undo', async () => {
  const { chart } = await renderApp();
  select('linezolid');
  set('ldc', 4);
  expect(el('m-aucmic')).toHaveTextContent('—');
  expect(el('info-status')).toHaveTextContent('Sem 24 h completas');
  expect(series(chart, 'AUC24')).toBeUndefined();
  el('btn-undo').click();
  expect(series(chart, 'AUC24').data[0].x).toBe(24);
  set('inf', 720);
  expect(el('model-note')).toHaveTextContent('AUC₂₄,ss');
  expect(el('mc-cmin')).toHaveTextContent('Fim do intervalo');
});

it('shows bounds on automatic doses and removes the message after undo', async () => {
  await renderApp();
  select('gentamicin');
  set('wt', 200);
  expect(el('dose-n')).toHaveValue('700');
  expect(el('mgkg-badge')).toHaveTextContent('limite de simulação');
  el('btn-undo').click();
  expect(el('mgkg-badge')).not.toHaveTextContent('limite');
  select('teicoplanin');
  set('wt', 30);
  expect(el('dose-n')).toHaveValue('200');
  expect(el('mgkg-badge')).toHaveTextContent('limite de simulação');
});

it('ignores retired, unknown and duplicate favorites without losing valid selections', async () => {
  const key = 'pkpd:favorites:v1';
  localStorage.setItem(key, JSON.stringify(['voriconazole', 'missing', 'toString', 'amikacin', 'amikacin']));
  try {
    await renderApp();
    const { getFavorites } = await import('../../src/ui/favorites.js');
    expect(getFavorites()).toEqual(['amikacin']);
    expect(document.querySelectorAll('.db')).toHaveLength(22);
    expect(document.querySelector('.db')).toHaveAttribute('data-k', 'amikacin');
  } finally {
    localStorage.removeItem(key);
  }
});

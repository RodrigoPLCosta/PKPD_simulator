import { expect, it } from 'vitest';
import { renderApp } from './helpers/renderApp.js';

it('explains the quantity shown in the primary result when the drug changes', async () => {
  await renderApp();
  document.getElementById('show-interp').click();
  const explanation = document.getElementById('tab-interp');
  const select = key => document.querySelector(`.db[data-k="${key}"]`).click();

  for (const key of ['amikacin', 'gentamicin']) {
    select(key);
    expect(explanation).toHaveTextContent(/total 30 min após.*antes da dose seguinte/);
    expect(explanation).not.toHaveTextContent('Cmax/MIC');
  }
  select('amphoB_lipo');
  expect(explanation).toHaveTextContent('Cmax/MIC');
  expect(explanation).not.toHaveTextContent('30 min após');

  select('polymyxinB');
  expect(explanation).toHaveTextContent(/AUC₂₄,ss.*equilíbrio.*independe da MIC e do ataque/);
  expect(explanation).not.toHaveTextContent('última dose de manutenção');
  select('vancomycin');
  expect(explanation).toHaveTextContent(/última dose de manutenção.*24 h completas/);
  expect(explanation).not.toHaveTextContent('AUC₂₄,ss');
});

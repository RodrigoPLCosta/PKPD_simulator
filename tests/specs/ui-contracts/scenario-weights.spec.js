import { fireEvent } from '@testing-library/dom';
import { expect, it } from 'vitest';
import { D, SCENARIOS } from '../../../src/drugs/index.js';
import { renderApp } from '../../ui/helpers/renderApp.js';

const el = id => document.getElementById(id);
const preset = label => [...document.querySelectorAll('.sc-btn')].find(b => b.textContent === label).click();

function setWeight(kg) {
  const field = el('wt-n');
  field.focus();
  fireEvent.input(field, { target: { value: String(kg) } });
  field.blur();
}

it.each(SCENARIOS)('$l preserves fixed doses and exact mg/kg across weight limits', async ({ d, l, p }) => {
  await renderApp();
  document.querySelector(`.db[data-k="${d}"]`).click();

  function check(kg) {
    const dose = p.doseMgKg ? p.doseMgKg * kg : p.dose ?? D[d].dose;
    const ld = p.ldMgKg ? p.ldMgKg * kg : p.ld ?? 0;
    const expected = { wt: kg, dose, ld, ldc: p.ldc ?? 0, int: p.int ?? D[d].int, inf: p.inf ?? D[d].inf };
    for (const [id, value] of Object.entries(expected)) {
      expect(el(id + '-n'), id).toHaveValue(String(value));
      expect(el(id).valueAsNumber, id).toBe(value);
    }
  }

  for (const [start, end] of [[30, 200], [200, 30]]) {
    setWeight(start);
    preset(l);
    check(start);
    setWeight(end);
    check(end);
    el('btn-undo').click();
    check(start);
    expect(document.querySelector('.sc-btn.active')).toHaveTextContent(l);
  }
});

it('restores continuous infusion after undoing the switch to Mero IE', async () => {
  await renderApp();
  preset('Mero IC-like q8h');
  preset('Mero IE 3h');
  expect(el('inf-n')).toHaveValue('180');
  el('btn-undo').click();
  expect(el('inf-n')).toHaveValue('480');
  expect(document.querySelector('.inf-btn[data-v="ci"]')).toHaveAttribute('aria-pressed', 'true');
  document.querySelector('.int-btn[data-v="12"]').click();
  expect(el('inf-n')).toHaveValue('720');
});

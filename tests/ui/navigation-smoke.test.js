import { fireEvent } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from './helpers/renderApp.js';

describe('mobile navigation smoke', () => {
  it('opens and closes the parameter drawer', async () => {
    const user = userEvent.setup();
    await renderApp({ width: 390 });

    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sb-overlay');
    const fab = document.getElementById('fab-params');

    await user.click(fab);
    expect(sidebar).toHaveClass('drawer-open');
    expect(overlay).toHaveClass('show');

    await user.keyboard('{Escape}');
    expect(sidebar).not.toHaveClass('drawer-open');
    expect(overlay).not.toHaveClass('show');
  });
});

it('returns focus from mobile parameters and keeps the background inactive until closed', async () => {
  const user = userEvent.setup();
  await renderApp({ width: 390 });
  const toggle = document.getElementById('fab-params');
  await user.click(toggle);
  expect(document.querySelector('main').inert).toBe(true);
  expect(document.querySelector('#sidebar .sc-btn:not([hidden])')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(document.querySelector('main').inert).toBe(false);
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

it('opens the picker from the chart heading without opening mobile parameters', async () => {
  const user = userEvent.setup();
  await renderApp({ width: 390 });
  const toggle = document.querySelector('main h2 #btn-select-drug');
  const search = document.getElementById('drug-search');
  expect(toggle).toHaveAccessibleName('Selecionar antimicrobiano Meropenem');
  expect(document.getElementById('sidebar')).not.toHaveTextContent('Meropenem');
  toggle.focus();
  await user.keyboard('{Enter}mero');
  expect(search).toHaveFocus();
  expect(search).toHaveValue('mero');
  expect(document.getElementById('sidebar')).not.toHaveClass('drawer-open');
  await user.keyboard('{Escape}');
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await user.click(toggle);
  expect(search).toHaveValue('');
  await user.click(document.getElementById('target-label'));
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await user.click(toggle);
  await user.click(document.querySelector('.db[data-k="linezolid"]'));
  expect(toggle).toHaveAccessibleName('Selecionar antimicrobiano Linezolida');
  await user.click(document.getElementById('fab-params'));
  expect(document.getElementById('sidebar')).toHaveFocus();
  await user.tab();
  expect(document.getElementById('wt-n')).toHaveFocus();
});

it('closes the picker on keyboard exit without stealing focus', async () => {
  const user = userEvent.setup();
  await renderApp();
  const toggle = document.getElementById('btn-select-drug');
  await user.click(toggle);
  await user.tab({ shift: true });
  expect(toggle).toHaveFocus();
  await user.tab({ shift: true });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(document.getElementById('sidebar')).toContainElement(document.activeElement);
});

it('filters the list and keeps the favorite and drug buttons independent', async () => {
  const user = userEvent.setup();
  await renderApp();
  const toggle = document.getElementById('btn-select-drug');
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await user.click(toggle);
  await user.selectOptions(document.getElementById('class-tabs'), 'Glicopeptídeo');
  const search = document.getElementById('drug-search');
  await user.type(search, 'mero');
  expect(document.getElementById('empty-search')).toBeVisible();
  await user.clear(search);
  const vanco = '.db[data-k="vancomycin"]';
  await user.click(document.querySelector(vanco + ' + .db-fav'));
  expect(document.querySelector(vanco + ' + .db-fav')).toHaveFocus();
  expect(document.getElementById('ch-t')).toHaveTextContent('Meropenem');
  await user.click(document.querySelector(vanco));
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(document.querySelector('#ms > :first-child')).toHaveClass('primary');
  expect(document.getElementById('target-label')).toHaveTextContent('1 mg/L');
});

it('opens and closes each native disclosure independently', async () => {
  const user = userEvent.setup();
  await renderApp();
  for (const key of ['interp', 'limits', 'pk', 'refs']) {
    const toggle = document.getElementById('show-' + key);
    const section = toggle.closest('details');
    expect(section.open).toBe(false);
    await user.click(toggle);
    expect(section.open).toBe(true);
    await user.click(toggle);
    expect(section.open).toBe(false);
  }
});

it('keeps the joint result visible and distinguishes observations from warnings', async () => {
  await renderApp();
  const alert = document.getElementById('info-alert');
  expect(alert).not.toBeVisible();
  document.querySelector('[data-k="ceftazAvi"]').click();
  expect(document.querySelector('.primary')).toHaveTextContent(/Ceftazidima.*Avibactam/);
  expect(alert).not.toBeVisible();
  document.querySelector('[data-k="polymyxinB"]').click();
  expect(alert).not.toBeVisible();
  fireEvent.input(document.getElementById('dose'), {target: {value: 100}});
  expect(alert).toHaveAttribute('data-level', 'warn');
  expect(alert).toBeVisible();
  expect(document.querySelector('.primary')).not.toHaveTextContent('Avibactam');
});

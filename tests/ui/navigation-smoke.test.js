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
  expect(document.getElementById('btn-select-drug')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(document.querySelector('main').inert).toBe(false);
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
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

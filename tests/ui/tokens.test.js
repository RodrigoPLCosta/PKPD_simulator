import { expect, it } from 'vitest';
import { readCssFixture } from './helpers/renderApp.js';

const tokens = readCssFixture('src/styles/tokens.css');
const styles = ['base', 'chart', 'controls'].map(name => readCssFixture('src/styles/' + name + '.css')).join('\n');

it('shares five colors between the shell and the canvas in both themes', () => {
  for (const block of tokens.split('}').filter(s => s.trim())) {
    const colors = [...block.matchAll(/--(\w+): (#[\da-f]{6});/g)];
    expect(colors.map(match => match[1])).toEqual(['paper', 'ink', 'accent', 'success', 'alert']);
  }
  expect(styles).not.toMatch(/#[\da-f]{3,8}\b|(?:rgb|hsl)a?\(|gradient\(/i);
  expect(tokens).not.toContain('gradient(');
});

it('restricts margins, padding and gaps to the spacing scale', () => {
  expect([...tokens.matchAll(/--s\d+: (\d+)px/g)].map(m => Number(m[1]))).toEqual([4, 8, 12, 16, 24, 32]);
  expect(styles).not.toMatch(/\b(?:gap|margin|padding)(?:-[\w-]+)?:[^;}]*\dpx/);
});

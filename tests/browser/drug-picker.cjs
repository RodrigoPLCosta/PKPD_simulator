// node tests/browser/drug-picker.cjs http://127.0.0.1:4173/PKPD_simulator/ webkit
const { chromium, webkit } = require('playwright');
const { test } = require('node:test');
const assert = require('node:assert/strict');

test('the class filter leaves room for its label and native arrow at 320px', async () => {
  const browser = await (process.argv[3] === 'webkit' ? webkit : chromium).launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true
    });
    await page.goto(process.argv[2]);
    await page.tap('#btn-select-drug');
    const filter = page.locator('#class-tabs');
    const original = await filter.boundingBox();
    await page.fill('#drug-search', 'tazobactam');
    assert.deepEqual(await filter.boundingBox(), original);
    await page.fill('#drug-search', '');
    const space = await filter.evaluate(select => {
      const style = getComputedStyle(select);
      const context = document.createElement('canvas').getContext('2d');
      context.font = style.fontSize + ' ' + style.fontFamily;
      const widest = Math.max(...Array.from(select.options, option => context.measureText(option.text).width));
      return select.clientWidth - widest;
    });
    // Account for padding and the native dropdown indicator.
    assert.ok(space >= 28, 'Available space beyond the label: ' + space);
    await page.selectOption('#class-tabs', 'Aminoglicosídeo');
    assert.equal(await page.locator('.db:visible').count(), 2);
  } finally {
    await browser.close();
  }
});

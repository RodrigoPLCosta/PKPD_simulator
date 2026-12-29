// node tests/browser/results-layout.cjs http://127.0.0.1:4421/PKPD_simulator/ chrome
const { chromium, webkit } = require('playwright');
const { test } = require('node:test');
const assert = require('node:assert/strict');

async function open(t, width, height) {
  const engine = process.argv[3];
  const browser = await (engine === 'webkit' ? webkit : chromium).launch(
    engine === 'chrome' ? { channel: 'chrome' } : {}
  );
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(process.argv[2]);
  await page.waitForSelector('#pkC');
  return page;
}

test('the focused chart fits below the sticky header in landscape', async t => {
  const page = await open(t, 667, 320);
  await page.focus('#btn-select-drug');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'chart-time');
  const plot = await page.locator('#pkC').boundingBox();
  const header = await page.locator('.hd').boundingBox();
  assert.ok(plot.y >= header.y + header.height);
  assert.ok(plot.y + plot.height <= page.viewportSize().height, 'Time axis outside viewport');
});

test('hover shows the explanation below a card near the sticky header without scrolling', async t => {
  const page = await open(t, 667, 375);
  await page.click('#show-interp');
  const card = page.locator('#mc-tmic');
  await card.evaluate(el => el.scrollIntoView({ block: 'start' }));
  const box = await card.boundingBox();
  await page.mouse.move(box.x + 30, box.y + 22);
  const tip = await card.locator('.tip').boundingBox();
  assert.deepEqual(await card.boundingBox(), box);
  assert.ok(tip.y >= box.y + box.height, 'Explanation hidden behind the header');
  assert.ok(tip.y + tip.height <= page.viewportSize().height);
});

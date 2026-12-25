// With Playwright and Chromium installed, run against the local Vite preview:
// node tests/browser/parameter-shortcuts.cjs http://127.0.0.1:4173/PKPD_simulator/
const { chromium } = require('playwright');
const { test } = require('node:test');
const assert = require('node:assert/strict');

test('showing and clearing a field message keeps the original shortcut under the pointer', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 375, height: 667 } : { width: 1280, height: 600 };
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, locale: 'pt-BR' });
    const cases = [
      ['wt', '300'], ['dose', '999,5'], ['dose', '999.5'],
      ['wt', '83'], ['gfr', '-4'], ['wt', '300', true]
    ];
    for (const [id, text, enter] of cases) {
      await t.test(`${viewport.width}px · ${id} ${text} ${enter ? 'Enter' : 'blur'}`, async () => {
        await page.goto(process.argv[2]);
        if (mobile) await page.tap('#fab-params');
        const field = page.locator('#' + id + '-n');
        await field.fill(text);
        if (enter) await field.press('Enter');
        const mark = page.locator('#dose-btns [data-v="2000"]');
        const box = await mark.boundingBox();
        const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2);
        // Use the original coordinates throughout the gesture, including blur.
        await mark.evaluate((button, { x, y }) => {
          window.targets = [];
          for (const type of ['mousedown', 'focusout', 'mouseup', 'click']) {
            document.addEventListener(type, () => {
              window.targets.push([type, document.elementFromPoint(x, y) === button]);
            }, { once: true });
          }
        }, { x, y });
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        const targets = await page.evaluate(() => window.targets);
        assert.equal(targets.length, 4);
        assert.ok(targets.every(([, hit]) => hit), JSON.stringify(targets));
        assert.deepEqual(await mark.boundingBox(), box);
        assert.equal(await page.inputValue('#dose-n'), '2000');
        const notice = await field.getAttribute('aria-describedby');
        if (enter || text === '83') assert.equal(notice, null);
        else assert.ok(notice && await page.locator('#' + notice).isVisible());
        if (text === '300') {
          assert.equal(await page.inputValue('#wt-n'), '200');
          assert.equal(await page.innerText('#m-cmax'), '33.9 mg/L');
          assert.equal(await page.innerText('.primary .mv'), '57%');
        }
      });
    }
    await page.close();
  }
});

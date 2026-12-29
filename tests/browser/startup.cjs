// Run against the production build, e.g. node tests/browser/startup.cjs http://127.0.0.1:4423/PKPD_simulator/ webkit
const { chromium, webkit } = require('playwright');
const { test } = require('node:test');
const assert = require('node:assert/strict');

for (const extension of ['js', 'css']) {
  test('can retry after a failed ' + extension + ' download without showing partial results', async () => {
    const browser = await (process.argv[3] === 'webkit' ? webkit : chromium).launch();
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const asset = '**/assets/*.' + extension;
      await page.route(asset, route => route.abort('internetdisconnected'));
      await page.goto(process.argv[2]);
      assert.equal(await page.locator('.ly').isVisible(), false);
      assert.equal(await page.locator('#fab-params').isVisible(), false);
      const retry = page.getByRole('button', { name: 'Tentar novamente' });
      assert.ok(await retry.isVisible());
      await page.unroute(asset);
      if (extension === 'js') {
        await page.context().setOffline(true);
        await retry.tap();
        assert.match(await page.locator('#startup').innerText(), /Verifique a conexão/);
        await page.context().setOffline(false);
      }
      await retry.tap();
      await page.locator('#btn-select-drug').waitFor();
      assert.equal(await page.locator('#startup').count(), 0);
      assert.notEqual(await page.locator('#m-cmax').innerText(), '—');
      await page.tap('#fab-params');
      assert.ok(await page.locator('#wt-n').isVisible());
    } finally {
      await browser.close();
    }
  });
}

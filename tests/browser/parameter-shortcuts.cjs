// Run against the local Vite preview with Playwright. Append webkit to use that engine.
// node tests/browser/parameter-shortcuts.cjs http://127.0.0.1:4173/PKPD_simulator/
const { chromium, webkit } = require('playwright');
const engine = process.argv[3] === 'webkit' ? webkit : chromium;
const { test } = require('node:test');
const assert = require('node:assert/strict');

// A successful click can remove the limit text and mask a shift on blur.
// Check the original contact point and the button throughout the gesture.
async function pressShortcut(page, mark, mobile, fraction = 0.5) {
  const box = await mark.boundingBox();
  const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height * fraction);
  await mark.evaluate((button, { x, y }) => {
    window.targets = [];
    for (const type of ['pointerdown', 'mousedown', 'focusout', 'mouseup', 'click']) {
      document.addEventListener(type, event => {
        const hit = document.elementFromPoint(x, y) === button;
        const delivered = type === 'focusout' || event.target === button;
        const { x: left, y: top, width, height } = button.getBoundingClientRect();
        window.targets.push([type, hit && delivered, { x: left, y: top, width, height }]);
      }, { once: true });
    }
  }, { x, y });
  if (mobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  const targets = await page.evaluate(() => window.targets);
  assert.equal(targets.length, 5, JSON.stringify(targets));
  for (const [type, hit, rect] of targets) {
    assert.ok(hit, JSON.stringify(targets));
    assert.deepEqual(rect, box, type);
  }
  assert.deepEqual(await mark.boundingBox(), box);
}

test('showing and clearing a field message keeps the original shortcut under the pointer', async t => {
  const browser = await engine.launch();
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
        await pressShortcut(page, mark, mobile);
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

test('a weight-based dose limit keeps the entire shortcut in place', async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, locale: 'pt-BR'
  });
  const cases = [
    // Include the upper strip missed on blur and the opposite edge when the limit clears.
    ['gentamicin', '320', 0.22], ['gentamicin', '320', 0.5], ['gentamicin', '320', 0.94, true],
    // Keep edge taps working next to the range and the following control.
    ['amikacin', '1000', 0.05], ['teicoplanin', '400', 0.94, true]
  ];
  for (const [drug, dose, fraction, reverse] of cases) {
    await t.test(`${drug} · ${dose} mg at ${fraction * 100}% of the button height`, async () => {
      await page.goto(process.argv[2]);
      await page.tap('#btn-select-drug');
      await page.tap(`.db[data-k="${drug}"]`);
      await page.tap('#fab-params');
      if (reverse) {
        await page.fill('#wt-n', '200');
        await page.press('#wt-n', 'Enter');
      }
      const initial = await page.inputValue('#dose-n');
      await page.fill('#wt-n', reverse ? '29' : '300');
      await pressShortcut(page, page.locator(`#dose-btns [data-v="${dose}"]`), true, fraction);
      assert.equal(await page.inputValue('#wt-n'), reverse ? '30' : '200');
      assert.equal(await page.inputValue('#dose-n'), dose);
      if (drug === 'gentamicin' && !reverse) {
        assert.equal(await page.innerText('#mgkg-badge'), '1.6 mg/kg');
        assert.equal(await page.innerText('#m-cmax'), '6 mg/L');
      }
      await page.tap('#fab-params');
      await page.tap('#btn-undo');
      if (drug === 'gentamicin') {
        assert.equal(await page.inputValue('#dose-n'), reverse ? '210' : '700');
        assert.equal(await page.textContent('#mgkg-badge'), reverse ? '7 mg/kg' : '3.5 mg/kg · limite de simulação');
      }
      await page.tap('#btn-undo');
      assert.equal(await page.inputValue('#wt-n'), reverse ? '200' : '70');
      assert.equal(await page.inputValue('#dose-n'), initial);
    });
  }
});

test('changing the selected dose cannot reflow shortcuts during a tap', async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const cases = [
    // A change in the number of dose rows also moves the following interval.
    [355, 740, '80.1', 'int', '12', '480'],
    [355, 568, '300', 'dose', '600', '800'],
    [320, 568, '70.1', 'dose', '800', '420', true]
  ];
  for (const [width, height, weight, group, value, automatic, reverse] of cases) {
    await t.test(`${width}px · ${weight} kg → ${group} ${value}`, async t => {
      const page = await browser.newPage({
        viewport: { width, height }, isMobile: true, hasTouch: true, locale: 'pt-BR'
      });
      t.after(() => page.close());
      await page.goto(process.argv[2]);
      await page.tap('#btn-select-drug');
      await page.tap('.db[data-k="teicoplanin"]');
      await page.tap('#fab-params');
      if (reverse) {
        await page.fill('#wt-n', '200');
        await page.press('#wt-n', 'Enter');
      }
      const geometry = () => page.locator('#dose-btns button, #int-btns button').evaluateAll(buttons =>
        buttons.map(button => button.getBoundingClientRect().toJSON()));
      const before = await geometry();
      await page.fill('#wt-n', weight);
      const mark = page.locator(`#${group}-btns [data-v="${value}"]`);
      await pressShortcut(page, mark, true);
      assert.deepEqual(await geometry(), before);
      assert.equal(await mark.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.inputValue('#' + group + '-n'), value);
      await page.tap('#fab-params');
      await page.tap('#btn-undo');
      assert.equal(await page.inputValue('#dose-n'), automatic);
      assert.equal(await page.inputValue('#int-n'), '24');
      await page.tap('#btn-undo');
      assert.equal(await page.inputValue('#wt-n'), reverse ? '200' : '70');
    });
  }
});

test('a pending interval must not change the infusion target before native activation', async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 375, height: 844 } : { width: 1280, height: 800 };
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, locale: 'pt-BR' });
    const interval = page.locator('#int-n');
    const cases = [
      ['8', '50', '180'], ['8', '47.5', '180'], ['48', '8.1', '180'],
      ['12', '8.1', 'ci'], ['8', '6,1', 'ci']
    ];
    for (const [from, text, target] of cases) {
      await t.test(`${viewport.width}px · ${from} → ${text} h, infusion ${target}`, async () => {
        const mark = page.locator(`#inf-btns [data-v="${target}"]`);
        const results = [];
        for (const enter of [false, true]) {
          await page.goto(process.argv[2]);
          if (mobile) await page.tap('#fab-params');
          await interval.fill(from);
          await interval.press('Enter');
          await interval.fill(text);
          if (enter) await interval.press('Enter');
          const box = await mark.boundingBox();
          const x = Math.round(box.x + (from === '12' ? 1 : box.width / 2));
          const y = Math.round(box.y + box.height / 2);
          if (mobile) await page.touchscreen.tap(x, y);
          else await page.mouse.click(x, y);
          assert.equal(await mark.getAttribute('aria-pressed'), 'true');
          results.push({
            interval: await interval.inputValue(), minutes: await page.inputValue('#inf-n'),
            position: await mark.boundingBox(), peak: await page.innerText('#m-cmax')
          });
          if (mobile) await page.tap('#fab-params');
          await page.click('#btn-undo');
          assert.equal(await page.inputValue('#inf-n'), '30');
          assert.equal(await interval.inputValue(), results.at(-1).interval);
          await page.click('#btn-undo');
          assert.equal(await interval.inputValue(), from);
        }
        assert.deepEqual(results[0], results[1]);
      });
    }
    if (!mobile) await t.test('dragging off the shortcut cancels activation', async () => {
      await page.goto(process.argv[2]);
      await interval.fill('50');
      const box = await page.locator('#inf-btns [data-v="180"]').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      assert.equal(await page.inputValue('#inf-n'), '30');
      await page.mouse.move(box.x, box.y - 60, { steps: 5 });
      await page.mouse.up();
      assert.equal(await page.inputValue('#inf-n'), '30');
      await page.keyboard.press('Escape');
      assert.equal(await interval.inputValue(), '8');
      assert.equal(await page.isDisabled('#btn-undo'), true);
    });
    await page.close();
  }
});

test('maintenance shortcuts form one evenly spaced row for every drug', async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const [width, height] of [[320, 568], [375, 667], [1280, 720]]) {
    await t.test(`${width}px`, async t => {
      const mobile = width < 768;
      const page = await browser.newPage({
        viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: 'pt-BR'
      });
      t.after(() => page.close());
      await page.goto(process.argv[2]);
      const keys = await page.locator('.db').evaluateAll(buttons => buttons.map(b => b.dataset.k));
      assert.equal(keys.length, 22);
      for (const key of keys) {
        await page.click('#btn-select-drug');
        await page.click(`.db[data-k="${key}"]`);
        if (mobile) await page.tap('#fab-params');
        const dose = await page.inputValue('#dose-n');
        const buttons = await page.locator('#dose-btns button').evaluateAll(items => items.map(b => {
          const { x, y, width } = b.getBoundingClientRect();
          return { x, y, width, value: b.dataset.v, text: b.innerText, selected: b.ariaPressed,
            clipped: b.scrollWidth > b.clientWidth, tick: getComputedStyle(b, '::before').content };
        }));
        assert.ok(buttons.length && buttons.length <= 3, key);
        for (const [i, b] of buttons.entries()) {
          const mg = Number(b.value);
          assert.equal(b.text, mg >= 1000 ? String(mg / 1000).replace('.', ',') + ' g' : mg + ' mg', key);
          assert.equal(b.selected, String(dose === b.value), key);
          assert.equal(b.tick, 'none', key);
          assert.ok(!b.clipped && b.x >= 0 && b.x + b.width <= width, key);
          assert.equal(b.y, buttons[0].y, key);
          assert.ok(Math.abs(b.width - buttons[0].width) < 1, key);
          if (i) {
            const previous = buttons[i - 1];
            assert.ok(mg > Number(previous.value) && b.x >= previous.x + previous.width, key);
          }
        }
        if (buttons.length === 3) assert.ok(Math.abs(buttons[2].x - 2 * buttons[1].x + buttons[0].x) < 1, key);
        if (mobile) await page.tap('#fab-params');
      }
    });
  }
});

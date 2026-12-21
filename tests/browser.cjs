'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const { build, PUBLIC_FILES } = require('../scripts/build.cjs');
const cacheVersion = require('node:fs').readFileSync(path.resolve(__dirname, '../sw.js'), 'utf8').match(/const CACHE = `\$\{PREFIX\}([^`]+)`;/)[1];
const { createServer } = require('../scripts/serve.cjs');
const { household, recipes } = require('./helpers.cjs');
const STORE = 'in-the-bank:v1', PRIVATE = 'in-the-bank:private:v1';
const output = path.resolve(__dirname, '../test-results');
let version = false, breakPrecache = false;
const server = createServer(build(), (file, bytes) => {
  // Isolated v0.1 engine/UI/PWA regressions use synthetic local data. The real
  // authentication entry point is tested separately in auth.browser.cjs.
  if(file==='auth.js')return Buffer.from("const fixtureApp=document.createElement('script');fixtureApp.src='./app.js';document.body.append(fixtureApp);");
  if (breakPrecache && file === 'icon-512.png') throw Error('Synthetic asset failure');
  return file === 'sw.js' && version ? Buffer.from(bytes.toString().replace(cacheVersion, cacheVersion+'-test-update')) : bytes;
});

async function check(name, fn) { await fn(); console.log(`PASS ${name}`); }
async function assertLayout(page) {
  const result = await page.evaluate(() => ({ width: innerWidth, content: document.documentElement.scrollWidth }));
  assert.ok(result.content <= result.width + 1, `horizontal overflow: ${JSON.stringify(result)}`);
}
const nav = async (page, tab) => { if(['library','prep'].includes(tab)){await page.locator('#nav [data-v="cook"]').click();await page.locator(`[data-a="cookview"][data-v="${tab}"]`).click();}else await page.locator(`#nav [data-a="nav"][data-v="${tab}"]`).click(); };
async function ready(page, url) {
  await page.goto(url);
  await page.locator('#nav button').first().waitFor();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}
async function downloadJSON(page, action) {
  const pending = page.waitForEvent('download');
  await page.locator(`[data-a="${action}"]`).click();
  const downloaded = await pending;
  return JSON.parse(await fs.readFile(await downloaded.path(), 'utf8'));
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const app = `${base}/in-the-bank/`;
  for (const [name, browserType] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await browserType.launch(name === 'chromium' ? { channel: 'chromium' } : {});
    try {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'America/Denver' });
      if (name === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.clock.install({ time: new Date('2026-11-29T12:00:00-07:00') });
      await ready(page, app);
      await check(`${name}: household portions reach cookbook recipes, ingredients and copied text at both paths`, async () => {
        for (const url of [app, base + '/']) {
          const c = await browser.newContext({ viewport: { width: 320, height: 844 }, isMobile: true, hasTouch: true });
          try {
            if (name === 'chromium') await c.grantPermissions(['clipboard-read', 'clipboard-write']);
            const p = await c.newPage();
            await p.clock.install({ time: new Date('2026-11-29T12:00:00-07:00') });
            await ready(p, url);
            await p.getByRole('button', { name: 'Settings', exact: true }).click();
            assert.equal(await p.locator('#s-dinner').inputValue(), '2');
            await p.locator('#s-lunch').fill('2');
            await p.locator('#s-breakfast').fill('3');
            await p.locator('[data-a="savesettings"]').click();
            assert.match(await p.locator('.dinner-feature').innerText(), /4 portions/);
            await nav(p, 'library');
            await p.locator('[data-a="recipe"][data-id="d0"]').click();
            assert.equal(await p.locator('.serving-control b').innerText(), '4 servings');
            assert.ok(await p.locator('.ingredient-drawer').evaluate(el => el.open));
            assert.equal(await p.locator('.ingredient-drawer .cooking-ingredient b').first().innerText(), '2 cup');
            await p.getByRole('button', { name: 'Increase servings', exact: true }).click();
            assert.equal(await p.locator('.serving-control b').innerText(), '5 servings');
            if (name === 'chromium') {
              await p.locator('[data-a="copyrecipe"]').click();
              const text = await p.evaluate(() => navigator.clipboard.readText());
              assert.match(text, /5 servings/);
              assert.match(text, /2.5 cup dry lentils/);
            }
            assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:v1')).dinner), 2);
            await p.getByRole('button', { name: 'Close', exact: true }).click();
            await p.reload();
            await nav(p, 'library');
            for (const [id, qty] of [['d0', 4], ['yogurt', 3], ['backup', 2], ['cakes', 4]]) {
              await p.locator(`[data-a="recipe"][data-id="${id}"]`).click();
              assert.equal(await p.locator('.serving-control b').innerText(), `${qty} servings`);
              await assertLayout(p);
              if (id === 'cakes') {
                const [component, baseQty] = recipes.cakes.components[0];
                assert.ok(await p.locator('.ingredient-drawer').evaluate(el => el.open));
                await p.locator('.ingredient-drawer [data-a="component"]').first().click();
                assert.equal(await p.locator('.serving-control b').innerText(), `${baseQty * qty / recipes.cakes.servings} servings`);
                await p.locator('[data-a="cookback"]').click();
                assert.equal(await p.locator('.serving-control b').innerText(), '4 servings');
                await p.getByRole('button', { name: 'Close', exact: true }).click();
                await p.locator(`[data-a="recipe"][data-id="${component}"]`).click();
                assert.equal(await p.locator('.serving-control b').innerText(), `${recipes[component].servings} servings`);
              }
              await p.getByRole('button', { name: 'Close', exact: true }).click();
            }
            await nav(p, 'plan');
            await p.locator('[data-a="day"][data-i="1"]').first().click();
            await p.locator('[data-a="swap"][data-type="lunch"]').click();
            await p.locator('#swapChoice').selectOption('backup');
            await p.locator('[data-a="saveswap"]').click();
            await p.locator('[data-a="day"][data-i="0"]').first().click();
            await p.locator('.meal [data-a="recipe"][data-type="dinner"]').click();
            assert.equal(await p.locator('.serving-control b').innerText(), '2 servings');
          } finally { await c.close(); }
        }
      });
      for (const url of [app, base + '/']) await check(`${name}: dinner dragging, cancellation and keyboard moves recalculate lunches at ${new URL(url).pathname}`, async () => {
        const c = await browser.newContext({ viewport: { width: 320, height: 844 }, isMobile: true, hasTouch: true });
        const fixture = household();
        fixture.meals['2026-12-08'] = { lunch: 'salad' }; // Preserve a manual lunch after a cross-week move.
        fixture.variations['2026-11-30'] = { dinner: 'Smoky' };
        await c.addInitScript(({fixture}) => {
          if (!localStorage.getItem('in-the-bank:v1')) localStorage.setItem('in-the-bank:v1', JSON.stringify(fixture));
        }, {fixture});
        const p = await c.newPage(), failures = [];
        p.on('pageerror', e => failures.push(e.message));
        const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:v1')));
        const handle = i => p.locator(`[data-dinner-handle][data-i="${i}"]`);
        const row = i => p.locator(`.dinner-day[data-dinner-day="${i}"]`);
        async function drag(from, to, cancel) {
          await handle(from).scrollIntoViewIfNeeded();
          const a = await handle(from).boundingBox(), b = await row(to).boundingBox();
          assert.ok(b.y > 0 && b.y + b.height < 844, 'Adjacent drop row is visible');
          const recipe = await row(from).locator('.recipeLink').innerText();
          await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
          assert.equal(await p.locator('.dinner-drag-ghost').count(), 0, 'A tap does not pick up a recipe');
          await p.mouse.move(a.x + a.width / 2 - 12, a.y + a.height / 2 - 12, {steps: 2});
          const ghost = p.locator('.dinner-drag-ghost'), pickedUp = await ghost.boundingBox();
          assert.equal(await ghost.locator('.dinner-ghost-title').innerText(), recipe);
          assert.equal(await ghost.getAttribute('aria-hidden'), 'true');
          assert.equal(await ghost.evaluate(el => el.inert), true);
          assert.equal(await ghost.evaluate(el => getComputedStyle(el).pointerEvents), 'none');
          const variant = row(from).locator('.pill');
          if(await variant.count())assert.equal(await ghost.locator('.dinner-ghost-variation').innerText(),await variant.innerText());
          await p.mouse.move(b.x + 20, b.y + b.height / 2, {steps: 8});
          const moved = await ghost.boundingBox();
          assert.ok(Math.abs(moved.y - pickedUp.y) > 8, 'The picked-up recipe follows the pointer');
          assert.ok(moved.x >= 0 && moved.x + moved.width <= 320 && moved.y >= 0 && moved.y + moved.height <= 844, 'The full ghost stays in the phone viewport');
          assert.equal(await row(to).evaluate(el => el.classList.contains('dinner-drop')), true, 'The ghost does not intercept the drop target');
          if (cancel === 'escape') await p.keyboard.press('Escape');
          if (cancel === 'outside') await p.mouse.move(2, 80, {steps: 4});
          if (cancel === 'pointer') await handle(from).dispatchEvent('pointercancel', {pointerId: 1});
          if (cancel === 'render') await p.evaluate(() => render());
          await p.mouse.up();
          assert.equal(await p.locator('.dinner-drag-status').count(), 0);
          assert.equal(await p.locator('.dinner-drag-ghost').count(), 0, 'Dropping or cancelling removes the ghost');
          assert.equal(await p.locator('.dinner-drop').count(), 0);
          assert.equal(await p.locator('#modal').evaluate(el => el.open), false, 'Dragging never opens the picker');
        }
        try {
          await ready(p, url); await nav(p, 'plan');
          assert.equal(await handle(1).evaluate(el => getComputedStyle(el).touchAction), 'none');
          assert.ok((await handle(1).boundingBox()).height >= 44);
          // Holding a dragged handle at the top edge scrolls back to the day tiles.
          await handle(1).scrollIntoViewIfNeeded();
          let bounds = await handle(1).boundingBox();
          const scrollBefore = await p.evaluate(() => scrollY);
          await p.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);await p.mouse.down();
          await p.mouse.move(160,20,{steps:8});
          await p.waitForFunction(before => scrollY < before - 40,scrollBefore);
          await p.keyboard.press('Escape');await p.mouse.up();
          assert.deepEqual(await saved(),fixture);
          for (const cancel of ['escape', 'outside', 'pointer', 'render']) {
            await drag(1, 2, cancel); assert.deepEqual(await saved(), fixture, 'Cancelled moves keep the full snapshot');
          }
          // Day tiles are also drop targets; swapping back leaves the same meal choices.
          await handle(1).scrollIntoViewIfNeeded();bounds = await handle(1).boundingBox();
          await p.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);await p.mouse.down();
          await p.mouse.move(bounds.x-30,bounds.y,{steps:3});
          await p.locator('.day[data-i="2"]').scrollIntoViewIfNeeded();
          const tile = await p.locator('.day[data-i="2"]').boundingBox();
          await p.mouse.move(tile.x+tile.width/2,tile.y+tile.height/2,{steps:8});await p.mouse.up();
          assert.equal((await saved()).meals['2026-12-01'].dinner,'cakes');
          await drag(1,2);
          assert.equal((await saved()).meals['2026-11-30'].dinner,'cakes');
          await drag(1, 2);
          let data = await saved();
          assert.equal(data.meals['2026-11-30'].dinner, 'd2');
          assert.equal(data.meals['2026-12-01'].dinner, 'cakes');
          assert.equal(data.variations['2026-12-01'].dinner, 'Smoky');
          assert.equal(data.variations['2026-11-30'].dinner, undefined);
          await p.locator('.day[data-i="2"]').click();
          assert.match(await p.locator('.meal').filter({has:p.locator('[data-a="swap"][data-type="lunch"]')}).innerText(), /Backup Bean|Bean|backup/i);
          await p.locator('.day[data-i="3"]').click();
          assert.match(await p.locator('.meal').filter({has:p.locator('[data-a="swap"][data-type="lunch"]')}).innerText(), /Leftover Salmon cakes/i);
          await handle(1).focus(); await p.keyboard.press('Enter');
          assert.equal(await p.evaluate(() => document.activeElement.id), 'dinner-destination');
          assert.equal(await p.locator('#dinner-destination option').count(), 25);
          assert.equal(await p.locator('.dinner-drag-ghost').count(), 0, 'The keyboard picker creates no drag ghost');
          await p.locator('#dinner-destination').selectOption('8');
          assert.equal(await p.locator('#dinner-destination-preview').innerText(), 'Day 9: '+recipes.d8.name);
          await assertLayout(p);
          if(url===app)await p.screenshot({path:path.join(output,`${name}-dinner-move-picker.png`)});
          await p.locator('[data-a="confirmdinnermove"]').focus(); await p.keyboard.press('Space');
          data = await saved();
          assert.equal(data.meals['2026-11-30'].dinner, 'd8');
          assert.equal(data.meals['2026-12-07'].dinner, 'd2');
          assert.equal(data.meals['2026-12-08'].lunch, 'salad');
          assert.equal(await p.evaluate(() => document.activeElement.dataset.i), '1');
          await p.reload(); await nav(p, 'plan');
          assert.deepEqual(await saved(), data);
          await p.getByRole('button', {name:'Next week',exact:true}).click();
          assert.match(await row(8).innerText(), /Sweetgreen/);
          await p.locator('.day[data-i="9"]').click();
          assert.match(await p.locator('.meal').filter({has:p.locator('[data-a="swap"][data-type="lunch"]')}).innerText(), /salad/i);
          await assertLayout(p);
          if (name === 'chromium' && url === app) {
            const session = await c.newCDPSession(p);
            await handle(8).scrollIntoViewIfNeeded();
            const a = await handle(8).boundingBox(), b = await row(10).boundingBox();
            const from = {x:a.x+a.width/2,y:a.y+a.height/2}, to = {x:b.x+20,y:b.y+b.height/2};
            await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});
            for(let step=1;step<=8;step++) await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*step/8,y:from.y+(to.y-from.y)*step/8,id:1}]});
            assert.equal(await row(10).evaluate(el=>el.classList.contains('dinner-drop')),true);
            assert.equal(await p.locator('.dinner-ghost-title').innerText(),recipes.d2.name);
            await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
            assert.equal(await p.locator('.dinner-drag-ghost').count(),0);
            const touched = await saved();
            assert.equal(touched.meals['2026-12-07'].dinner,'d9', 'Native touch moves a dinner');
            assert.equal(touched.meals['2026-12-09'].dinner,'d2');
            assert.equal(await p.locator('#modal').evaluate(el=>el.open),false);
            await session.detach();
          }
          if (url === app) await p.screenshot({path:path.join(output,`${name}-dinner-moves.png`),fullPage:true});
          assert.deepEqual(failures, []);
        } finally { await c.close(); }
      });
      await check(`${name}: all weeks/tabs at 320, 375, 390, 430 and 768px`, async () => {
        for (const width of [320, 375, 390, 430, 768]) {
          await page.setViewportSize({ width, height: 844 });
          for (let w = 0; w < 4; w++) {
            for (const tab of ['plan', 'library', 'shop', 'prep', 'progress']) {
              await nav(page, tab);
              await assertLayout(page);
            }
            await nav(page, 'plan');
            if (w < 3) await page.getByRole('button', { name: 'Next week', exact: true }).click();
          }
          for (let w = 0; w < 3; w++) await page.getByRole('button', { name: 'Previous week', exact: true }).click();
          await nav(page,'today');await assertLayout(page);await nav(page,'plan');
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.screenshot({ path: path.join(output, `${name}-plan.png`), fullPage: true });
      });
      await check(`${name}: plan day controls and primary inputs meet phone sizing`, async () => {
        await page.setViewportSize({ width: 320, height: 844 });
        await page.getByRole('button', { name: 'Next week', exact: true }).click();
        const bounds = await page.locator('.day, .iconbtn, #nav button').evaluateAll(els => els.map(el => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height })));
        assert.ok(bounds.every(r => r.w >= 44 && r.h >= 44), JSON.stringify(bounds));
        await page.getByRole('button', { name: 'Previous week', exact: true }).click();
        await nav(page, 'progress');
        assert.ok((await page.locator('.bankday').evaluateAll(els => els.map(el => el.getBoundingClientRect().width))).every(w => w >= 44));
        assert.ok((await page.locator('select').evaluateAll(els => els.map(el => el.getBoundingClientRect().height))).every(h => h >= 44));
        await page.setViewportSize({ width: 390, height: 844 });
      });
      await check(`${name}: banking and private check-ins persist; household export excludes them`, async () => {
        await nav(page, 'progress');
        await page.locator('.mosaic-grid [data-a="bank"][data-i="0"]').click();
        await nav(page, 'progress');
        await page.locator('[data-metric-choice="Energy"]').click();
        await page.locator('[data-k="Energy"]').press('End');
        await page.locator('[data-k="Energy"]').press('ArrowLeft');
        await page.locator('.custom-note summary').click();
        await page.locator('#notes').fill('Synthetic regression entry only');
        await page.reload();
        await nav(page, 'progress');
        assert.equal(await page.locator('[data-metric-choice="Energy"] .metric-choice-value').innerText(), '4 / 5');
        assert.equal(await page.locator('#notes').inputValue(), 'Synthetic regression entry only');
        assert.ok(await page.locator('.bankday').first().evaluate(el => el.classList.contains('banked')));
        assert.ok(await page.locator('.bankday').nth(1).isDisabled());
        await page.getByRole('button', { name: 'Settings', exact: true }).click();
        const shared = await downloadJSON(page, 'export');
        assert.ok(!JSON.stringify(shared).includes('Synthetic regression'));
        assert.ok(!('bank' in shared) && !('journal' in shared) && !('experiments' in shared));
        const privateBackup = await downloadJSON(page, 'privateexport');
        assert.equal(privateBackup.journal['2026-11-29'].Energy, '4');
        assert.equal(privateBackup.bank['2026-11-29'], true);
        await page.getByRole('button', { name: 'Close', exact: true }).click();
      });
      await check(`${name}: invalid settings apply atomically; valid quantities and swaps persist`, async () => {
        await page.getByRole('button', { name: 'Settings', exact: true }).click();
        await page.locator('#s-dinner').fill('4');
        await page.locator('#s-lunch').fill('99');
        await page.locator('[data-a="savesettings"]').click();
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:v1')).dinner), 2);
        await page.locator('#s-lunch').fill('2');
        await page.locator('[data-a="savesettings"]').click();
        await nav(page, 'plan');
        assert.match(await page.locator('#app').innerText(), /6 portions/);
        await page.locator('[data-a="swap"][data-type="dinner"]').click();
        await page.locator('#swapChoice').selectOption('d2');
        await page.locator('[data-a="saveswap"]').click();
        await page.locator('[data-a="day"][data-i="1"]').first().click();
        assert.match(await page.locator('#app').innerText(), /Backup edamame rice bowl/);
        await page.reload();
        const shared = await page.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:v1')));
        assert.equal(shared.dinner, 4);
        assert.equal(shared.lunch, 2);
        assert.equal(shared.meals['2026-11-29'].dinner, 'd2');
      });
      await check(`${name}: invalid/private-field imports preserve current household and journal`, async () => {
        await page.getByRole('button', { name: 'Settings', exact: true }).click();
        const before = await page.evaluate(() => localStorage.getItem('in-the-bank:v1'));
        for (const data of [{ ...household(), prep: { 0: null } }, { ...household(), journal: { synthetic: 'PRIVATE' } }]) {
          await page.locator('#import').setInputFiles({ name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
          await page.waitForFunction(() => document.getElementById('toast').textContent.startsWith('Import failed:'));
          assert.equal(await page.evaluate(() => localStorage.getItem('in-the-bank:v1')), before);
        }
        await page.getByRole('button', { name: 'Close', exact: true }).click();
      });
      await check(`${name}: recipes, nested components and variation selection fit cooking dialog`, async () => {
        await nav(page, 'library');
        await page.locator('[data-a="recipe"][data-id="cakes"]').click();
        await assertLayout(page);
        await page.locator('[data-a="component"]').first().click();
        assert.match(await page.locator('#modal').innerText(), /Diner-style crispy potatoes/);
        await page.getByRole('button', { name: 'Close', exact: true }).click();
        await nav(page, 'plan');
        await page.locator('[data-a="day"][data-i="3"]').first().click();
        await page.locator('.meal [data-a="recipe"][data-type="dinner"]').click();
        await page.locator('#variation').selectOption('White fish');
        assert.match(await page.locator('#modal').innerText(), /cod/);
        if (name === 'chromium') {
          await page.locator('[data-a="copyrecipe"]').click();
          const recipe = await page.evaluate(() => navigator.clipboard.readText());
          assert.match(recipe, /Melissa Joulwan/);
          assert.match(recipe, /https:\/\/meljoulwan.com/);
          assert.match(recipe, /cod/);
        }
        await page.screenshot({ path: path.join(output, `${name}-recipe.png`), fullPage: true });
        await page.getByRole('button', { name: 'Close', exact: true }).click();
      });
      await check(`${name}: pantry, manual entries and purchased state persist without splitting batches`, async () => {
        await nav(page, 'shop');
        await page.locator('#manualForm input').fill('3 synthetic test lemons');
        await page.locator('#manualForm button').click();
        assert.match(await page.locator('#app').innerText(), /3 synthetic test lemons/);
        const checkbox = page.locator('[data-change="purchase"]').first();
        const purchaseKey = await checkbox.getAttribute('data-k');
        await checkbox.check();
        await page.locator('[data-a="pantry"]').click();
        await page.locator('#pantryForm input').fill('berries');
        await page.locator('#pantryForm button').click();
        await page.getByRole('button', { name: 'Close', exact: true }).click();
        const batches = await page.locator('.batch').allTextContents();
        assert.ok(batches.every(b => b.length <= 1000));
        assert.ok(!batches.join('\n').includes(' berries'));
        if (name === 'chromium') {
          await page.locator('[data-a="copybatch"]').first().click();
          assert.equal(await page.evaluate(() => navigator.clipboard.readText()), batches[0]);
        }
        await page.reload();
        await nav(page, 'shop');
        assert.ok(await page.locator('[data-change="purchase"]').evaluateAll((els, k) => els.some(el => el.dataset.k === k && el.checked), purchaseKey));
        assert.match(await page.locator('#app').innerText(), /3 synthetic test lemons/);
        const lentils = page.locator('[data-change="purchase"][data-k^="dry lentils|"]');
        const oldQuantityKey = await lentils.getAttribute('data-k');
        await lentils.check();
        await page.getByRole('button', { name: 'Settings', exact: true }).click();
        await page.locator('#s-dinner').fill('5');
        await page.locator('[data-a="savesettings"]').click();
        assert.notEqual(await lentils.getAttribute('data-k'), oldQuantityKey);
        assert.equal(await lentils.isChecked(), false);
        await page.screenshot({ path: path.join(output, `${name}-shop.png`), fullPage: true });
      });
      await check(`${name}: Cookup completion persists`, async () => {
        await nav(page, 'prep');
        await page.locator('[data-change="prep"]').first().check();
        await page.reload();
        await nav(page, 'prep');
        assert.ok(await page.locator('[data-change="prep"]').first().isChecked());
      });
      await check(`${name}: valid household replacement preserves private entries`, async () => {
        await page.getByRole('button', { name: 'Settings', exact: true }).click();
        const shared = await downloadJSON(page, 'export');
        shared.manual[0].push('synthetic import item');
        page.once('dialog', dialog => dialog.accept());
        await page.locator('#import').setInputFiles({ name: 'synthetic-valid.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(shared)) });
        await page.waitForFunction(() => document.getElementById('toast').textContent === 'Household imported');
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:private:v1')).journal['2026-11-29'].Energy), '4');
        assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:v1')).manual[0].includes('synthetic import item')));
      });
      await check(`${name}: scoped service worker caches shell only and reloads offline`, async () => {
        const info = await page.evaluate(async () => {
          const r = await navigator.serviceWorker.ready;
          const cache = await caches.open((await caches.keys()).find(k => k.includes(r.scope)));
          return { scope: r.scope, assets: (await cache.keys()).map(r => new URL(r.url).pathname) };
        });
        assert.equal(info.scope, app);
        assert.equal(info.assets.length, PUBLIC_FILES.length);
        assert.ok(info.assets.every(x => x.startsWith('/in-the-bank/')));
        assert.ok(!info.assets.some(x => /private|journal|requirements/i.test(x)));
        // A real server outage exercises cache navigation without WebKit's
        // network-emulation reload error, and cannot accidentally hit the network.
        const port = server.address().port;
        await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
        try {
          await page.reload();
          await page.locator('#nav button').first().waitFor();
          await page.waitForFunction(() => document.getElementById('app-status').textContent.includes('Offline'));
          for (const tab of ['plan', 'library', 'shop', 'prep', 'progress']) { await nav(page, tab); await assertLayout(page); }
        } finally {
          await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
        }
        await page.reload();
      });
      if (name === 'chromium') {
        await check('chromium: waiting update requires reload and cleans only this scope', async () => {
          await page.evaluate(async () => { await caches.open('unrelated-app-cache'); await caches.open('in-the-bank:http://other-scope/:v-old'); });
          version = true;
          await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; await r.update(); });
          const updateLink = page.getByRole('link', { name: 'reload to update', exact: true });
          await updateLink.waitFor();
          assert.ok((await updateLink.boundingBox()).height >= 44);
          await updateLink.focus();
          await page.locator('#app-status').screenshot({ path: path.join(output, 'chromium-update-link.png') });
          const reloaded = page.waitForEvent('load');
          await updateLink.press('Enter');
          await reloaded;
          await page.waitForFunction(async version => (await caches.keys()).some(k => k.endsWith('test-update')) && !(await caches.keys()).some(k => k.endsWith(':'+version)), cacheVersion);
          const cachesAfter = await page.evaluate(() => caches.keys());
          assert.ok(cachesAfter.includes('unrelated-app-cache'));
          assert.ok(cachesAfter.includes('in-the-bank:http://other-scope/:v-old'));
          assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:private:v1')).journal['2026-11-29'].Energy), '4');
          version = false;
        });
        await check('chromium: regular profile reports no installability errors at root and project path', async () => {
          const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'bank-installability-'));
          const regular = await chromium.launchPersistentContext(profile, { channel: 'chromium' });
          try {
            const rootPage = regular.pages()[0];
            const session = await regular.newCDPSession(rootPage);
            for (const url of [app, base + '/']) {
              await ready(rootPage, url);
              const result = await session.send('Page.getInstallabilityErrors');
              assert.deepEqual(result.installabilityErrors, []);
            }
          } finally { await regular.close(); await fs.rm(profile, { recursive: true, force: true }); }
        });
      }
      assert.deepEqual(errors, [], `${name} uncaught errors`);
      await context.close();

      await check(`${name}: narrow check-in tiles retain scores while showing only the active slider`, async () => {
        const c=await browser.newContext({viewport:{width:375,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
        const p=await c.newPage();const failures=[];p.on('pageerror',e=>failures.push(e.message));
        await ready(p,app);
        await p.evaluate(()=>localStorage.setItem('in-the-bank:private:v1',JSON.stringify({bank:{},journal:{},experiments:['Other dairy']})));
        await p.reload();await nav(p,'progress');
        assert.equal(await p.locator('[data-metric-choice]').count(),7);
        assert.equal(await p.locator('.metric-range').count(),0,'Initial view contains categories, with no slider loaded');
        assert.ok(await p.locator('[data-metric-choice]').evaluateAll(els=>els.every(el=>el.getAttribute('aria-expanded')==='false'&&el.querySelector('.metric-icon svg'))));
        assert.ok(await p.locator('[data-metric-choice]').evaluateAll(els=>els.every(el=>{
          const content=getComputedStyle(el,'::after').content;return content==='none'||content==='normal';
        })), 'Category tiles have no plus or minus ornament');
        assert.ok(await p.locator('[data-metric-choice]').evaluateAll(els=>els.every(el=>el.getBoundingClientRect().width<80)),'Phone category tiles are approximately half their earlier width');
        await p.locator('#daily-reflection').screenshot({path:path.join(output,`${name}-checkin-grid.png`),style:'#nav,#toast,.skip-link{visibility:hidden}'});
        const beforeOpening=await p.evaluate(()=>localStorage.getItem('in-the-bank:private:v1'));
        await p.locator('[data-metric-choice="Energy"]').press('Enter');
        assert.equal(await p.locator('.metric-range:visible').count(),1);
        assert.equal(await p.locator('[data-metric-choice="Energy"]').getAttribute('aria-expanded'),'true');
        assert.equal(await p.evaluate(()=>localStorage.getItem('in-the-bank:private:v1')),beforeOpening,'Opening a category does not log its default value');
        assert.equal(await p.getByText('January experiments',{exact:true}).count(),0);
        assert.equal(await p.locator('#app > section').first().getAttribute('class'),'card current-phase');
        assert.ok(await p.locator('.checkin-metric').evaluateAll(els=>els.every(el=>el.querySelector('.metric-icon svg'))));
        assert.ok(await p.locator('.metric-range').evaluateAll(els=>els.every(el=>el.dataset.logged==='false')));
        const energy=p.locator('[data-checkin="metric"][data-k="Energy"]');
        await energy.scrollIntoViewIfNeeded();const eb=await energy.boundingBox();
        await p.touchscreen.tap(eb.x+eb.width/2,eb.y+eb.height/2);
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('in-the-bank:private:v1')).journal['2026-11-29'].Energy),'3','Tapping the untouched midpoint logs it');
        await energy.press('ArrowRight');
        await p.locator('[data-metric-choice="Sleep quality"]').click();
        assert.equal(await p.locator('.metric-range:visible').count(),1,'Opening Sleep replaces the scored Energy slider');
        assert.equal(await p.locator('[data-metric-choice="Energy"] .metric-choice-value').innerText(),'4 / 5');
        assert.equal(await p.locator('[data-metric-choice="Energy"]').getAttribute('aria-expanded'),'false');
        assert.equal(await energy.count(),0,'Inactive sliders are removed, preserving the score on the tile');
        const sleep=p.locator('[data-k="Sleep quality"]');await sleep.press('Home');await sleep.press('ArrowRight');
        await p.locator('[data-metric-choice="Focus"]').click();
        const focus=p.locator('[data-checkin="metric"][data-k="Focus"]');await focus.scrollIntoViewIfNeeded();const fb=await focus.boundingBox();
        await p.mouse.move(fb.x+fb.width/2,fb.y+fb.height/2);await p.mouse.down();await p.mouse.move(fb.x+fb.width-12,fb.y+fb.height/2,{steps:8});await p.mouse.up();
        assert.equal(await focus.inputValue(),'5','The scale supports dragging');
        await p.locator('[data-metric-choice="Focus"]').click();
        assert.equal(await p.locator('.metric-range').count(),0,'A second tap collapses the active slider');
        assert.equal(await p.locator('[data-metric-choice="Focus"] .metric-choice-value').innerText(),'5 / 5');
        await p.locator('[data-metric-choice="Focus"]').press('Space');
        await p.locator('[data-k="Focus"]').press('Escape');
        assert.equal(await p.evaluate(()=>document.activeElement.dataset.metricChoice),'Focus','Escape restores category focus');
        await p.locator('[data-metric-choice="Cravings"]').click();
        await p.locator('#cravings').press('End');
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('in-the-bank:private:v1')).journal['2026-11-29'].Cravings),'Strong');
        await p.locator('#cravings').press('Home');
        await p.locator('[data-metric-choice="Mood"]').click();
        const colors=await p.locator('[data-metric-choice="Mood"]').evaluate(el=>({tile:getComputedStyle(el).backgroundColor,surface:getComputedStyle(el.closest('.daily-checkin')).backgroundColor}));
        const rgb=raw=>raw.match(/[\d.]+/g).slice(0,3).map(Number);
        assert.ok(rgb(colors.tile).every((n,i)=>n>rgb(colors.surface)[i]),'Selected Mood must be lighter than the surrounding reflection card');
        await p.locator('#daily-reflection').screenshot({path:path.join(output,`${name}-checkin-mood.png`),style:'#nav,#toast,.skip-link{visibility:hidden}'});
        await p.locator('[data-metric-choice="Satiety"]').click();
        assert.equal(await p.locator('[data-metric-choice="Mood"]').getAttribute('aria-expanded'),'false','An unscored preview yields to the next category');
        assert.equal(await p.locator('[data-metric-choice="Energy"]').getAttribute('aria-expanded'),'false');
        await p.locator('[data-k="Satiety"]').press('Escape');
        await p.getByRole('button',{name:'Less sleep',exact:true}).click();await p.getByRole('button',{name:'Stressful day',exact:true}).click();
        assert.match(await p.locator('#notes').inputValue(),/Less sleep\nStressful day/);
        await p.locator('.custom-note summary').click();
        await p.locator('#notes').fill((await p.locator('#notes').inputValue())+'\nSynthetic personal note');
        await p.getByRole('button',{name:'Less sleep',exact:true}).click();
        assert.equal(await p.getByRole('button',{name:'Less sleep',exact:true}).getAttribute('aria-pressed'),'false');
        assert.equal(await p.locator('#notes').inputValue(),'Stressful day\nSynthetic personal note');
        await p.reload();await nav(p,'progress');
        assert.equal(await p.locator('.metric-range').count(),0,'Returning to a logged day shows saved tile scores with no active slider');
        assert.equal(await p.locator('[data-metric-choice="Energy"] .metric-choice-value').innerText(),'4 / 5');
        assert.equal(await p.locator('[data-metric-choice="Sleep quality"] .metric-choice-value').innerText(),'2 / 5');
        assert.equal(await p.locator('[data-metric-choice="Focus"] .metric-choice-value').innerText(),'5 / 5');
        assert.equal(await p.locator('[data-metric-choice="Cravings"] .metric-choice-value').innerText(),'None');
        assert.equal(await p.getByRole('button',{name:'Stressful day',exact:true}).getAttribute('aria-pressed'),'true');
        await p.locator('#journalDate').selectOption('1');
        assert.equal(await p.locator('[data-metric-choice="Energy"]').getAttribute('data-logged'),'false');
        assert.equal(await p.locator('.metric-range').count(),0,'Switching plan day resets expansion');
        assert.equal(await p.locator('#notes').inputValue(),'');
        await p.locator('#journalDate').selectOption('0');
        await p.locator('[data-metric-choice="Energy"]').click();
        assert.equal(await p.locator('[data-k="Energy"]').inputValue(),'4','Reopening a category restores its saved score');
        await p.getByRole('button',{name:'Clear Energy',exact:true}).click();
        const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('in-the-bank:private:v1')));
        assert.equal(saved.journal['2026-11-29'].Energy,undefined);
        assert.equal(saved.journal['2026-11-29'].Focus,'5');assert.equal(saved.journal['2026-11-30'],undefined);
        assert.deepEqual(saved.experiments,['Other dairy']);
        await p.setViewportSize({width:768,height:844});await assertLayout(p);
        await p.waitForFunction(()=>getComputedStyle(document.querySelector('.checkin-scales')).gridTemplateColumns.split(/\s+/).length===6);
        assert.equal(await p.locator('.metric-range:visible').count(),1,'Resizing retains only the active panel');
        await p.setViewportSize({width:320,height:844});await assertLayout(p);
        await p.waitForFunction(()=>getComputedStyle(document.querySelector('.checkin-scales')).gridTemplateColumns.split(/\s+/).length===4);
        assert.ok(await p.locator('[data-metric-choice],.metric-range:visible,.note-pills button,[data-clear-metric]:visible').evaluateAll(els=>els.every(el=>{const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44})));
        await p.locator('[data-k="Energy"]').press('Escape');
        assert.equal(await p.locator('.metric-range').count(),0,'Escape closes the active slider');
        await p.locator('[data-metric-choice="Focus"]').click();
        assert.equal(await p.locator('[data-k="Focus"]').inputValue(),'5');
        assert.equal(await p.locator('.metric-range').count(),1);
        await p.locator('#daily-reflection').screenshot({path:path.join(output,`${name}-checkin-active.png`),style:'#nav,#toast,.skip-link{visibility:hidden}'});
        await p.getByRole('button',{name:'Settings',exact:true}).click();
        const shared=await downloadJSON(p,'export');assert.ok(!JSON.stringify(shared).includes('Synthetic personal note'));
        assert.deepEqual(failures,[]);await c.close();
      });
      for(const url of [app,base+'/'])await check(`${name}: shared shopping and branded banking work at ${new URL(url).pathname}`,async()=>{
        const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
        const p=await c.newPage();const failures=[];p.on('pageerror',e=>failures.push(e.message));await ready(p,url);
        assert.equal(await p.locator('[data-a="complete"]').innerText(),'Bank Day 1');
        assert.ok(await p.locator('[data-a="complete"]').evaluate(el=>el.parentElement===document.getElementById('app').lastElementChild&&el===el.parentElement.lastElementChild));
        await nav(p,'shop');await p.locator('[data-a="shoppingstatus"][data-v="ordered"]').click();await nav(p,'today');
        assert.match(await p.locator('.shopping-shortcut').innerText(),/Order placed/);
        await nav(p,'shop');assert.equal(await p.locator('[data-v="ordered"][data-a="shoppingstatus"]').getAttribute('aria-pressed'),'true');
        await p.locator('[data-v="done"][data-a="shoppingstatus"]').click();
        await p.reload();assert.equal(await p.locator('[data-a="shoppingtoggle"]').getAttribute('aria-pressed'),'true');
        await nav(p,'shop');await p.getByRole('button',{name:'Next week',exact:true}).click();
        assert.equal(await p.locator('[data-v="needed"][data-a="shoppingstatus"]').getAttribute('aria-pressed'),'true');
        await p.getByRole('button',{name:'Previous week',exact:true}).click();
        assert.equal(await p.locator('[data-v="done"][data-a="shoppingstatus"]').getAttribute('aria-pressed'),'true');
        await p.locator('#manualForm input').fill('Synthetic extra groceries');await p.locator('#manualForm button').click();
        assert.equal(await p.locator('[data-v="needed"][data-a="shoppingstatus"]').getAttribute('aria-pressed'),'true');
        assert.match(await p.locator('.shopping-changed').innerText(),/List changed/);
        await nav(p,'today');await p.locator('[data-a="shoppingtoggle"]').click();
        assert.equal(await p.locator('#program-day').innerText(),'Day 01 / 26');
        if(url===app){await p.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0);document.getElementById('toast').classList.remove('show')});await p.screenshot({path:path.join(output,`${name}-home-shopping-done.png`),fullPage:true})}
        await p.locator('[data-a="complete"]').click();
        assert.equal(await p.locator('#program-day').innerText(),'Day 02 / 26');
        assert.equal(await p.locator('.bank-confetti').count(),1);
        assert.equal(await p.locator('.bank-confetti').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
        const shared=await p.evaluate(()=>JSON.parse(localStorage.getItem('in-the-bank:v1')));
        assert.equal(shared.version,3);assert.equal(shared.shopping[0].status,'done');assert.equal(shared.completed['2026-11-29'],true);assert.deepEqual(shared.purchased,{});
        await p.waitForFunction(()=>!document.querySelector('.bank-confetti'));
        await p.emulateMedia({reducedMotion:'reduce'});await p.locator('[data-a="complete"]').click();
        assert.equal(await p.locator('.bank-confetti').count(),0);
        await nav(p,'progress');assert.equal(await p.locator('[data-a="complete"]').innerText(),'Bank Day 3');
        await p.locator('[data-a="complete"]').click();assert.equal(await p.locator('#program-day').innerText(),'Day 04 / 26');
        await assertLayout(p);assert.deepEqual(failures,[]);await c.close();
      });
      for (const url of [app, base + '/']) await check(`${name}: completion controls the household plan at ${new URL(url).pathname}`, async () => {
        const c = await browser.newContext({ viewport: { width: 320, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'America/Denver', reducedMotion: 'reduce' });
        const p = await c.newPage();
        await p.clock.install({ time: new Date('2026-11-29T12:00:00-07:00') });
        await ready(p, url);
        await p.evaluate(() => {
          const s=BankState.householdDefaults();
          s.meals['2026-11-30']={dinner:'cakes'};
          s.variations['2026-12-02']={dinner:'Tofu'};
          s.manual[0]=['Synthetic planned groceries'];
          s.purchased[0]={'synthetic|cup|1':true};s.prep[0]={rice:true};
          localStorage.setItem('in-the-bank:v1',JSON.stringify(s));
          localStorage.setItem('in-the-bank:private:v1',JSON.stringify({bank:{'2026-11-29':true},journal:{'2026-11-29':{Notes:'Synthetic private check-in'}},experiments:[]}));
        });
        await p.reload();
        assert.equal(await p.locator('#program-day').innerText(),'Day 01 / 26');
        const before=await p.evaluate(()=>({household:JSON.parse(localStorage.getItem('in-the-bank:v1')),groceries:engine.aggregate(state,0)}));
        await p.clock.setSystemTime(new Date('2027-02-10T12:00:00-07:00'));
        await p.reload();
        assert.equal(await p.locator('#program-day').innerText(),'Day 01 / 26');
        assert.match(await p.locator('.dinner-feature').innerText(),/Tomato lentil stew/);
        if(url===app)await p.screenshot({path:path.join(output,`${name}-plan-paused.png`),fullPage:true});
        await nav(p,'shop');assert.match(await p.locator('#app').innerText(),/Days 1–8/);
        await nav(p,'plan');await p.locator('[data-a="day"][data-i="1"]').first().click();
        assert.ok(await p.locator('[data-a="complete"][data-i="1"]').isDisabled());
        await nav(p,'today');await p.locator('[data-a="complete"][data-i="0"]').click();
        assert.equal(await p.locator('#program-day').innerText(),'Day 02 / 26');
        assert.match(await p.locator('.dinner-feature').innerText(),/Salmon cakes/);
        assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H2','Completion moves keyboard focus to the new day');
        await p.reload();
        assert.equal(await p.locator('#program-day').innerText(),'Day 02 / 26');
        const after=await p.evaluate(()=>({household:JSON.parse(localStorage.getItem('in-the-bank:v1')),groceries:engine.aggregate(state,0),private:JSON.parse(localStorage.getItem('in-the-bank:private:v1'))}));
        assert.equal(after.household.version,2);assert.equal(after.household.completed['2026-11-29'],true);
        for(const field of Object.keys(before.household).filter(k=>k!=='version'))assert.deepEqual(after.household[field],before.household[field]);
        assert.deepEqual(after.groceries,before.groceries);
        assert.equal(after.private.journal['2026-11-29'].Notes,'Synthetic private check-in');
        for(let i=1;i<8;i++)await p.locator(`[data-a="complete"][data-i="${i}"]`).evaluate(el=>el.click());
        assert.equal(await p.locator('#program-day').innerText(),'Day 09 / 26');
        await nav(p,'shop');assert.match(await p.locator('#app').innerText(),/Days 9–15/);
        await nav(p,'plan');await p.getByRole('button',{name:'Previous week',exact:true}).click();
        await p.locator('[data-a="day"][data-i="2"]').first().click();
        await p.locator('[data-a="complete"][data-i="2"]').click();
        assert.equal(await p.locator('#program-day').innerText(),'Day 03 / 26');
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('in-the-bank:v1')).completed['2026-12-06']),true);
        await p.locator('[data-a="complete"][data-i="2"]').click();
        assert.equal(await p.locator('#program-day').innerText(),'Day 09 / 26');
        await nav(p,'today');
        for(let i=8;i<26;i++)await p.locator(`[data-a="complete"][data-i="${i}"]`).evaluate(el=>el.click());
        assert.equal(await p.locator('#program-day').innerText(),'26 plan days complete');
        assert.match(await p.locator('#app').innerText(),/Your recipes are still here/);
        await p.getByRole('button',{name:'Review the plan',exact:true}).click();
        await p.locator('[data-a="complete"][data-i="25"]').click();
        assert.equal(await p.locator('#program-day').innerText(),'Day 26 / 26');
        await assertLayout(p);
        await p.screenshot({path:path.join(output,`${name}-completion-${url===app?'subpath':'root'}.png`),fullPage:true});
        await c.close();
      });
      await check(`${name}: artwork selection, individual mosaic tiles and undo preserve progress`, async () => {
        const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
        const p = await c.newPage();
        await p.clock.install({ time: new Date('2026-12-10T12:00:00-07:00') });
        await ready(p, app);
        await p.evaluate(()=>{let s=BankState.householdDefaults();for(let i=0;i<11;i++)s=BankEngine.togglePlanDay(s,i);localStorage.setItem('in-the-bank:v1',JSON.stringify(s))});
        await p.reload();
        await p.screenshot({ path: path.join(output, `${name}-design-today.png`), fullPage: true });
        await nav(p, 'progress');
        assert.equal(await p.locator('.mosaic-grid .bankday').count(), 26);
        for (const i of [0, 2, 5]) await p.locator(`.mosaic-grid [data-i="${i}"]`).click();
        assert.equal(await p.locator('#banked-tiles rect').count(), 3);
        const before = await p.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:private:v1')).bank);
        await p.locator('.artwork-library summary').click();
        const painting = await p.locator('[data-a="artwork"]').nth(1).getAttribute('data-id');
        await p.locator('[data-a="artwork"]').nth(1).click();
        assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:private:v1')).bank), before);
        await p.reload();await nav(p, 'progress');
        assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:ui:v1')).artwork), painting);
        assert.equal(await p.locator('#banked-tiles rect').count(), 3);
        await p.locator('.mosaic-grid [data-i="2"]').click();
        assert.equal(await p.locator('#banked-tiles rect').count(), 2);
        assert.equal(await p.locator('.mosaic-grid [data-i="0"]').getAttribute('aria-pressed'), 'true');
        assert.equal(await p.locator('.mosaic-grid [data-i="5"]').getAttribute('aria-pressed'), 'true');
        for (const i of [1, 2, 4, 6, 8, 9, 10]) await p.locator(`.mosaic-grid [data-i="${i}"]`).click();
        await p.clock.runFor(3000);
        await p.screenshot({ path: path.join(output, `${name}-design-bank.png`), fullPage: true });
        await p.clock.setSystemTime(new Date('2026-12-24T12:00:00-07:00'));
        await p.reload();
        assert.equal(await p.locator('#program-day').innerText(),'Day 12 / 26','Calendar changes must not unlock plan days');
        for(let i=11;i<26;i++)await p.locator(`[data-a="complete"][data-i="${i}"]`).evaluate(el=>el.click());
        await nav(p, 'progress');
        for (let i = 0; i < 26; i++) if (await p.locator(`.mosaic-grid [data-i="${i}"]`).getAttribute('aria-pressed') !== 'true') await p.locator(`.mosaic-grid [data-i="${i}"]`).click();
        assert.equal(await p.locator('#banked-tiles rect').count(), 26);
        await p.screenshot({ path: path.join(output, `${name}-design-bank-complete.png`), fullPage: true });
        await c.close();
      });
      await check(`${name}: Today prioritizes controls and rotates its quote at local midnight`, async () => {
        const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'America/Denver'}),p=await c.newPage();
        await p.clock.install({time:new Date('2026-11-29T23:59:50-07:00')});await p.clock.pauseAt(new Date('2026-11-29T23:59:59-07:00'));
        await ready(p,app);
        assert.equal(await p.getByRole('heading',{name:'A good day to eat well.',exact:true}).count(),0);
        assert.ok((await p.locator('.dinner-feature').boundingBox()).y<180,'Dinner should lead the page');
        const quote=p.locator('.daily-quote'),first=await quote.innerText();
        assert.equal(await quote.getAttribute('data-daily-quote'),'2026-11-29');
        assert.ok((await quote.boundingBox()).y>(await p.locator('.dashboard-grid').boundingBox()).y);
        await p.screenshot({path:path.join(output,name+'-focused-today.png'),fullPage:true});
        await nav(p,'plan');await nav(p,'today');assert.equal(await quote.innerText(),first);
        await p.clock.runFor(1100);assert.equal(await quote.getAttribute('data-daily-quote'),'2026-11-30');assert.notEqual(await quote.innerText(),first);
        const next=await quote.innerText();await p.reload();await p.locator('#nav button').first().waitFor();assert.equal(await quote.innerText(),next);
        await p.clock.setSystemTime(new Date('2026-12-03T12:00:00-07:00'));await nav(p,'plan');await nav(p,'today');
        for(const width of [320,390,768]){await p.setViewportSize({width,height:844});await assertLayout(p);assert.ok((await quote.innerText()).includes('James Clear'));}
        assert.equal(await p.evaluate(()=>localStorage.getItem('in-the-bank:v1')),null);assert.equal(await p.evaluate(()=>localStorage.getItem('in-the-bank:private:v1')),null);
        await c.close();
      });
      await check(`${name}: step selection highlights ingredients; only the separate checkbox completes it`,async()=>{
        const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),p=await c.newPage();
        await p.clock.install({time:new Date('2026-11-29T12:00:00-07:00')});await ready(p,app);await nav(p,'library');await p.locator('[data-a="recipe"][data-id="d0"]').click();
        const steps=p.locator('.step-select'),checks=p.locator('[data-change="cookstep"]');
        const ingredientOrder=await p.locator('.cooking-ingredients [data-cook-ref]').evaluateAll(rows=>rows.map(row=>row.dataset.cookRef));
        assert.equal(await p.locator('.step-check:visible').count(),0);
        await steps.nth(0).tap();assert.equal(await steps.nth(0).getAttribute('aria-pressed'),'true');assert.ok(!await checks.nth(0).isChecked());
        assert.deepEqual(await p.locator('.cooking-ingredients .is-current').evaluateAll(rows=>rows.map(row=>row.dataset.cookRef)),['ingredient:2','ingredient:3']);
        const selected=await p.locator('.cook-step.is-selected').evaluate(el=>getComputedStyle(el).backgroundColor);
        assert.equal(await p.locator('.cooking-ingredients .is-current').first().evaluate(el=>getComputedStyle(el).backgroundColor),selected);
        assert.equal(await p.locator('.cooking-ingredients .is-current').first().evaluate(el=>getComputedStyle(el).boxShadow),'none');
        await steps.nth(0).tap();assert.equal(await p.locator('.step-check:visible').count(),0);assert.equal(await p.locator('.cooking-ingredients .is-current').count(),0);assert.ok(!await checks.nth(0).isChecked());
        await steps.nth(0).focus();await steps.nth(0).press('Space');assert.ok(await checks.nth(0).isVisible());await checks.nth(0).press('Space');assert.ok(await checks.nth(0).isChecked());assert.equal(await steps.nth(0).getAttribute('aria-pressed'),'false');
        assert.ok(!await checks.nth(0).isVisible());assert.equal(await p.locator('.is-current').count(),0);assert.ok(await steps.nth(0).evaluate(el=>document.activeElement===el));
        assert.notEqual(await p.locator('.cook-step.done').first().evaluate(el=>getComputedStyle(el).backgroundColor),selected);
        assert.equal(await p.locator('.cook-step.done .step-text').first().evaluate(el=>getComputedStyle(el).textDecorationLine),'none');
        await steps.nth(0).tap();assert.ok(await checks.nth(0).isChecked());assert.equal(await p.locator('.is-current').count(),0);
        await checks.nth(0).uncheck();assert.equal(await steps.nth(0).getAttribute('aria-pressed'),'true');assert.equal(await p.locator('.cook-step.is-selected').count(),1);await checks.nth(0).check();
        await steps.nth(1).tap();assert.ok(await checks.nth(0).isChecked());assert.ok(!await checks.nth(1).isChecked());assert.equal(await p.locator('#cook-step-progress').innerText(),'1/3 done');
        assert.deepEqual(await p.locator('.cooking-ingredients .is-current').evaluateAll(rows=>rows.map(row=>row.dataset.cookRef)),['ingredient:0','ingredient:1','ingredient:4']);
        assert.deepEqual(await p.locator('.cooking-ingredients [data-cook-ref]').evaluateAll(rows=>rows.map(row=>row.dataset.cookRef)),ingredientOrder);
        const compact=await p.locator('.cooking-ingredient').first().evaluate(el=>({font:parseFloat(getComputedStyle(el).fontSize),quantity:parseFloat(getComputedStyle(el.querySelector('b')).fontSize),height:el.getBoundingClientRect().height}));
        assert.ok(compact.font<=14&&compact.quantity<=14&&compact.height>=44,JSON.stringify(compact));
        await p.screenshot({path:path.join(output,name+'-step-highlight.png')});
        await p.locator('[data-a="close"]').click();await p.locator('[data-a="recipe"][data-id="padthai"]').click();await p.locator('#variation').selectOption('Shrimp');await p.locator('.step-select').nth(1).tap();
        assert.deepEqual(await p.locator('.cooking-ingredients .is-current').evaluateAll(rows=>rows.map(row=>row.dataset.cookRef)),['ingredient:0']);assert.ok((await p.locator('.cooking-ingredients .is-current').innerText()).includes('shrimp'));
        await p.locator('.step-select').nth(2).tap();assert.ok(await p.locator('.cooking-ingredients .component-reference').evaluate(el=>el.classList.contains('is-current')));
        await p.locator('.cooking-ingredients [data-a="component"]').click();await p.locator('[data-a="cookback"]').click();assert.equal(await p.locator('.step-select').nth(2).getAttribute('aria-pressed'),'true');
        await p.setViewportSize({width:320,height:844});assert.ok(await p.locator('.ingredient-drawer').getAttribute('open')!==null);assert.equal(await p.locator('.ingredient-drawer .is-current').count(),5);await assertLayout(p);
        await p.locator('[data-a="close"]').click();await p.setViewportSize({width:390,height:844});await p.locator('[data-a="recipe"][data-id="frozen"]').click();await p.locator('.step-select').first().tap();assert.ok((await p.locator('#cook-step-context').innerText()).includes('No listed ingredients'));
        assert.equal(await p.evaluate(()=>localStorage.getItem('in-the-bank:v1')),null);assert.equal(await p.evaluate(()=>localStorage.getItem('in-the-bank:private:v1')),null);
        await c.close();
      });
      await check(`${name}: splitting directions preserves an earlier completed recipe checklist`,async()=>{
        const c=await browser.newContext({viewport:{width:390,height:844}});
        await c.addInitScript(()=>localStorage.setItem('in-the-bank:ui:v1',JSON.stringify({cooking:{'padthai||3':{steps:{0:true},ingredients:{0:true}}}})));
        const p=await c.newPage();await ready(p,app);await nav(p,'library');await p.locator('[data-a="recipe"][data-id="padthai"]').click();
        assert.equal(await p.locator('#cook-step-progress').innerText(),'4/4 done');assert.equal(await p.locator('.cook-step.done').count(),4);
        await p.locator('.step-select').first().click();assert.ok(await p.locator('[data-change="cookstep"]').first().isChecked());assert.equal(await p.locator('.cooking-ingredient input').count(),0);assert.equal(await p.locator('.is-current').count(),0);
        assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('in-the-bank:ui:v1')).cooking['padthai||3'].ingredients[0]));
        await c.close();
      });
      await check(`${name}: recipe metadata scrolls away; reading position, checklists and component return persist`, async () => {
        const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
        const p = await c.newPage();
        await p.clock.install({ time: new Date('2026-11-29T12:00:00-07:00') });
        await ready(p, app);await nav(p, 'library');
        await p.locator('[data-a="recipe"][data-id="padthai"]').click();
        await p.locator('.step-select').first().click();
        await p.locator('[data-change="cookstep"]').first().check();
        await p.locator('.step-select').nth(2).click();
        const reading = p.locator('.cook-reading');
        const readerPosition = await reading.evaluate(el => {
          const layout = el.querySelector('.cooking-layout');
          el.scrollTop += layout.getBoundingClientRect().top - el.getBoundingClientRect().top - 16;
          return el.scrollTop;
        });
        assert.ok(readerPosition > 200, 'Recipe metadata should scroll away');
        const workspace = await p.evaluate(() => {
          const reader = document.querySelector('.cook-reading').getBoundingClientRect();
          return {
            titleBottom: document.querySelector('.cooking-title').getBoundingClientRect().bottom,
            controlsBottom: document.getElementById('variation').getBoundingClientRect().bottom,
            readerTop: reader.top,
            readerHeight: reader.height,
            ingredientCapacity: parseFloat(getComputedStyle(document.querySelector('.cooking-ingredients')).maxHeight)
          };
        });
        assert.ok(workspace.titleBottom <= workspace.readerTop, 'Title must leave the reading viewport');
        assert.ok(workspace.controlsBottom <= workspace.readerTop, 'Variation controls must leave the reading viewport');
        assert.ok(workspace.ingredientCapacity >= workspace.readerHeight * .85, 'The compact rail can use the full reading height when needed');
        await p.locator('.cooking-ingredients [data-a="component"]').first().click();
        await p.locator('[data-a="cookback"]').click();
        assert.ok(await p.locator('[data-change="cookstep"]').first().isChecked());
        assert.equal(await p.locator('.step-select').nth(2).getAttribute('aria-pressed'),'true');
        assert.ok(Math.abs(await reading.evaluate(el => el.scrollTop) - readerPosition) <= 1, 'Returning from a component restores the recipe page');
        await p.locator('[data-a="close"]').click();
        assert.equal(await p.evaluate(() => localStorage.getItem('in-the-bank:v1')), null);
        assert.equal(await p.evaluate(() => localStorage.getItem('in-the-bank:private:v1')), null);
        await p.reload();await nav(p, 'library');await p.locator('[data-a="recipe"][data-id="padthai"]').click();
        assert.ok(await p.locator('[data-change="cookstep"]').first().isChecked());
        await p.locator('[data-a="cooklayout"]').click();
        assert.ok(await p.locator('.cooking-ingredients').isHidden());
        assert.ok(await p.locator('.ingredient-drawer').evaluate(el=>el.open));
        const drawerRows=await p.locator('.ingredient-drawer .cooking-ingredient').evaluateAll(els=>els.slice(0,2).map(el=>({x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y,w:el.getBoundingClientRect().width})));
        assert.ok(Math.abs(drawerRows[0].y-drawerRows[1].y)<1&&drawerRows[1].x>drawerRows[0].x);
        assert.equal(await p.locator('.ingredient-drawer .is-current').count(),5);
        assert.ok((await p.locator('.cooking-directions').boundingBox()).width>drawerRows[0].w*1.9);
        await p.locator('.ingredient-drawer summary').click();await p.locator('[data-a="close"]').click();await p.locator('[data-a="recipe"][data-id="padthai"]').click();
        assert.ok(await p.locator('#modal').evaluate(el=>el.classList.contains('use-drawer')));assert.ok(!await p.locator('.ingredient-drawer').evaluate(el=>el.open));
        await p.locator('.ingredient-drawer summary').click();
        await p.locator('[data-a="cooklayout"]').click();
        assert.ok(await p.locator('.cooking-ingredients').isVisible());
        await reading.evaluate(el => {
          const layout = el.querySelector('.cooking-layout');
          el.scrollTop += layout.getBoundingClientRect().top - el.getBoundingClientRect().top - 16;
        });
        await p.screenshot({ path: path.join(output, `${name}-design-cook.png`) });
        await p.setViewportSize({ width: 320, height: 844 });
        assert.ok(await p.locator('.cooking-ingredients').isHidden());
        assert.ok(await p.locator('.ingredient-drawer').evaluate(el=>el.open));
        assert.equal(await p.locator('.ingredient-drawer .is-current').count(),5);
        await assertLayout(p);
        await p.screenshot({ path: path.join(output, `${name}-design-drawer.png`) });
        await c.close();
      });
      await check(`${name}: failed shared save is visible; private save still succeeds`, async () => {
        const c = await browser.newContext();
        await c.addInitScript(() => {
          const original = Storage.prototype.setItem;
          Storage.prototype.setItem = function(k, v) { if (k === 'in-the-bank:v1') throw new DOMException('synthetic quota', 'QuotaExceededError'); return original.call(this, k, v); };
        });
        const p = await c.newPage();
        await p.clock.install({ time: new Date('2026-11-29T12:00:00-07:00') });
        await p.goto(app);
        await nav(p, 'plan');
        await p.locator('[data-a="complete"][data-i="0"]').click();
        assert.match(await p.locator('#app-status').innerText(), /Could not save household/);
        assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('in-the-bank:private:v1')).bank['2026-11-29']), true);
        await c.close();
      });
      await check(`${name}: corrupt household is preserved and worker registration failure is visible`, async () => {
        const c = await browser.newContext();
        await c.addInitScript(() => {
          localStorage.setItem('in-the-bank:v1', '{invalid synthetic');
          navigator.serviceWorker.register = () => Promise.reject(new Error('synthetic registration failure'));
        });
        const p = await c.newPage();
        await p.clock.install({ time: new Date('2026-11-29T12:00:00-07:00') });
        await p.goto(app);
        await nav(p, 'plan');
        await p.locator('[data-a="complete"][data-i="0"]').click();
        await p.locator('[data-dinner-handle][data-i="0"]').click();
        assert.equal(await p.locator('#modal').evaluate(el => el.open), false);
        assert.match(await p.locator('#toast').innerText(), /unreadable household data/);
        assert.match(await p.locator('#app-status').innerText(), /could not be loaded/);
        assert.match(await p.locator('#app-status').innerText(), /Offline support could not start/);
        assert.equal(await p.evaluate(() => localStorage.getItem('in-the-bank:v1')), '{invalid synthetic');
        await c.close();
      });
      await check(`${name}: failed worker precache is visible without an uncaught error`, async () => {
        const c = await browser.newContext();
        const p = await c.newPage();
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        breakPrecache = true;
        try {
          await p.goto(app);
          await p.waitForFunction(() => document.getElementById('app-status').textContent.includes('could not finish updating'));
          assert.deepEqual(errors, []);
        } finally { breakPrecache = false; await c.close(); }
      });
    } finally { await browser.close(); }
  }
  console.log('Browser validation complete. Synthetic-only screenshots are in test-results/.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());

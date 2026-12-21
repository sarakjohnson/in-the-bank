'use strict';
// Runs from the QA branch against an unmodified PR checkout in process.cwd().
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { createServer } = require(path.resolve('scripts/serve.cjs'));
const pr = Number(process.argv[2]);
const dir = 'test-results';
const name = dir + '/PR-' + pr;
const rev = fs.readFileSync(dir + '/revision.txt', 'utf8').trim().slice(0, 7);
const frames = [];
const highlights = [];
const viewport = { width: 390, height: 844 };
const server = createServer(path.resolve('dist'), (file, bytes) => {
  // Same isolated local fixture as tests/browser.cjs. No hosted requests.
  if (file === 'auth.js') return Buffer.from("const fixtureApp=document.createElement('script');fixtureApp.src='./app.js';document.body.append(fixtureApp);");
  return bytes;
});

async function record(browser) {
  const page = await browser.newPage({
    viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce', timezoneId: 'America/Denver'
  });
  page.setDefaultTimeout(8000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00-07:00') });
  await page.goto('http://127.0.0.1:' + server.address().port + '/in-the-bank/');
  const nav = tab => page.locator('#nav [data-v="' + tab + '"]');
  const day = () => page.locator('#program-day').innerText();
  const top = async () => page.evaluate(() => window.scrollTo({top:0, behavior:'instant'}));
  const center = async el => el.evaluate(node => node.scrollIntoView({block:'center', behavior:'instant'}));
  await nav('today').waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(() => document.fonts.ready);

  async function capture(label, highlight = false, point = null) {
    await page.waitForTimeout(350);
    if (highlight) highlights.push(frames.length);
    frames.push({label, point, image: await page.screenshot({animations:'disabled'})});
  }
  async function tap(el, label, highlight = false) {
    await el.waitFor();
    const box = await el.boundingBox();
    const point = {x: Math.round(box.x + box.width/2), y: Math.round(box.y + box.height/2)};
    assert.ok(await el.evaluate((node, p) => node.contains(document.elementFromPoint(p.x, p.y)), point), label);
    await capture(label, highlight, point);
    await page.touchscreen.tap(point.x, point.y);
    await page.waitForTimeout(450);
  }
  if (pr === 4) {
    assert.equal(await day(), 'Day 01 / 26');
    await capture('Start on Day 1', true);
    const finish = page.locator('[data-a="complete"][data-i="0"]');
    await center(finish);
    await tap(finish, 'Complete the household’s first day', true);
    assert.equal(await day(), 'Day 02 / 26');
    await top();
    await capture('Day 2 is now current', true);
    await tap(nav('progress'), 'Open the personal bank');
    assert.equal(await page.locator('#banked-tiles rect').count(), 1);
    await center(page.locator('.mosaic-grid [data-i="0"]'));
    await capture('Day 1 is marked on the mosaic');
  } else if (pr === 5) {
    await page.evaluate(() => {
      let s = BankState.householdDefaults();
      for (let i = 0; i < 7; i++) s = BankEngine.togglePlanDay(s, i);
      localStorage.setItem('in-the-bank:v1', JSON.stringify(s));
    });
    await page.reload();
    await nav('today').waitFor();
    assert.equal(await day(), 'Day 08 / 26');
    await nav('shop').tap();
    assert.match(await page.locator('#app').innerText(), /Days 1–8/);
    await capture('Week 1 shopping covers Days 1–8', true);
    await tap(nav('today'), 'Return to Day 8');
    const finish = page.locator('[data-a="complete"][data-i="7"]');
    await center(finish);
    await tap(finish, 'Complete the last day of Week 1', true);
    assert.equal(await day(), 'Day 09 / 26');
    await top();
    await tap(nav('shop'), 'Open the list for Day 9');
    assert.match(await page.locator('#app').innerText(), /Days 9–15/);
    await capture('Week 2 shopping covers Days 9–15', true);
  } else {
    assert.equal(pr, 6);
    await tap(nav('progress'), 'Open the personal bank');
    const first = page.locator('.mosaic-grid [data-i="0"]');
    await center(first);
    assert.equal(await first.getAttribute('aria-pressed'), 'false');
    await capture('No days banked yet', true);
    await tap(first, 'Save Day 1 to the personal mosaic');
    assert.equal(await first.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#banked-tiles rect').count(), 1);
    await center(first);
    await capture('One tile saved on this device', true);
    await page.reload();
    await nav('today').waitFor();
    assert.equal(await day(), 'Day 01 / 26');
    await top();
    await tap(nav('progress'), 'After reload, reopen the bank');
    await center(first);
    assert.equal(await first.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#banked-tiles rect').count(), 1);
    await capture('Day 1 is still banked after reload', true);
  }
}

async function render(browser) {
  const frameDir = fs.mkdtempSync(dir + '/frames-');
  const caption = await browser.newPage({viewport:{width:390,height:906}});
  await caption.setContent(`<style>
    body{margin:0;font:600 16px Arial,sans-serif;background:#153e38;color:#fff}
    header{height:62px;padding:10px 14px;box-sizing:border-box}
    small{display:block;font:600 10px Arial,sans-serif;color:#bce8dc;letter-spacing:1px;margin-bottom:6px}
    img{display:block}i{position:absolute;border-radius:50%;width:28px;height:28px;background:#f9a94077;
    border:3px solid #c35407;box-shadow:0 0 0 2px white;transform:translate(-50%,-50%)}
    </style><header><small>PR #${pr} · ${rev} · LOCAL TEST DATA</small><span></span></header><img><i></i>`);
  for (const [index, frame] of frames.entries()) {
    await caption.evaluate(async ({label, point, src}) => {
      document.querySelector('span').textContent = label;
      const img = document.querySelector('img');
      img.src = src;
      await img.decode();
      const marker = document.querySelector('i');
      marker.hidden = !point;
      if (point) Object.assign(marker.style,{left: point.x+'px', top: (point.y+62)+'px'});
    }, {label:frame.label,point:frame.point,src:'data:image/png;base64,'+frame.image.toString('base64')});
    await caption.screenshot({ path: frameDir + '/' + index + '.png' });
  }
  const run = args => execFileSync('ffmpeg', ['-v','error','-y',...args]);
  run(['-framerate','2/3','-i',frameDir+'/%d.png','-filter_complex',
    'split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
    '-loop','0','-final_delay','260',name+'.gif']);
  run(['-ignore_loop','1','-i',name+'.gif','-vf',
    'select=\'' + highlights.map(n => 'eq(n,'+n+')').join('+') + '\',tile=3x1:padding=8:color=white',
    '-frames:v','1','-q:v','3',name+'.jpg']);
  fs.writeFileSync(name+'.txt', [
    'PR #'+pr+' / '+rev+' / Chromium 390 × 844 / synthetic local data / /in-the-bank/',
    'The replay shows existing behavior. See node.log for the program logic.',
    pr === 6 ? 'See postgres.log for isolated PostgreSQL tests. The replay does not use hosted storage.' : '',
    ...frames.map((frame,i) => (i+1)+'. '+frame.label)
  ].filter(Boolean).join('\n')+'\n');
}

(async () => {
  const browser = await chromium.launch({channel:'chromium'});
  try {
    await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
    await record(browser);
    await render(browser);
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => {console.error(error); process.exitCode=1;});

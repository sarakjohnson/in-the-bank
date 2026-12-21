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
  const center = async el => el.evaluate(node => node.scrollIntoView({block:'center', behavior:'instant'}));
  await nav('today').waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(() => document.fonts.ready);

  async function capture(label, point = null) {
    await page.waitForTimeout(350);
    frames.push({label, point, image: await page.screenshot({animations:'disabled'})});
  }
  async function tap(el, label) {
    await el.waitFor();
    const box = await el.boundingBox();
    const point = {x: Math.round(box.x + box.width/2), y: Math.round(box.y + box.height/2)};
    assert.ok(await el.evaluate((node, p) => node.contains(document.elementFromPoint(p.x, p.y)), point), label);
    await capture(label, point);
    await page.touchscreen.tap(point.x, point.y);
    await page.waitForTimeout(450);
  }
  const fill = async selector => page.locator(selector).evaluate(el => getComputedStyle(el).backgroundColor);
  const pistachio = 'rgb(201, 220, 155)', apricot = 'rgb(249, 208, 174)';
  assert.equal(await fill('.dinner-feature'), pistachio);
  assert.equal(await fill('.brand-mark i:nth-child(2)'), pistachio);
  assert.equal(await fill('.prep-shortcut'), 'rgb(201, 224, 221)');
  assert.equal(await fill('.reflection-shortcut'), apricot);
  await capture('Pistachio on Today');
  await page.evaluate(() => scrollTo({top: 117, behavior: 'instant'}));
  await capture('Soft apricot for daily reflection');
  await page.screenshot({path: name+'-today.png'});
  await tap(page.locator('.reflection-shortcut'), 'Open the daily check-in');
  const mood = page.locator('[data-metric-choice="Mood"]');
  await mood.waitFor();
  assert.equal(await fill('#daily-reflection'), apricot);
  await capture('The private check-in matches');
  await tap(mood, 'Select Mood');
  assert.equal(await mood.getAttribute('aria-expanded'), 'true');
  assert.equal(await fill('[data-metric-choice="Mood"]'), 'rgb(252, 232, 215)');
  await capture('A lighter tint marks the selection');
  await nav('plan').tap();
  const handle = page.locator('[data-dinner-handle][data-i="1"]');
  await center(handle);
  const box = await handle.boundingBox();
  const x = box.x+box.width/2, y = box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-12,y-12,{steps:2});
  assert.equal(await fill('.dinner-drag-ghost'), pistachio);
  await page.screenshot({path: name+'-drag.png'});
  await page.keyboard.press('Escape');
  await page.mouse.up();
  console.log('PASS computed fills for dinner, brand, prep, reflection, check-in, Mood and drag preview');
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
    'scale=280:-1,tile=3x2:padding=6:color=white',
    '-frames:v','1','-q:v','3',name+'.jpg']);
  run(['-i',name+'-today.png','-i',name+'-drag.png','-filter_complex','hstack=inputs=2','-frames:v','1','-q:v','2',name+'-screens.jpg']);
  fs.writeFileSync(name+'.txt', [
    'PR #'+pr+' / '+rev+' / Chromium 390 × 844 / synthetic local data / /in-the-bank/',
    'Pistachio #C9DC9B, soft apricot #F9D0AE and selected Mood #FCE8D7',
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

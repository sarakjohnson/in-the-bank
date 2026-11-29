/* Render and check the SVG assets. Requires Node + Playwright + Chromium. */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.ITB_PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '..');
const assets = JSON.parse(fs.readFileSync(path.join(root, 'verification/assets.json')));
let activeBrowser;
(async () => {
  const browser = activeBrowser = await chromium.launch({headless: true});
  const context = await browser.newContext({deviceScaleFactor: 2});
  const page = await context.newPage();
  const results=[];
  for (const asset of assets) {
    await page.setViewportSize({width:asset.width,height:asset.height});
    await page.goto(pathToFileURL(path.join(root,asset.file)).href);
    await page.evaluate(() => document.fonts.ready);
    const checks = await page.evaluate(() => {
      const svg=document.documentElement;
      const width=svg.viewBox.baseVal.width, height=svg.viewBox.baseVal.height;
      const overflow=[...document.querySelectorAll('text')].flatMap(el=>{
        const b=el.getBBox();
        return b.x < -.5 || b.y < -.5 || b.x+b.width > width+.5 || b.y+b.height > height+.5
          ? [{text:el.textContent,x:b.x,y:b.y,width:b.width,height:b.height}] : [];
      });
      const days=[...document.querySelectorAll('[data-day]')];
      return {fontLoaded:document.fonts.check('500 16px "Plus Jakarta Sans"'),textCount:document.querySelectorAll('text').length,overflow,mosaicTiles:days.length,bankedTiles:days.filter(d=>d.dataset.banked==='true').length};
    });
    await page.screenshot({path:path.join(root,asset.file.replace(/svg$/,'png')),animations:'disabled'});
    results.push({file:asset.file,...checks,pngWidth:asset.width*2,pngHeight:asset.height*2});
  }
  const selections = [0,1,8,10,12,13];
  const thumbs=selections.map(n=>assets[n]);
  await page.setViewportSize({width:1240,height:1970});
  fs.writeFileSync(path.join(root,'verification/overview.html'), `<html><style>@font-face{font-family:Jakarta;src:url('${pathToFileURL(path.join(root,'fonts/PlusJakartaSans-Variable.ttf')).href}')}*{box-sizing:border-box}body{margin:0;padding:40px;background:#EEDBD1;color:#131313;font-family:Jakarta,system-ui,sans-serif}h1{font-size:40px;font-weight:500;letter-spacing:-1.5px;margin:0 0 12px}p{font-size:15px;margin:0 0 28px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:28px 24px}figure{margin:0}img{display:block;width:100%;border-radius:30px}figcaption{margin:12px 0 0;font-size:13px;line-height:1.4;font-weight:500}</style><body><h1>in the bank.</h1><p>Mobile design concepts · exact proposed palette · synthetic data · November 29, 2026</p><div class=grid>${thumbs.map(a=>`<figure><img src="${pathToFileURL(path.join(root,a.file)).href}"><figcaption>${a.title}</figcaption></figure>`).join('')}</div></body></html>`);
  await page.goto(pathToFileURL(path.join(root,'verification/overview.html')).href);
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
  const overviewHeight=await page.evaluate(()=>document.body.scrollHeight);
  await page.setViewportSize({width:1240,height:overviewHeight});
  await page.screenshot({path:path.join(root,'overview.png'),animations:'disabled'});
  fs.unlinkSync(path.join(root,'verification/overview.html'));
  fs.writeFileSync(path.join(root,'verification/render-report.json'),JSON.stringify({renderer:'Playwright Chromium',scale:2,assets:results},null,2)+'\n');
  await browser.close();
  const failures=results.filter(r=>!r.fontLoaded||r.overflow.length);
  console.log(JSON.stringify({rendered:results.length,fontLoaded:results.every(r=>r.fontLoaded),failures},null,2));
  if(failures.length)process.exitCode=1;
})().catch(async e=>{console.error(e);if(activeBrowser)await activeBrowser.close();process.exitCode=1;});

'use strict';
// Recheck the requested two-color criterion against actual local JPEG pixels.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const works = require('../artworks.js');
(async () => {
  const root = path.resolve(__dirname, '..');
  const tokens = JSON.parse(await fs.readFile(path.join(root, 'design/tokens/design-tokens.json'))).color;
  const images = [];
  for (const art of works) images.push({ id: art.id, title: art.title, src: 'data:image/jpeg;base64,' + (await fs.readFile(path.join(root, art.image))).toString('base64') });
  const browser = await chromium.launch({ channel: 'chromium' });
  try {
    const page = await browser.newPage();
    const results = await page.evaluate(async ({ images, tokens }) => {
      function lab(rgb) {
        const [r, g, b] = rgb.map(v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; });
        const xyz = [(r * .4124 + g * .3576 + b * .1805) / .95047, r * .2126 + g * .7152 + b * .0722, (r * .0193 + g * .1192 + b * .9505) / 1.08883].map(v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
        return [116 * xyz[1] - 16, 500 * (xyz[0] - xyz[1]), 200 * (xyz[1] - xyz[2])];
      }
      const names = ['warm-blush', 'soft-olive', 'periwinkle', 'sea-glass', 'butter-yellow', 'dusty-coral', 'cornflower'];
      const palette = names.map(name => ({ name, lab: lab(tokens[name].match(/\w\w/g).map(v => parseInt(v, 16))) }));
      const results = [];
      for (const item of images) {
        const img = new Image(); img.src = item.src; await img.decode();
        const canvas = document.createElement('canvas');
        const scale = 150 / Math.max(img.naturalWidth, img.naturalHeight);
        canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
        const context = canvas.getContext('2d'); context.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data, counts = palette.map(() => 0);
        for (let i = 0; i < pixels.length; i += 4) {
          const color = lab([pixels[i], pixels[i + 1], pixels[i + 2]]);
          const distances = palette.map(p => Math.hypot(...p.lab.map((v, j) => v - color[j])));
          const nearest = Math.min(...distances);
          if (nearest <= 18) counts[distances.indexOf(nearest)]++;
        }
        const matches = palette.map((p, i) => ({ token: p.name, coverage: Math.round(counts[i] / (canvas.width * canvas.height) * 1000) / 10 })).filter(p => p.coverage >= 1);
        results.push({ id: item.id, title: item.title, matches });
      }
      return results;
    }, { images, tokens });
    for (const art of results) { assert.ok(art.matches.length >= 2, `${art.title} needs at least two palette colors`); console.log(`PASS ${art.title}: ${art.matches.map(m => m.token + ' ' + m.coverage + '%').join(', ')}`); }
    await fs.mkdir(path.join(root, 'test-results'), { recursive: true });
    await fs.writeFile(path.join(root, 'test-results/artwork-colors.json'), JSON.stringify(results, null, 2) + '\n');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

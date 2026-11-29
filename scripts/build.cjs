'use strict';
const fs = require('node:fs');
const path = require('node:path');
const PUBLIC_FILES = ['index.html', 'style.css', 'data.js', 'engine.js', 'app.js', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
function build(output = path.resolve(__dirname, '../dist')) {
  const root = path.resolve(__dirname, '..');
  fs.mkdirSync(output, { recursive: true });
  // Fail on unexpected files rather than risk deploying leftovers from another build.
  for (const file of fs.readdirSync(output)) {
    if (![...PUBLIC_FILES, '.nojekyll'].includes(file)) throw Error(`Unexpected build file: ${file}`);
  }
  for (const file of PUBLIC_FILES) fs.copyFileSync(path.join(root, file), path.join(output, file));
  fs.writeFileSync(path.join(output, '.nojekyll'), '');
  return output;
}
if (require.main === module) console.log(`Public shell built in ${build()}`);
module.exports = { build, PUBLIC_FILES };

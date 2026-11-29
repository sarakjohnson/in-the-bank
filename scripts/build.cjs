'use strict';
const fs = require('node:fs');
const path = require('node:path');
const artworks = require('../artworks.js');
const PUBLIC_FILES = ['index.html', 'style.css', 'data.js', 'engine.js', 'app.js', 'artworks.js', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'design/app-icon.svg', 'design/tokens/design-tokens.css', 'design/fonts/PlusJakartaSans-Variable.ttf', 'design/fonts/OFL.txt', ...artworks.map(a => a.image)];
function build(output = path.resolve(__dirname, '../dist')) {
  const root = path.resolve(__dirname, '..');
  fs.mkdirSync(output, { recursive: true });
  function inspect(dir, prefix = '') {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = prefix + entry.name;
      if (entry.isSymbolicLink()) throw Error(`Unexpected build symlink: ${file}`);
      if (entry.isDirectory()) {
        if (!PUBLIC_FILES.some(p => p.startsWith(file + '/'))) throw Error(`Unexpected build file: ${file}`);
        inspect(path.join(dir, entry.name), file + '/');
      } else if (![...PUBLIC_FILES, '.nojekyll'].includes(file)) throw Error(`Unexpected build file: ${file}`);
    }
  }
  inspect(output);
  for (const file of PUBLIC_FILES) {
    fs.mkdirSync(path.dirname(path.join(output, file)), { recursive: true });
    fs.copyFileSync(path.join(root, file), path.join(output, file));
  }
  fs.writeFileSync(path.join(output, '.nojekyll'), '');
  return output;
}
if (require.main === module) console.log(`Public shell built in ${build()}`);
module.exports = { build, PUBLIC_FILES };

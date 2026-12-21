'use strict';
const fs = require('node:fs');
const path = require('node:path');
const artworks = require('../artworks.js');
const {readConfig,localEnvironment}=require('./config.cjs');
const GENERATED=['config.js','vendor/supabase.js','vendor/SUPABASE_LICENSE.txt'];
const PUBLIC_FILES = ['plan-drag.js','pwa.js','auth.js','state.js','sync.js','programs.js','program-storage.js','program-client.js','program-app.js','checkin.js','effects.js','quotes.js','recipe-content.js',...GENERATED,'index.html', 'style.css', 'data.js', 'engine.js', 'app.js', 'artworks.js', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'design/app-icon.svg', 'design/tokens/design-tokens.css', 'design/fonts/PlusJakartaSans-Variable.ttf', 'design/fonts/OFL.txt', ...artworks.map(a => a.image)];
function build(output = path.resolve(__dirname, '../dist'), options={}) {
  const config=options.config===undefined?readConfig(localEnvironment()):options.config;
  if(options.production&&!config)throw Error('Production build requires Supabase sign-in configuration.');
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
  for (const file of PUBLIC_FILES.filter(file=>!GENERATED.includes(file))) {
    fs.mkdirSync(path.dirname(path.join(output, file)), { recursive: true });
    fs.copyFileSync(path.join(root, file), path.join(output, file));
  }
  fs.mkdirSync(path.join(output,'vendor'),{recursive:true});
  require('esbuild').buildSync({entryPoints:[path.join(root,'scripts/supabase-entry.mjs')],bundle:true,format:'iife',globalName:'Supabase',platform:'browser',target:['safari17','chrome120'],minify:true,legalComments:'inline',outfile:path.join(output,'vendor/supabase.js')});
  fs.copyFileSync(path.join(root,'node_modules/@supabase/supabase-js/LICENSE'),path.join(output,'vendor/SUPABASE_LICENSE.txt'));
  fs.writeFileSync(path.join(output,'config.js'),'globalThis.BANK_CONFIG = '+JSON.stringify(config)+';\n');
  fs.writeFileSync(path.join(output, '.nojekyll'), '');
  return output;
}
if (require.main === module) console.log(`Public shell built in ${build(undefined,{production:process.argv.includes('--production')})}`);
module.exports = { build, PUBLIC_FILES };

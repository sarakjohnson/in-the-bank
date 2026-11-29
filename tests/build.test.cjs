const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build, PUBLIC_FILES } = require('../scripts/build.cjs');
test('Pages artifact contains exactly the public allowlist and valid manifest icons', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bank-build-'));
  try {
    build(dir);
    assert.deepEqual(fs.readdirSync(dir).sort(), [...PUBLIC_FILES, '.nojekyll'].sort());
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.webmanifest')));
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    assert.equal(manifest.display, 'standalone');
    for (const icon of manifest.icons) {
      const bytes = fs.readFileSync(path.join(dir, icon.src));
      assert.equal(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, icon.sizes);
    }
    fs.writeFileSync(path.join(dir, 'private.json'), 'synthetic');
    assert.throws(() => build(dir), /Unexpected build file/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

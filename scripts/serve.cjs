'use strict';
// Preview only the public build; tests also mount it under a Pages project path.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { PUBLIC_FILES } = require('./build.cjs');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
function createServer(root = path.resolve(__dirname, '../dist'), transform = (_file, bytes) => bytes) {
  return http.createServer((request, response) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); } catch { response.writeHead(400).end(); return; }
    const file = pathname.replace(/^\/(?:in-the-bank\/)?/, '') || 'index.html';
    if (!PUBLIC_FILES.includes(file) || !['GET', 'HEAD'].includes(request.method)) { response.writeHead(404).end(); return; }
    try {
      const bytes = transform(file, fs.readFileSync(path.join(root, file)));
      response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch { response.writeHead(500).end(); }
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT || 8080);
  createServer().listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}/in-the-bank/`));
}
module.exports = { createServer };

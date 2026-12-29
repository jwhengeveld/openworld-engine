// Kleine statische server: node tools/serve.mjs [poort]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game'),
  M = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.css': 'text/css; charset=utf-8',
    '.woff2': 'font/woff2',
    '.bin': 'application/octet-stream',
  };
http
  .createServer((q, r) => {
    let u = path.normalize(decodeURIComponent(q.url.split('?')[0]));
    if (u === path.sep) u = '/index.html';
    // het aanbod staat in de hoofdmap: zo is een wijziging te proberen met ?aanbod=aanbod.json (docs/AANBOD.md)
    const f = u === path.sep + 'aanbod.json' ? path.join(ROOT, '../aanbod.json') : path.join(ROOT, u);
    if (!f.startsWith(path.normalize(ROOT)) && u !== path.sep + 'aanbod.json') {
      r.writeHead(403);
      return r.end();
    }
    fs.readFile(f, (e, b) => {
      r.writeHead(e ? 404 : 200, { 'content-type': M[path.extname(f)] || 'text/plain', 'cache-control': 'no-cache' });
      r.end(b);
    });
  })
  .listen(+process.argv[2] || 8080, () => console.log('http://localhost:' + (process.argv[2] || 8080)));

// Speel een pakket uit een map op deze computer: node tools/compileer.mjs proef <pakketmap> [--poort 8090] [--spel <adres van het spel>]
// Geeft het spel en het pakket elk een eigen poort, zoals straks op GitHub Pages. De lijst wordt bij elke vraag opnieuw uitgerekend, dus na een
// wijziging hoef je het pakket in het spel alleen opnieuw op te halen.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { alsJson, leesPakket } from './inpakken.mjs';

const TYPE = {
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
};

/** serveert een pakketmap met de koppen die GitHub Pages ook geeft */
export const pakketServer = map =>
  createServer(async (q, r) => {
    const koppen = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
    try {
      let pad = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      if (pad.endsWith('/')) pad += 'index.html';
      const f = resolve(map, '.' + pad);
      if (f !== map && !f.startsWith(map + sep)) throw 0;
      const inhoud = pad.endsWith('/pack.json') ? alsJson(leesPakket(resolve(f, '..'))) : await readFile(f);
      r.writeHead(200, { ...koppen, 'content-type': TYPE[extname(f)] || 'application/octet-stream' });
      r.end(inhoud);
    } catch (e) {
      if (e instanceof SyntaxError) console.error(`pack.json: ${e.message}`);
      r.writeHead(404, koppen);
      r.end();
    }
  });

export async function proef({ map, poort = 8090, spel = '', wortel }) {
  if (!map || !existsSync(join(map, 'pack.json')))
    throw new Error('geef een pakketmap op: node tools/compileer.mjs proef <map>');
  const S = pakketServer(resolve(map));
  await new Promise((goed, fout) => S.once('error', fout).listen(poort, '127.0.0.1', goed));
  if (!spel) {
    spawn(process.execPath, [join(wortel, 'tools/serve.mjs'), String(poort + 1)], {
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    spel = `http://localhost:${poort + 1}/`;
  }
  console.log(
    `Pakket: http://localhost:${poort}/pack.json\nSpeel:  ${spel}?pakket=${encodeURIComponent(`http://localhost:${poort}/`)}\nStop met Ctrl+C.`
  );
}

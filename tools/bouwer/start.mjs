#!/usr/bin/env node
// Start het bouwprogramma met scherm: node tools/bouwer/start.mjs [--uit <map>] [--tijdelijk <map>] [--niet-openen]. Uitleg: docs/BOUWEN.md
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { maakServer } from './server.mjs';
import { TIJDELIJK, UITVOER } from './samenstellen.mjs';

const { values: v } = parseArgs({
  options: { uit: { type: 'string' }, tijdelijk: { type: 'string' }, 'niet-openen': { type: 'boolean' } },
});
const s = await maakServer({ uit: resolve(v.uit || UITVOER), tijdelijk: resolve(v.tijdelijk || TIJDELIJK) });
console.log(
  `Het bouwprogramma staat klaar op ${s.adres}\nDit adres werkt één keer. Sluit het venster of druk op Ctrl-C om te stoppen.`
);
if (!v['niet-openen']) {
  const [o, a] =
    process.platform === 'darwin'
      ? ['open', [s.adres]]
      : process.platform === 'win32'
        ? ['rundll32', ['url.dll,FileProtocolHandler', s.adres]]
        : ['xdg-open', [s.adres]];
  spawn(o, a, { stdio: 'ignore', detached: true })
    .on('error', () => console.log('Open het adres hierboven zelf in een browser.'))
    .unref();
}
for (const k of ['SIGINT', 'SIGTERM']) process.once(k, s.stop);
await s.klaar;
console.log('Gestopt.');
process.exit(0);

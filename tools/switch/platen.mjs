#!/usr/bin/env node
// Platen voor de Switch vooraf op maat maken. Het spel vraagt daar kleinere platen dan er in game/tex staan; de Switch zou ze bij elke start eerst groot
// moeten uitpakken en dan zelf verkleinen. Hier gebeurt dat één keer, op de computer van de maker. Beeld en maat blijven precies wat het spel al gebruikte.
// node tools/switch/platen.mjs             maakt switch/platen/ opnieuw uit tools/switch/platen.json (nodig: cwebp en ffmpeg)
// node tools/switch/platen.mjs --toets     kijkt of bij elke regel een plaat staat die nog bij het origineel hoort
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WORTEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  TABEL = path.join(WORTEL, 'tools/switch/platen.json'),
  DOEL = path.join(WORTEL, 'switch/platen'),
  hash = p => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16);

/** { 'tex/naam.webp': { maat: [b, h], bron: hash van het origineel } } */
export const platenTabel = () => JSON.parse(readFileSync(TABEL, 'utf8'));
/** de platen die klaarstaan en nog bij het origineel horen: [pad in het spel, bestand]; een verouderde plaat is een fout */
export function klarePlaten() {
  return Object.entries(platenTabel()).map(([naam, q]) => {
    const p = path.join(DOEL, naam);
    if (!existsSync(p)) throw new Error(`${naam} ontbreekt in switch/platen: draai tools/switch/platen.mjs`);
    if (hash(path.join(WORTEL, 'game', naam)) !== q.bron) throw new Error(`${naam} is veranderd: draai tools/switch/platen.mjs`);
    return [naam, p];
  });
}
function maak() {
  const T = platenTabel();
  rmSync(DOEL, { recursive: true, force: true });
  let oud = 0,
    nieuw = 0;
  for (const [naam, q] of Object.entries(T)) {
    const van = path.join(WORTEL, 'game', naam),
      naar = path.join(DOEL, naam),
      [b, h] = q.maat;
    mkdirSync(path.dirname(naar), { recursive: true });
    // normalen en maskers zijn getallen, geen foto: die krijgen een hogere kwaliteit
    const k = /_[nm]\.|logos|naam/.test(naam) ? 94 : 88;
    if (naam.endsWith('.webp')) execFileSync('cwebp', ['-quiet', '-exact', '-q', k, '-alpha_q', 100, '-m', 6, '-resize', b, h, van, '-o', naar].map(String));
    else execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', van, '-vf', `scale=${b}:${h}:flags=area`, '-q:v', '3', naar]);
    q.bron = hash(van);
    oud += readFileSync(van).length;
    nieuw += readFileSync(naar).length;
  }
  writeFileSync(TABEL, '{\n' + Object.entries(T).map(([n, q]) => `  ${JSON.stringify(n)}: ${JSON.stringify(q)}`).join(',\n') + '\n}\n');
  console.log(`${Object.keys(T).length} platen, ${(oud / 1e6).toFixed(1)} MB werd ${(nieuw / 1e6).toFixed(1)} MB`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--toets')) console.log(`${klarePlaten().length} platen kloppen`);
  else maak();
}

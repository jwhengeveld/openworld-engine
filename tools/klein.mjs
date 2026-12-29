// Kleine varianten van de grondafbeeldingen voor telefoons en tablets: node tools/klein.mjs
// Een telefoon gebruikt de grond op 512 punten; zonder deze map haalt hij eerst de volle 1024 op en verkleint zelf.
// Vraagt ffmpeg op het zoekpad. Draai dit opnieuw als een afbeelding in game/tex/ van de lijst LAY verandert.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const GAME = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game'),
  bron = fs.readFileSync(path.join(GAME, 'engine/wereld/grond.js'), 'utf8'),
  lijst = bron.match(/export const LAY = \[([^\]]*)\]/)?.[1].match(/'([a-z0-9_]+)'/g);
if (!lijst) throw Error('de lijst LAY staat niet meer in engine/wereld/grond.js');
const uit = path.join(GAME, 'tex/klein');
fs.mkdirSync(uit, { recursive: true });
let groot = 0,
  klein = 0;
for (const q of lijst) {
  for (const n of [q.slice(1, -1), q.slice(1, -1) + '_n']) {
    const van = path.join(GAME, 'tex', n + '.jpg'),
      naar = path.join(uit, n + '.jpg');
    if (!fs.existsSync(van)) throw Error('ontbreekt: ' + van);
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      van,
      '-vf',
      'scale=512:512:flags=lanczos',
      '-q:v',
      '3',
      '-pix_fmt',
      'yuvj444p',
      naar,
    ]);
    groot += fs.statSync(van).size;
    klein += fs.statSync(naar).size;
  }
}
console.log(
  `${lijst.length * 2} afbeeldingen: ${(groot / 1048576).toFixed(1)} MB wordt ${(klein / 1048576).toFixed(1)} MB voor telefoons`
);

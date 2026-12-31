// Bundelt een ingepakte stad (pakken.mjs) tot een paar grote bestanden met een inhoudsopgave, klaar om als bijlagen bij een release te zetten.
//   node tools/switch/opname/bergen.mjs <ingepakt> --uit <map> --stad ijsselstein [--versie 1.3.2]
// Een SD-kaart leest tien grote bestanden veel sneller dan duizend kleine, en bij een release passen er maar duizend.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Schrijf } from './schrijf.mjs';

const A = process.argv.slice(2),
  optie = (n, d) => (A.includes(n) ? A[A.indexOf(n) + 1] : d),
  van = A[0],
  uit = optie('--uit'),
  id = optie('--stad');
if (!van || !uit || !id) throw new Error('bergen.mjs <ingepakt> --uit <map> --stad <id> [--versie x.y.z]');
const S = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../game/steden', id, 'stad.json'), 'utf8')),
  versie = optie('--versie', S.versie),
  GROOT = 24e6;
if (!/^\d+(\.\d+){1,3}$/.test(versie || '')) throw new Error('geen goede versie: ' + versie);

const namen = fs
  .readdirSync(van, { recursive: true })
  .map(String)
  .filter(n => n.endsWith('.bin') && !path.basename(n).startsWith('._'))
  .sort((a, b) => (a < b ? -1 : 1));
if (!namen.includes('basis.bin') || !namen.includes('leven.bin')) throw new Error('basis.bin of leven.bin ontbreekt: eerst pakken.mjs met --los');
fs.rmSync(uit, { recursive: true, force: true });
fs.mkdirSync(uit, { recursive: true });

const bestanden = [],
  zet = (naam, delen) => {
    const b = Buffer.concat(delen);
    fs.writeFileSync(path.join(uit, naam), b);
    bestanden.push({ pad: naam, grootte: b.length, hash: createHash('sha256').update(b).digest('hex') });
  };
const w = new Schrijf();
w.u32(namen.length);
let deel = 0,
  stapel = [],
  vol = 0;
for (const n of namen) {
  const b = fs.readFileSync(path.join(van, n));
  if (vol && vol + b.length > GROOT) {
    zet(`d${deel++}.bin`, stapel);
    stapel = [];
    vol = 0;
  }
  w.tekst(n.split(path.sep).join('/'));
  w.u32(deel, vol);
  stapel.push(b);
  vol += b.length;
}
zet(`d${deel}.bin`, stapel);
const kaal = w.klaar(),
  kop = Buffer.alloc(8);
kop.write('OWL1');
kop.writeUInt32LE(kaal.length, 4);
zet('inhoud.bin', [kop, zlib.deflateSync(kaal, { level: 9 })]);
const samen = bestanden.reduce((s, b) => s + b.grootte, 0);
fs.writeFileSync(
  path.join(uit, 'pack.json'),
  JSON.stringify({ formaat: 1, soort: 'stad', id, naam: S.naam || id, regio: S.regio || '', versie, bestanden }, null, 1) + '\n'
);
console.log(`${id} ${versie}: ${namen.length} stukken in ${bestanden.length} bestanden, ${(samen / 1e6).toFixed(1)} MB`);

// Bundelt een ingepakte stad (pakken.mjs) tot een paar grote bestanden met een inhoudsopgave, klaar om als bijlagen bij een release te zetten.
//   node tools/switch/opname/bergen.mjs <ingepakt> --uit <map> --stad ijsselstein [--versie 1.3.2] [--pakket <pakketmap>] [--vorige <gebundelde map>]
// Met --pakket komt de versie in switch/lijst.json van dat pakket; de bestanden zelf horen bij de release switch-<versie> van die repository.
// Een SD-kaart leest tien grote bestanden veel sneller dan duizend kleine, en bij een release passen er maar duizend.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Schrijf } from './schrijf.mjs';
import { leesStadUitMap } from '../../pakket/stadlezen.mjs';

const A = process.argv.slice(2),
  optie = (n, d) => (A.includes(n) ? A[A.indexOf(n) + 1] : d),
  van = A[0],
  uit = optie('--uit'),
  id = optie('--stad');
if (!van || !uit || !id) throw new Error('bergen.mjs <ingepakt> --uit <map> --stad <id> [--versie x.y.z]');
const GAME = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../game'),
  S = leesStadUitMap(path.join(GAME, 'steden', id)),
  versie = optie('--versie', S.versie),
  GROOT = 24e6;
if (!/^\d+(\.\d+){1,3}$/.test(versie || '')) throw new Error('geen goede versie: ' + versie);

const namen = fs
  .readdirSync(van, { recursive: true })
  .map(String)
  .filter(n => n.endsWith('.bin') && !path.basename(n).startsWith('._'))
  .sort((a, b) => (a < b ? -1 : 1));
// De kaart en de spellen veranderen vaker dan de stad, en staan daarom apart. Met --vorige blijft verder alles liggen waar het lag en komt wat
// nieuw is erachter: wie de stad al heeft haalt dan alleen op wat anders is.
const LOS = n => n === 'spel.bin' || n.startsWith('rij'),
  vorige = optie('--vorige'),
  plaats = new Map();
if (vorige) {
  const b = zlib.inflateSync(fs.readFileSync(path.join(vorige, 'inhoud.bin')).subarray(8));
  let o = 4;
  for (let k = b.readUInt32LE(0); k--; ) {
    const n = b.readUInt32LE(o),
      naam = b.toString('utf8', o + 4, o + 4 + n);
    o += 4 + ((n + 4) & ~3); // met een nul erachter, op een veelvoud van vier
    plaats.set(naam, b.readUInt32LE(o));
    o += 8;
  }
}
const deelVan = n => (LOS(n) ? 1e6 : (plaats.get(n) ?? (vorige ? 1e5 : 0)));
namen.sort((a, b) => deelVan(a) - deelVan(b)); // bij gelijke stand blijft de volgorde op naam
if (!namen.includes('basis.bin') || !namen.includes('leven.bin')) throw new Error('basis.bin of leven.bin ontbreekt: eerst pakken.mjs met --los');
fs.rmSync(uit, { recursive: true, force: true });
fs.mkdirSync(uit, { recursive: true });

const bestanden = [],
  zet = (naam, delen) => {
    const b = Buffer.concat(delen);
    fs.writeFileSync(path.join(uit, naam), b);
    bestanden.push({ pad: naam, grootte: b.length, hash: createHash('sha256').update(b).digest('hex') });
  };
const opgave = [];
let deel = 0,
  stapel = [],
  vol = 0,
  eerder = 0;
for (const n of namen) {
  const b = fs.readFileSync(path.join(van, n));
  // een nieuw deel als het vol is, en waar het de vorige keer ook begon
  if (vol && (plaats.has(n) && !LOS(n) ? deelVan(n) !== eerder : vol + b.length > GROOT || deelVan(n) !== eerder)) {
    zet(`d${deel++}.bin`, stapel);
    stapel = [];
    vol = 0;
  }
  eerder = deelVan(n);
  opgave.push([n.split(path.sep).join('/'), deel, vol]);
  stapel.push(b);
  vol += b.length;
}
zet(`d${deel}.bin`, stapel);
// de Switch zoekt hierin door steeds te halveren: de opgave staat dus op naam, ook al liggen de stukken anders
const w = new Schrijf();
w.u32(opgave.length);
for (const [naam, d, plek] of opgave.sort((a, b) => (a[0] < b[0] ? -1 : 1))) w.tekst(naam).u32(d, plek);
const kaal = w.klaar(),
  kop = Buffer.alloc(8);
kop.write('OWL1');
kop.writeUInt32LE(kaal.length, 4);
zet('inhoud.bin', [kop, zlib.deflateSync(kaal, { level: 9 })]);
// de vermeldingen van de makers reizen mee
const pakket = optie('--pakket');
const rechten = [path.join(GAME, 'licenties.txt'), ...(pakket ? [path.join(pakket, 'licenties.txt'), path.join(pakket, 'NOTICE')] : [])].filter(f => fs.existsSync(f));
zet('licenties.txt', rechten.map(f => fs.readFileSync(f)));
const samen = bestanden.reduce((s, b) => s + b.grootte, 0);
fs.writeFileSync(
  path.join(uit, 'pack.json'),
  JSON.stringify({ formaat: 1, soort: 'stad', id, naam: S.naam || id, regio: S.regio || '', versie, bestanden }, null, 1) + '\n'
);
if (pakket) {
  const f = path.join(pakket, 'switch/lijst.json'),
    l = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (l.id !== id) throw new Error(`${f} is van ${l.id}`);
  fs.writeFileSync(f, JSON.stringify({ ...l, eigen: { versie, grootte: samen } }, null, 2) + '\n');
}
console.log(`${id} ${versie}: ${namen.length} stukken in ${bestanden.length} bestanden, ${(samen / 1e6).toFixed(1)} MB`);

// Vult de lijst met bestanden en controlegetallen in pack.json (formaat 2). Alles wat de maker zelf schreef blijft staan.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { groepVan } from '../../game/engine/kern/bron/nakijken.js';

export const SCHEMA =
  'https://raw.githubusercontent.com/jwhengeveld/openworld-engine/main/docs/schema/pack-2.schema.json';
/** wat bij de repository hoort en niet bij het pakket (switch/ is de kaart voor de Switch, die heeft een eigen lijstje) */
const REPO =
    /^(switch\/(lijst\.json|world\.bin)|pack\.json|index\.html|knop\.svg|package(-lock)?\.json|specificatie\.json|pijplijn\.json|licenties\.txt|LICENSE.*|NOTICE.*|[A-Z][A-Z_-]*\.md)$/,
  NIET = new Set(['node_modules', '__pycache__', 'werk']);

/** alle bestanden onder een map, met schuine strepen; zonder verborgen bestanden, koppelingen en werkmappen */
export const onder = (map, voor = '') =>
  readdirSync(map, { withFileTypes: true })
    .filter(d => !d.name.startsWith('.') && !NIET.has(d.name) && !d.isSymbolicLink())
    .flatMap(d => (d.isDirectory() ? onder(join(map, d.name), voor + d.name + '/') : [voor + d.name]))
    .sort();
/** de bestanden die in de lijst van een pakket horen */
export const inPakket = map => onder(map).filter(p => !REPO.test(p));

const VOLGORDE =
  '$schema formaat soort id naam regio beschrijving beschrijvingen versie engineMin engineMax maker contact repository licentie bronvermelding talen leeftijd afhankelijk stad code spellen beelden teksten delen extra'.split(
    ' '
  );
/** de velden in een vaste volgorde, de lijst achteraan; onbekende velden blijven staan */
export function opVolgorde(p) {
  const { aantalBestanden, totaalBytes, bestanden, ...rest } = p,
    uit = {};
  for (const k of VOLGORDE) if (rest[k] !== undefined) uit[k] = rest[k];
  return { ...uit, ...rest, ...(bestanden && { aantalBestanden, totaalBytes, bestanden }) };
}

/** het pakket in een map als object, met een verse lijst. Schrijft niets */
export function leesPakket(map) {
  const p = { $schema: SCHEMA, ...JSON.parse(readFileSync(join(map, 'pack.json'), 'utf8')) };
  if (p.formaat !== 2) throw new Error(`${map}: pack.json is geen formaat 2`);
  if (p.soort === 'bundel') {
    // elk deel is een map met een eigen pack.json; volgorde en omschrijving van de maker blijven staan
    const oud = new Map((p.delen || []).map(d => [String(d.map).replace(/\/$/, ''), d])),
      gevonden = [
        ...oud.keys(),
        ...onder(map)
          .filter(q => q.endsWith('/pack.json'))
          .map(q => q.slice(0, -10)),
      ],
      mappen = [...new Set(gevonden)].filter(m => existsSync(join(map, m, 'pack.json')));
    p.delen = mappen.map(m => {
      const d = JSON.parse(readFileSync(join(map, m, 'pack.json'), 'utf8'));
      return {
        ...oud.get(m),
        map: m,
        soort: d.soort || 'stad',
        naam: d.naam,
        desc: oud.get(m)?.desc || (d.beschrijving || '').slice(0, 200),
      };
    });
    delete p.bestanden;
    return opVolgorde(p);
  }
  p.bestanden = inPakket(map).map(pad => {
    const b = readFileSync(join(map, pad));
    return { pad, grootte: b.length, hash: createHash('sha256').update(b).digest('hex') };
  });
  p.aantalBestanden = p.bestanden.length;
  p.totaalBytes = p.bestanden.filter(b => groepVan(b.pad) !== 'nabouw').reduce((n, b) => n + b.grootte, 0);
  return opVolgorde(p);
}

/** pack.json als tekst: de velden ruim, elk bestand op één regel */
export const alsJson = p =>
  JSON.stringify(p, null, 2).replace(
    /\{\s+"pad": (".*?"),\s+"grootte": (\d+),\s+"hash": (".*?")\s+\}/g,
    '{ "pad": $1, "grootte": $2, "hash": $3 }'
  ) + '\n';

/** werkt pack.json in de map bij; bij een bundel eerst elk deel. Geeft het pakket terug */
export function pakIn(map) {
  if (!existsSync(join(map, 'pack.json')) || !statSync(map).isDirectory())
    throw new Error(`er staat geen pack.json in ${map}`);
  const p = leesPakket(map);
  for (const d of p.delen || []) pakIn(join(map, d.map));
  writeFileSync(join(map, 'pack.json'), alsJson(p));
  return p;
}

// Maakt een pakket klaar om te delen, formaat 2 (docs/STADSPAKKET.md).
// node tools/compileer.mjs uitgeven <pakketmap>                         werkt lijst, leesmij en bladzijde van een pakketmap bij
// node tools/compileer.mjs uitgeven land-<code> <map>                   zet een land uit game/landen/ in een pakketmap
// node tools/compileer.mjs uitgeven <stad> <map> [--zonder-code] [--als <id>]   zet een stad uit game/steden/ in een pakketmap, nieuw of bestaand;
//                                                                     met --als onder een andere id, zodat ze naast de stad van het spel kan staan
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { geldigId, groepVan } from '../game/engine/kern/bron/nakijken.js';
import { alsJson, onder, opVolgorde, pakIn, SCHEMA } from './pakket/inpakken.mjs';
import { zetBladzijden } from './pakket/bladzijden.mjs';

const lees = p => JSON.parse(readFileSync(p, 'utf8'));

/** werkt een pakketmap bij: controlegetallen, leesmij, bladzijde en knop. Een bundel doet al zijn delen */
export function werkBij(map) {
  const uit = resolve(map),
    p = pakIn(uit);
  zetBladzijden(uit, p);
  return { uit, pakket: p };
}

const bronnenVan = stad => [
  ...(stad.bronnen || []).map(b => (typeof b === 'string' ? b : [b.naam, b.licentie].filter(Boolean).join(', '))),
  ...(stad.bron === 'nl'
    ? [
        'BGT, BAG, AHN en luchtfoto: Kadaster, PDOK en Het Waterschapshuis',
        'Kaartgegevens: © OpenStreetMap-bijdragers (ODbL)',
      ]
    : []),
];

/** maakt <doel>/world.bin uit de gegevens van een stad (vraagt Python met numpy en Pillow) */
function maakKaart({ wortel, bronId, doel }) {
  const r = spawnSync('python3', ['-B', join(wortel, 'switch/tools/export_map.py'), '--stad', bronId, '--uit', doel], {
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || '').trim().split('\n').pop());
}

/**
 * De kaart voor de Switch: switch/world.bin met switch/lijst.json (versie, grootte, controlegetal). Die staat naast
 * het pakket en niet in pack.json. Geeft een lijst met opmerkingen; lukt het niet, dan blijft wat er stond.
 */
export function zetSwitch({ wortel, bronId, uit, id, versie, maak = maakKaart }) {
  const data = join(wortel, 'game/steden', bronId, 'data'),
    doel = join(uit, 'switch');
  if (!['net.bin', 'basis.bin'].every(n => existsSync(join(data, n))))
    return [`geen kaart voor de Switch: ${bronId} heeft geen data/net.bin en data/basis.bin`];
  try {
    mkdirSync(doel, { recursive: true });
    maak({ wortel, bronId, doel });
    const b = readFileSync(join(doel, 'world.bin')),
      lijst = { formaat: 1, id, versie, grootte: b.length, sha256: createHash('sha256').update(b).digest('hex') };
    writeFileSync(join(doel, 'lijst.json'), JSON.stringify(lijst, null, 2) + '\n');
    return [];
  } catch (e) {
    return [`de kaart voor de Switch is niet bijgewerkt: ${e.message}`];
  }
}

/** zet een land uit game/landen/<code>/ in een pakketmap. Naam, versie en licentie staan in land.json; wat de maker in pack.json zette blijft staan */
function geefLandUit({ id, naar, wortel }) {
  const van = join(wortel, 'game/landen', id.slice(5)),
    uit = resolve(naar || '');
  if (!existsSync(join(van, 'land.json'))) throw new Error(`geen land "${id}" in game/landen`);
  if (!naar) throw new Error('geef de map op: node tools/compileer.mjs uitgeven land-<code> <map>');
  if (uit.startsWith(resolve(wortel, 'game'))) throw new Error('kies een map buiten game/');
  const vorig = existsSync(join(uit, 'pack.json')) ? lees(join(uit, 'pack.json')) : null;
  if (existsSync(uit) && readdirSync(uit).some(n => !n.startsWith('.')) && vorig?.id !== id)
    throw new Error(`${uit} is niet leeg en bevat niet dit land`);
  const L = onder(van).filter(p => p !== 'land.json');
  // alles van het land komt uit game/landen: wat daar verdwenen is hoort hier ook weg
  for (const b of vorig?.bestanden || [])
    if (!L.includes(b.pad) && /\.js$|^data\//.test(b.pad)) rmSync(join(uit, b.pad), { force: true });
  for (const p of L) {
    mkdirSync(dirname(join(uit, p)), { recursive: true });
    copyFileSync(join(van, p), join(uit, p));
  }
  const info = lees(join(wortel, 'game/engine/versie.json')),
    { switch: doet, ...over } = lees(join(van, 'land.json'));
  // de Switch draait geen code uit een pakket: die leest alleen deze kleuren en keuzes (switch/README.md)
  if (doet) {
    mkdirSync(join(uit, 'switch'), { recursive: true });
    writeFileSync(
      join(uit, 'switch/lijst.json'),
      JSON.stringify({ formaat: 1, id, versie: over.versie, doet }, null, 2) + '\n'
    );
  }
  writeFileSync(
    join(uit, 'pack.json'),
    alsJson(
      opVolgorde({
        licentie: { gegevens: 'zie bronvermelding', code: 'zie LICENSE', beelden: 'zie LICENSE' },
        maker: { naam: 'jouw-naam' },
        repository: `https://github.com/jouw-naam/${id}`,
        extra: {},
        ...vorig,
        ...over,
        engineMax: info.versie,
        $schema: SCHEMA,
        formaat: 2,
        soort: 'land',
        id,
        code: { ingang: ['land.js', 'bronnen.js'].filter(p => L.includes(p)) },
        bestanden: [],
      })
    )
  );
  for (const [naam, bron] of [
    ['LICENSE', 'LICENSE'],
    ['NOTICE', 'NOTICE'],
    ['licenties.txt', 'game/licenties.txt'],
  ])
    if (!existsSync(join(uit, naam))) copyFileSync(join(wortel, bron), join(uit, naam));
  return { ...werkBij(uit), let: [] };
}

/** zet een stad uit game/steden/ in een pakketmap. Wat de maker daar zelf bij zette (code, spellen, velden in pack.json) blijft staan */
export function geefUit({ id: bronId, naar, wortel, code = true, als = '', kaart }) {
  if (/^land-[a-z]{2}$/.test(bronId || '')) return geefLandUit({ id: bronId, naar, wortel });
  const id = als || bronId;
  if (!geldigId(id)) throw new Error(`"${id}" kan geen id zijn: kleine letters, cijfers en streepjes`);
  const van = join(wortel, 'game/steden', bronId || '-');
  if (!/^[a-z0-9-]+$/.test(bronId || '') || !existsSync(join(van, 'stad.json')))
    throw new Error(`geen stad "${bronId}" in game/steden`);
  if (!naar) throw new Error('geef de map op: node tools/compileer.mjs uitgeven <stad> <map>');
  const uit = resolve(naar);
  if (uit.startsWith(resolve(wortel, 'game'))) throw new Error('kies een map buiten game/');
  const stad = lees(join(van, 'stad.json')),
    info = lees(join(wortel, 'game/engine/versie.json'));
  if (stad.data && stad.data !== `steden/${bronId}/data/`)
    throw new Error(`${stad.naam} leent de kaart van een andere stad en kan niet los`);

  let vorig = existsSync(join(uit, 'pack.json')) ? lees(join(uit, 'pack.json')) : null;
  if (existsSync(uit) && readdirSync(uit).some(n => !n.startsWith('.')) && vorig?.id !== id)
    throw new Error(`${uit} is niet leeg en bevat niet deze stad`);
  if (vorig && vorig.formaat !== 2) {
    // een map van formaat 1: die maakte dit programma helemaal zelf, dus wat in de oude lijst staat mag weg
    for (const b of vorig.bestanden || []) if (onder(uit).includes(b.pad)) rmSync(join(uit, b.pad));
    for (const n of ['README.md', 'index.html']) rmSync(join(uit, n), { force: true });
    const { maker, licentie } = vorig;
    vorig = { ...(maker && { maker }), ...(typeof licentie === 'object' && { licentie }) };
  }

  mkdirSync(uit, { recursive: true });
  const L = onder(van).filter(p => p !== 'pack.json' && p !== 'pijplijn.json' && (code || groepVan(p) !== 'code')),
    nu = new Set(L);
  // de kaart komt helemaal uit game/: wat daar verdwenen is hoort hier ook weg
  for (const p of onder(uit)) if (p.startsWith('data/') && !nu.has(p)) rmSync(join(uit, p));
  for (const p of L) {
    mkdirSync(dirname(join(uit, p)), { recursive: true });
    copyFileSync(join(van, p), join(uit, p));
  }
  if (!code || als) {
    const { code: c, hal, spellen, data: _d, ...rest } = stad;
    writeFileSync(
      join(uit, 'stad.json'),
      JSON.stringify({ ...rest, id, ...(code && { code: c, hal, spellen }) }, null, 2) + '\n'
    );
  }

  const regel = lees(join(wortel, 'game/steden/steden.json')).steden.find(s => s.id === bronId) || {},
    // wat uit stad.json komt gaat voor; wat de maker in de pakketmap aan code en spellen heeft blijft erbij
    er = q => existsSync(join(uit, q)),
    eigen = [
      ...new Set([...[stad.code].flat(), ...[vorig?.code?.ingang].flat().filter(q => q && er(q))].filter(Boolean)),
    ],
    hal = stad.hal || vorig?.code?.hal,
    spellen = [...(stad.spellen || []), ...(vorig?.spellen || []).filter(s => !stad.spellen?.some(q => q.id === s.id))],
    p = {
      licentie: { gegevens: 'zie bronvermelding', code: 'zie LICENSE', beelden: 'zie LICENSE' },
      maker: stad.maker || { naam: 'jouw-naam' },
      repository: `https://github.com/jouw-naam/${id}`,
      extra: {},
      ...vorig,
      engineMax: info.versie, // met deze versie is de stad net uitgegeven
      $schema: SCHEMA,
      formaat: 2,
      soort: 'stad',
      stad: 'stad.json',
      id,
      naam: stad.naam,
      regio: stad.regio || regel.regio || '',
      beschrijving: stad.beschrijving || vorig?.beschrijving || regel.beschrijving || '',
      beschrijvingen: stad.beschrijvingen || vorig?.beschrijvingen || regel.beschrijvingen,
      versie: stad.versie || '1.0.0',
      engineMin: stad.engineMin || '2.0.0',
      bronvermelding: vorig?.bronvermelding?.length ? vorig.bronvermelding : bronnenVan(stad),
      ...((eigen.length || hal) && { code: { ...(eigen.length && { ingang: eigen }), ...(hal && { hal }) } }),
      ...(spellen.length && { spellen }),
      ...(stad.teksten && { teksten: stad.teksten }),
      bestanden: [],
    };
  // code die niet meegaat mag ook niet genoemd worden
  if (!code) for (const k of ['code', 'spellen']) delete p[k];
  writeFileSync(join(uit, 'pack.json'), alsJson(opVolgorde(p)));
  for (const [naam, bron] of [
    ['LICENSE', 'LICENSE'],
    ['NOTICE', 'NOTICE'],
    ['licenties.txt', 'game/licenties.txt'], // waar de gegevens vandaan komen, ook per stad
  ])
    if (!existsSync(join(uit, naam))) copyFileSync(join(wortel, bron), join(uit, naam));
  const switchLet = zetSwitch({ wortel, bronId, uit, id, versie: p.versie, maak: kaart }),
    r = werkBij(uit),
    extra = onder(uit).filter(q => /\.m?js$/.test(q) && !q.includes('/') && !nu.has(q));
  return {
    ...r,
    let: [
      ...switchLet,
      ...(extra.length ? [`staat wel in het pakket en niet in game/steden/${bronId}: ${extra.join(', ')}`] : []),
    ],
  };
}

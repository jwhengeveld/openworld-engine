// Maakt een pakket klaar om te delen, formaat 2 (docs/STADSPAKKET.md).
// node tools/compileer.mjs uitgeven <pakketmap>                         werkt lijst, leesmij en bladzijde van een pakketmap bij
// node tools/compileer.mjs uitgeven <stad> <map> [--zonder-code] [--als <id>]   zet een stad uit game/steden/ in een pakketmap, nieuw of bestaand;
//                                                                     met --als onder een andere id, zodat ze naast de stad van het spel kan staan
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

/** zet een stad uit game/steden/ in een pakketmap. Wat de maker daar zelf bij zette (code, spellen, velden in pack.json) blijft staan */
export function geefUit({ id: bronId, naar, wortel, code = true, als = '' }) {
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
      engineMax: info.versie,
      ...vorig,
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
  const r = werkBij(uit),
    extra = onder(uit).filter(q => /\.m?js$/.test(q) && !q.includes('/') && !nu.has(q));
  return {
    ...r,
    let: extra.length ? [`staat wel in het pakket en niet in game/steden/${bronId}: ${extra.join(', ')}`] : [],
  };
}

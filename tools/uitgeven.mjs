// Maakt een pakket klaar om te delen, formaat 2 (docs/STADSPAKKET.md).
// node tools/compileer.mjs uitgeven <pakketmap>                         werkt lijst, leesmij en bladzijde van een pakketmap bij
// node tools/compileer.mjs uitgeven land-<code> <map>                   zet een land uit game/landen/ in een pakketmap
// node tools/compileer.mjs uitgeven <stad> <map> [--zonder-code] [--als <id>]   zet een stad uit game/steden/ in een pakketmap, nieuw of bestaand;
//                                                                     met --als onder een andere id, zodat ze naast de stad van het spel kan staan
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { geldigId, groepVan } from '../game/engine/kern/bron/nakijken.js';
import { alsJson, onder, opVolgorde, pakIn, SCHEMA } from './pakket/inpakken.mjs';
import { zetBladzijden } from './pakket/bladzijden.mjs';

const lees = p => JSON.parse(readFileSync(p, 'utf8'));

/**
 * switch/lijst.json: hierin leest het startscherm van de Switch de versie, zodat het niet van elk pakket de hele pack.json
 * hoeft op te halen (switch/README.md). Het staat naast het pakket en niet in pack.json. `eigen` komt van tools/switch/opname/bergen.mjs:
 * de stad zoals het eigen programma van de Switch hem tekent, met een eigen versie. Die blijft staan tot er een nieuwe opname is.
 */
function zetSwitch(uit, p) {
  if (p.soort === 'bundel') return;
  rmSync(join(uit, 'switch/world.bin'), { force: true }); // tot en met 2.6 stond hier een eigen kaart
  mkdirSync(join(uit, 'switch'), { recursive: true });
  const pad = join(uit, 'switch/lijst.json'),
    eigen = existsSync(pad) ? lees(pad).eigen : undefined;
  writeFileSync(pad, JSON.stringify({ formaat: 1, id: p.id, versie: p.versie, eigen }, null, 2) + '\n');
}

/** werkt een pakketmap bij: controlegetallen, leesmij, bladzijde en knop. Een bundel doet al zijn delen */
export function werkBij(map) {
  const uit = resolve(map),
    p = pakIn(uit);
  zetBladzijden(uit, p);
  zetSwitch(uit, p);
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
  // alles van het land komt uit game/landen: wat daar verdwenen is hoort hier ook weg (maar losse modellen/ blijven behouden)
  for (const b of vorig?.bestanden || [])
    if (!L.includes(b.pad) && /\.js$|^data\//.test(b.pad) && !/^modellen\//.test(b.pad))
      rmSync(join(uit, b.pad), { force: true });
  for (const p of L) {
    mkdirSync(dirname(join(uit, p)), { recursive: true });
    copyFileSync(join(van, p), join(uit, p));
  }
  const landSjab = join(wortel, 'tools/sjabloon/pakket/land'),
    gedSjab = join(wortel, 'tools/sjabloon/pakket/gedeeld');
  for (const [doel, bron] of [
    ['AGENTS.md', join(landSjab, 'AGENTS.md')],
    ['CONTRIBUTING.md', join(landSjab, 'CONTRIBUTING.md')],
    ['.github/workflows/nakijken.yml', join(gedSjab, '_github/workflows/nakijken.yml')],
    ['.github/PULL_REQUEST_TEMPLATE.md', join(gedSjab, '_github/PULL_REQUEST_TEMPLATE.md')],
  ]) {
    if (!existsSync(join(uit, doel)) && existsSync(bron)) {
      mkdirSync(dirname(join(uit, doel)), { recursive: true });
      const infoLand = lees(join(van, 'land.json'));
      const ruw = readFileSync(bron, 'utf8')
        .replaceAll('{{NAAM}}', infoLand.naam || id)
        .replaceAll('{{ID}}', id)
        .replaceAll('{{CODE}}', id.slice(5));
      writeFileSync(join(uit, doel), ruw);
    }
  }
  const info = lees(join(wortel, 'game/engine/versie.json')),
    { switch: _, ...over } = lees(join(van, 'land.json')); // alleen voor de Switch tot en met 2.6
  writeFileSync(
    join(uit, 'pack.json'),
    alsJson(
      opVolgorde({
        licentie: { gegevens: 'zie bronvermelding', code: 'zie LICENSE', beelden: 'zie LICENSE', modellen: 'zie modellen/LICENTIE-*.txt' },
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
export function geefUit({ id: bronId, naar, wortel, code = true, als = '' }) {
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
  const doelStadPad = join(uit, 'stad.json');
  const doelModulaireInhoud =
    existsSync(doelStadPad) && Array.isArray(lees(doelStadPad).inhoud) && !Array.isArray(stad.inhoud);
  const L = onder(van).filter(
      p =>
        p !== 'pack.json' &&
        p !== 'pijplijn.json' &&
        !(doelModulaireInhoud && p === 'stad.json') &&
        (code || groepVan(p) !== 'code')
    ),
    nu = new Set(L);
  // de kaart komt helemaal uit game/: wat daar verdwenen is hoort hier ook weg
  for (const p of onder(uit)) if (p.startsWith('data/') && !nu.has(p)) rmSync(join(uit, p));
  for (const p of L) {
    mkdirSync(dirname(join(uit, p)), { recursive: true });
    copyFileSync(join(van, p), join(uit, p));
  }
  if (!doelModulaireInhoud && (!code || als)) {
    const { code: c, hal, spellen, data: _d, ...rest } = stad;
    writeFileSync(
      doelStadPad,
      JSON.stringify({ ...rest, id, ...(code && { code: c, hal, spellen }) }, null, 2) + '\n'
    );
  }
  if (doelModulaireInhoud && stad.versie) {
    const ds = lees(doelStadPad);
    if (ds.versie !== stad.versie) {
      ds.versie = stad.versie;
      writeFileSync(doelStadPad, JSON.stringify(ds, null, 2) + '\n');
    }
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
  // Handleidingen voor agents en bijdragers + PR-controle eenmalig toevoegen (spelers downloaden deze niet)
  const makerNaam = typeof p.maker === 'object' ? p.maker?.naam || 'jouw-naam' : p.maker || 'jouw-naam';
  const repoPad = /github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(p.repository || '')?.[1] || `${makerNaam}/${id}`;
  const vul = t =>
    t.replace(/\{\{([A-Z]+)\}\}/g, (heel, k) => ({ ID: id, NAAM: p.naam, MAKER: makerNaam, REPO: repoPad, ENGINE: info.versie })[k] ?? heel);
  for (const [doel, sjabloon] of [
    ['AGENTS.md', 'tools/sjabloon/pakket/stad/AGENTS.md'],
    ['CONTRIBUTING.md', 'tools/sjabloon/pakket/stad/CONTRIBUTING.md'],
    ['.github/workflows/nakijken.yml', 'tools/sjabloon/pakket/gedeeld/_github/workflows/nakijken.yml'],
    ['.github/PULL_REQUEST_TEMPLATE.md', 'tools/sjabloon/pakket/gedeeld/_github/PULL_REQUEST_TEMPLATE.md'],
  ]) {
    const absDoel = join(uit, doel),
      absBron = join(wortel, sjabloon);
    if (!existsSync(absDoel) && existsSync(absBron)) {
      mkdirSync(dirname(absDoel), { recursive: true });
      writeFileSync(absDoel, vul(readFileSync(absBron, 'utf8')));
    }
  }
  const r = werkBij(uit),
    extra = onder(uit).filter(q => /\.m?js$/.test(q) && !q.includes('/') && !nu.has(q));
  return {
    ...r,
    let: [...(extra.length ? [`staat wel in het pakket en niet in game/steden/${bronId}: ${extra.join(', ')}`] : [])],
  };
}

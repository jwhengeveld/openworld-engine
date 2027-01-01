// Pakketten van formaat 2: soorten, code, het schema, het gereedschap voor de maker en de lijst van anderen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  codeAan,
  codeFout,
  inhoudFout,
  kijkLijst,
  metaVan,
  GRENZEN2,
} from '../../../game/engine/kern/bron/nakijken.js';
import { geldigInhoudPad, laadStadInhoud, samenvoegenStad } from '../../../game/engine/kern/bron/stadinhoud.js';
import { splitsStad } from '../../pakket/splits.mjs';
import { codeFouten, invoer, maakModules, stijlInvoer, stijlMet, wijst } from '../../../game/engine/kern/bron/code.js';
import { zoekPakketten } from '../../../game/engine/kern/bron/zoeken.js';
import { nietHier } from '../../../game/spellen/nodig.js';
import { kijkSchema, leesSchema } from '../../pakket/schema.mjs';
import { keurPakket, kijkCode, kring } from '../../pakket/keur.mjs';
import { maakPakket } from '../../pakket/nieuw.mjs';
import { inPakket } from '../../pakket/inpakken.mjs';
import { werkBij } from '../../uitgeven.mjs';

const WORTEL = resolve(dirname(fileURLToPath(import.meta.url)), '../../..'),
  bytes = t => new TextEncoder().encode(t),
  regel = (pad, t = pad) => ({ pad, grootte: bytes(t).length, hash: createHash('sha256').update(t).digest('hex') }),
  spelpak = (over = {}, meer = []) => ({
    formaat: 2,
    soort: 'spel',
    id: 'mijn-spel',
    naam: 'Mijn spel',
    versie: '1.0.0',
    licentie: { code: 'MIT' },
    spellen: [{ id: 'vlaggen', naam: 'Vlaggen', ingang: 'spellen/vlaggen/spel.js' }],
    bestanden: [regel('spellen/vlaggen/spel.js'), ...meer],
    ...over,
  }),
  fouten = (p, o) => kijkLijst(p, o).fouten.join(' | ');

/** een tijdelijke map die na de toets weer weg is */
function metMap(t) {
  const m = mkdtempSync(join(tmpdir(), 'pakket-'));
  t.after(() => rmSync(m, { recursive: true, force: true }));
  return m;
}

test('een spelpakket heeft geen stad nodig, een stad wel', () => {
  const k = kijkLijst(spelpak());
  assert.deepEqual(k.fouten, []);
  assert.equal(k.soort, 'spel');
  assert.deepEqual(k.code, ['spellen/vlaggen/spel.js']);
  assert.match(fouten(spelpak({ soort: 'stad' })), /stad\.json ontbreekt/);
  assert.match(fouten(spelpak({ soort: 'iets' })), /soort pakket/);
  assert.match(fouten(spelpak({ formaat: 3 })), /nieuwere versie/);
});

test('een spel moet naar een bestand uit het pakket wijzen', () => {
  assert.notEqual(fouten(spelpak({ spellen: [{ id: 'x', naam: 'X', ingang: 'spellen/x/spel.js' }] })), '');
  assert.notEqual(fouten(spelpak({ spellen: [{ id: '../x', naam: 'X', ingang: 'spellen/vlaggen/spel.js' }] })), '');
});

test('een spel mag zeggen welk ingebouwd spel het vervangt', () => {
  const spel = v => kijkLijst(spelpak({ spellen: [{ ...spelpak().spellen[0], vervangt: v }] })).spellen[0].vervangt;
  assert.equal(spel('daklijn'), 'daklijn');
  assert.equal(spel('../daklijn'), null);
  assert.equal(spel(undefined), null);
});

test('een bundel noemt zijn delen', () => {
  const b = delen => ({ formaat: 2, soort: 'bundel', id: 'b', naam: 'B', versie: '1.0.0', delen });
  const k = kijkLijst(b([{ map: 'een', soort: 'spel', naam: 'Een' }]));
  assert.deepEqual(k.fouten, []);
  assert.equal(k.delen[0].map, 'een/');
  assert.match(fouten(b([])), /minstens één/);
  assert.notEqual(fouten(b([{ map: '../weg', soort: 'spel', naam: 'Weg' }])), '');
  assert.match(fouten(b([{ map: 'a', soort: 'bundel', naam: 'A' }])), /geen stad en geen spel/);
});

test('soorten en grenzen: ruimer dan formaat 1, maar geen programma of code tussen de gegevens', () => {
  assert.equal(fouten(spelpak({}, [regel('beelden/a.svg'), regel('geluid/a.ogg'), regel('scripts/maak.py')])), '');
  for (const p of ['a.wasm', 'a.html', 'scripts/a.exe'])
    assert.match(fouten(spelpak({}, [regel(p)])), /soort bestand/, p);
  assert.match(fouten(spelpak({}, [regel('data/a.js')])), /code tussen de gegevens/);
  assert.match(fouten(spelpak({}, [{ ...regel('a.bin'), grootte: GRENZEN2.bestand + 1 }])), /te groot/);
  assert.match(fouten(spelpak({}, [{ ...regel('a.js'), grootte: GRENZEN2.codeBestand + 1 }])), /te groot/);
  assert.match(fouten(spelpak({}, [{ ...regel('a.bin'), hash: 'a'.repeat(16) }])), /volledig controlegetal/);
});

test('18 en ouder zet elk spel in het pakket achter het kinderslot', () => {
  const vol = over => kijkLijst(spelpak(over)).spellen[0].volwassen;
  assert.ok(!vol());
  assert.ok(vol({ leeftijd: { min: 18 } }));
  const spel = { id: 'vlaggen', naam: 'V', ingang: 'spellen/vlaggen/spel.js' };
  assert.ok(vol({ spellen: [{ ...spel, geheim: true }] }));
  assert.ok(vol({ spellen: [{ ...spel, volwassen: true }] }));
});

test('invoer: wat code nodig heeft, ook over regels heen en niet uit commentaar', () => {
  const t = `import a, { b as c } from 'openworld';\nimport {\n d\n} from "./x.js"; // import z from 'weg'\nexport { e } from '../y.js';\nconst s = "import q from 'nee'"; await import('./l.js');`;
  assert.deepEqual(
    invoer(t).uit.map(q => q.naam),
    ['openworld', './x.js', '../y.js', './l.js']
  );
  assert.equal(invoer('import(naam)').vreemd.length, 1);
});

test('code voert alleen in uit het pakket, three en openworld', () => {
  const w = n => wijst(n, 'code/stad.js', 'dorp');
  assert.equal(w('./toren.js').pakket, 'code/toren.js');
  assert.equal(w('../spellen/a/spel.js').pakket, 'spellen/a/spel.js');
  assert.equal(w('three/tsl').vast, 'three/tsl');
  assert.equal(w('openworld').spel, '');
  assert.equal(w('openworld/engine/bouw/geo.js').spel, 'engine/bouw/geo.js');
  for (const n of [
    'https://elders.example/x.js',
    '//elders.example/x.js',
    '/x.js',
    'lodash',
    'data:text/javascript,1',
    '../../ander/stad.js',
    '../../../../x.js',
    'openworld/../x.js',
  ])
    assert.ok(w(n).fout, n);
  assert.match(codeFouten("import './weg.js'", 'a.js', 'dorp', () => false)[0], /mist weg\.js/);
});

test('code met een ander controlegetal wordt niet geladen', async () => {
  const goed = "import { G } from 'openworld';",
    r = regel('a.js', goed);
  assert.equal(await codeFout(r, bytes(goed), 'dorp', new Set(['a.js'])), undefined);
  assert.match(await codeFout(r, bytes(goed.replace('G', 'H')), 'dorp', new Set(['a.js'])), /controlegetal/);
});

test('modules: elk bestand één keer, adressen ingevuld, een kring is een fout', () => {
  const gemaakt = [],
    maak = (T, begin = ['a.js']) =>
      maakModules({
        teksten: new Map(Object.entries(T)),
        begin,
        id: 'dorp',
        spel: 'http://spel/',
        ingang: 'blob:deur',
        adres: (t, pad) => (gemaakt.push(pad), `blob:${pad}#${t}`),
      });
  const M = maak(
    {
      'a.js': "import './b.js'; import { G } from 'openworld'; import 'openworld/engine/x.js'; import 'three';",
      'c.js': "import './b.js'",
      'b.js': 'export const b = 1',
    },
    ['a.js', 'c.js']
  );
  assert.deepEqual(gemaakt, ['b.js', 'a.js', 'c.js']);
  for (const n of ['"blob:deur"', '"http://spel/engine/x.js"', '"three"', '"blob:b.js#'])
    assert.ok(M.get('a.js').includes(n), n);
  assert.throws(() => maak({ 'a.js': "import './b.js'", 'b.js': "import './a.js'" }), /voeren elkaar in/);
});

test('de teksten van een pakket werken in een andere taal, ook als de code uit het geheugen komt', async t0 => {
  const { document: oud } = globalThis;
  globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
  const kern = new URL('../../../game/', import.meta.url).href,
    M = maakModules({
      teksten: new Map([
        ['taal/index.js', "import { maakTaal } from '../../../engine/kern/taal/taal.js';\nimport nl from './nl.js';\nexport const t = maakTaal('dorp', nl, { en: () => import('./en.js') });"], // prettier-ignore
        ['taal/nl.js', "export default { hoi: 'Dag {wie}', alleen: 'Nog niet vertaald' };"],
        ['taal/en.js', "export default { hoi: 'Hello {wie}' };"],
      ]),
      begin: ['taal/index.js'],
      id: 'dorp',
      spel: kern,
      adres: t => 'data:text/javascript,' + encodeURIComponent(t),
    }),
    taal = await import(kern + 'engine/kern/taal/taal.js'),
    { t } = await import(M.get('taal/index.js'));
  t0.after(async () => {
    await taal.zetTaal('nl');
    if (oud) globalThis.document = oud;
    else delete globalThis.document;
  });
  assert.equal(t('hoi', { wie: 'Sam' }), 'Dag Sam');
  await taal.zetTaal('en');
  assert.equal(t('hoi', { wie: 'Sam' }), 'Hello Sam');
  assert.equal(t('alleen'), 'Nog niet vertaald');
  await taal.zetTaal('de');
  assert.equal(t('hoi', { wie: 'Sam' }), 'Hello Sam');
});

test('een beschrijving per taal: alleen talen en gewone tekst', async () => {
  const k = kijkLijst(spelpak({ beschrijvingen: { en: 'A game', EN: 'x', de: 3, fr: '' } }));
  assert.deepEqual(k.fouten, []);
  assert.deepEqual(k.stad.beschrijvingen, { en: 'A game' });
  assert.deepEqual((await metaVan(k, ['https://x.example/'])).beschrijvingen, { en: 'A game' });
  assert.ok(fouten(spelpak({ beschrijvingen: { en: '<b>x</b>' } })));
  assert.deepEqual(kijkLijst(spelpak()).stad.beschrijvingen, {});
});

test('stijlbladen: alleen bestanden uit het pakket', () => {
  const t = '.a{background:url("bord.webp")}.b{background:url(data:image/png;base64,AA)}',
    s = stijlInvoer(t, 'spellen/a/spel.css');
  assert.deepEqual(s, { paden: [['bord.webp', 'spellen/a/bord.webp']], fouten: [] });
  assert.match(stijlMet(t, new Map([['bord.webp', 'blob:1']])), /url\("blob:1"\)/);
  for (const c of [
    '@import "x.css"',
    'a{background:url(https://elders.example/a.png)}',
    'a{background:u\\72l(x)}',
    'a{background:url(../../../x.png)}',
  ])
    assert.ok(stijlInvoer(c, 'spellen/a/spel.css').fouten.length, c);
});

test('een svg is alleen een tekening', async () => {
  const kijk = t => inhoudFout(regel('a.svg', t), bytes(t));
  assert.equal(await kijk('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>'), undefined);
  for (const t of [
    '<svg><script>1</script></svg>',
    '<svg onload="x()"></svg>',
    '<svg><image href="https://elders.example/a.png"/></svg>',
  ])
    assert.ok(await kijk(t), t);
});

test('code aan of uit: de speler, de starter en een nieuwe versie', async () => {
  const meta = { ...(await metaVan(kijkLijst(spelpak()), ['https://x.example/'])), codeBinnen: true };
  assert.ok(meta.stempel);
  assert.equal(codeAan(meta), true);
  assert.equal(codeAan({ ...meta, codeUit: true }), false);
  assert.equal(codeAan(meta, 'uit'), false);
  assert.equal(codeAan(meta, 'vragen'), false);
  const ja = { ...meta, vertrouwd: { stempel: meta.stempel } };
  assert.equal(codeAan(ja, 'vragen'), true);
  const nieuw = await metaVan(kijkLijst(spelpak({ bestanden: [regel('spellen/vlaggen/spel.js', 'anders')] })), [
    'https://x.example/',
  ]);
  assert.notEqual(nieuw.stempel, meta.stempel);
  assert.equal(codeAan({ ...ja, ...nieuw }, 'vragen'), false, 'andere code vraagt bij "vragen" een nieuw ja');
});

test('wat een spel nodig heeft', async () => {
  const stad = {
      naam: 'Dorp',
      ov: true,
      lagen: ['borden'],
      ziekenhuis: { x: 1 },
      races: [],
      venster: { x: 0, z: 0, w: 2000, h: 1000 },
    },
    kan = (nodig, W = {}) => nietHier(nodig, stad, async () => W);
  assert.equal(await kan(undefined), '');
  assert.equal(await kan({ ov: true, oppervlak: 2, lagen: ['borden'], stad: ['ziekenhuis'] }), '');
  assert.equal(await kan({ water: true }, { vaar: [1] }), '');
  assert.match(await kan({ water: true }), /Kan niet in Dorp.*vaarwater/);
  assert.match(await kan({ oppervlak: 5, stad: ['races'] }), /5 km².*races/);
  assert.equal(await kan({ iets_nieuws: true }), '');
});

test('de voorbeelden passen in hun schema, en het schema vindt fouten', () => {
  const pack = leesSchema('pack-2'),
    lees = p => JSON.parse(readFileSync(join(WORTEL, p), 'utf8'));
  assert.deepEqual(kijkSchema(spelpak(), pack), []);
  assert.ok(kijkSchema({ ...spelpak(), versie: '1' }, pack).length);
  assert.ok(kijkSchema({ ...spelpak(), id: 'Mijn Spel' }, pack).length);
  assert.deepEqual(kijkSchema({ ...spelpak(), eigen_sleutel: 1 }, pack), [], 'onbekende sleutels mogen');
  for (const id of ['nieuwegein', 'ijsselstein', 'kaal'])
    assert.deepEqual(kijkSchema(lees(`game/steden/${id}/stad.json`), leesSchema('stad')), [], id);
  const spec = leesSchema('specificatie'),
    v = lees('docs/schema/specificatie.voorbeeld.json');
  assert.deepEqual(kijkSchema(v, spec), []);
  assert.ok(kijkSchema({ ...v, wijken: [{ naam: 'X', niveau: 9 }] }, spec).length);
  assert.ok(kijkSchema({ ...v, punten: { onzin: ['x'] } }, spec).length);
});

test('nakijken van code: adressen, net en engine buiten de ingang om', () => {
  const k = t => kijkCode(t, 'a.js', 'dorp', WORTEL);
  assert.match(k("const u = 'https://elders.example/x'").fouten[0], /adres van buiten/);
  assert.deepEqual(k('// zie https://elders.example/uitleg').fouten, []);
  const land = (u, id = 'land-fr', pad = 'bronnen.js') => kijkCode(`const u = '${u}'`, pad, id, WORTEL).fouten.length;
  assert.deepEqual([land('https://a.example/x'), land('http://a.example/x'), land('https://a.example/x', 'dorp'), land('https://a.example/x', 'land-fr', 'land.js')], [0, 1, 1, 1]); // prettier-ignore
  assert.match(k("fetch('x')").let[0], /fetch/);
  assert.deepEqual(k("import 'openworld/engine/bouw/geo.js'").diep, ['engine/bouw/geo.js']);
  assert.match(k("import 'openworld/engine/bestaat/niet.js'").fouten[0], /niet in deze versie/);
});

test('sjabloon: een spelpakket is meteen goed, en een wijziging zonder uitgeven valt op', async t => {
  const m = join(metMap(t), 'mijn-spel');
  maakPakket({ naar: m, soort: 'spel', wortel: WORTEL });
  for (const f of ['AGENTS.md', 'README.md', '.github/workflows/nakijken.yml', '.nojekyll', 'knop.svg'])
    assert.ok(existsSync(join(m, f)), f);
  assert.doesNotMatch(readFileSync(join(m, 'AGENTS.md'), 'utf8'), /\{\{|tijdelijk/);
  assert.match(readFileSync(join(m, 'README.md'), 'utf8'), /\?pakket=jouw-naam\/mijn-spel[\s\S]*openworld-spel/);
  assert.deepEqual((await keurPakket(m, { wortel: WORTEL })).fouten, []);
  const s = join(m, 'spellen/vlaggen/spel.js');
  writeFileSync(s, readFileSync(s, 'utf8') + '\n// iets\n');
  assert.match((await keurPakket(m, { wortel: WORTEL })).fouten.join(), /spel\.js/);
  werkBij(m);
  assert.deepEqual((await keurPakket(m, { wortel: WORTEL })).fouten, []);
  writeFileSync(join(m, 'README.md'), '# Van mij\n');
  werkBij(m);
  assert.equal(readFileSync(join(m, 'README.md'), 'utf8'), '# Van mij\n', 'een eigen leesmij blijft staan');
});

test('sjabloon: een bundel met een deel, en een stad zonder kaart', async t => {
  const m = join(metMap(t), 'mijn-bundel');
  maakPakket({ naar: m, soort: 'bundel', wortel: WORTEL });
  maakPakket({ naar: join(m, 'los'), soort: 'spel', wortel: WORTEL });
  const q = await keurPakket(m, { wortel: WORTEL });
  assert.deepEqual(q.fouten, []);
  assert.deepEqual(
    q.k.delen.map(d => d.map),
    ['los/']
  );
  assert.ok(!existsSync(join(m, 'los/.github')));
  const s = join(metMap(t), 'mijn-stad');
  maakPakket({ naar: s, soort: 'stad', wortel: WORTEL });
  assert.match((await keurPakket(s, { wortel: WORTEL })).fouten.join(), /de kaart ontbreekt/);
  mkdirSync(join(s, 'x'));
  assert.throws(() => maakPakket({ naar: s, soort: 'spel', wortel: WORTEL }), /niet leeg/);
});

test('zoeken: alleen echte pakketten, één keer vragen, en het oude antwoord als GitHub niet meewerkt', async t => {
  const echt = globalThis.fetch,
    la = {},
    opslag = { lees: k => structuredClone(la[k]), zet: (k, v) => void (la[k] = structuredClone(v)) };
  t.after(() => void (globalThis.fetch = echt));
  let stand = 200,
    gezocht = 0;
  globalThis.fetch = async u => {
    u = String(u);
    if (u.startsWith('https://api.github.com/')) {
      gezocht++;
      assert.match(decodeURIComponent(u), /topic:openworld-spel/);
      const items = ['goed', 'leeg'].map(name => ({
        name,
        full_name: `iemand/${name}`,
        owner: { login: 'iemand' },
        stargazers_count: 3,
      }));
      return new Response(JSON.stringify({ items }), { status: stand });
    }
    return u.includes('goed') ? new Response(JSON.stringify(spelpak())) : new Response('', { status: 404 });
  };
  const a = await zoekPakketten('spel', opslag);
  assert.deepEqual(
    a.lijst.map(p => [p.adres, p.naam, p.versie, p.sterren]),
    [['iemand/goed', 'Mijn spel', '1.0.0', 3]]
  );
  await zoekPakketten('spel', opslag);
  assert.equal(gezocht, 1);
  la['opencity-zoek3-spel'].t = 0;
  stand = 403;
  const c = await zoekPakketten('spel', opslag);
  assert.deepEqual([c.lijst.length, c.oud, c.druk], [1, true, true]);
  assert.deepEqual((await zoekPakketten('spel', { lees: () => null, zet() {} })).lijst, []);
});

test('elk pakket krijgt een lijstje met zijn versie voor de Switch, naast het pakket', t => {
  const m = join(metMap(t), 'mijn-spel');
  maakPakket({ naar: m, soort: 'spel', wortel: WORTEL });
  const { versie } = JSON.parse(readFileSync(join(m, 'pack.json'), 'utf8')),
    lijst = () => JSON.parse(readFileSync(join(m, 'switch/lijst.json'), 'utf8'));
  assert.deepEqual(lijst(), { formaat: 1, id: 'mijn-spel', versie });
  writeFileSync(join(m, 'switch/world.bin'), 'van vroeger');
  werkBij(m);
  assert.ok(!existsSync(join(m, 'switch/world.bin')));
  assert.ok(!inPakket(m).some(p => p.startsWith('switch/')));
});

test('de eigen code van de meegeleverde steden is als pakket te laden: geen bestanden die elkaar invoeren', () => {
  assert.deepEqual(
    kring(
      new Map([
        ['a', ['b']],
        ['b', ['c']],
        ['c', ['b']],
      ])
    ),
    ['b', 'c', 'b']
  );
  assert.equal(
    kring(
      new Map([
        ['a', ['b', 'c']],
        ['b', ['c']],
        ['c', []],
      ])
    ),
    null
  );
  for (const id of ['nieuwegein', 'ijsselstein']) {
    const map = join(WORTEL, 'game/steden', id),
      js = readdirSync(map, { recursive: true }).map(String).filter(p => p.endsWith('.js') && !p.includes('._')); // prettier-ignore
    const kaart = new Map(js.map(p => [p, invoer(readFileSync(join(map, p), 'utf8')).uit.map(q => wijst(q.naam, p, id).pakket).filter(Boolean)])); // prettier-ignore
    assert.ok(kaart.size && [...kaart.values()].some(L => L.length));
    assert.equal(kring(kaart), null, id);
  }
});

test('modulaire inhoud/: geldig pad, samenvoegen, dubbele sleutels en splitsStad', async t => {
  assert.ok(geldigInhoudPad('inhoud/plekken.json'));
  assert.ok(geldigInhoudPad('inhoud/wijken-noord.json'));
  assert.ok(!geldigInhoudPad('inhoud/../pack.json'));
  assert.ok(!geldigInhoudPad('inhoud/sub/plekken.json'));
  assert.ok(!geldigInhoudPad('plekken.json'));

  const kern = { id: 'proefstad', naam: 'Proefstad', rd: [150000, 450000], venster: { x: -500, z: -500, w: 1000, h: 1000 }, tegel: 250 };
  const s1 = samenvoegenStad(kern, [
    { pad: 'inhoud/plekken.json', data: { plekken: [['a', 'A', 0, 0, 10, 'Test']], gaten: { eigen: [[0, 1, 0, 1]] } } },
    { pad: 'inhoud/gaten.json', data: { gaten: { grond: [[2, 3, 2, 3]] } } },
  ]);
  assert.deepEqual(s1.fouten, []);
  assert.equal(s1.stad.plekken.length, 1);
  assert.deepEqual(Object.keys(s1.stad.gaten).sort(), ['eigen', 'grond']);

  const dubbel = samenvoegenStad(kern, [
    { pad: 'inhoud/a.json', data: { inwoner: 'A' } },
    { pad: 'inhoud/b.json', data: { inwoner: 'B' } },
  ]);
  assert.match(dubbel.fouten.join(' '), /staat ook al in inhoud\/a\.json/);

  const verboden = samenvoegenStad(kern, [{ pad: 'inhoud/x.json', data: { code: 'evil.js', id: 'ander' } }]);
  assert.ok(verboden.fouten.length >= 2);

  // laadStadInhoud laat monolithische stad ongewijzigd en laadt modulaire delen
  assert.equal(await laadStadInhoud(kern, () => { throw new Error('niet verwacht'); }), kern);
  const geladen = await laadStadInhoud(
    { ...kern, inhoud: ['inhoud/sfeer.json'] },
    async pad => (pad === 'inhoud/sfeer.json' ? { inwoner: 'Proefstedeling' } : null)
  );
  assert.equal(geladen.inwoner, 'Proefstedeling');

  // splitsStad + keurPakket eind-tot-eind
  const m = join(metMap(t), 'proefstad');
  mkdirSync(join(m, 'data'), { recursive: true });
  writeFileSync(join(m, 'data/world.json'), '{}');
  writeFileSync(join(m, 'LICENSE'), 'MIT');
  writeFileSync(join(m, 'AGENTS.md'), '# Agents');
  writeFileSync(join(m, 'CONTRIBUTING.md'), '# Bijdragen');
  writeFileSync(
    join(m, 'pack.json'),
    JSON.stringify({
      formaat: 2,
      soort: 'stad',
      id: 'proefstad',
      naam: 'Proefstad',
      versie: '1.0.0',
      maker: { naam: 'tester' },
      licentie: { gegevens: 'ODbL-1.0', code: 'MIT' },
      bronvermelding: ['OpenStreetMap'],
      stad: 'stad.json',
      bestanden: [],
    })
  );
  writeFileSync(
    join(m, 'stad.json'),
    JSON.stringify({
      ...kern,
      versie: '1.0.0',
      plekken: [['p', 'Plein', 0, 0, 10, 'Het plein.']],
      wijken: [[-500, -500, 500, 500, 'Centrum']],
      inwoner: 'Proever',
      gaten: { eigen: [[0, 1, 0, 1]] },
    })
  );
  const sp = splitsStad(m);
  assert.deepEqual(sp.inhoud, ['inhoud/plekken.json', 'inhoud/wijken.json', 'inhoud/gaten.json', 'inhoud/sfeer.json']);
  werkBij(m);
  const k = await keurPakket(m, { wortel: WORTEL });
  assert.deepEqual(k.fouten, []);

  // foutdetectie: onbekend veld in inhoud/*.json
  writeFileSync(join(m, 'inhoud/sfeer.json'), JSON.stringify({ inwoner: 'Proever', onbekendVeld: 123 }));
  werkBij(m);
  const kFout = await keurPakket(m, { wortel: WORTEL });
  assert.match(kFout.fouten.join(' | '), /inhoud\/sfeer\.json.*onbekendVeld/);
});

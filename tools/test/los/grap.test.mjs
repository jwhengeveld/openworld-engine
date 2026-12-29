// De teksten en geheimen van spellen/grap: niets leeg, niets te lang, niets dubbel, en elk geheim heeft een naam, een aanwijzing en een manier om gevonden te worden.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const map = '../../../game/spellen/',
  haal = f => import(map + f),
  bron = f => readFileSync(new URL(map + f, import.meta.url), 'utf8');
const { BRIEFJES } = await haal('grap/teksten/briefjes.js'),
  { VOORDEUR } = await haal('grap/teksten/voordeur.js'),
  { KRIJT } = await haal('grap/teksten/krijt.js'),
  { BANK } = await haal('grap/teksten/bank.js'),
  { VERBODEN } = await haal('grap/teksten/verboden.js'),
  { HALTE } = await haal('grap/teksten/halte.js'),
  { PLAQUETTE } = await haal('grap/teksten/plaquette.js'),
  { KABOUTERS } = await haal('grap/teksten/kabouters.js'),
  { NAMEN, GROET } = await haal('grap/teksten/namen.js'),
  { NIEUWS, ANDERS } = await haal('grap/teksten/nieuws.js'),
  { GEDAAN, ERBIJ } = await haal('grap/teksten/straat.js'),
  { GEHEIMEN } = await haal('grap/teksten/geheimen.js'),
  { BUURT } = await haal('praat/buurt.js'),
  { BUURTPRAAT } = await haal('praat/buurtpraat.js'),
  { MEER } = await haal('praat/meerpraat.js');

/** elke lijst: geen lege, geen te lange en geen dubbele teksten */
function keur(naam, L, lang) {
  assert.ok(L.length, `${naam} is leeg`);
  for (const t of L) {
    assert.equal(typeof t, 'string', naam);
    assert.ok(t.trim().length > 2 && t === t.trim(), `${naam}: lege tekst of losse spatie: "${t}"`);
    assert.ok(t.length <= lang, `${naam}: te lang (${t.length}): ${t}`);
    assert.ok(!/ {2}|\.\.\.|!!/.test(t), `${naam}: slordig: ${t}`);
    for (const m of t.matchAll(/\{(\w+)\}/g))
      assert.ok(['stad', 'straat', 'dagdeel'].includes(m[1]), `${naam}: onbekend: ${m[0]}`);
  }
  assert.equal(new Set(L).size, L.length, `${naam}: dubbele tekst`);
}

test('leesteksten: minstens 150 verschillende, geen lege, te lange of dubbele', () => {
  const verbod = VERBODEN.map(v => v[1]),
    alles = [...BRIEFJES, ...VOORDEUR, ...Object.values(KRIJT).flat(), ...BANK, ...verbod, ...HALTE, ...PLAQUETTE];
  for (const [kop, regel] of VERBODEN) assert.ok(kop && kop.length <= 28 && regel, `verboden: ${kop}`);
  keur('leesteksten', alles, 115);
  keur('banken', BANK, 75);
  keur('voordeuren', VOORDEUR, 100);
  assert.ok(alles.length >= 150, `maar ${alles.length}`);
});

test('voorbijgangers: minstens 200 regels, kort genoeg voor een wolkje', () => {
  const L = [...Object.values(GEDAAN).flat(), ...Object.values(ERBIJ).flat()];
  keur('straat', L, 100);
  for (const [k, l] of Object.entries(GEDAAN)) assert.ok(l.length >= 4, `${k} heeft te weinig regels`);
  assert.ok(L.length >= 200, `maar ${L.length}`);
});

test('nieuws, kabouters en vogelnamen', () => {
  keur('nieuws', NIEUWS, 110);
  keur('kabouters', KABOUTERS, 110);
  keur('namen', NAMEN, 24);
  for (const g of GROET) assert.ok(g.includes('{n}') && g.length <= 90, g);
  for (const [k, L] of Object.entries(ANDERS)) keur(k, L, 110);
});

test('elk geheim heeft een eigen id, naam, aanwijzing, zin en beloning', () => {
  assert.ok(GEHEIMEN.length >= 20);
  assert.equal(new Set(GEHEIMEN.map(g => g.id)).size, GEHEIMEN.length);
  assert.equal(new Set(GEHEIMEN.map(g => g.naam)).size, GEHEIMEN.length);
  for (const g of GEHEIMEN) {
    for (const k of ['naam', 'tip', 'zin']) assert.ok(g[k]?.trim().length > 3, `${g.id} mist ${k}`);
    assert.ok(g.naam.length <= 40 && g.tip.length <= 140 && g.zin.length <= 120, `${g.id} is te lang`);
    assert.ok(g.euro > 0 || g.extra, `${g.id} geeft niets`);
  }
});

test('elk geheim kan gevonden worden: een toets of een gebeurtenis', () => {
  const code = ['toetsen', 'geheimen', 'lezen', 'kabouters'].map(f => bron(`grap/${f}.js`)).join('\n');
  for (const { id } of GEHEIMEN) assert.ok(code.includes(`'${id}'`), `${id} is nergens te vinden`);
});

test('eigen geheimen van de steden zijn compleet en hebben geen dubbele id', () => {
  const ids = [];
  for (const stad of ['nieuwegein', 'ijsselstein']) {
    const t = readFileSync(new URL(`../../../game/steden/${stad}/fun.js`, import.meta.url), 'utf8'),
      deel = t.slice(t.indexOf('EIGEN_GEHEIM.push('), t.indexOf('EIGEN_TEKST.push(')),
      n = k => [...deel.matchAll(new RegExp(`^    ${k}: '(.+)',$`, 'gm'))].map(m => m[1]);
    ids.push(...n('id'));
    for (const k of ['naam', 'tip', 'zin']) assert.equal(n(k).length, n('id').length, `${stad}: ${k}`);
    assert.ok(n('id').length >= 4);
  }
  assert.equal(new Set([...ids, ...GEHEIMEN.map(g => g.id)]).size, ids.length + GEHEIMEN.length);
});

test('prestaties: geen dubbele id, altijd een naam en een uitleg', () => {
  const R = [...bron('groei/prestaties.js').matchAll(/\bP\(\s*'([^']+)',\s*'([^']*)',\s*'([^']*)',\s*'([^']+)'/g)];
  assert.ok(R.length > 40, `maar ${R.length} gevonden`);
  assert.equal(new Set(R.map(r => r[1])).size, R.length, 'dubbele prestatie');
  for (const [, id, naam, tekst] of R) assert.ok(naam.length > 2 && tekst.length > 5, `${id} mist naam of uitleg`);
});

test('gesprekken: elke keuze komt ergens uit en niets is te lang', () => {
  const ids = new Set();
  for (const [wie, L] of [...Object.entries(BUURTPRAAT), ...Object.entries(MEER)])
    for (const g of L) {
      assert.ok(!ids.has(g.id), `dubbel gesprek ${g.id}`);
      ids.add(g.id);
      assert.ok(g.k.a, `${g.id} heeft geen begin`);
      for (const [k, [tekst, ...keuzes]] of Object.entries(g.k)) {
        assert.ok(tekst.trim() && tekst.length <= 190, `${wie} ${g.id}.${k}: ${tekst.length} tekens`);
        for (const [antwoord, naar] of keuzes) {
          assert.ok(antwoord.length > 1 && antwoord.length <= 48, `${g.id}.${k}: antwoord "${antwoord}"`);
          assert.ok(
            naar === null || naar === undefined || g.k[naar],
            `${g.id}.${k} wijst naar ${naar}, dat bestaat niet`
          );
        }
      }
      const bereik = new Set(['a']);
      for (const k of bereik) for (const [, naar] of g.k[k].slice(1)) if (naar) bereik.add(naar);
      assert.deepEqual(
        Object.keys(g.k).filter(k => !bereik.has(k)),
        [],
        `${g.id}: nooit te horen`
      );
    }
  for (const id of Object.keys(BUURT)) assert.ok(BUURTPRAAT[id]?.length >= 3, `${id} zegt te weinig`);
});

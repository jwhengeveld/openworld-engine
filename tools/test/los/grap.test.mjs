// De teksten en geheimen van spellen/grap: niets leeg, niets te lang, niets dubbel, en elk geheim heeft een naam, een aanwijzing en een manier om gevonden te worden.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const map = '../../../game/spellen/',
  haal = f => import(map + f),
  bron = f => readFileSync(new URL(map + f, import.meta.url), 'utf8');
const TALEN = Object.fromEntries(
    await Promise.all(['nl', 'en'].map(async c => [c, (await haal(`grap/taal/${c}.js`)).default]))
  ),
  NIEUWSBALK = Object.fromEntries(
    await Promise.all(['nl', 'en'].map(async c => [c, (await haal(`extra/taal/${c}.js`)).default.nieuws]))
  ),
  { GEHEIMEN } = await haal('grap/teksten/geheimen.js'),
  { BUURT } = await haal('praat/buurt.js'),
  { BUURTPRAAT } = await haal('praat/buurtpraat.js'),
  { GESPREKKEN } = await haal('praat/gesprekken.js'),
  ZINNEN = Object.fromEntries(
    await Promise.all(['nl', 'en'].map(async c => [c, (await haal(`praat/taal/${c}.js`)).default.gesprek]))
  );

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

for (const [c, G] of Object.entries(TALEN)) {
  const { briefje, voordeur, krijt, bank, halte, plaquette } = G.hangt,
    verboden = G.hangt.verboden.map(v => v.split('|'));
  test(`leesteksten (${c}): minstens 150 verschillende, geen lege, te lange of dubbele`, () => {
    const verbod = verboden.map(v => v[1]),
      alles = [...briefje, ...voordeur, ...Object.values(krijt).flat(), ...bank, ...verbod, ...halte, ...plaquette];
    for (const v of verboden) assert.ok(v.length === 2 && v[0] && v[0].length <= 28 && v[1], `verboden: ${v}`);
    keur('leesteksten', alles, 115);
    keur('banken', bank, 75);
    keur('voordeuren', voordeur, 100);
    assert.ok(alles.length >= 150, `maar ${alles.length}`);
  });

  test(`leesteksten (${c}): evenveel als in het Nederlands, want de plek kiest het nummer`, () => {
    const tel = o => Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.length : tel(v)]);
    assert.deepEqual(tel(G.hangt), tel(TALEN.nl.hangt));
    assert.equal(G.streek.length, 8);
  });

  test(`voorbijgangers (${c}): minstens 200 regels, kort genoeg voor een wolkje`, () => {
    const L = [...Object.values(G.gedaan).flat(), ...Object.values(G.erbij).flat()];
    keur('straat', L, 100);
    for (const [k, l] of Object.entries(G.gedaan)) assert.ok(l.length >= 4, `${k} heeft te weinig regels`);
    assert.ok(L.length >= 200, `maar ${L.length}`);
  });

  test(`nieuws, kabouters en vogelnamen (${c})`, () => {
    keur('nieuws', G.nieuws, 110);
    keur('kabouters', G.kabouters, 110);
    keur('namen', G.namen, 24);
    for (const g of G.groet) assert.ok(g.includes('{n}') && g.length <= 90, g);
    for (const [k, L] of Object.entries(NIEUWSBALK[c])) keur(k, L, 110);
  });

  test(`elk geheim heeft een eigen naam, aanwijzing en zin (${c})`, () => {
    const L = Object.entries(G.geheim);
    assert.deepEqual(L.map(g => g[0]).sort(), GEHEIMEN.map(g => g.id).sort());
    assert.equal(new Set(L.map(g => g[1].naam)).size, L.length);
    for (const [id, g] of L) {
      for (const k of ['naam', 'tip', 'zin']) assert.ok(g[k]?.trim().length > 3, `${id} mist ${k}`);
      assert.ok(g.naam.length <= 40 && g.tip.length <= 140 && g.zin.length <= 120, `${id} is te lang`);
    }
  });
}

test('elk geheim heeft een eigen id, een beloning en leest zijn naam uit de catalogus', () => {
  assert.ok(GEHEIMEN.length >= 20);
  assert.equal(new Set(GEHEIMEN.map(g => g.id)).size, GEHEIMEN.length);
  for (const g of GEHEIMEN) {
    assert.equal(g.naam, TALEN.nl.geheim[g.id].naam);
    assert.ok(g.euro > 0 || g.extra, `${g.id} geeft niets`);
  }
});

test('elk geheim kan gevonden worden: een toets of een gebeurtenis', () => {
  const code = ['toetsen', 'geheimen', 'lezen', 'kabouters'].map(f => bron(`grap/${f}.js`)).join('\n');
  for (const { id } of GEHEIMEN) assert.ok(code.includes(`'${id}'`), `${id} is nergens te vinden`);
});

test('eigen geheimen van de steden zijn compleet en hebben geen dubbele id', async () => {
  const ids = [];
  for (const stad of ['nieuwegein', 'ijsselstein']) {
    const map = `../../../game/steden/${stad}/`,
      t = readFileSync(new URL(map + 'fun.js', import.meta.url), 'utf8'),
      deel = t.slice(t.indexOf('EIGEN_GEHEIM.push('), t.indexOf('EIGEN_TEKST.push(')),
      eigen = [...deel.matchAll(/^    id: '(.+)',$/gm)].map(m => m[1]);
    ids.push(...eigen);
    assert.ok(eigen.length >= 4);
    // de teksten staan in taal/ van de stad, in elke taal alle drie
    for (const taal of ['nl', 'en']) {
      const { geheim } = (await import(`${map}taal/${taal}.js`)).default;
      for (const id of eigen)
        for (const k of ['naam', 'tip', 'zin']) {
          assert.ok(geheim[id]?.[k], `${stad} ${taal}: ${id} mist ${k}`);
          assert.ok(deel.includes(`'geheim.${id}.${k}'`), `${stad}: ${id} leest ${k} niet uit de catalogus`);
        }
    }
  }
  assert.equal(new Set([...ids, ...GEHEIMEN.map(g => g.id)]).size, ids.length + GEHEIMEN.length);
});

test('prestaties: geen dubbele id, in elke taal een naam en een uitleg', async () => {
  const { PRESTATIES } = await haal('groei/prestaties.js');
  assert.ok(PRESTATIES.length > 40, `maar ${PRESTATIES.length} gevonden`);
  assert.equal(new Set(PRESTATIES.map(p => p.id)).size, PRESTATIES.length, 'dubbele prestatie');
  for (const c of ['nl', 'en']) {
    const { prest } = (await haal(`groei/taal/${c}.js`)).default;
    for (const { id } of PRESTATIES)
      assert.ok(prest[id]?.naam.length > 2 && prest[id].tekst.length > 5, `${c}: ${id} mist naam of uitleg`);
  }
});

test('gesprekken: elke keuze komt ergens uit', () => {
  const ids = new Set();
  for (const L of Object.values(GESPREKKEN))
    for (const g of L) {
      assert.ok(!ids.has(g.id), `dubbel gesprek ${g.id}`);
      ids.add(g.id);
      assert.ok(g.k.a, `${g.id} heeft geen begin`);
      for (const [k, keuzes] of Object.entries(g.k))
        for (const [naar] of keuzes)
          assert.ok(naar === null || g.k[naar], `${g.id}.${k} wijst naar ${naar}, dat bestaat niet`);
      const bereik = new Set(['a']);
      for (const k of bereik) for (const [naar] of g.k[k]) if (naar) bereik.add(naar);
      assert.deepEqual(
        Object.keys(g.k).filter(k => !bereik.has(k)),
        [],
        `${g.id}: nooit te horen`
      );
    }
  for (const id of Object.keys(BUURT)) assert.ok(BUURTPRAAT[id]?.length >= 3, `${id} zegt te weinig`);
});

for (const [c, Z] of Object.entries(ZINNEN))
  test(`gesprekken (${c}): bij elke knoop een zin en evenveel antwoorden als in de code, niets te lang`, () => {
    const ids = [];
    for (const [wie, L] of Object.entries(GESPREKKEN))
      for (const g of L) {
        ids.push(g.id);
        assert.deepEqual(Object.keys(Z[g.id] || {}).sort(), Object.keys(g.k).sort(), `${wie} ${g.id}: knopen`);
        for (const [k, keuzes] of Object.entries(g.k)) {
          const [zin, ...antwoorden] = Z[g.id][k];
          assert.equal(antwoorden.length, keuzes.length, `${g.id}.${k}: antwoorden`);
          assert.ok(zin.trim() && zin.length <= 190, `${wie} ${g.id}.${k}: ${zin.length} tekens`);
          for (const a of antwoorden) assert.ok(a.length > 1 && a.length <= 48, `${g.id}.${k}: antwoord "${a}"`);
        }
      }
    assert.deepEqual(Object.keys(Z).sort(), ids.sort());
  });

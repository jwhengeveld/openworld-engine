// Woningen van binnen: de plattegrond volgt het pand, elke kamer is bereikbaar, deuren liggen op de omtrek en een adres verandert nooit.
import { bestanden } from './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const M = '../../../game/engine/wereld/';
const { plattegrond } = await import(M + 'woning/pand.js'),
  { bereik, loopveld, houdBinnen, dichtst } = await import(M + 'woning/lopen.js'),
  { totLijn } = await import(M + 'woning/lopen.js'),
  { midden, celBij } = await import(M + 'woning/omtrek.js'),
  { stijlVan, thuis } = await import(M + 'woning/stijl.js'),
  talen = await Promise.all(['nl', 'en'].map(c => import(M + `../taal/${c}.js`))),
  { rijDeuren } = await import(M + 'tegel/deuren.js');

/** een tegel met één pand: rechthoeken [a0, b0, a1, b1] in meters, eventueel scheefgetrokken; de voordeur zit op (0, 0) */
function pand(vakken, scheef = 0) {
  const v = [],
    ix = [];
  for (const [a0, b0, a1, b1] of vakken) {
    const n = v.length;
    v.push([a0 + b0 * scheef, b0], [a1 + b0 * scheef, b0], [a1 + b1 * scheef, b1], [a0 + b1 * scheef, b1]);
    ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const buf = new ArrayBuffer(v.length * 24),
    S = new Int16Array(buf),
    B = new Int8Array(buf);
  v.forEach(([a, b], i) => {
    S[i * 12] = Math.round(a * 100);
    S[i * 12 + 1] = Math.round(b * 100);
    B[i * 24 + 11] = 1;
  });
  return { k: 0, ox: 0, oz: 0, pand: { v: new Uint8Array(buf), ix } };
}
const deur = (zaad, extra = {}) => ({
  x: 0,
  y: 0,
  z: 0,
  nx: 0,
  nz: 1,
  soort: 'huis',
  kant: 'voor',
  gebouw: 'p',
  pand: 0,
  nr: 0,
  zaad,
  stijl: 1,
  breed: 6,
  diep: 10,
  links: 1.5,
  rechts: 4.5,
  ...extra,
});
const achterdeur = (a, b) => deur(1, { kant: 'achter', x: a, z: -b, nz: -1 });
const HUIZEN = {
  rijtjeshuis: [pand([[-1.2, 0, 4.2, 9.5]]), achterdeur(2, 9.5), 51.3],
  'L-vormig huis': [
    pand([
      [-2, 0, 8, 7],
      [4, 7, 8, 13],
    ]),
    achterdeur(6, 13),
    94,
  ],
  'scheef huis': [pand([[-2, 0, 6, 9]], 0.3), achterdeur(5, 9), 72],
  'klein huis': [pand([[-1.5, 0, 3, 6]]), achterdeur(1, 6), 27],
};
for (const [naam, [t, achter, m2]] of Object.entries(HUIZEN))
  for (const zaad of [3, 77, 1234, 9871])
    test(`${naam}, adres ${zaad}`, () => {
      const d = deur(zaad),
        P = plattegrond(t, d, [d, achter]),
        { R, id } = P;
      // geen gaten en geen overlap: elke cel van het pand hoort bij precies één kamer
      const keer = new Uint8Array(R.cel.length);
      for (const k of P.kamers) for (const c of k.cellen) keer[c]++;
      for (let c = 0; c < keer.length; c++) assert.equal(keer[c], R.cel[c] ? 1 : 0);
      for (const k of P.kamers) for (const c of k.cellen) assert.equal(id[c], k.nr);
      assert.ok(Math.abs(P.m2 - m2) < m2 * 0.12, `${P.m2} m2 in plaats van ${m2}`);
      // de deuren liggen op de buitenmuur
      assert.equal(P.deuren.length, 2, 'voordeur en achterdeur');
      for (const q of P.deuren) assert.ok(Math.min(...P.buiten.map(m => totLijn(q.a, q.b, m)[0])) < 0.3);
      // vanaf de voordeur kom je in elke kamer en bij de achterdeur
      const muren = [...P.buiten, ...P.muren],
        veld = loopveld(R, muren, []),
        [v, a] = P.deuren,
        af = bereik(R, veld, v.a + v.na * 0.7, v.b + v.nb * 0.7);
      for (const k of P.kamers)
        assert.ok(
          k.cellen.some(c => af[c] >= 0),
          `${k.soort} is onbereikbaar`
        );
      assert.ok(af[dichtst(R, veld, a.a + a.na * 0.7, a.b + a.nb * 0.7)] >= 0);
      // hetzelfde adres ziet er altijd hetzelfde uit
      assert.deepEqual([...plattegrond(t, d, [d, achter]).id], [...id]);
      // wie wild rondloopt komt nooit buiten de muren
      let p = [v.a + v.na * 0.7, v.b + v.nb * 0.7],
        s = zaad;
      for (let i = 0; i < 3000; i++) {
        s = (s * 48271) % 2147483647;
        const h = (s / 2147483647) * 6.283;
        p = houdBinnen(R, muren, [], [p[0] + Math.cos(h) * 0.3, p[1] + Math.sin(h) * 0.3], p);
        const c = dichtst(R, R.cel, ...p, 0.3);
        assert.ok(c >= 0 && Math.hypot(midden(R, c)[0] - p[0], midden(R, c)[1] - p[1]) < 0.26);
      }
    });
/** kamers waar je vanuit kamer nr zonder om te lopen komt */
const naastDeur = (P, nr) => P.doorgangen.filter(g => g.p === nr || g.q === nr).map(g => (g.p === nr ? g.q : g.p));
test('een gewoon huis begint met een gang, met de trap erin', () => {
  for (const [naam, [t, achter]] of Object.entries(HUIZEN))
    for (let zaad = 1; zaad < 40; zaad++) {
      const d = deur(zaad * 31),
        P = plattegrond(t, d, [d, achter]),
        [v] = P.deuren,
        k = P.kamers.find(k => k.nr === P.id[celBij(P.R, v.a + v.na * 0.5, v.b + v.nb * 0.5)]);
      if (naam === 'klein huis') continue; // die mag direct in de kamer uitkomen
      assert.equal(k.soort, 'gang', naam);
      assert.ok(P.dienst, `${naam} zonder trap`);
      // vanuit de gang kom je door de deuren in elke andere kamer, en minstens de woonkamer of de keuken zit eraan vast
      const gehad = new Set([k.nr]);
      for (const n of gehad) for (const q of naastDeur(P, n)) gehad.add(q);
      for (const q of P.kamers) assert.ok(gehad.has(q.nr), `${naam}: ${q.soort} is niet bereikbaar vanuit de gang`);
      const naast = naastDeur(P, k.nr).map(n => P.kamers.find(q => q.nr === n).soort);
      assert.ok(
        naast.some(q => /woonkamer|keuken|alles/.test(q)),
        `${naam}: gang komt uit op ${naast}`
      );
      // naast de trap houd je een pad van 1 tot 1,75 meter over (in een scheef huis iets meer)
      const j = Math.round((P.dienst.b0 + 1 - P.R.b0) / 0.25),
        pad = k.cellen.filter(c => Math.floor(c / P.R.nx) === j && !P.dienst.cellen.has(c)).length * 0.25;
      assert.ok(pad >= 1 && pad <= (naam === 'scheef huis' ? 2.25 : 1.75), `${naam}: pad van ${pad} m`);
    }
});
test('achter de deur van een flat ligt een hal met een deur naar een woning', () => {
  const t = pand([[-9, 0, 9, 12]]);
  for (let zaad = 1; zaad < 30; zaad++) {
    const d = deur(zaad * 17, { soort: 'flat', links: 9, rechts: 9, breed: 18, diep: 12 }),
      P = plattegrond(t, d, [d]),
      hal = P.kamers.find(k => k.soort === 'hal');
    assert.ok(hal && P.dienst);
    assert.equal(naastDeur(P, hal.nr).length, 1);
  }
});
test('een deur blijft altijd binnen zijn gevel', () => {
  for (const W of [3, 4.5, 5.4, 6, 9, 14, 27])
    for (let sd = 0; sd < 255; sd += 7)
      for (const q of [].concat(rijDeuren(W, sd) || [])) {
        const c = q.c ?? q;
        if (typeof c === 'number') assert.ok(Math.abs(c) <= W, `${c} op een gevel van ${W}`);
      }
});
test('stijl en bewoners horen vast bij het adres', () => {
  const namen = new Set();
  let open = 0;
  for (let z = 1; z < 400; z++) {
    const d = deur(z * 13);
    namen.add(stijlVan(d).naam);
    assert.equal(stijlVan(d), stijlVan({ ...d }));
    assert.equal(thuis(d, 14, 2), thuis(d, 14, 2));
    assert.notEqual(thuis(d, 3), 'thuis');
    if (thuis(d, 19) === 'thuis') open++;
  }
  assert.equal(namen.size, 6);
  assert.ok(open > 260 && open < 380, `${open} van 399 thuis`);
});
test('teksten zijn kort en komen niet dubbel voor', () => {
  for (const { default: q } of talen) {
    const alle = Object.values(q.thuis).flat();
    assert.ok(alle.length > 40);
    assert.equal(new Set(alle).size, alle.length);
    for (const t of alle) assert.ok(t.length > 3 && t.length < 100, t);
  }
});

test('huizen in het echt: een voordeur die je kunt bereiken, en binnen geen kamer dichtgezet', async () => {
  const fs = await import('node:fs'),
    zlib = await import('node:zlib'),
    { tegelUit } = await import(M + 'tegel.js'),
    { tegelDeuren } = await import(M + 'deuren.js'),
    { bouwWoning } = await import(M + 'woning/bouwen.js'),
    { DR } = await import(M + 'kamer/drukwerk.js'),
    { laadWaren } = await import(M + '../bouw/waren.js'),
    map = new URL('../../../game/steden/nieuwegein/data/t/', import.meta.url);
  // het drukwerk (platen aan de muur) komt anders uit de browser
  for (const k of ['affiche', 'scherm', 'mobiel', 'spec', 'blad', 'kaart'])
    DR[k] = Array.from({ length: 24 }, () => [0, 0, 1, 1]);
  bestanden.set('waren.bin', fs.readFileSync(new URL('../../../game/data/waren.bin', import.meta.url)));
  bestanden.set('waren.webp', new Uint8Array(4));
  globalThis.createImageBitmap ??= async () => ({ width: 4, height: 4, close() {} });
  await laadWaren();
  let huizen = 0,
    dicht = 0,
    gebouwd = 0;
  for (const naam of ['0_6.bin', '0_7.bin', '-3_-3.bin']) {
    let b = fs.readFileSync(new URL(naam, map));
    if (b[0] === 31) b = zlib.gunzipSync(b);
    const t = tegelUit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    t.k = naam;
    const L = tegelDeuren(t);
    for (let i = 0; i < t.deur.length; i += 18)
      if (t.deur[i + 5] === 0 && !t.deur[i + 14]) {
        huizen++;
        if (!t.deur[i + 16]) dicht++;
      }
    for (const d of L.filter(d => d.kant === 'voor' && d.soort === 'huis').slice(0, 6)) {
      const I = bouwWoning(t, d, L, () => true, false);
      let q;
      while (!(q = I.next()).done);
      const w = q.value;
      if (!w) continue;
      gebouwd++;
      const v = w.P.deuren[0],
        af = bereik(w.P.R, w.veld, v.a + v.na * 0.7, v.b + v.nb * 0.7);
      for (const k of w.P.kamers)
        assert.ok(k.cellen.some(c => af[c] >= 0), `${naam} ${d.gebouw}: ${k.soort} is dichtgezet`); // prettier-ignore
    }
  }
  assert.ok(huizen > 100 && dicht <= huizen * 0.02, `${dicht} van ${huizen} voordeuren onbereikbaar`);
  assert.ok(gebouwd > 12);
});

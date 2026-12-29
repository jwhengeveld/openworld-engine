// Rekenwerk van de omgevingsklank: van afstanden tot de muren naar echo en galm.
import test from 'node:test';
import assert from 'node:assert/strict';

const { GRENS, straal, leesRuimte, klankVan, nieuweLijn, schuif } =
  await import('../../../game/engine/geluid/ruimte.js');
const VER = 60;
/** meet een rechthoek van muren rond de speler: afstanden naar noord, oost, zuid en west (Infinity = open) */
const doos = (no, oo, zu, we, n = 24) =>
  Array.from({ length: n }, (_, i) => {
    const [x, z] = straal(i, n);
    return Math.min(z < 0 ? no / -z : zu / z, x > 0 ? oo / x : we / -x, VER);
  });
const klank = (a, o) => klankVan(leesRuimte(a, { ver: VER, ...o }));
const veld = doos(Infinity, Infinity, Infinity, Infinity),
  straatje = doos(Infinity, 7, Infinity, 9),
  steeg = doos(Infinity, 1.5, Infinity, 2),
  plein = doos(35, 40, 38, 30);
const som = L => L.reduce((s, q) => s + q.g, 0),
  galm = K => K.galm.kort + K.galm.lang + K.galm.kamer;

test('elke soort plek wordt herkend', () => {
  const soort = (a, o) => leesRuimte(a, { ver: VER, ...o }).soort;
  assert.equal(soort(veld), 'veld');
  assert.equal(soort(straatje), 'straat');
  assert.equal(soort(steeg), 'steeg');
  assert.equal(soort(plein), 'plein');
  assert.equal(soort(veld, { dak: 1 }), 'viaduct');
  assert.equal(soort(plein, { dak: 1, garage: true }), 'garage');
  assert.equal(soort(veld, { binnen: 90 }), 'kamer');
});

test('open veld is droog, een straat kort, een viaduct lang', () => {
  assert.equal(som(klank(veld).lijnen), 0);
  assert.equal(galm(klank(veld)), 0);
  assert.ok(galm(klank(steeg)) > galm(klank(straatje)));
  assert.ok(galm(klank(straatje)) > galm(klank(plein)));
  assert.ok(klank(straatje).duur < 0.8);
  assert.ok(klank(veld, { dak: 1 }).duur > 1.2);
  assert.ok(klank(veld, { binnen: 90 }).duur < 0.4);
});

test('de vertraging volgt uit de afstand, per kant apart', () => {
  const L = klank(straatje).lijnen;
  assert.equal(L[0].g, 0);
  assert.equal(L[2].g, 0);
  assert.ok(Math.abs(L[1].t - 14 / 343) < 0.002);
  assert.ok(Math.abs(L[3].t - 18 / 343) < 0.002);
  assert.ok(L[1].g > L[3].g);
});

test('binnen klinkt de straat zachter en doffer', () => {
  const K = klank(veld, { binnen: 90 });
  assert.ok(K.straat.lpf < 1000 && K.straat.g < 0.6);
  assert.equal(klank(straatje).straat.g, 1);
});

test('nooit NaN en nooit boven de grens, ook niet bij rare invoer', () => {
  const raar = [NaN, -5, 0, 1e-9, Infinity, -Infinity, undefined, 3, 60, 1e12];
  for (let r = 0; r < 4000; r++) {
    const a = Array.from({ length: r % 2 ? 24 : 8 }, () =>
      r % 3 ? Math.random() * 70 : raar[(Math.random() * raar.length) | 0]
    );
    const o = {
      dak: [0, 0.4, 1, NaN, 5][r % 5],
      dakhoogte: [4, NaN, -2, 90][r % 4],
      garage: r % 7 === 0,
      hal: r % 11 === 0,
      binnen: [0, 0, 90, 1e9, NaN][(r >> 2) % 5],
    };
    const K = klank(a, o);
    for (const q of K.lijnen) {
      assert.ok(q.t >= GRENS.tMin && q.t <= GRENS.tMax && Number.isFinite(q.lpf));
      assert.ok(q.g >= 0 && q.g <= 0.3);
    }
    for (const g of Object.values(K.galm)) assert.ok(g >= 0 && g <= GRENS.galm);
    assert.ok(som(K.lijnen) <= GRENS.lijnen + 1e-9 && galm(K) <= GRENS.galm + 1e-9);
    assert.ok(Number.isFinite(K.duur));
  }
});

test('een echolijn schuift rustig en verspringt alleen als hij stil is', () => {
  const l = nieuweLijn(),
    dt = 0.05;
  schuif(l, { t: 0.05, g: 0.2 }, dt);
  assert.ok(l.spring && l.t === 0.05 && l.g === 0.2);
  // klein verschil: meeschuiven, hooguit 5 procent
  let vorig = l.t;
  schuif(l, { t: 0.058, g: 0.2 }, dt);
  assert.ok(!l.spring && l.t - vorig <= 0.05 * dt + 1e-12 && l.g === 0.2);
  // grote sprong: eerst stil
  let stil = 0;
  for (let k = 0; k < 20; k++) {
    vorig = l.t;
    schuif(l, { t: 0.2, g: 0.2 }, dt);
    if (l.spring) break;
    assert.equal(l.g, 0);
    assert.equal(l.t, vorig);
    stil += dt;
  }
  assert.ok(l.spring && l.t === 0.2 && stil >= 0.19, `stil: ${stil}`);
});

test('schuiven met willekeurige wensen blijft binnen de grenzen', () => {
  const l = nieuweLijn();
  for (let k = 0; k < 5000; k++) {
    const g = l.g,
      t = l.t;
    schuif(l, { t: k % 50 ? Math.random() * 0.5 : NaN, g: k % 7 ? Math.random() * 0.4 : 0 }, k % 90 ? 0.05 : NaN);
    assert.ok(l.t >= GRENS.tMin && l.t <= GRENS.tMax && l.g >= 0 && l.g <= 0.3);
    if (Math.abs(l.t - t) > 0.0026) assert.equal(g, 0, 'verspringt terwijl hij klinkt');
  }
});

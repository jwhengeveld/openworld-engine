// Een hele plaats in de browser bouwen (engine/maak): welk gebied, welke straten, en gave naden tussen kaartbladen en vakken. Er worden geen kaartgegevens opgehaald.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { opBlad } = await import('../../../game/engine/maak/bronnen.js');
const { gebied, aanvullen, kaal, controle } = await import('../../../game/engine/maak/straten.js');
const { grondTegel, kleurVlakken } = await import('../../../game/engine/maak/grond.js');
const { opp } = await import('../../../game/engine/maak/meetkunde.js');

/** een dorp als rooster: n bij n straten, 100 m uit elkaar, met de linkeronderhoek op (x, y) */
const dorp = (x, y, n, naam) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const l = (n - 1) * 100,
      d = (i >> 1) * 100;
    return { n: `${naam} ${i}`, g: [i % 2 ? [x, y + d, x + l, y + d] : [x + d, y, x + d, y + l]] };
  });
const raakt = (T, x, y) => T.some(t => t[0] === Math.floor(x / 250) && t[1] === Math.floor(y / 250));

test('een schuine weg over de rand van een kaartblad houdt zijn richting', () => {
  // een baan van 0,1 breed onder 45 graden die rechts het blad uit loopt
  const [r] = opBlad([[0.8, 0.8, 0.9, 0.8, 1.2, 1.1, 1.1, 1.1]], 3);
  for (let i = 0; i < r.length; i += 2) {
    const d = r[i] - r[i + 1];
    assert.ok(r[i] <= 1 && r[i + 1] <= 1, 'binnen het blad');
    assert.ok(d >= -1e-9 && d <= 0.1 + 1e-9, `(${r[i]}, ${r[i + 1]}) ligt buiten de baan`);
  }
  assert.ok(Math.abs(Math.abs(opp(r)) - 0.015) < 1e-9, 'precies het deel dat op het blad ligt');
});

test('twee kaartbladen samen dekken een vlak een keer', () => {
  const p = [0.7, 0.2, 1.4, 0.5, 1.3, 0.9, 0.6, 0.6],
    links = opBlad([p], 3),
    rechts = opBlad([p.map((v, i) => (i % 2 ? v : v - 1))], 3),
    som = [...links, ...rechts].reduce((s, r) => s + Math.abs(opp(r)), 0);
  assert.ok(Math.abs(som - Math.abs(opp(p))) < 1e-9);
});

test('lijnen worden op de rand geknipt en punten van de buren vervallen', () => {
  assert.deepEqual(opBlad([[0.5, 0.5, 1.5, 0.5, 1.5, 0.75, 0.5, 0.75]], 2), [
    [0.5, 0.5, 1, 0.5],
    [1, 0.75, 0.5, 0.75],
  ]);
  assert.deepEqual(opBlad([[-0.01, 0.4]], 1), []);
  assert.deepEqual(opBlad([[0.3, 0.4]], 1), [[0.3, 0.4]]);
});

test('een plaats die past komt er helemaal in', () => {
  const L = dorp(-1000, -1000, 25, 'Weg'),
    g = gebied(L, 400);
  assert.equal(g.hoe, 'heel');
  for (const s of L) for (const p of s.g) assert.ok(raakt(g.T, p[0], p[1]) && raakt(g.T, p[2], p[3]), s.n);
});

test('begin je bij een gehucht, dan hoort het dorp erbij, met een strook ertussen', () => {
  const L = [...dorp(-150, -150, 4, 'Buurt'), ...dorp(-3000, -2500, 14, 'Dorp')],
    g = gebied(L, 400);
  assert.ok(raakt(g.T, 0, 0) && raakt(g.T, -2500, -2000), 'gehucht en dorp');
  const S = new Set(g.T.map(String)),
    Q = [g.T[0]],
    er = new Set([String(g.T[0])]);
  for (const [x, y] of Q)
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++) {
        const t = [x + i, y + j];
        if (S.has(String(t)) && !er.has(String(t))) {
          er.add(String(t));
          Q.push(t);
        }
      }
  assert.equal(er.size, S.size, 'aan een stuk');
});

test('een grote stad wordt begrensd rond het beginpunt', () => {
  const g = gebied(dorp(-6000, -6000, 121, 'Straat'), 400);
  assert.equal(g.hoe, 'deel');
  assert.equal(g.T.length, 400);
  assert.ok(raakt(g.T, 0, 0));
  assert.ok(g.T.every(t => Math.hypot(...t) < 14));
});

test('namen vergelijken zonder afkortingen en leestekens', () => {
  assert.equal(kaal('Dr. Slotemaker de Bruïnestraat'), kaal('Doctor Slotemaker de Bruinestraat'));
  assert.equal(kaal('Mr. Heemskerkstraat'), kaal('Meester Heemskerkstraat'));
  assert.notEqual(kaal('Dorpsstraat'), kaal('Dorpsweg'));
});

test('een naamloze weg krijgt zijn naam en een weg die ontbreekt komt erbij', () => {
  const O = [
      { type: 'way', p: [0, 0, 100, 0], tags: { highway: 'residential' } },
      { type: 'way', p: [0, 50, 100, 50], tags: { highway: 'residential', name: 'Bestaat' } },
    ],
    [naam, nieuw] = aanvullen(
      O,
      [
        { n: 'Lindelaan', g: [[0, 1, 100, 1]] },
        { n: 'Bestaat', g: [[0, 50, 100, 50]] },
        { n: 'Solkuillaan', g: [[0, 200, 100, 200]] },
      ],
      () => true
    );
  assert.deepEqual([naam, nieuw], [['Lindelaan'], ['Solkuillaan']]);
  assert.equal(O[0].tags.name, 'Lindelaan');
  assert.ok(O.some(w => w.bag && w.tags.name === 'Solkuillaan'));
});

test('de controle noemt een straat die niet in de stad staat', () => {
  const K = {
      names: ['', 'Lindelaan'],
      edges: [{ n: 1, k: 4, q: [0, 0, 100, 0] }],
      op: () => 10,
      opTop: () => 0,
      dichtst: () => null,
    },
    r = controle(K, [], [{ n: 'Lindelaan', g: [[0, 0, 100, 0]] }, { n: 'Weglaan', g: [[0, 200, 100, 200]] }], () => true); // prettier-ignore
  assert.equal(r.bron, 2);
  assert.equal(r.stad, 1);
  assert.match(r.mist.join(), /Weglaan/);
});

test('de grond is overal dicht, ook met een smalle strook langs de rand van een blok', () => {
  // de grens ligt net naast een blokrand (12,5 m) en loopt een beetje scheef
  const g = [100.3, 0, 100.1, 250],
    vlak = { op: () => 0, bij: () => 0 },
    K = {
      hek: [],
      land: vlak,
      peil: vlak,
      op: () => 10,
      opTop: () => 0,
      vl: [
        { R: [[-5, 0, g[0], g[1], g[2], g[3], -5, 250]], k: 10, n: 0 },
        { R: [[g[0], g[1], 255, 0, 255, 250, g[2], g[3]]], k: 11, n: 0 },
      ],
    };
  kleurVlakken(K, () => 0.5);
  const { G } = grondTegel(K, 0, 0),
    d = new DataView(G.v.buffer);
  let som = 0;
  for (let t = 0; t < G.ix.length; t += 3) {
    if (d.getUint8(G.ix[t] * 16 + 15) >= 24) continue; // banden en randen liggen eroverheen
    som += Math.abs(opp([0, 1, 2].flatMap(i => [0, 2].map(o => d.getInt16(G.ix[t + i] * 16 + o, true) / 100))));
  }
  assert.ok(Math.abs(som - 62500) < 1, `${som.toFixed(1)} m2 van de 62500`);
});

test('stukken van een vlak uit twee kaartbladen krijgen dezelfde kleur', () => {
  let n = 0;
  const K = {
    foto: () => [(n += 7) % 200, 90, 80],
    vl: [0, 10, 40].map((x, i) => ({
      R: [[x, 0, x + 10, 0, x + 10, 10, x, 10]],
      k: 1,
      n: 0,
      id: i < 2 ? 'weg' : 'ander',
    })),
  };
  kleurVlakken(K, Math.random);
  assert.deepEqual(K.vl[0].kl, K.vl[1].kl);
  assert.notDeepEqual(K.vl[0].kl, K.vl[2].kl);
});

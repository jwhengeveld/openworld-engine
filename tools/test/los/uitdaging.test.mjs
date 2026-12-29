// Losse toets: een uitdaging in een link verpakken, weer uitpakken en afspelen, en kapotte links afwijzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { verpak, pakUit, schoonNaam, opTijd, tijdBij, volgAfstand } from '../../../game/spellen/race/uitdaagcode.js';

/** een rit van `sec` seconden met bochten, om de 0,15 s zoals de race hem opneemt */
function rit(sec) {
  const S = [];
  let x = 438,
    z = 432,
    h = 0;
  for (let t = 0; t < sec; t += 0.15) {
    const v = 38 + 14 * Math.sin(t / 5);
    h += 0.15 * (0.5 * Math.sin(t / 3.1) + 0.25 * Math.sin(t / 1.7));
    x += Math.cos(h) * v * 0.15;
    z -= Math.sin(h) * v * 0.15;
    S.push([+t.toFixed(2), +x.toFixed(2), 1, +z.toFixed(2), +h.toFixed(3)]);
  }
  return S;
}
const uit = (sec, extra = {}) => {
  const samples = rit(sec);
  return {
    stad: 'nieuwegein',
    baan: 'vreeswijk2',
    auto: 'mustang',
    naam: 'Sam 2',
    tijd: Math.round((samples.at(-1)[0] + 0.05) * 10) / 10,
    len: Math.round(sec * 38),
    tussen: Array.from({ length: 12 }, (_, i) => Math.round(((i + 1) / 12) * sec * 10) / 10 - 0.2),
    samples,
    ...extra,
  };
};
const BASIS = 'https://voorbeeld.example/?stad=nieuwegein&mode=race#u='.length;

for (const sec of [60, 120, 300])
  test(`rit van ${sec} s: heen en terug, en de lengte van de link`, async () => {
    const u = uit(sec),
      { code, stap } = await verpak(u, 1990 - BASIS),
      v = await pakUit(code);
    assert.ok(stap > 0, 'de rit past in de link');
    assert.ok(BASIS + code.length < 2000);
    console.log(`  ${sec} s: link ${BASIS + code.length} tekens, een punt per ${stap / 100} s`);
    for (const k of ['stad', 'baan', 'auto', 'naam', 'tijd', 'len']) assert.equal(v[k], u[k]);
    assert.deepEqual(v.tussen, u.tussen);
    let som = 0,
      max = 0;
    for (const s of u.samples) {
      const p = opTijd(v.rit, s[0]),
        d = Math.hypot(p[0] - s[1], p[1] - s[3]);
      som += d;
      max = Math.max(max, d);
    }
    console.log(`  afwijking gemiddeld ${(som / u.samples.length).toFixed(2)} m, grootste ${max.toFixed(2)} m`);
    assert.ok(som / u.samples.length < 1.5);
    assert.ok(max < 8);
    assert.equal(v.onmogelijk, false);
  });

test('zonder persen van de browser werkt het ook', async () => {
  const Maker = globalThis.CompressionStream;
  globalThis.CompressionStream = undefined;
  try {
    const { code } = await verpak(uit(120), 1900);
    assert.equal(code[0], 'p');
    assert.ok((await pakUit(code)).rit);
  } finally {
    globalThis.CompressionStream = Maker;
  }
});

test('een rit die niet past of niet af is: alleen de tijden', async () => {
  const kort = await verpak(uit(300), 300);
  assert.equal(kort.stap, 0);
  const v = await pakUit(kort.code);
  assert.equal(v.rit, null);
  assert.equal(v.tussen.length, 12);
  assert.equal((await verpak(uit(60, { tijd: 90 }), 1900)).stap, 0);
  assert.equal((await verpak(uit(60, { samples: null }), 1900)).stap, 0);
});

test('een onmogelijk snelle tijd is te lezen maar gemerkt', async () => {
  const v = await pakUit((await verpak(uit(60, { len: 20000 }))).code);
  assert.equal(v.onmogelijk, true);
});

/** zelf een code in elkaar zetten, met een kloppende controlesom: zo komen ook de grenzen zelf aan bod */
function maak(B) {
  let h = 2166136261;
  for (const b of B) h = Math.imul(h ^ b, 16777619) >>> 0;
  return 'p' + Buffer.from([...B, (h >> 8) & 255, h & 255]).toString('base64url');
}
const getal = v => {
  const B = [];
  for (; v > 127; v = Math.floor(v / 128)) B.push((v & 127) | 128);
  return [...B, v];
};
const tekst = s => [...getal(Buffer.byteLength(s)), ...Buffer.from(s)];
const zelf = ({ naam = 'Sam', tijd = 600, len = 3000, tussen = [], rest = [0] } = {}) =>
  maak([
    1,
    ...tekst('nieuwegein'),
    ...tekst('vreeswijk2'),
    ...tekst('mustang'),
    ...tekst(naam),
    ...getal(tijd),
    ...getal(len),
    ...getal(tussen.length),
    ...tussen.flatMap(getal),
    ...rest,
  ]);

test('kapotte en kwaadaardige links worden afgewezen, zonder fout', async () => {
  const goed = (await verpak(uit(60))).code;
  assert.ok(await pakUit(zelf()));
  const fout = {
    leeg: '',
    geen: undefined,
    'te lang': 'p' + 'A'.repeat(9000),
    'verkeerde tekens': 'z<script>alert(1)</script>',
    'onbekend soort': 'q' + goed.slice(1),
    afgekapt: goed.slice(0, goed.length >> 1),
    'een teken anders': goed.slice(0, 30) + (goed[30] === 'A' ? 'B' : 'A') + goed.slice(31),
    rommel: 'z' + 'abcdefgh'.repeat(20),
    'opgeblazen (pakt uit tot 5 MB)': 'z' + deflateRawSync(Buffer.alloc(5e6)).toString('base64url'),
    'opmaak in de naam': zelf({ naam: '<img src=x onerror=alert(1)>' }),
    'naam met aanhalingstekens': zelf({ naam: 'a"b' }),
    'naam te lang': zelf({ naam: 'a'.repeat(30) }),
    'naam leeg': zelf({ naam: '' }),
    'tijd nul': zelf({ tijd: 0 }),
    'tijd van een dag': zelf({ tijd: 864000 }),
    'lengte nul': zelf({ len: 0 }),
    'lengte te groot': zelf({ len: 1e7 }),
    'te veel tussentijden': zelf({ tussen: Array(300).fill(1) }),
    'tussentijd na de finish': zelf({ tussen: [900] }),
    'te veel punten': zelf({ rest: [...getal(50), ...getal(100000)] }),
    'punten passen niet bij de tijd': zelf({ rest: [...getal(50), ...getal(5), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }),
    'een sprong van een kilometer': zelf({
      tijd: 50,
      rest: [...getal(100), ...getal(6), 0, 0, ...getal(4000), 0, 0, 0, 0, 0, 0, 0, 0, 0],
    }),
    'rommel erachter': zelf({ rest: [0, 1, 2, 3] }),
  };
  for (const [wat, code] of Object.entries(fout)) assert.equal(await pakUit(code), null, wat);
});

test('naam schoonmaken', () => {
  assert.equal(schoonNaam('  Zoë   de  <b>Vries</b>! '), 'Zoë de bVriesb');
  assert.equal(schoonNaam('🚗'), '');
  assert.ok(schoonNaam('a'.repeat(40)).length <= 14);
});

test('wanneer was de ander hier', () => {
  const M = [-3, 0, 50, 50, 150],
    T = [0, 1, 2, 3, 5];
  assert.equal(tijdBij(M, T, -10), 0);
  assert.equal(tijdBij(M, T, 25), 1.5);
  assert.equal(tijdBij(M, T, 100), 4);
  assert.equal(tijdBij(M, T, 151), null);
});

test('het soort gaat mee: straatrace of kartbaan', async () => {
  assert.equal((await pakUit((await verpak(uit(60))).code)).soort, 'race');
  const k = await verpak(uit(90, { soort: 'kart', baan: 'park', auto: 'vlot' }));
  const v = await pakUit(k.code);
  assert.deepEqual([v.soort, v.baan, v.auto], ['kart', 'park', 'vlot']);
  assert.equal(await pakUit(maak([3, ...tekst('nieuwegein')])), null);
});

/** een rond baantje van 400 punten, 2 m uit elkaar */
const rond = (() => {
  const n = 400,
    r = (n * 2) / (2 * Math.PI);
  return {
    n,
    len: n * 2,
    rond: true,
    x: Array.from({ length: n }, (_, i) => r * Math.cos((i / n) * 2 * Math.PI)),
    z: Array.from({ length: n }, (_, i) => r * Math.sin((i / n) * 2 * Math.PI)),
  };
})();

test('afstand langs de baan telt door over rondes, zonder poorten', () => {
  let s = null;
  const r = rond.len / (2 * Math.PI),
    bij = (m, zij = 0) => {
      const h = (m / rond.len) * 2 * Math.PI;
      s = volgAfstand(rond, s, (r + zij) * Math.cos(h), (r + zij) * Math.sin(h));
      return s.m;
    };
  assert.ok(Math.abs(bij(-8) + 8) < 2, 'op het startveld sta je onder nul');
  for (let m = 0; m <= 2.5 * rond.len; m += 7) bij(m, 3);
  assert.ok(Math.abs(s.m - 2.5 * rond.len) < 10, 'tweeënhalve ronde gereden');
  const was = s.m;
  assert.equal(bij(2.5 * rond.len + 10, 80), was, 'ver naast de baan blijft de stand staan');
  assert.ok(Math.abs(bij(2.5 * rond.len + 250) - (2.5 * rond.len + 250)) < 4, 'een stuk verder weer op de baan');
  assert.ok(Math.abs(bij(2.5 * rond.len + 200) - (2.5 * rond.len + 200)) < 4, 'teruggezet');
});

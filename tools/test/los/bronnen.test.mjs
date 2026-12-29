// Bronnen en stadspakketten: uitwijken naar de volgende bron, alleen het verschil ophalen, en alles afwijzen wat een vreemd pakket niet mag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  kijkLijst,
  padFout,
  inhoudFout,
  schoneStad,
  vergelijk,
  GRENZEN,
} from '../../../game/engine/kern/bron/nakijken.js';
import { leesAdres } from '../../../game/engine/kern/bron/adres.js';
import { zetBronnen, haalUitBron, uitBron, metBron, bronAdres } from '../../../game/engine/kern/bron/bronnen.js';
import { zonderCommentaar } from '../../licht/klein.mjs';

const bytes = t => new TextEncoder().encode(t),
  hash = b => createHash('sha256').update(b).digest('hex').slice(0, 16),
  regel = (pad, b) => ({ pad, grootte: b.length, hash: hash(b) });
const STAD = {
  id: 'proefdorp',
  naam: 'Proefdorp',
  plek: [52, 5],
  tegel: 250,
  venster: { x: -500, z: -500, w: 1000, h: 1000 },
};
const pakket = (meer = [], over = {}) => ({
  formaat: 1,
  id: 'proefdorp',
  naam: 'Proefdorp',
  versie: '1.0.0',
  engineMin: '2.0.0',
  licentie: 'CC0',
  bestanden: [regel('stad.json', bytes(JSON.stringify(STAD))), ...meer],
  ...over,
});
const fouten = (p, o = { engine: '2.3.0' }) => kijkLijst(p, o).fouten.join(' | ');

test('een goed pakket mag', () => {
  const k = kijkLijst(pakket([regel('data/net.bin', bytes('net'))]), { engine: '2.3.0' });
  assert.deepEqual(k.fouten, []);
  assert.equal(k.bestanden.length, 2);
});

test('paden mogen de map van de stad niet verlaten', () => {
  for (const p of ['../x.json', 'data/../../x.bin', '/etc/x.json', 'C:\\x.bin', 'https://x.nl/a.bin', 'a\\..\\b.bin'])
    assert.ok(padFout(p), p);
  for (const p of ['data/%2e%2e/x.bin', 'data//x.bin', './x.bin', '.git/x.json', 'data/x.bin?y', 'data/con.bin', ''])
    assert.ok(padFout(p), p);
  for (const p of ['stad.json', 'data/t/-3_12.bin', 'data/ver_-1_0.bin']) assert.equal(padFout(p), undefined, p);
  assert.match(fouten(pakket([regel('../../main.json', bytes('x'))])), /verlaat/);
});

test('code: naast stad.json blijft hij achter, tussen de gegevens keurt hij het pakket af', () => {
  const k = kijkLijst(pakket([regel('stad.js', bytes('alert(1)'))]), { engine: '2.3.0' });
  assert.deepEqual(k.fouten, []);
  assert.deepEqual(k.code, ['stad.js']);
  assert.ok(!k.bestanden.some(b => b.pad.endsWith('.js')));
  assert.match(fouten(pakket([regel('data/x.js', bytes('alert(1)'))])), /code tussen de gegevens/);
  for (const p of ['x.html', 'x.svg', 'x.wasm', 'x.css', 'x'])
    assert.match(fouten(pakket([regel(p, bytes('x'))])), /niet mag/, p);
});

test('grootte, versie, naam en controlegetal', () => {
  const groot = { pad: 'data/a.bin', grootte: GRENZEN.bestand + 1, hash: 'a'.repeat(16) };
  assert.match(fouten(pakket([groot])), /te groot/);
  const veel = Array.from({ length: 13 }, (_, i) => ({ ...groot, pad: `data/${i}.bin`, grootte: GRENZEN.bestand }));
  assert.match(fouten(pakket(veel)), /de stad is te groot/);
  assert.match(fouten(pakket([{ pad: 'data/a.bin', grootte: 3 }])), /controlegetal/);
  assert.match(fouten(pakket([{ pad: 'data/a.bin', grootte: -1, hash: 'a'.repeat(16) }])), /grootte/);
  assert.match(fouten(pakket([], { engineMin: '9.0.0' })), /vraagt versie 9/);
  assert.match(fouten(pakket([], { formaat: 3 })), /nieuwere versie/);
  assert.match(fouten(pakket([], { id: '../x' })), /id/);
  assert.match(fouten(pakket([], { naam: '<img src=x>' })), /opmaak/);
  assert.match(fouten(pakket(), { engine: '2.3.0', bezet: ['proefdorp'] }), /hoort al bij het spel/);
  for (const p of [null, [], 'x', {}]) assert.ok(kijkLijst(p).fouten.length);
});

test('de inhoud van een bestand', async () => {
  const b = bytes('{"a":"b"}');
  assert.equal(await inhoudFout(regel('data/a.json', b), b), undefined);
  assert.match(await inhoudFout({ ...regel('data/a.json', b), hash: 'f'.repeat(16) }, b), /controlegetal/);
  assert.match(await inhoudFout({ ...regel('data/a.json', b), grootte: 5 }, b), /groot/);
  for (const t of ['{"a":"<img src=x onerror=1>"}', '{"a":"javascript:x"}', '{"__proto__":{"a":1}}', '{kapot'])
    assert.ok(await inhoudFout(regel('data/a.json', bytes(t)), bytes(t)), t);
  const nep = bytes('<svg onload=1>');
  assert.match(await inhoudFout(regel('data/a.png', nep), nep), /iets anders/);
});

test('stad.json van een ander wijst nergens anders heen', () => {
  const { fouten: f, stad } = schoneStad(
    {
      ...STAD,
      code: 'stad.js',
      hal: 'dak.js',
      basisUrl: 'https://x.nl/',
      liveApi: 'https://x.nl/',
      _viaUrl: true,
      modi: [{ id: 'a', entry: 'x.js' }],
    },
    'proefdorp'
  );
  assert.deepEqual(f, []);
  assert.deepEqual(stad, { ...STAD, modi: [{ id: 'a' }] });
  assert.ok(schoneStad({ ...STAD, data: 'steden/ander/data/' }, 'proefdorp').fouten.length);
  assert.ok(schoneStad({ ...STAD, id: 'ander' }, 'proefdorp').fouten.length);
  assert.ok(schoneStad({ ...STAD, venster: { x: 0, z: 0, w: 1e9, h: 1e9 } }, 'proefdorp').fouten.length);
});

test('versies vergelijken', () => {
  assert.equal(vergelijk('2.3.0', 'v2.3'), 0);
  assert.ok(vergelijk('2.10.0', '2.9.9') > 0);
  assert.ok(vergelijk('1.9.9', '2.0.0') < 0);
});

test('adres van een stad', () => {
  assert.deepEqual(leesAdres('Piet/dorp'), [
    'https://piet.github.io/dorp/',
    'https://raw.githubusercontent.com/Piet/dorp/HEAD/',
  ]);
  assert.equal(leesAdres('piet/dorp@v1.0.0')[0], 'https://cdn.jsdelivr.net/gh/piet/dorp@v1.0.0/');
  assert.deepEqual(leesAdres('https://github.com/piet/dorp'), leesAdres('piet/dorp'));
  assert.deepEqual(leesAdres('https://x.nl/a/pack.json?b'), ['https://x.nl/a/']);
  assert.deepEqual(leesAdres('https://x.nl/a/stad.json'), ['https://x.nl/a/']);
  assert.deepEqual(leesAdres('http://localhost:81/pack.json'), ['http://localhost:81/']);
  for (const t of [
    '',
    'http://x.nl/pack.json',
    'javascript:alert(1)',
    'file:///x',
    'piet',
    '../x',
    'https://a:b@x.nl/',
  ])
    assert.throws(() => leesAdres(t), undefined, t);
});

// ---- bronnen met een nagemaakt net
const INHOUD = { 'tex/a.webp': bytes('plaatje a'), 'tex/b.webp': bytes('plaatje b') };
const lijst = I => Object.fromEntries(Object.entries(I).map(([p, b]) => [p, [b.length, hash(b)]]));
/** zet drie bronnen klaar; `doe` zegt per bron hoe hij antwoordt. Geeft de lijst met vragen terug */
function opzet(doe, { opslag = null, inhoud = INHOUD, wacht = 60 } = {}) {
  const vragen = [];
  globalThis.fetch = async (url, o = {}) => {
    url = String(url);
    if (url.endsWith('bron/engine.json')) return new Response(JSON.stringify(lijst(inhoud)));
    const [, bron, pad] = /^https:\/\/(\w+)\.nl\/(.*)$/.exec(url) || [];
    if (!bron) return new Response(null, { status: 404 });
    vragen.push(bron + ' ' + pad);
    return (doe[bron] || (() => new Response(inhoud[pad])))(pad, o);
  };
  const b = n => ({ soort: 'adres', adres: `https://${n}.nl/` });
  zetBronnen(
    {
      formaat: 1,
      wacht,
      bronnen: { een: b('een'), twee: b('twee') },
      delen: [{ pad: '', mappen: ['tex/'], lijst: 'bron/engine.json', hash: 'x', bronnen: ['een', 'twee'] }],
    },
    opslag
  );
  return vragen;
}
const tekst = b => b && new TextDecoder().decode(b);

test('de eerste bron, en bij een fout, een andere versie of stilte de volgende', async () => {
  let v = opzet({});
  assert.equal(tekst(await haalUitBron('tex/a.webp')), 'plaatje a');
  assert.deepEqual(v, ['een tex/a.webp']);

  v = opzet({ een: () => new Response(null, { status: 503 }) });
  assert.equal(tekst(await haalUitBron('tex/a.webp')), 'plaatje a');
  assert.deepEqual(v, ['een tex/a.webp', 'twee tex/a.webp']);

  opzet({ een: () => new Response(bytes('plaatje X')) });
  assert.equal(tekst(await haalUitBron('tex/a.webp')), 'plaatje a');

  opzet({
    een: (p, { signal }) => new Promise((_, nee) => signal.addEventListener('abort', () => nee(signal.reason))),
  });
  assert.equal(tekst(await haalUitBron('tex/a.webp')), 'plaatje a');
});

test('een bron die om rust vraagt (429) slaan we daarna over', async () => {
  const v = opzet({ een: () => new Response(null, { status: 429 }) });
  await haalUitBron('tex/a.webp');
  await haalUitBron('tex/b.webp');
  assert.deepEqual(v, ['een tex/a.webp', 'twee tex/a.webp', 'twee tex/b.webp']);
});

test('lukt niets, of staat het niet in de lijst: dan de eigen host', async () => {
  const nee = () => new Response(null, { status: 500 }),
    warn = console.warn;
  console.warn = () => {};
  const v = opzet({ een: nee, twee: nee });
  assert.equal(await haalUitBron('tex/a.webp'), null);
  assert.equal(v.length, 4);
  console.warn = warn;
  assert.equal(await haalUitBron('tex/onbekend.webp'), null);
  assert.equal(await haalUitBron('https://ergens.nl/tex/a.webp'), null);
  assert.equal(uitBron('steden/x/stad.json'), false);
});

test('een nieuwe versie haalt alleen op wat veranderd is, en tegelijk vragen is één keer halen', async () => {
  const kast = new Map(),
    opslag = {
      lees: async (p, h) => (kast.get(p)?.h === h ? kast.get(p).b : null),
      zet: (p, h, b) => kast.set(p, { h, b: b.slice() }),
    };
  let v = opzet({}, { opslag });
  await Promise.all([haalUitBron('tex/a.webp'), haalUitBron('tex/a.webp'), haalUitBron('tex/b.webp')]);
  assert.equal(v.length, 2);
  kast.delete('bron/engine.json');
  v = opzet({}, { opslag, inhoud: { ...INHOUD, 'tex/b.webp': bytes('nieuwe b') } });
  assert.equal(tekst(await haalUitBron('tex/a.webp')), 'plaatje a');
  assert.equal(tekst(await haalUitBron('tex/b.webp')), 'nieuwe b');
  assert.deepEqual(v, ['een tex/b.webp']);
});

test('zonder instelbestand verandert er niets', async () => {
  zetBronnen(null);
  assert.equal(await haalUitBron('tex/a.webp'), null);
  assert.equal(metBron('steden/x/data/a.bin'), 'steden/x/data/a.bin');
  assert.equal(
    bronAdres({ soort: 'jsdelivr', repo: 'a/b', label: 'v1', map: 'game' }),
    'https://cdn.jsdelivr.net/gh/a/b@v1/game/'
  );
});

test('commentaar eraf, code ongemoeid', () => {
  assert.equal(zonderCommentaar('a = 1; // weg\n\n  b = "// blijft";\n'), 'a = 1;\nb = "// blijft";\n');
  assert.equal(zonderCommentaar('x = `/* ${y /* weg */} */`'), 'x = `/* ${y  } */`');
  assert.equal(zonderCommentaar('r = /[/*]"/.test(a) / 2 / 1'), 'r = /[/*]"/.test(a) / 2 / 1');
  assert.match(zonderCommentaar('// naar iets van een ander, MIT, © 2026\na'), /MIT/);
});

// Het bouwprogramma: spellen en steden kiezen zonder iets kapot te maken, foute stadspakketten afwijzen, en een serverdeel dat vreemde vragen weigert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer, request } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { herschrijfLijst, invoeren, maakPlan, spellen, steden, WORTEL } from '../../bouwer/kiezen.mjs';
import { metStad, stedenLijst } from '../../bouwer/kopie.mjs';
import { GRENZEN, inhoudFout, kijkLijst, padFout, schoneStad } from '../../bouwer/nakijker.mjs';
import { leesBron, Magazijn } from '../../bouwer/bronnen.mjs';
import { eigenDesktop, engineVersie, maakKeuze, opdrachten } from '../../bouwer/samenstellen.mjs';
import { maakServer } from '../../bouwer/server.mjs';

const ALLE = spellen(),
  STEDEN = steden(),
  LIJST = readFileSync(join(WORTEL, 'game/spellen/lijst.js'), 'utf8');
const map = async t => {
  const m = await mkdtemp(join(tmpdir(), 'bouwer-'));
  t.after(() => rm(m, { recursive: true, force: true }));
  return m;
};

/** elke invoer van elk bestand in het plan bestaat in het plan */
function heel(gekozen, S) {
  const plan = maakPlan({ spellen: gekozen, steden: S }),
    er = new Map(plan.bestanden.map(b => [b.naar, b.van])),
    mis = [];
  for (const [p, van] of er) {
    if (!p.endsWith('.js') || p.startsWith('vendor/')) continue;
    let t = readFileSync(van, 'utf8');
    if (p === 'spellen/lijst.js') t = herschrijfLijst(t, ALLE, new Set(gekozen));
    for (const q of invoeren(t)) if (!er.has(posix.join(posix.dirname(p), q))) mis.push(`${p} mist ${q}`);
  }
  return { plan, er, mis };
}

test('een keuze uit de spellen laat geen kapotte invoer achter', () => {
  const ys = STEDEN.filter(s => s.id === 'ijsselstein');
  for (const L of [['vrij'], ['vrij', 'race', 'kart'], ALLE.map(s => s.id).filter(s => s !== 'zombie')]) {
    const { er, mis } = heel(L, ys);
    assert.deepEqual(mis, [], L.join(','));
    assert.ok(![...er.keys()].some(p => p.startsWith('steden/nieuwegein/')), 'geen bestanden van een andere stad');
  }
  const { er } = heel(['vrij'], ys);
  assert.ok(!er.has('spellen/bezorgen/spel.js') && !er.has('spellen/voorbeeld/spel.js'));
});

test('lijst.js: alleen de gekozen spellen, met een lege plek voor de twee waar de verdeler op rekent', () => {
  assert.equal(herschrijfLijst(LIJST, ALLE, new Set(ALLE.map(s => s.id))), LIJST);
  const t = herschrijfLijst(LIJST, ALLE, new Set(['vrij', 'race']));
  assert.deepEqual(
    [...t.matchAll(/from '\.\/([a-z]+)\/spel\.js'/g)].map(m => m[1]),
    ['vrij', 'race']
  );
  // de lijst echt uitvoeren, met namaakspellen
  const kern = t.replace(/^import .*$/gm, '').replace(/^export /gm, '');
  const { SPELLEN, SPEL, GAME_MODES } = new Function(
    'STAD',
    'STAD_ID',
    'alleExtraModi',
    'location',
    'vrij',
    'race',
    kern + '\nreturn { SPELLEN, SPEL, GAME_MODES };'
  )({ races: [1] }, 'x', () => [], { search: '' }, { id: 'vrij' }, { id: 'race', heeft: 'races' });
  assert.deepEqual(
    GAME_MODES.map(m => m.id),
    ['vrij', 'race']
  );
  assert.equal(typeof SPEL.zombie.start, 'function');
  assert.ok(SPELLEN.find(s => s.geheim).kanNiet());
});

test('steden.json en de beginstad kloppen na een keuze; een geleende kaart gaat mee', () => {
  const S = STEDEN.filter(s => ['nieuwegein', 'ijsselstein'].includes(s.id)),
    L = stedenLijst(S, 'ijsselstein');
  assert.deepEqual(
    L.steden.map(s => [s.id, s.standaard]),
    [
      ['ijsselstein', true],
      ['nieuwegein', false],
    ]
  );
  const h = metStad(metStad('<head></head>', S, 'nieuwegein'), S, 'ijsselstein');
  assert.equal(h.match(/name="stad"/g).length, 1);
  assert.match(h, /name="stad" content="ijsselstein"/);
  const { plan, er } = heel(
    ['vrij'],
    STEDEN.filter(s => s.id === 'kaal')
  );
  assert.ok(er.has('steden/nieuwegein/data/net.bin') && !er.has('steden/nieuwegein/stad.js') && plan.grootte > 0);
});

test('een keuze wordt langs de vaste lijsten gelegd', () => {
  const goed = maakKeuze({ doel: 'mac', steden: 'ijsselstein,nieuwegein', spellen: 'race', standaard: 'ijsselstein' });
  assert.deepEqual(goed.spellen, ['vrij', 'race']);
  assert.equal(goed.vol, false);
  for (const fout of [
    { doel: 'mac; rm -rf /', steden: 'nieuwegein' },
    { doel: 'web', steden: '../..' },
    { doel: 'web', steden: [] },
    { doel: 'web', steden: 'nieuwegein', spellen: '$(id)' },
    { doel: 'web', steden: 'nieuwegein', standaard: 'ijsselstein' },
    { doel: 'web', steden: 'nieuwegein', naam: '../weg' },
    { doel: 'web', steden: 'nieuwegein', naam: 'a"; id "' },
  ])
    assert.throws(() => maakKeuze(fout), undefined, JSON.stringify(fout));
  const pkg = JSON.parse(readFileSync(join(WORTEL, 'desktop/package.json'), 'utf8')),
    eigen = eigenDesktop(pkg, goed);
  assert.equal(eigen.productName, 'IJsselstein');
  assert.equal(eigen.build.publish, null); // anders verving de volledige release hem bij de eerste update
  const vol = maakKeuze({ doel: 'mac', steden: STEDEN.map(s => s.id), spellen: 'alle' });
  assert.ok(vol.vol);
  assert.equal(eigenDesktop(pkg, vol), pkg);
  assert.equal(opdrachten(goed, '/k')[0].args[0], join('/k', 'desktop/build-local.sh'));
});

// ---- stadspakketten van buiten
const ZIP = Buffer.from('gegevens'),
  STAD = {
    id: 'proefdorp',
    naam: 'Proefdorp',
    plek: [52, 5],
    tegel: 250,
    venster: { x: -500, z: -500, w: 1000, h: 1000 },
    code: 'stad.js',
    updateUrl: 'https://ergens/',
  };
/** maakt een pakket: { pad: inhoud } met een kloppende lijst; `lijst` past de lijst daarna aan */
function pakket(extra = {}, lijst = L => L) {
  const B = { 'stad.json': Buffer.from(JSON.stringify(STAD)), 'data/net.bin': ZIP, ...extra };
  const L = {
    id: 'proefdorp',
    naam: 'Proefdorp',
    versie: '1.0.0',
    engineMin: '2.0.0',
    maker: 'Test',
    licentie: 'CC BY 4.0',
    bestanden: Object.entries(B).map(([pad, b]) => ({
      pad,
      grootte: b.length,
      hash: createHash('sha256').update(b).digest('hex'),
    })),
  };
  return { ...B, 'pack.json': Buffer.from(JSON.stringify(lijst(L))) };
}
async function opSchijf(basis, P) {
  for (const [p, b] of Object.entries(P)) {
    await mkdir(dirname(join(basis, p)), { recursive: true });
    await writeFile(join(basis, p), b);
  }
  return basis;
}
const erbij = b => L => ({
  ...L,
  bestanden: [...L.bestanden, { pad: 'data/x.bin', grootte: 1, hash: 'a'.repeat(64), ...b }],
});

test('padFout: alleen gewone paden binnen de map van de stad', () => {
  for (const p of ['stad.json', 'data/t/-1_2.bin', 'data/a.b.json']) assert.equal(padFout(p), undefined, p);
  for (const p of [
    '../x',
    'data/../../x',
    '/etc/x',
    'C:/x',
    '\\x',
    'a\\..\\b',
    'a//b',
    './a',
    '.git/x',
    'a/%2e%2e/b',
    'con.json',
    'a\0b',
    'a/b/c/d/e/f/g',
    'x'.repeat(200),
    '',
    null,
  ])
    assert.ok(padFout(p), String(p));
});

test('de nakijker wijst foute lijsten af', () => {
  const kijk = f =>
    kijkLijst(JSON.parse(pakket({}, f)['pack.json']), { engine: '2.3.0', bezet: ['nieuwegein'] }).fouten.join(' | ');
  assert.equal(
    kijk(L => L),
    ''
  );
  assert.match(kijk(erbij({ pad: '../buiten.bin' })), /verlaat/);
  assert.match(kijk(erbij({ pad: 'data/x.exe' })), /soort bestand die niet mag/);
  assert.match(kijk(erbij({ pad: 'data/x.svg' })), /soort bestand die niet mag/);
  assert.match(kijk(erbij({ grootte: GRENZEN.bestand + 1 })), /te groot/);
  assert.match(kijk(erbij({ hash: undefined })), /geen controlegetal/);
  assert.match(kijk(erbij({ pad: 'STAD.json' })), /twee keer/);
  assert.match(
    kijk(L => ({ ...L, engineMin: '9.0.0' })),
    /vraagt versie 9/
  );
  assert.match(
    kijk(L => ({ ...L, id: 'nieuwegein' })),
    /hoort al bij het spel/
  );
  assert.match(
    kijk(L => ({ ...L, bestanden: Array.from({ length: GRENZEN.aantal + 1 }, (_, i) => ({ pad: `data/${i}.bin` })) })),
    /te veel/
  );
  assert.match(
    kijk(L => ({
      ...L,
      bestanden: L.bestanden.concat(
        Array.from({ length: Math.ceil(GRENZEN.totaal / GRENZEN.bestand) + 1 }, (_, i) => ({
          pad: `data/g${i}.bin`,
          grootte: GRENZEN.bestand,
          hash: 'a'.repeat(64),
        }))
      ),
    })),
    /de stad is te groot/
  );
});

test('de inhoud moet kloppen, en opmaak of code in teksten mag niet', async () => {
  const regel = (pad, b) => ({ pad, grootte: b.length, hash: createHash('sha256').update(b).digest('hex') });
  assert.equal(await inhoudFout(regel('a.bin', ZIP), ZIP), undefined);
  assert.match(await inhoudFout(regel('a.bin', ZIP), Buffer.from('gegevenz')), /controlegetal/);
  assert.match(await inhoudFout(regel('a.png', ZIP), ZIP), /iets anders dan de naam/);
  const kwaad = Buffer.from('{"borden":[{"t":"<img src=x onerror=1>"}]}');
  assert.match(await inhoudFout(regel('a.json', kwaad), kwaad), /opmaak of code/);
  const s = schoneStad({ ...STAD, modi: [{ id: 'a', entry: './x.js' }] }, 'proefdorp');
  assert.deepEqual(s.fouten, []);
  assert.ok(!('code' in s.stad) && !('updateUrl' in s.stad) && !s.stad.modi[0].entry);
  assert.match(
    schoneStad({ ...STAD, data: 'steden/nieuwegein/data/' }, 'proefdorp').fouten.join(),
    /buiten de eigen map/
  );
});

test('een bron: https, GitHub met label, en een map alleen buiten het scherm om', () => {
  assert.ok(
    leesBron('wie/wat@v1.2:steden/dorp').adressen.includes(
      'https://raw.githubusercontent.com/wie/wat/v1.2/steden/dorp/pack.json'
    )
  );
  assert.deepEqual(leesBron('https://wie.github.io/wat/').adressen, ['https://wie.github.io/wat/pack.json']);
  for (const t of [
    'http://voorbeeld.nl/',
    'file:///etc',
    'https://a:b@c.nl/',
    'wie/../wat',
    'wie/wat@..:x',
    'wie/wat@v1:../x',
    '/Users/iemand',
    '',
  ])
    assert.ok(leesBron(t).fout, t);
  assert.equal(leesBron('/Users/iemand', { map: true }).soort, 'map');
});

test('van schijf en van een adres: goed pakket erin zonder code, foute eruit zonder resten', async t => {
  const m = await map(t),
    mag = new Magazijn(join(m, 'tijdelijk')),
    engine = engineVersie(),
    goed = await opSchijf(join(m, 'goed'), pakket({ 'stad.js': Buffer.from('throw 1') })),
    vanMap = p => mag.bekijk({ soort: 'map', tekst: p, adressen: [p] }, { engine });
  const b = await vanMap(goed);
  assert.deepEqual(b.fouten, []);
  assert.deepEqual(b.code, ['stad.js']);
  assert.ok(b.let.some(t => /code/.test(t)));
  assert.equal(await mag.voegToe(b), 'proefdorp');
  const [s] = mag.lijst();
  assert.equal(s.naam, 'Proefdorp');
  assert.ok(!existsSync(join(s.map, 'stad.js')) && !s.stad.code);
  // en ze is te kiezen, met alles wat de kopie nodig heeft
  assert.deepEqual(heel(['vrij'], maakKeuze({ doel: 'web', steden: 'proefdorp' }, { magazijn: mag }).steden).mis, []);

  const koppel = await opSchijf(join(m, 'koppel'), pakket());
  await rm(join(koppel, 'data/net.bin'));
  await symlink('/etc/hosts', join(koppel, 'data/net.bin'));
  assert.match((await vanMap(koppel)).fouten.join(), /koppeling/);
  const omweg = await opSchijf(join(m, 'omweg'), pakket());
  await rm(join(omweg, 'data'), { recursive: true });
  await symlink(join(goed, 'data'), join(omweg, 'data'));
  assert.match((await vanMap(omweg)).fouten.join(), /koppeling/);

  const P = pakket(),
    server = createServer((v, a) => {
      if (v.url === '/door/pack.json') return a.writeHead(302, { Location: 'https://example.invalid/pack.json' }).end();
      const [, soort, ...rest] = v.url.split('/'),
        d = P[rest.join('/')];
      if (!d) return a.writeHead(404).end();
      if (soort === 'lang' && v.url.endsWith('.bin')) return a.end(Buffer.alloc(5e6));
      if (soort === 'fout' && v.url.endsWith('.bin')) return a.end('gegevenz');
      a.end(d);
    });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const van = s => mag.bekijk(leesBron(`http://127.0.0.1:${server.address().port}/${s}/`), { engine });
  const g = await van('goed');
  assert.deepEqual(g.fouten, []);
  await mag.gooiWeg(g);
  assert.match((await van('fout')).fouten.join(), /controlegetal/);
  assert.match((await van('lang')).fouten.join(), /groter dan/);
  assert.ok((await van('door')).fouten.length);
  assert.deepEqual(await readdir(join(m, 'tijdelijk/binnen')), []);
});

// ---- het serverdeel
test('het serverdeel weigert zonder geheim, met een verkeerde herkomst of een ander adres', async t => {
  const m = await map(t);
  let gebouwd = null;
  const s = await maakServer({
    tijdelijk: join(m, 't'),
    uit: join(m, 'u'),
    wacht: 100,
    extraGereedschap: () => [],
    bouwer: async keuze => ((gebouwd = keuze), { map: m, resultaten: [] }),
  });
  t.after(s.stop);
  const u = new URL(s.adres),
    geheim = u.hash.slice(1);
  assert.equal(u.hostname, '127.0.0.1');
  const vraag = (naam, { kop = {}, lijf = '{}', methode = 'POST' } = {}) =>
    fetch(u.origin + naam, {
      method: methode,
      headers: { Origin: u.origin, 'Content-Type': 'application/json', ...kop },
      ...(methode === 'POST' ? { body: lijf } : {}),
    });
  assert.equal((await vraag('/api/gegevens')).status, 403, 'zonder geheim');
  assert.equal((await vraag('/api/openen', { lijf: '{"geheim":"fout"}' })).status, 403);
  assert.equal(
    (await vraag('/api/openen', { kop: { Origin: 'https://kwaad.nl' }, lijf: JSON.stringify({ geheim }) })).status,
    403
  );
  const { sleutel } = await (await vraag('/api/openen', { lijf: JSON.stringify({ geheim }) })).json();
  assert.equal(
    (await vraag('/api/openen', { lijf: JSON.stringify({ geheim }) })).status,
    403,
    'het geheim werkt één keer'
  );
  const met = { 'X-Sleutel': sleutel };
  assert.equal((await vraag('/api/gegevens', { kop: met })).status, 200);
  assert.equal((await vraag('/api/gegevens', { kop: { ...met, Origin: 'null' } })).status, 403);
  assert.equal((await vraag('/api/gegevens', { kop: { ...met, Origin: 'http://127.0.0.1:1' } })).status, 403);
  assert.equal((await vraag('/api/gegevens', { kop: { ...met, 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal(
    (
      await fetch(u.origin + '/api/gegevens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...met },
      })
    ).status,
    403,
    'zonder herkomst'
  );
  // een vreemde naam in Host (fetch laat die niet zetten, dus met de hand)
  const code = await new Promise(r =>
    request(
      { host: '127.0.0.1', port: u.port, path: '/', headers: { Host: 'kwaad.nl' } },
      a => (a.resume(), r(a.statusCode))
    ).end()
  );
  assert.equal(code, 403);
  assert.equal((await vraag('/../../package.json', { methode: 'GET' })).status, 404);
  assert.equal((await vraag('/api/toString', { kop: met })).status, 404);
  assert.equal(
    (await vraag('/api/bouw', { kop: met, lijf: JSON.stringify({ doel: 'rm', steden: ['nieuwegein'] }) })).status,
    409
  );
  assert.equal(
    (await vraag('/api/stad-bekijken', { kop: met, lijf: JSON.stringify({ bron: '/etc' }) })).status,
    409,
    'geen pad uit de bladzijde'
  );
  assert.equal((await vraag('/api/bouw', { kop: met, lijf: 'x'.repeat(20000) })).status, 400);
  assert.equal(gebouwd, null);
  assert.equal(
    (
      await vraag('/api/bouw', {
        kop: met,
        lijf: JSON.stringify({ doel: 'web', steden: ['nieuwegein'], spellen: ['race'], uit: '/etc', wortel: '/' }),
      })
    ).status,
    200
  );
  assert.deepEqual(gebouwd.spellen, ['vrij', 'race']);
  // venster dicht: de open lijn valt weg en het serverdeel stopt vanzelf
  const af = new AbortController();
  await fetch(u.origin + '/api/stroom', {
    method: 'POST',
    headers: { Origin: u.origin, 'Content-Type': 'application/json', ...met },
    body: '{}',
    signal: af.signal,
  });
  af.abort();
  await s.klaar;
  await assert.rejects(fetch(u.origin + '/'));
});

// De Android-app die zichzelf bijwerkt: kiezen, ophalen, nakijken, in één keer wisselen en terugvallen. Met een nagemaakte bron op een eigen poort, en
// met de echte bestandskant van de schil (android/app/Versies.java) als er Java op deze computer staat; anders slaan die toetsen zichzelf over.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bronHosts, BRON, isLos, maakLijst, onlineVersie, sha256 } from '../../../android/lijst.mjs';
import { maakBijwerker, vindSchil } from '../../../game/engine/kern/bron/app.js';
import {
  kiesVersie,
  lijstFout,
  magVanzelf,
  overzichtFout,
  stadUitPakket,
} from '../../../game/engine/kern/bron/appversie.js';

const HIER = dirname(fileURLToPath(import.meta.url)),
  WORTEL = join(HIER, '../../..');

// ---- een klein spel in verschillende versies
const spel = ({ engine = '1.0.0', stad = '1.0.0', schil, engineMin = '1.0.0', kern = 'een' } = {}) =>
  Object.entries({
    'index.html': '<!DOCTYPE html>',
    'main.js': `// ${kern}`,
    'css/a.css': 'a{}',
    'engine/versie.json': JSON.stringify({ naam: 'Openworld Engine', versie: engine, schil }),
    'snd/lang.mp3': 'x'.repeat(5000) + kern,
    'steden/steden.json': JSON.stringify({ steden: [{ id: 'dorp' }, { id: 'kaal', proef: true }] }),
    'steden/dorp/stad.json': JSON.stringify({ id: 'dorp', naam: 'Dorp', versie: stad, engineMin }),
    'steden/dorp/data/net.bin': 'net ' + stad,
    'steden/kaal/stad.json': JSON.stringify({ id: 'kaal', naam: 'Kaal', versie: '1.0.0' }),
  }).map(([pad, t]) => ({ pad, data: Buffer.from(t) }));
const lijst = o => maakLijst(spel(o));

const online = new Map();
let aanvragen = [];
const server = createServer((v, a) => {
  const p = decodeURIComponent(v.url.split('?')[0]).slice(1);
  aanvragen.push(p);
  const d = online.get(p);
  if (d === 'weg') return a.writeHead(302, { location: 'https://example.com/' }).end();
  a.writeHead(d ? 200 : 404).end(d);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASIS = `http://127.0.0.1:${server.address().port}/`,
  bron = {
    overzicht: BASIS + 'app/overzicht.json',
    spel: BASIS,
    uitwijk: BASIS + 'v{versie}/game/',
    steden: { dorp: [BASIS + 'dorp/'] },
  };
const zetOnline = o => {
    online.clear();
    const L = spel(o),
      staat = new Map(L.map(b => [b.pad, b.data]));
    for (const b of L) if (!isLos(b.pad)) online.set('spel/' + b.pad, b.data);
    for (const b of onlineVersie(L, p => staat.get(p))) online.set(b.pad, b.data);
  },
  apkVan = o => ({ ...lijst(o), bron });

// ---- de schil: de echte Java als het kan
const map = mkdtempSync(join(tmpdir(), 'appbij-')),
  processen = new Set(),
  java = ['/opt/homebrew/opt/openjdk@21/bin/', join(process.env.JAVA_HOME || '/geen', 'bin/'), ''].find(
    j => spawnSync(j + 'javac', ['-version']).status === 0
  );
let klaar = false;
if (java !== undefined) {
  const r = spawnSync(
    java + 'javac',
    ['-d', join(map, 'klassen'), join(WORTEL, 'android/app/Versies.java'), join(HIER, 'appschil/Proef.java')],
    {
      encoding: 'utf8',
    }
  );
  if (r.status) throw new Error(r.stderr);
  klaar = true;
}
after(() => {
  server.closeAllConnections();
  server.close();
  for (const p of processen) p.kill();
  rmSync(map, { recursive: true, force: true });
});
const metJava = klaar ? {} : { skip: 'geen Java op deze computer' };
let nr = 0;

let proces = null,
  wachters = [];
function vraagJava(...a) {
  if (!proces) {
    const mij = (wachters = []),
      p = (proces = spawn(java + 'java', [
        '-Xmx64m',
        '-XX:TieredStopAtLevel=1',
        '-cp',
        join(map, 'klassen'),
        'app.jwh.opencity.Proef',
      ]));
    processen.add(p);
    createInterface({ input: p.stdout }).on('line', l => {
      const w = mij.shift(),
        t = Buffer.from(l.slice(1), 'base64').toString();
      l[0] === '+' ? w.goed(t) : w.slecht(new Error(t));
    });
  }
  return new Promise((goed, slecht) => {
    wachters.push({ goed, slecht });
    proces.stdin.write(a.map(x => Buffer.from(String(x)).toString('base64')).join(' ') + '\n');
  });
}
/** zoals het systeem een app stopt: zonder waarschuwing, midden in wat hij deed */
async function doodJava() {
  const p = proces;
  proces = null;
  for (const w of wachters.splice(0)) w.slecht(new Error('de app is weg'));
  p.kill('SIGKILL');
  await new Promise(r => p.on('close', r));
  processen.delete(p);
}

/** één toestel: `open` is een nieuwe start van de app, waarin alles weer van de schijf komt */
async function toestel() {
  const opslag = join(map, 'toestel' + ++nr);
  const T = {
    opslag,
    doe: (...a) => vraagJava(opslag, ...a),
    open: (bouw = 'apk1') => vraagJava(opslag, 'open', bouw, BASIS),
    mobiel: false,
    versie: 1,
    ruimte: 1e10,
  };
  T.schil = {
    async stand() {
      const [beschrijving, actief, klaar, geweigerd, melding] = [
        await T.doe('beschrijving'),
        await T.doe('naam', 'actief'),
        await T.doe('naam', 'klaar'),
        await T.doe('wat', 'geweigerd'),
        await T.doe('melding'),
      ];
      return { schil: T.versie, beschrijving, actief, klaar, geweigerd, melding, ruimte: T.ruimte, mobiel: T.mobiel };
    },
    lees: async ({ adres, max }) => ({ tekst: await T.doe('lees', adres, max) }),
    async heeft({ bestanden }) {
      const er = [];
      for (const [h, n] of bestanden) if ((await T.doe('heeft', h, n)) === 'true') er.push(h);
      return { er };
    },
    haal: ({ adressen, hash, grootte }) => T.doe('haal', adressen.join(' '), hash, grootte),
    zetKlaar: ({ naam, regels, beschrijving }) => T.doe('zetKlaar', naam, regels, beschrijving),
  };
  /** wat de pagina voor een pad krijgt: uit de eigen opslag, of 'APK' */
  T.pagina = async pad => {
    const f = await T.doe('zoek', pad);
    return f ? readFileSync(f, 'utf8') : 'APK';
  };
  T.bijwerker = (over = {}) => {
    let inst = {};
    return maakBijwerker({
      schil: T.schil,
      apk: apkVan(),
      wacht: 5,
      opslag: { lees: () => inst, zet: v => (inst = v) },
      ...over,
    });
  };
  await T.open();
  return T;
}
const stil = async f => {
  const w = console.warn;
  console.warn = () => {};
  try {
    return await f();
  } finally {
    console.warn = w;
  }
};

test('de lijst: elk bestand in precies één onderdeel, een proefstad hoort bij de engine', () => {
  const l = lijst();
  assert.equal(lijstFout(l), undefined);
  assert.deepEqual(
    l.delen.map(d => d.id),
    ['spel', 'dorp']
  );
  assert.ok(l.delen[0].regels['steden/kaal/stad.json']);
  assert.deepEqual(Object.keys(l.delen[1].regels), ['data/net.bin', 'stad.json']);
  assert.match(
    bronHosts(BRON).join(' '),
    /^https:\/\/jwhengeveld\.github\.io\/ https:\/\/raw\.githubusercontent\.com\/jwhengeveld\/$/
  );
  const uit = onlineVersie(spel(), p => spel().find(b => b.pad === p).data);
  assert.equal(uit.at(-1).pad, 'app/overzicht.json'); // als laatste
  assert.equal(overzichtFout(JSON.parse(uit.at(-1).data)), undefined);
  assert.throws(() => onlineVersie(spel(), () => Buffer.from('anders')), /onveranderd/);
  assert.throws(
    () =>
      onlineVersie([...spel(), { pad: 'half.bin', data: Buffer.alloc(0) }], p => spel().find(b => b.pad === p)?.data),
    /leeg/
  );
});

test('een lijst met een pad naar buiten of een kapotte regel telt niet', () => {
  for (const regels of [
    { '../x.js': [1, sha256('x')] },
    { '/etc/x': [1, sha256('x')] },
    { 'a.js': [1, 'abc'] },
    { 'a.js': [-1, sha256('x')] },
  ]) {
    const l = lijst();
    l.delen[0].regels = regels;
    assert.ok(lijstFout(l), JSON.stringify(regels));
  }
  assert.ok(lijstFout({ formaat: 2 }));
});

test('kiezen: engine, stad, allebei of niets, en nooit terug naar een oudere', () => {
  const apk = lijst(),
    kies = (o, meer = {}) => kiesVersie({ nu: apk, apk, nieuw: lijst(o), ...meer }),
    wat = p => p?.wissels.map(w => `${w.id} ${w.van}>${w.naar}`).join(', ');
  assert.equal(kies({}), null);
  assert.equal(kies({ engine: '0.9.0', stad: '0.9.0' }), null);
  assert.equal(wat(kies({ engine: '1.1.0' })), 'spel 1.0.0>1.1.0');
  const s = kies({ stad: '1.2.0' });
  assert.equal(wat(s), 'dorp 1.0.0>1.2.0');
  assert.deepEqual([...s.verschil.keys()].sort(), ['steden/dorp/data/net.bin', 'steden/dorp/stad.json']);
  // een stad die een nieuwere engine vraagt wacht daarop
  assert.equal(kies({ stad: '1.2.0', engineMin: '1.5.0' }), null);
  assert.equal(wat(kies({ engine: '1.5.0', stad: '1.2.0', engineMin: '1.5.0' })), 'spel 1.0.0>1.5.0, dorp 1.0.0>1.2.0');
  // een engine die een nieuwere app vraagt blijft liggen
  assert.equal(kies({ engine: '1.1.0', schil: 2 }), null);
  assert.equal(wat(kies({ engine: '1.1.0', schil: 2 }, { schil: 2 })), 'spel 1.0.0>1.1.0');
});

test('kiezen: de stad uit haar eigen repository', () => {
  const pack = (over = {}) => ({
      ...{
        formaat: 2,
        soort: 'stad',
        id: 'dorp',
        naam: 'Dorp',
        versie: '1.3.0',
        engineMin: '1.0.0',
        licentie: 'CC0',
        maker: 'Ik',
      },
      bestanden: [
        { pad: 'stad.json', grootte: 3, sha256: sha256('abc') },
        { pad: 'stad.js', grootte: 3, sha256: sha256('abd') },
      ],
      ...over,
    }),
    { deel, fout } = stadUitPakket(pack(), 'dorp', '1.0.0');
  assert.equal(fout, undefined);
  assert.ok(deel.regels['stad.js'], 'de code van een eigen stad gaat mee');
  const apk = lijst(),
    p = kiesVersie({ nu: apk, apk, steden: [deel] });
  assert.equal(p.van.dorp, 'stad');
  assert.ok(stadUitPakket(pack({ id: 'anders' }), 'dorp', '1.0.0').fout);
  assert.ok(stadUitPakket(pack({ formaat: 1 }), 'dorp', '1.0.0').fout);
});

test('vanzelf: klein en op wifi wel, anders eerst vragen', () => {
  const v = o => magVanzelf({ bytes: 1e6, mobiel: false, geweigerd: false, inst: { vanzelf: true, wifi: true }, ...o });
  assert.equal(v(), 'ja');
  assert.equal(v({ bytes: 31e6 }), 'groot');
  assert.equal(v({ mobiel: true }), 'mobiel');
  assert.equal(v({ mobiel: true, inst: { vanzelf: true, wifi: false } }), 'ja');
  assert.equal(v({ geweigerd: true }), 'geweigerd');
  assert.equal(v({ inst: { vanzelf: false } }), 'uit');
});

test('zonder schil (browser, desktop, oude app) gebeurt er niets', () => {
  assert.equal(vindSchil(undefined), null);
  assert.equal(vindSchil({ isNativePlatform: () => true, PluginHeaders: [{ name: 'App' }] }), null);
  assert.ok(vindSchil({ isNativePlatform: () => true, PluginHeaders: [{ name: 'Schil' }] }).stand);
});

test('bijwerken: alleen het verschil, en pas bij de volgende start', metJava, async () => {
  const T = await toestel(),
    B = T.bijwerker();
  await T.doe('start');
  zetOnline({ engine: '1.1.0', stad: '1.0.0', kern: 'twee' });
  aanvragen = [];
  await B.vanzelf();
  assert.equal(B.stand.fase, 'klaar');
  assert.deepEqual(
    aanvragen
      .filter(p => /^(app\/b|spel)/.test(p))
      .map(p => p.replace(/b\/.*/, 'b'))
      .sort(),
    ['app/b', 'spel/engine/versie.json', 'spel/snd/lang.mp3']
  );
  assert.equal(await T.pagina('main.js'), 'APK', 'tijdens het spelen verandert er niets');
  await T.open();
  await T.doe('start');
  assert.equal(await T.pagina('main.js'), '// twee');
  assert.equal(await T.pagina('css/a.css'), 'APK');
  assert.equal(await T.doe('opProef'), 'true');
  await T.doe('goed');
  assert.equal(await T.doe('opProef'), 'false');
  const B2 = T.bijwerker();
  await B2.zoek();
  assert.equal(B2.stand.fase, 'actueel');
  assert.equal(B2.stand.delen[0].versie, '1.1.0');
  // en nog een versie: alleen de stad, bovenop de nieuwe engine
  zetOnline({ engine: '1.1.0', stad: '1.4.0', kern: 'twee' });
  await B2.zoek();
  await B2.haal();
  await T.doe('start');
  assert.equal(await T.pagina('steden/dorp/data/net.bin'), 'net 1.4.0');
  assert.equal(await T.pagina('main.js'), '// twee');
});

test('een half uitgebrachte of beschadigde versie komt nooit in gebruik', metJava, () =>
  stil(async () => {
    const T = await toestel(),
      B = T.bijwerker();
    await T.doe('start');
    zetOnline({ engine: '1.1.0', kern: 'twee' });
    // de lijst is nog van een andere versie
    const naam = [...online.keys()].find(p => /^app\/lijst/.test(p)),
      goed = online.get(naam);
    online.set(naam, Buffer.from(goed.toString().replace('1.1.0', '1.1.1')));
    await B.zoek();
    assert.equal(B.stand.fase, 'actueel');
    // één bestand mist, en even groot maar anders
    online.set(naam, goed);
    const mp3 = online.get('spel/snd/lang.mp3');
    for (const stuk of [undefined, Buffer.from(mp3.toString().replace('twee', 'drie')), 'weg']) {
      stuk ? online.set('spel/snd/lang.mp3', stuk) : online.delete('spel/snd/lang.mp3');
      await B.zoek();
      await B.haal();
      assert.equal(B.stand.fase, 'fout');
      assert.equal(await T.doe('wat', 'klaar'), '');
    }
    // de uitwijk (het label op GitHub) heeft hem wel
    online.set('v1.1.0/game/snd/lang.mp3', mp3);
    aanvragen = [];
    await B.zoek();
    await B.haal();
    assert.equal(B.stand.fase, 'klaar');
    assert.ok(!aanvragen.some(p => p.startsWith('app/b/')), 'wat al binnen was wordt niet opnieuw opgehaald');
    assert.ok(!readdirSync(T.opslag).some(n => n.endsWith('.deel')));
  })
);

test('stopt de app tijdens het ophalen, dan blijft het oude werken en gaat het later verder', metJava, async () => {
  const T = await toestel();
  let nog = 1;
  const B = T.bijwerker({ magNu: () => nog-- > 0 });
  await T.doe('start');
  zetOnline({ engine: '1.1.0', stad: '1.1.0', kern: 'twee' });
  await B.zoek();
  B.haal().catch(() => {});
  await new Promise(r => setTimeout(r, 150));
  assert.equal(B.stand.fase, 'pauze', 'tijdens het spelen staat het ophalen stil');
  assert.equal(await T.doe('wat', 'klaar'), '');
  nog = 1e9;
  await doodJava();
  await T.open();
  await T.doe('start');
  assert.equal(await T.pagina('main.js'), 'APK');
  const B2 = T.bijwerker();
  await B2.zoek();
  await B2.haal();
  assert.equal(B2.stand.fase, 'klaar');
  await T.open();
  await T.doe('start');
  assert.equal(await T.pagina('main.js'), '// twee');
});

/** een toestel met een goede 1.1.0 en een klaargezette 1.2.0 */
async function metKlaar() {
  const T = await toestel(),
    B = T.bijwerker();
  await T.doe('start');
  zetOnline({ engine: '1.1.0', kern: 'twee' });
  await B.zoek();
  await B.haal();
  await T.doe('start');
  await T.doe('goed');
  zetOnline({ engine: '1.2.0', kern: 'drie' });
  await B.zoek();
  await B.haal();
  return { T, B };
}

test('terugvallen: drie keer niet gestart, dan de vorige versie, en niet vanzelf nog eens', metJava, async () => {
  const { T, B } = await metKlaar();
  for (let i = 0; i < 3; i++) {
    await T.open();
    await T.doe('start');
    assert.equal(await T.pagina('main.js'), '// drie', `poging ${i + 1}`);
  }
  await T.open();
  await T.doe('start');
  assert.equal(await T.pagina('main.js'), '// twee');
  await B.begin();
  assert.match(B.stand.melding, /^start spel@1\.2\.0/);
  B.stand.gezocht = 0;
  B.stand.fase = 'rust';
  await B.vanzelf();
  assert.equal(B.stand.vraag, 'geweigerd');
  assert.equal(await T.doe('wat', 'klaar'), '');
  // een herstelde versie met hetzelfde nummer mag wel
  zetOnline({ engine: '1.2.0', kern: 'vier' });
  await B.zoek();
  assert.equal(B.stand.vraag, 'ja');
});

test('terugvallen: hangt de nieuwe versie, dan meteen; snel weggaan telt niet', metJava, async () => {
  const { T } = await metKlaar();
  await T.doe('start');
  for (let i = 0; i < 6; i++) {
    await T.doe('weg', 2);
    await T.doe('start');
  }
  assert.equal(await T.pagina('main.js'), '// drie');
  await T.doe('weg', 2);
  await T.doe('weerTerug');
  assert.equal(await T.doe('wat', 'pogingen'), '1');
  await T.doe('opgeven');
  await T.doe('start');
  assert.equal(await T.pagina('main.js'), '// twee');
  await T.doe('opgeven');
  await T.doe('start');
  assert.equal(await T.pagina('main.js'), '// twee', 'een goede versie wordt niet opgegeven');
});

test(
  'verdwijnen er bestanden, of komt er een andere APK, dan doet de versie uit de APK het gewoon',
  metJava,
  async () => {
    const { T } = await metKlaar();
    await T.doe('start');
    await T.doe('goed');
    const f = readdirSync(join(T.opslag, 'bestanden'))[0];
    unlinkSync(join(T.opslag, 'bestanden', f));
    await T.open();
    await T.doe('start');
    assert.equal(await T.pagina('main.js'), 'APK');
    assert.match(await T.doe('melding'), /^kwijt/);
    // een beschadigde stand
    writeFileSync(join(T.opslag, 'stand.txt'), '\\u12');
    await T.open();
    await T.doe('start');
    assert.equal(await T.pagina('main.js'), 'APK');
    const { T: U } = await metKlaar();
    await U.open('apk2');
    await U.doe('start');
    assert.equal(await U.pagina('main.js'), 'APK');
    // wat er nog staat telt meteen weer mee
    aanvragen = [];
    const B = U.bijwerker();
    await B.zoek();
    assert.equal(B.stand.bytes, 0);
    await B.haal();
    assert.ok(!aanvragen.some(p => /^(app\/b|spel)\//.test(p)));
  }
);

test('de schil haalt alleen van de vaste bronnen en neemt geen kapotte versie aan', metJava, async () => {
  const T = await toestel(),
    h = sha256('x');
  await assert.rejects(T.doe('lees', 'https://example.com/a.json', 100), /bron/);
  await assert.rejects(T.doe('lees', BASIS + '../a.json', 100), /bron/);
  await assert.rejects(T.doe('lees', BASIS.replace('http://', 'http://x@'), 100), /bron/);
  online.set('groot', Buffer.alloc(5000));
  await assert.rejects(T.doe('lees', BASIS + 'groot', 100), /groot/);
  online.set('weg', 'weg');
  await assert.rejects(T.doe('lees', BASIS + 'weg', 100), /302/);
  await assert.rejects(T.doe('haal', BASIS + 'groot', h, 1), /groter/);
  await assert.rejects(T.doe('haal', BASIS + 'groot', '../../x', 1), /regel/);
  await assert.rejects(T.doe('zetKlaar', 'a', `main.js\t1\t${h}`, '{}'), /compleet/);
  online.set('x', Buffer.from('x'));
  await T.doe('haal', BASIS + 'x', h, 1);
  await assert.rejects(T.doe('zetKlaar', 'a', `../main.js\t1\t${h}`, '{}'), /compleet/);
});

test('oude app, weinig ruimte, geen net', metJava, () =>
  stil(async () => {
    const T = await toestel(),
      B = T.bijwerker();
    await T.doe('start');
    zetOnline({ engine: '1.1.0', schil: 2, kern: 'twee' });
    await B.zoek();
    assert.equal(B.stand.fase, 'actueel');
    assert.equal(B.stand.nieuweApp, true);
    zetOnline({ engine: '1.1.0', kern: 'twee' });
    T.ruimte = 1000;
    await B.zoek();
    assert.equal(B.stand.fout, 'ruimte');
    online.clear();
    await B.zoek();
    assert.equal(B.stand.fase, 'geenNet');
    assert.ok(existsSync(T.opslag));
  })
);

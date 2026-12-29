// De lichte app, zonder steden erin: wat er bij de start gebeurt als er geen stad is, wat er uit de kopie van game/ gaat, en dat het bijwerken
// van engine en spellen er nooit vanzelf een stad bij haalt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { maakLijst, lijstVanMap, bronHosts } from '../../../android/lijst.mjs';
import { maakLicht, zonderSteden } from '../../../android/licht.mjs';
import { kiesVersie } from '../../../game/engine/kern/bron/appversie.js';
import { beginVan, leesBegin, onthoudBegin, vergeetBegin, zonderStad } from '../../../game/engine/kern/beginstad.js';

const STEDEN = {
    versie: 1,
    steden: [
      { id: 'dorp', naam: 'Dorp' },
      { id: 'kaal', naam: 'Kaal', proef: true },
    ],
  },
  spel = ({ engine = '1.0.0', stad = '1.0.0', licht = false } = {}) =>
    Object.entries({
      'index.html': '<!DOCTYPE html>',
      'main.js': `// ${engine}`,
      'engine/versie.json': JSON.stringify({ naam: 'Openworld Engine', versie: engine }),
      'steden/steden.json': JSON.stringify(licht ? zonderSteden(STEDEN).lijst : STEDEN),
      'steden/kaal/stad.json': JSON.stringify({ id: 'kaal', naam: 'Kaal', versie: '1.0.0' }),
      ...(!licht && {
        'steden/dorp/stad.json': JSON.stringify({ id: 'dorp', naam: 'Dorp', versie: stad }),
        'steden/dorp/data/net.bin': 'net ' + stad,
      }),
    }).map(([pad, t]) => ({ pad, data: Buffer.from(t) })),
  opslag = () => {
    const m = new Map();
    return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
  };

test('zonder steden: de proefstad blijft, de rest gaat eruit', async () => {
  const { lijst, weg } = zonderSteden(STEDEN);
  assert.deepEqual(weg, ['dorp']);
  assert.deepEqual([lijst.licht, lijst.steden.map(s => s.id)], [true, ['kaal']]);
  const map = mkdtempSync(join(tmpdir(), 'licht-'));
  try {
    for (const b of spel()) {
      mkdirSync(join(map, b.pad, '..'), { recursive: true });
      writeFileSync(join(map, b.pad), b.data);
    }
    assert.deepEqual(await maakLicht(map), ['dorp']);
    assert.equal(existsSync(join(map, 'steden/dorp')), false);
    assert.ok(existsSync(join(map, 'steden/kaal/stad.json')));
    assert.ok(existsSync(join(map, 'main.js')));
    assert.equal(JSON.parse(readFileSync(join(map, 'steden/steden.json'), 'utf8')).licht, true);
    const l = await lijstVanMap(map);
    assert.equal(l.licht, true);
    assert.deepEqual(
      l.delen.map(d => d.id),
      ['spel'],
      'alleen engine en spellen zijn een onderdeel'
    );
    assert.deepEqual(l.bron.steden, {}, 'de lichte app kijkt niet zelf in de repository van een stad');
    assert.ok(bronHosts(l.bron).length, 'engine en spellen werken nog wel bij');
  } finally {
    rmSync(map, { recursive: true, force: true });
  }
  await assert.rejects(maakLicht(new URL('../../../game', import.meta.url).pathname), /kopie/);
});

test('bijwerken in de lichte app: wel de engine, nooit vanzelf een stad', () => {
  const apk = maakLijst(spel({ licht: true })),
    vol = maakLijst(spel({ engine: '1.1.0', stad: '1.2.0' })),
    los = { ...vol.delen.find(d => d.id === 'dorp'), versie: '9.0.0' },
    p = kiesVersie({ nu: apk, apk, nieuw: vol, steden: [los], licht: true });
  assert.deepEqual(
    p.wissels.map(w => `${w.id} ${w.van}>${w.naar}`),
    ['spel 1.0.0>1.1.0']
  );
  assert.deepEqual(
    p.delen.map(d => d.id),
    ['spel']
  );
  assert.deepEqual([...p.verschil.keys()].sort(), ['engine/versie.json', 'main.js']);
  assert.ok(![...p.verschil.keys()].some(pad => pad.startsWith('steden/dorp/')), 'geen bestand van een stad');
  // haar eigen lijst van steden blijft: in die van de uitgever staat een stad die er hier niet is
  const eigen = apk.delen[0].regels['steden/steden.json'];
  assert.deepEqual(p.delen[0].regels['steden/steden.json'], eigen);
  assert.notDeepEqual(vol.delen[0].regels['steden/steden.json'], eigen);
  // alleen een nieuwe stad online is voor de lichte app geen nieuws
  assert.equal(kiesVersie({ nu: apk, apk, nieuw: maakLijst(spel({ stad: '1.2.0' })), licht: true }), null);
  assert.equal(kiesVersie({ nu: apk, apk, steden: [los], licht: true }), null);
  // de volle app neemt dezelfde stad wel mee
  const volApk = maakLijst(spel());
  assert.deepEqual(
    kiesVersie({ nu: volApk, apk: volApk, nieuw: vol }).wissels.map(w => w.id),
    ['spel', 'dorp']
  );
  // en zonder de schakelaar zou de lichte app de stad gaan ophalen: daarom staat hij in de lijst van de APK
  assert.ok(kiesVersie({ nu: apk, apk, nieuw: vol }).wissels.some(w => w.id === 'dorp'));
});

test('starten zonder stad: kiezen, terug naar de vorige, of een melding', () => {
  assert.equal(zonderStad({}), 'kiezen');
  assert.equal(zonderStad({ bewaard: '' }), 'kiezen');
  assert.deepEqual(zonderStad({ bewaard: 'stad=dorp' }), { naar: 'stad=dorp' });
  assert.deepEqual(zonderStad({ bewaard: 'plek=52.0300%2C5.0800&naam=Ergens' }), {
    naar: 'plek=52.0300%2C5.0800&naam=Ergens',
  });
  // om een bepaalde stad gevraagd die er niet is: dat blijft een melding
  assert.equal(zonderStad({ vraag: 'dorp', bewaard: 'stad=dorp' }), 'fout');
  assert.equal(zonderStad({ anders: true }), 'fout');
  // wat er niet door ons bewaard is, gebruiken we niet
  for (const bewaard of ['stad=../x', 'stadUrl=https://kwaad.voorbeeld/', 'stad=dorp&pakket=iemand/iets', 'rommel'])
    assert.equal(zonderStad({ bewaard }), 'kiezen', bewaard);
});

test('onthouden waar de speler speelde', () => {
  const P = t => new URLSearchParams(t),
    o = opslag();
  assert.equal(beginVan(P('taal=en&q=3')), '');
  assert.equal(beginVan(P('stad=dorp&taal=en&mode=race')), 'stad=dorp');
  assert.equal(beginVan(P('plek=52.03,5.08&naam=Ergens&km=1&opnieuw=1')), 'plek=52.03%2C5.08&naam=Ergens&km=1');
  onthoudBegin(P('taal=en'), o);
  assert.equal(leesBegin(o), '');
  onthoudBegin(P('stad=dorp'), o);
  onthoudBegin(P('taal=en'), o); // zonder stad in het adres blijft staan wat er stond
  assert.equal(leesBegin(o), 'stad=dorp');
  assert.deepEqual(zonderStad({ bewaard: leesBegin(o) }), { naar: 'stad=dorp' });
  // de onthouden stad is weg: vergeten, zodat de speler niet steeds op de melding uitkomt
  vergeetBegin(P('stad=anders'), o);
  assert.equal(leesBegin(o), 'stad=dorp');
  vergeetBegin(P('stad=dorp'), o);
  assert.equal(leesBegin(o), '');
  assert.equal(leesBegin(null), '');
});

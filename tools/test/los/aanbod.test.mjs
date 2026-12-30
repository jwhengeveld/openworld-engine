// Het aanbod (aanbod.json): nakijken van wat er binnenkomt, het bestand in de repository zelf tegen zijn schema, ophalen met terugval, en wat
// er nog niet op het apparaat staat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AANBOD,
  AANBODGRENS,
  aanbodAdressen,
  haalAanbod,
  kijkAanbod,
  nogNiet,
} from '../../../game/engine/kern/bron/aanbod.js';
import { leesAdres } from '../../../game/engine/kern/bron/adres.js';
import { kijkSchema, leesSchema } from '../../pakket/schema.mjs';

const echt = JSON.parse(readFileSync(new URL('../../../aanbod.json', import.meta.url), 'utf8')),
  stad = (over = {}) => ({ soort: 'stad', id: 'dorp', naam: 'Dorp', regio: 'Hier', pakket: 'iemand/dorp', ...over }),
  aanbod = (steden = [stad()], spellen = []) => ({ formaat: 1, pakketten: [...steden, ...spellen] });

test('het bestand in de repository klopt met het schema en met de regels van het spel', () => {
  assert.deepEqual(kijkSchema(echt, leesSchema('aanbod')), []);
  const k = kijkAanbod(echt);
  assert.deepEqual(k.fouten, []);
  assert.equal(k.landen.length + k.steden.length + k.spellen.length + k.uitbreidingen.length, echt.pakketten.length);
  assert.equal(k.overgeslagen, 0);
  for (const d of [...k.landen, ...k.steden, ...k.spellen, ...k.uitbreidingen])
    assert.ok(
      leesAdres(d.pakket).every(b => b.startsWith('https://')),
      `${d.id} staat op een adres met https`
    );
  assert.ok(JSON.stringify(echt).length < AANBODGRENS.bytes);
  // het schema vangt een tikfout: een onbekend veld, een taal die geen taalcode is, een adres zonder https
  const met = over => kijkSchema({ formaat: 1, pakketten: [{ ...echt.pakketten[0], ...over }] }, leesSchema('aanbod'));
  assert.equal(met({}).length, 0);
  for (const over of [
    { versie: '1.0.0' },
    { beschrijvingen: { engels: 'x' } },
    { pakket: 'http://voorbeeld.nl/' },
    { id: 'A' },
    { soort: 'iets' },
  ])
    assert.equal(met(over).length, 1, JSON.stringify(over));
});

test('nakijken: een goede regel blijft en komt in de lijst van haar soort', () => {
  const k = kijkAanbod(
    aanbod(
      [stad({ beschrijving: 'Een dorp.', beschrijvingen: { en: 'A village.', x: 'nee', de: 7 } })],
      [stad({ soort: 'spel', id: 'vlaggen', naam: 'Vlaggen', pakket: 'https://voorbeeld.nl/spel/' })]
    )
  );
  assert.deepEqual(k.fouten, []);
  assert.deepEqual(k.steden[0], {
    id: 'dorp',
    soort: 'stad',
    naam: 'Dorp',
    regio: 'Hier',
    beschrijving: 'Een dorp.',
    beschrijvingen: { en: 'A village.' },
    pakket: 'iemand/dorp',
    volwassen: false,
  });
  assert.equal(k.spellen[0].soort, 'spel');
  // een stad en een spel mogen dezelfde id hebben
  assert.equal(kijkAanbod(aanbod([stad()], [stad({ soort: 'spel' })])).fouten.length, 0);
  assert.equal('versie' in k.steden[0], false, 'de versie komt uit het pakket, niet uit het aanbod');
});

test('nakijken: wat niet deugt valt weg, de rest blijft', () => {
  const fout = over => kijkAanbod(aanbod([stad(over), stad({ id: 'goed' })]));
  for (const over of [
    { id: 'Met Hoofdletters' },
    { id: 'live-1' },
    { id: 7 },
    { naam: '' },
    { naam: '<b>Dorp</b>' },
    { beschrijving: 'Kijk <script>' },
    { beschrijvingen: { en: '<img src=x>' } },
    { pakket: '' },
    { pakket: 'http://voorbeeld.nl/stad/' },
    { pakket: 'javascript:alert(1)' },
    { pakket: 'https://gebruiker:geheim@voorbeeld.nl/' },
    { pakket: 'iemand/dorp" onclick="x' },
    { pakket: ['iemand/dorp'] },
    { soort: 7 },
    { soort: 'Stad' },
    { soort: undefined },
  ]) {
    const k = fout(over);
    assert.equal(k.fouten.length, 1, JSON.stringify(over));
    assert.deepEqual(
      k.steden.map(s => s.id),
      ['goed']
    );
  }
  // twee keer dezelfde: alleen de eerste
  assert.equal(kijkAanbod(aanbod([stad(), stad({ naam: 'Nog een' })])).steden.length, 1);
  // besturingstekens gaan eruit, lange tekst wordt afgekapt
  const k = kijkAanbod(aanbod([stad({ naam: 'Do\u0000rp\u202e', beschrijving: 'x'.repeat(900) })]));
  assert.equal(k.steden[0].naam, 'Dorp');
  assert.equal(k.steden[0].beschrijving.length, 300);
});

test('nakijken: een vreemd geheel geeft twee lege lijsten', () => {
  for (const j of [null, [], 'tekst', {}, { formaat: 2, pakketten: [stad()] }, { formaat: '1' }]) {
    const k = kijkAanbod(j);
    assert.deepEqual([k.steden, k.spellen], [[], []]);
    assert.ok(k.fouten.length);
  }
  assert.deepEqual(kijkAanbod({ formaat: 1 }).fouten, [], 'lege lijsten mogen ontbreken');
  assert.ok(kijkAanbod({ formaat: 1, pakketten: {} }).fouten.length);
  const veel = kijkAanbod(aanbod(Array.from({ length: AANBODGRENS.aantal + 20 }, (_, i) => stad({ id: 'dorp-' + i }))));
  assert.equal(veel.steden.length, AANBODGRENS.aantal);
});

test('een soort die deze versie niet kent wordt overgeslagen, de rest blijft werken', () => {
  const k = kijkAanbod(
    aanbod([stad(), stad({ soort: 'voertuigset', id: 'kabouters', naam: 'Kabouters' }), stad({ id: 'stad-twee' })])
  );
  assert.deepEqual(k.fouten, [], 'geen fout: een ouder spel breekt niet op een nieuwe soort');
  assert.equal(k.overgeslagen, 1);
  assert.deepEqual(
    k.steden.map(s => s.id),
    ['dorp', 'stad-twee']
  );
  assert.deepEqual(k.spellen, []);
  // ook als de regel van die soort velden heeft die wij niet kennen of missen
  assert.equal(kijkAanbod(aanbod([{ soort: 'voertuigset', iets: [1, 2] }, stad()])).steden.length, 1);
  assert.equal(kijkAanbod(aanbod([stad({ soort: 'constructor' })])).steden.length, 0);
});

test('een uitbreiding in het aanbod komt in haar eigen lijst', () => {
  const k = kijkAanbod(aanbod([stad({ soort: 'uitbreiding', id: 'kabouters', naam: 'Kabouters' })]));
  assert.deepEqual([k.uitbreidingen.map(u => u.id), k.steden, k.overgeslagen], [['kabouters'], [], 0]);
});

test('wat er nog niet is', () => {
  const { steden } = kijkAanbod(aanbod([stad(), stad({ id: 'stad-twee' })]));
  assert.deepEqual(
    nogNiet(steden, ['dorp', 'iets-anders']).map(s => s.id),
    ['stad-twee']
  );
  assert.equal(nogNiet(steden, []).length, 2);
});

test('ophalen: eerste adres dat werkt, bewaren, en zonder net het vorige antwoord', async () => {
  let bewaard = null,
    gevraagd = [];
  const opslag = { lees: () => bewaard, zet: v => (bewaard = v) },
    adressen = ['https://een.voorbeeld/aanbod.json', 'https://twee.voorbeeld/aanbod.json'],
    haal = antwoorden => async a => {
      gevraagd.push(a);
      const v = antwoorden[adressen.indexOf(a)];
      if (v instanceof Error) throw v;
      return v;
    },
    goed = JSON.stringify(aanbod());
  // zonder net en zonder iets bewaards: leeg, met `fout`, en geen uitzondering
  let r = await haalAanbod({ adressen, opslag, haal: haal([new Error('weg'), new Error('weg')]), nu: 1e6 });
  assert.deepEqual(r, { landen: [], steden: [], spellen: [], uitbreidingen: [], fout: true });
  // het eerste adres is kapot (geen JSON), het tweede goed
  r = await haalAanbod({ adressen, opslag, haal: haal(['<html>', goed]), nu: 1e6 });
  assert.equal(r.steden[0].id, 'dorp');
  assert.equal(bewaard.steden.length, 1);
  // kort daarna wordt er niet opnieuw gevraagd
  gevraagd = [];
  r = await haalAanbod({ adressen, opslag, haal: haal([goed, goed]), nu: 1e6 + 60e3 });
  assert.deepEqual([gevraagd, r.steden.length], [[], 1]);
  // later zonder net: het vorige antwoord, met `oud`
  r = await haalAanbod({ adressen, opslag, haal: haal([new Error('weg'), new Error('weg')]), nu: 1e6 + 3600e3 });
  assert.equal(r.oud, true);
  assert.equal(r.steden[0].id, 'dorp');
  // een antwoord van een ander formaat telt niet: ook dan het vorige
  r = await haalAanbod({ adressen, opslag, haal: haal(['{"formaat":9}', '[]']), nu: 1e6 + 7200e3 });
  assert.equal(r.oud, true);
  // wat bewaard is voor een ander adres wordt niet gebruikt
  r = await haalAanbod({
    adressen: ['https://drie.voorbeeld/a.json'],
    opslag,
    haal: async () => '{}',
    nu: 1e6 + 7200e3,
  });
  assert.equal(r.fout, true);
});

test('het testadres mag alleen de eigen host of de eigen computer zijn', () => {
  const loc = zoek => ({ search: zoek, href: 'https://spel.voorbeeld/spel/' + zoek, origin: 'https://spel.voorbeeld' });
  assert.deepEqual(aanbodAdressen(loc(''), null), AANBOD);
  assert.deepEqual(aanbodAdressen(loc('?aanbod=https://kwaad.voorbeeld/a.json'), null), AANBOD);
  assert.deepEqual(aanbodAdressen(loc('?aanbod=http://localhost:8200/aanbod.json'), null), [
    'http://localhost:8200/aanbod.json',
  ]);
  assert.deepEqual(aanbodAdressen(loc('?aanbod=proef.json'), null), ['https://spel.voorbeeld/spel/proef.json']);
  assert.ok(
    AANBOD.every(a => /^https:\/\/(raw\.githubusercontent\.com\/jwhengeveld\/|jwhengeveld\.github\.io\/)/.test(a))
  );
});

// Verdergaan waar je was en de reservekopie: versie, beschadigde stand, overgang van oud naar nieuw, bestand maken en terugzetten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VERSIE, keur, zelfde, geleden, zin } from '../../../game/spellen/bewaar/stand.js';
import { RESERVE, maakBestand, leesBestand, inhoud, zetTerug, verzamel } from '../../../game/spellen/bewaar/bestand.js';

const NU = Date.parse('2026-12-29T12:00:00Z'),
  STAND = {
    v: 1,
    t: NU - 2 * 36e5,
    stad: 'Proef',
    versie: '1/1',
    spel: 'vrij',
    naam: 'Rondlopen',
    waar: { straat: 'Dorpsstraat', wijk: 'Midden' },
    plek: { x: 10, y: 1, z: -20, h: 1, yaw: 2 },
    hoe: { soort: 'auto', type: 'hatch', kl: [0.1, 0.2, 0.3], bel: -1, kit: '', sch: [0, 0.2, 0, 0], schade: 3 },
    sfeer: { uur: 14.5, weer: 'regen', sz: 'zomer' },
    eigen: { weg: null },
  };
/** opslag zoals localStorage, met een grens in tekens */
function bak(begin = {}, ruimte = 1e6) {
  const m = new Map(Object.entries(begin));
  return {
    get length() {
      return m.size;
    },
    key: i => [...m.keys()][i] ?? null,
    getItem: k => m.get(k) ?? null,
    removeItem: k => void m.delete(k),
    setItem(k, t) {
      let n = k.length + t.length;
      for (const [a, b] of m) if (a !== k) n += a.length + b.length;
      if (n > ruimte) throw new Error('vol');
      m.set(k, String(t));
    },
    alles: () => Object.fromEntries(m),
  };
}

test('een goede stand komt er ongewijzigd uit', () => {
  assert.deepEqual(keur(JSON.parse(JSON.stringify(STAND))), STAND);
});
test('een stand zonder versienummer wordt bijgewerkt, een nieuwere wordt niet gebruikt', () => {
  const { v: _, ...oud } = STAND;
  assert.equal(keur(oud).v, VERSIE);
  assert.equal(keur({ ...STAND, v: VERSIE + 1 }), null);
  assert.equal(keur({ ...STAND, v: 'x' }), null);
});
test('een beschadigde stand geeft nooit een fout', () => {
  for (const o of [null, undefined, 5, 'x', [], {}, { spel: 3 }, { spel: '../x' }]) assert.equal(keur(o), null);
  const k = keur({
    spel: 'vrij',
    plek: { x: 'a', y: 0, z: 0 },
    hoe: { soort: 'auto', type: '<b>' },
    sfeer: { uur: 99 },
    waar: 4,
  });
  assert.equal(k.plek, null);
  assert.deepEqual(k.hoe, { soort: 'voet' });
  assert.equal(k.sfeer, null);
  assert.equal(keur({ ...STAND, plek: { x: 1e9, y: 0, z: 0 } }).plek, null);
  assert.equal(typeof zin(k), 'string');
});
test('alleen de klok is geen reden om opnieuw te bewaren', () => {
  assert.ok(zelfde(STAND, { ...STAND, t: 1, sfeer: { ...STAND.sfeer, uur: 15 } }));
  assert.ok(!zelfde(STAND, { ...STAND, plek: { ...STAND.plek, x: 11 } }));
  assert.ok(!zelfde(STAND, null));
});
test('de zin op de knop is gewone taal', () => {
  assert.equal(zin(STAND, undefined, '', NU), 'Rondlopen, Dorpsstraat in Midden, met de auto. 2 uur geleden');
  assert.equal(zin({ ...STAND, spel: 'race', eigen: null }, 'Racen', '', NU), 'Racen, vanaf het begin. 2 uur geleden');
  assert.equal(zin(STAND, 'Bezorgen', 'een nieuwe ronde', NU), 'Bezorgen, een nieuwe ronde. 2 uur geleden');
  assert.equal(geleden(NU - 3e4, NU), 'net nog');
  assert.equal(geleden(NU - 864e5, NU), 'gisteren');
  assert.equal(geleden(NU - 3 * 864e5, NU), '3 dagen geleden');
  assert.equal(geleden(NU + 1e9, NU), '');
});

const VOL = {
  proef: JSON.stringify({ v: 1, euro: 240, found: ['a', 'b'] }),
  'proef-verder': JSON.stringify(STAND),
  'proef-kart-best': '12',
  'live-m1234-5678-20': JSON.stringify({ euro: 5 }),
  'live-m1234-5678-20-verder': '{}',
  'openworld-groei': JSON.stringify({ v: 1, steden: { proef: { xp: 300 } } }),
  'opencity-set': JSON.stringify({ q: 'hoog', vol: 3 }),
  'opencity-poort': '1',
  'proef-mp-aan': '1',
  'proef-mb-hoog': '55',
  'iets-van-een-ander': 'x',
};
test('het bestand bevat alles van het spel en niets van een ander', () => {
  const b = leesBestand(maakBestand(bak(VOL), { bekend: ['proef'], nu: NU }), ['proef']);
  assert.equal(b.gemaakt, NU);
  for (const k of ['opencity-poort', 'proef-mp-aan', 'proef-mb-hoog', 'iets-van-een-ander'])
    assert.ok(!(k in b.sleutels), k);
  for (const k of ['proef', 'proef-verder', 'proef-kart-best', 'openworld-groei', 'opencity-set', 'live-m1234-5678-20'])
    assert.equal(b.sleutels[k], VOL[k]);
  const p = inhoud(b.sleutels, ['proef']).find(s => s.id === 'proef');
  assert.deepEqual([p.euro, p.plekken, p.xp], [240, 2, 300]);
});
test('een verkeerd bestand geeft uitleg en geen fout', () => {
  for (const t of ['', '{', '[]', '{"soort":"iets"}', '{"soort":"openworld-voortgang","v":1}', 'x'.repeat(5e6)])
    assert.equal(typeof leesBestand(t).fout, 'string');
  assert.match(leesBestand('{"soort":"openworld-voortgang","v":99,"sleutels":{}}').fout, /nieuwere/);
  // een bestand van een ander kan geen vreemde namen of het slot van de poort zetten
  const b = leesBestand(
    JSON.stringify({ soort: 'openworld-voortgang', v: 1, sleutels: { 'opencity-poort': '1', vreemd: 'x' } })
  );
  assert.equal(typeof b.fout, 'string');
});
test('terugzetten vervangt, houdt de apparaatinstellingen en bewaart wat er stond', () => {
  const hier = bak({
      proef: '{"euro":9}',
      'proef-los': '1',
      'opencity-set': '{"q":"laag","vol":8}',
      'iets-van-een-ander': 'x',
    }),
    o = { bekend: ['proef'], nu: NU },
    oud = verzamel(hier, ['proef']);
  assert.ok(zetTerug(hier, leesBestand(maakBestand(bak(VOL), o), ['proef']).sleutels, o));
  assert.equal(hier.getItem('proef'), VOL.proef);
  assert.equal(hier.getItem('proef-los'), null);
  assert.equal(hier.getItem('iets-van-een-ander'), 'x');
  assert.deepEqual(JSON.parse(hier.getItem('opencity-set')), { q: 'laag', vol: 3 });
  // en weer terug naar wat er stond
  assert.ok(zetTerug(hier, leesBestand(hier.getItem(RESERVE), ['proef']).sleutels, o));
  assert.deepEqual(verzamel(hier, ['proef']), oud);
});
test('past het niet, dan verandert er niets', () => {
  const begin = { proef: '{"euro":9}', 'proef-los': '1' },
    o = { bekend: ['proef'], nu: NU };
  for (const ruimte of [60, 300, 500]) {
    const hier = bak(begin, ruimte);
    assert.equal(zetTerug(hier, { proef: 'x'.repeat(900) }, o), false);
    assert.deepEqual(hier.alles(), begin);
  }
});

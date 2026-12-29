// Het logboek telt een uitslag in elke taal hetzelfde: op de gegevens (meta), en anders op de Nederlandse tekst of iets wat niet van de taal afhangt.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.document = { documentElement: {}, querySelectorAll: () => [] };

const map = '../../../game/spellen/groei/',
  T = await import('../../../game/engine/kern/taal/taal.js'),
  { gegevens, telBeurt } = await import(map + 'uitkomst.js'),
  { PRESTATIES } = await import(map + 'prestaties.js'),
  { SOORTEN, BELONINGEN } = await import(map + 'beloningen.js'),
  { dagdoelen, weekopdracht, dagTekst, weekTekst } = await import(map + 'dagen.js'),
  { getal, km, euro } = await import(map + 'taal/index.js'),
  LOG = [{ naam: 'Inbraak', tijd: '1:20' }];

/** wat een uitslag oplevert, als lijstje */
function telling(m, info) {
  const uit = [],
    u = gegevens(m, info, LOG);
  if (u.vraag) return ['vraag'];
  telBeurt(m, info, u, {
    tel: k => uit.push(k),
    zet: (k, v) => uit.push(`${k}=${v}`),
    geefXP: n => uit.push(`xp=${n}`),
  });
  return uit;
}
const ik = [{ naam: 'Jij', tijd: '1:00', ik: 1 }, { naam: 'Ander' }];
// [spel, uitslag met de Nederlandse tekst zoals het logboek die altijd las, meta, uitslag in het Engels, wat het oplevert]
const GEVALLEN = [
  [
    'race',
    { baan: 'Rondje', rijen: ik, tekst: '€ 40 verdiend. 1,2 seconden sneller dan eerst.' },
    { record: true },
    { baan: 'Loop', rijen: ik, tekst: '€40 earned. 1.2 seconds faster than before.' },
    ['race_klaar', 'race_win', 'race_podium', 'race_record'],
  ],
  [
    'race',
    { baan: 'Rondje', rijen: ik, tekst: 'Je beste tijd.' },
    { record: false },
    { baan: 'Loop', rijen: ik, tekst: 'Your best time.' },
    ['race_klaar', 'race_win', 'race_podium'],
  ],
  [
    'rijles',
    { kop: 'Foutloos', baan: 'Parkeren: ★★★' },
    { les: 'park', ster: 3 },
    { kop: 'Flawless', baan: 'Parking: ★★★' },
    ['les_klaar', 'les_foutloos', 'park_foutloos'],
  ],
  [
    'rijles',
    { kop: 'Goed gedaan', baan: 'Rotondes: ★★☆' },
    { les: 'rotonde', ster: 2 },
    { kop: 'Well done', baan: 'Roundabouts: ★★☆' },
    ['les_klaar'],
  ],
  [
    'rijles',
    { kop: 'Geslaagd', baan: '100 van 100' },
    { examen: 1, geslaagd: true, punten: 100 },
    { kop: 'Passed', baan: '100 out of 100' },
    ['examen_top'],
  ],
  [
    'rijles',
    { kop: 'Niet geslaagd', baan: '60 van 100' },
    { examen: 1, geslaagd: false, punten: 60 },
    { kop: 'Failed', baan: '60 out of 100' },
    [],
  ],
  [
    'brandweer',
    { kop: 'Alles goed afgelopen', baan: '4 van de 4 meldingen' },
    { alles: true },
    { kop: 'All’s well', baan: '4 of the 4 calls' },
    ['brand_dienst', 'brand_perfect'],
  ],
  [
    'brandweer',
    { kop: 'Dienst voorbij', baan: '3 van de 4 meldingen' },
    { alles: false },
    { kop: 'Shift over', baan: '3 of the 4 calls' },
    ['brand_dienst'],
  ],
  ['ambulance', { kop: 'Topdienst' }, { top: true }, { kop: 'Top shift' }, ['ambu_dienst', 'ambu_top']],
  [
    'vliegen',
    { baan: 'Landing makkelijk met de jet: 88 van 100' },
    { landing: 88 },
    { baan: 'Easy landing: 88 of 100' },
    ['landing', 'landing_top'],
  ],
  [
    'vliegen',
    { baan: 'Landing makkelijk met de jet: 0 van 100' },
    { landing: 0 },
    { baan: 'Easy landing: 0 of 100' },
    ['landing'],
  ],
  ['vliegen', { baan: '12 ringen in 1:20' }, { ringen: 1 }, { baan: '12 rings in 1:20' }, ['ring_ronde']],
  [
    'drone',
    { baan: '9 poortjes in 0:50', rijen: ik },
    { race: 1 },
    { baan: '9 gates in 0:50', rijen: ik },
    ['drone_race'],
  ],
  [
    'vleugelpak',
    {
      rijen: [
        { naam: 'Landing', tijd: '1.000' },
        { naam: 'Totaal', tijd: '2.350' },
      ],
    },
    { landing: 1000, totaal: 2350 },
    {
      rijen: [
        { naam: 'Touchdown', tijd: '1,000' },
        { naam: 'Total', tijd: '2,350' },
      ],
    },
    ['sprong', 'sprong_midden', 'xp=23'],
  ],
  [
    'sloop',
    { rijen: [{ naam: 'Punten', tijd: 5200 }] },
    { punten: 5200 },
    { rijen: [{ naam: 'Points', tijd: 5200 }] },
    ['sloop_ronde', 'sloop_punten=5200', 'xp=26'],
  ],
  ['vrij', { kop: 'Alle 10 sterren' }, { sterren: 10 }, { kop: 'All 10 stars' }, ['sterronde']],
];
for (const [m, nl, meta, en, wil] of GEVALLEN)
  test(`${m}: ${nl.kop || nl.baan || nl.rijen[0].naam} telt in elke taal hetzelfde`, () => {
    assert.deepEqual(telling(m, nl), wil, 'Nederlandse tekst zonder meta');
    assert.deepEqual(telling(m, { ...nl, meta }), wil, 'Nederlands met meta');
    assert.deepEqual(telling(m, { ...en, meta }), wil, 'Engels met meta');
  });

test('een vraag telt niet als einde, ook niet in het Engels', () => {
  for (const kop of ['Controle', 'Traffic stop']) assert.deepEqual(telling('politie', { kop, rijen: ik }), ['vraag']);
  for (const kop of ['Alles wissen?', 'Delete everything?'])
    assert.deepEqual(telling('drone', { kop, rijen: [] }), ['vraag']);
  assert.deepEqual(telling('politie', { kop: 'Good shift', rijen: LOG }), ['pol_dienst']);
  assert.deepEqual(telling('politie', { meta: { vraag: 1 }, rijen: LOG }), ['vraag']);
  assert.deepEqual(telling('drone', { kop: 'Delete everything?', meta: { vraag: 1 }, rijen: ik }), ['vraag']);
});

test('elk spel geeft zijn meta echt mee: anders telt een prestatie alleen in het Nederlands', () => {
  const lees = p => readFileSync(new URL('../../../game/spellen/' + p, import.meta.url), 'utf8');
  for (const [p, kop, velden] of [
    ['politie/controle.js', 'controle.controle', ['vraag']],
    ['drone/drone.js', 'drone.allesWissen', ['vraag']],
    ['drone/drone.js', 'drone.allePoortjesGehaald', ['race']],
    ['vleugelpak/spel.js', 'vlucht.nieuwRecord', ['landing', 'totaal']],
    ['vrij/sterren.js', 'ster.alle', ['sterren']],
    ['sloop/derby.js', null, ['punten']],
    ['brandweer/brandweer.js', null, ['alles']],
    ['ambulance/ambulance.js', null, ['top']],
    ['vliegen/vliegtuig.js', null, ['landing']],
  ]) {
    // elke aanroep van toonUitslag, tot aan de knoppen
    const blok = lees(p)
      .split('toonUitslag({')
      .slice(1)
      .map(s => s.split('knoppen:')[0])
      .find(s => !kop || s.includes(`'${kop}'`));
    assert.ok(blok, `${p}: geen uitslag met ${kop}`);
    const meta = blok.match(/meta: \{([^}]*)\}/)?.[1] || '';
    for (const v of velden) assert.match(meta, new RegExp(`\\b${v}:`), `${p}: ${v} ontbreekt in meta`);
  }
});

test('namen, doelen en getallen volgen de taal; wat er bewaard wordt niet', async () => {
  const stand = () => ({
    prest: PRESTATIES.map(p => [p.id, p.teller, p.doel, p.rang]),
    loon: Object.values(BELONINGEN).map(L => L.map(b => [b.id, b.bij, b.prest])),
    dag: dagdoelen('nieuwegein', '2026-12-29', ['race', 'kart', 'ov', 'drone']),
    week: weekopdracht('nieuwegein', '2026-W53', ['race']),
  });
  const nl = stand(),
    eerste = PRESTATIES[0];
  assert.equal(eerste.naam, 'Eerste stappen');
  assert.equal(BELONINGEN.lak[1].naam, 'Tompouceroze');
  assert.deepEqual([getal(1234.7), km(1000), km(1250), euro(1234)], ['1.234', '1 km', '1,3 km', '€ 1.234']);
  assert.equal(T.datum(new Date(2026, 11, 9), { day: '2-digit', month: '2-digit', year: 'numeric' }), '09-12-2026');
  await T.zetTaal('en');
  assert.deepEqual(stand(), nl);
  assert.equal(eerste.naam, 'First steps');
  assert.equal(SOORTEN[0].naam, 'Paint for your car');
  assert.deepEqual([getal(1234.7), km(1000), km(1250), euro(1234)], ['1,234', '1 km', '1.3 km', '€1,234']);
  for (const q of nl.dag) assert.ok(!dagTekst(q).startsWith('dag.'));
  assert.ok(!weekTekst(nl.week).startsWith('week.'));
  await T.zetTaal('nl');
});

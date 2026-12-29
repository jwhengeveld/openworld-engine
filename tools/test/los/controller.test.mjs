// De controllerlaag zonder browser: dode zone, curves, herkenning, knoppen per merk en de indeling van elk spel.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const M = new URL('../../../game/engine/kern/invoer/', import.meta.url),
  { kijkTempo, loopOp, radialDeadzone, steerCurve, trekker } = await import(new URL('gevoelig.js', M)),
  { OPSCHRIFT, PLEKKEN, herken, leesPad, nummers, opschriftSoort, plekVan, vanHat } = await import(
    new URL('padtabel.js', M)
  ),
  { ANALOOG, BASIS: maakBasis, ruil, voeg, voorLos, wisselKnop } = await import(new URL('indeling.js', M)),
  { afstandNaar } = await import(new URL('focus.js', M));

const BASIS = maakBasis();

test('dode zone: rondom, en daarna van 0 tot 1', () => {
  assert.deepEqual(radialDeadzone(0.08, 0.08), { x: 0, y: 0 });
  assert.deepEqual(radialDeadzone(NaN, 0), { x: 0, y: 0 });
  const net = radialDeadzone(0.13, 0);
  assert.ok(net.x > 0 && net.x < 0.03, 'net buiten de zone begint het bij bijna niets');
  assert.equal(radialDeadzone(0.96, 0).x, 1);
  const s = radialDeadzone(0.7, 0.7);
  assert.ok(Math.abs(s.x - s.y) < 1e-9 && Math.hypot(s.x, s.y) <= 1 + 1e-9, 'schuin even snel als recht');
  let was = 0;
  for (let v = 0; v <= 1; v += 0.01) {
    const n = radialDeadzone(v, 0).x;
    assert.ok(n >= was - 1e-9);
    was = n;
  }
});
test('sturen: rustig in het midden, vol aan de rand, beide kanten gelijk', () => {
  for (const v of [0, 15, 60]) {
    assert.equal(steerCurve(1, v), 1);
    assert.equal(steerCurve(0.4, v), -steerCurve(-0.4, v));
    assert.ok(steerCurve(0.3, v) < 0.3);
  }
  assert.ok(steerCurve(0.4, 50) < steerCurve(0.4, 0), 'harder rijden stuurt rustiger');
  assert.ok(steerCurve(0.4, 0, 2) > steerCurve(0.4, 0, 0.5), 'gevoeliger instellen stuurt sterker');
});
test('trekker en knop als trekker', () => {
  assert.equal(trekker(0.04), 0);
  assert.equal(trekker(1), 1);
  assert.ok(trekker(0.5) > 0.4 && trekker(0.5) < 0.6);
  assert.ok(loopOp(0, 1, 0.016) < 0.2);
  assert.equal(loopOp(1, 0, 0.016), 0);
});
test('rondkijken versnelt als de stick tegen de rand blijft', () => {
  assert.ok(kijkTempo(1, 0, 1).x > kijkTempo(1, 0, 0).x);
  assert.ok(kijkTempo(0.2, 0).x < kijkTempo(1, 0).x * 0.12);
  assert.deepEqual(kijkTempo(0, 0), { x: 0, y: 0 });
});

test('herkent merk en model', () => {
  const s = (id, map = 'standard', k = 17, a = 4) => {
    const h = herken(id, map, k, a);
    return h.soort + h.los;
  };
  assert.deepEqual(nummers('57e-2009-Pro Controller'), ['057e', '2009']);
  assert.equal(s('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'), 'switch');
  assert.equal(s('Joy-Con (L) (Vendor: 057e Product: 2006)', ''), 'switchL');
  assert.equal(s('57e-2007-Joy-Con (R)', ''), 'switchR');
  assert.equal(s('Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)'), 'switch');
  assert.equal(s('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'xbox');
  assert.equal(s('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'ps');
  assert.equal(s('Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)'), 'xbox', 'Steam Deck');
  assert.equal(s('', ''), 'xbox', 'onbekend');
});
test('een richtingas geeft acht kanten en rust', () => {
  assert.deepEqual(vanHat(-1), [0, -1]);
  assert.deepEqual(vanHat(1 / 7), [0, 1]);
  assert.deepEqual(vanHat(1), [-1, -1]);
  assert.deepEqual(vanHat(3.28), [0, 0]);
});
test('een losse Joy-Con zijwaarts: de stick komt uit de richtingas', () => {
  const h = herken('Joy-Con (R) (Vendor: 057e Product: 2007)', '', 16, 10),
    g = {
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 1, value: i === 1 ? 1 : 0 })),
      axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, -1],
    },
    r = leesPad(g, h.tabel);
  assert.equal(r.k.rechts, 1);
  assert.deepEqual([r.lx, r.ly], [0, -1]);
});
test('bevestigen is op Nintendo de rechterknop en elders de onderste', () => {
  assert.equal(OPSCHRIFT.switch[plekVan('ja', 'switch')], 'A');
  assert.equal(OPSCHRIFT.xbox[plekVan('ja', 'xbox')], 'A');
  assert.equal(OPSCHRIFT.ps[plekVan('ja', 'ps')], 'kruis');
  assert.equal(OPSCHRIFT.switch[plekVan('nee', 'switch')], 'B');
});
test('elke plek heeft op elk merk een opschrift', () => {
  for (const m in OPSCHRIFT) for (const p of PLEKKEN) assert.ok(OPSCHRIFT[m][p], `${m} ${p}`);
  assert.equal(opschriftSoort('switch', 'L'), 'conL');
});

// ---- de indeling van elk spel; knoppen.js zelf hangt aan het hele spel, dus de tabel lezen we uit de broncode
const bron = fs.readFileSync(new URL('../../../game/spellen/knoppen.js', import.meta.url), 'utf8'),
  { SAMEN } = await import(new URL('samen.js', M)),
  { t: woord } = await import(new URL('../../../game/spellen/taal/index.js', import.meta.url)),
  knop = new Function('SAMEN', 't', bron.slice(bron.indexOf('const WEG'), bron.indexOf('let gemaakt')) + '\nreturn maak();')(SAMEN, woord); // prettier-ignore
const alle = Object.entries(BASIS).map(([vak, I]) => [vak, I]);
for (const [id, s] of Object.entries(knop.KNOPPEN))
  for (const [vak, eigen] of Object.entries(s))
    alle.push([`${id} (${vak})`, voeg(BASIS[vak === 'alles' ? 'auto' : vak], eigen)]);
alle.push(['wapens', voeg(BASIS.lopen, knop.gewapend)], ['krant', voeg(BASIS.fiets, knop.krant)]);

test('in elke indeling heeft elke knop één actie met een korte uitleg', () => {
  for (const [naam, I] of alle)
    for (const soort of ['switch', 'xbox']) {
      const bezet = {};
      for (const p in I.k) {
        const q = plekVan(p, soort),
          [a, t] = I.k[p];
        assert.ok(PLEKKEN.includes(q), `${naam}: ${p} is geen knop`);
        assert.ok(a && t && t.length < 48, `${naam}: ${p} heeft geen (korte) uitleg`);
        assert.ok(
          ANALOOG.has(a) ||
            /^(Key[A-Z]|Digit\d|Space|Escape|Tab|Shift(Left|Right)|Control(Left|Right)|wapen[+-]|keuzes)$/.test(a),
          `${naam}: ${a}`
        );
        assert.ok(!bezet[q], `${naam} op ${soort}: ${q} doet twee dingen (${bezet[q]} en ${a})`);
        bezet[q] = a;
      }
    }
});
test('overal kun je naar het menu, en waar je rijdt zijn er gas en rem', () => {
  for (const [naam, I] of alle) {
    assert.equal(I.k.plus?.[0], 'Escape', naam);
    if (I.stick === 'stuur') assert.deepEqual([I.k.ZR?.[0], I.k.ZL?.[0]], ['gas', 'rem'], naam);
  }
});
test('met een losse Joy-Con zit gas, rem, sturen en het menu op knoppen die er zijn', () => {
  const er = new Set(['ja', 'nee', 'links', 'boven', 'L', 'R', 'ZL', 'ZR', 'min', 'plus', 'LS']);
  for (const [naam, I] of alle) {
    const L = voorLos(I);
    for (const p in L.k) assert.ok(er.has(p), `${naam}: ${p} zit niet op een losse Joy-Con`);
    assert.equal(L.k.plus?.[0], 'Escape', naam);
    if (I.stick === 'stuur') {
      assert.equal(L.k.ja[0], 'gas', naam);
      assert.equal(L.k.nee[0], 'rem', naam);
    }
  }
});
test('knoppen ruilen: er valt niets weg en twee keer ruilen is weer gewoon', () => {
  const k = { onder: 'a', rechts: 'b', links: 'c' };
  let E = wisselKnop(undefined, 'onder', 'rechts');
  assert.deepEqual(ruil(k, E), { onder: 'b', rechts: 'a', links: 'c' });
  assert.equal(wisselKnop(E, 'onder', 'rechts'), undefined);
  E = wisselKnop(E, 'rechts', 'links');
  assert.deepEqual(Object.values(ruil(k, E)).sort(), ['a', 'b', 'c']);
  assert.deepEqual(
    ruil(k, wisselKnop(undefined, 'onder', 'boven')),
    { boven: 'a', rechts: 'b', links: 'c' },
    'naar een lege knop'
  );
});

test('het kruisje kiest het dichtstbijzijnde in die richting', () => {
  const v = (l, o, b = 100, h = 40) => ({ l, o, r: l + b, n: o + h }),
    hier = v(200, 200);
  assert.equal(afstandNaar(hier, v(200, 100), 0, 1), Infinity, 'erboven is niet omlaag');
  assert.ok(
    afstandNaar(hier, v(200, 250), 0, 1) < afstandNaar(hier, v(320, 250), 0, 1),
    'recht eronder gaat voor schuin'
  );
  assert.ok(afstandNaar(hier, v(320, 200), 1, 0) < afstandNaar(hier, v(440, 200), 1, 0), 'de buur gaat voor verderop');
  assert.equal(afstandNaar(hier, v(320, 600), 1, 0), Infinity, 'heel ver eronder is niet rechts');
});

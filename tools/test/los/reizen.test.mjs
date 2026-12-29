// Praatjes onderweg: de wachtrij (volgorde, houdbaarheid, afkoeltijd, nooit twee tegelijk, geen herhaling) en de teksten van medereizigers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Praatrij, leestijd } from '../../../game/engine/kern/praatrij.js';
import nl from '../../../game/spellen/reizen/taal/nl.js';
import en from '../../../game/spellen/reizen/taal/en.js';

/** een rij die opschrijft wat er gezegd wordt: [tijd, tekst, seconden] */
function proef(o = {}) {
  const gezegd = [];
  const rij = new Praatrij({
    pauze: 1,
    toeval: () => 0,
    toon: (t, s) => void gezegd.push([+rij.t.toFixed(1), t, s]),
    ...o,
  });
  const loop = s => {
    for (let i = 0; i < Math.round(s * 10); i++) rij.stap(0.1);
  };
  return { rij, gezegd, loop, zinnen: () => gezegd.map(q => q[1]) };
}

test('het belangrijkste gaat voor, daarna wie het eerst kwam', () => {
  const { rij, loop, zinnen } = proef();
  rij.zeg({ soort: 'a', tekst: 'a', houdbaar: 60 });
  rij.zeg({ soort: 'b', tekst: 'b', houdbaar: 60 });
  rij.zeg({ soort: 'c', tekst: 'c', houdbaar: 60, belang: 3 });
  loop(20);
  assert.deepEqual(zinnen(), ['c', 'a', 'b']);
});

test('nooit twee tegelijk, en er zit stilte tussen', () => {
  const { rij, gezegd, loop } = proef();
  for (const s of 'abcde') rij.zeg({ soort: s, tekst: `regel ${s}`, houdbaar: 90 });
  loop(60);
  assert.equal(gezegd.length, 5);
  for (let i = 1; i < 5; i++) assert.ok(gezegd[i][0] >= gezegd[i - 1][0] + gezegd[i - 1][2] + 0.9);
});

test('wat te oud is of niet meer klopt wordt niet gezegd', () => {
  const { rij, loop, zinnen } = proef();
  rij.zeg({ soort: 'a', tekst: 'een regel die wel even duurt', houdbaar: 5 });
  rij.zeg({ soort: 'b', tekst: 'te laat', houdbaar: 2 });
  rij.zeg({ soort: 'c', tekst: 'klopt niet meer', houdbaar: 60, geldt: () => false });
  loop(30);
  assert.deepEqual(zinnen(), ['een regel die wel even duurt']);
});

test('over hetzelfde is het een tijd stil', () => {
  const { rij, loop, zinnen } = proef();
  assert.equal(rij.zeg({ soort: 'weer', tekst: 'nat', koel: 30 }), true);
  assert.equal(rij.zeg({ soort: 'weer', tekst: 'nat', koel: 30 }), false);
  loop(20);
  assert.equal(rij.zeg({ soort: 'weer', tekst: 'nat', koel: 30 }), false);
  loop(11);
  assert.equal(rij.zeg({ soort: 'weer', tekst: 'nat', koel: 30 }), true);
  loop(1);
  assert.equal(zinnen().length, 2);
});

test('eerst alle varianten, en nooit twee keer achter elkaar dezelfde', () => {
  const { rij, loop, zinnen } = proef({ toeval: Math.random }),
    L = ['een', 'twee', 'drie', 'vier'];
  for (let i = 0; i < 40; i++) {
    rij.zeg({ soort: 'a', tekst: L, koel: 0 });
    loop(6);
  }
  const Z = zinnen();
  assert.equal(Z.length, 40);
  for (let i = 0; i < 40; i += 4) assert.equal(new Set(Z.slice(i, i + 4)).size, 4);
  for (let i = 1; i < 40; i++) assert.notEqual(Z[i], Z[i - 1]);
});

test('voorrang breekt af, zwijgen wacht, en wie niet kan spreken telt niet', () => {
  const A = proef();
  A.rij.zeg({ soort: 'a', tekst: 'een heel lange regel over niets in het bijzonder' });
  A.loop(1);
  A.rij.zeg({ soort: 'b', tekst: 'nu', belang: 4, voorrang: true });
  A.loop(0.2);
  assert.deepEqual(A.zinnen().at(-1), 'nu');
  const B = proef();
  B.rij.zwijg(5);
  B.rij.zeg({ soort: 'a', tekst: 'a', houdbaar: 20 });
  B.loop(4);
  assert.equal(B.gezegd.length, 0);
  B.loop(2);
  assert.equal(B.gezegd.length, 1);
  const C = proef({ toon: () => false });
  C.rij.zeg({ soort: 'a', tekst: 'a' });
  C.loop(1);
  assert.equal(C.rij.bezig, false);
  assert.equal(C.rij.koelt('a'), false);
});

test('een volle rij houdt het belangrijkste', () => {
  const { rij } = proef({ max: 2 });
  rij.zeg({ soort: 'a', tekst: 'a' });
  rij.zeg({ soort: 'b', tekst: 'b', belang: 2 });
  assert.equal(rij.zeg({ soort: 'c', tekst: 'c' }), false);
  assert.equal(rij.zeg({ soort: 'd', tekst: 'd', belang: 3 }), true);
  assert.deepEqual(rij.rij.map(r => r.soort).sort(), ['b', 'd']);
});

test('de teksten: genoeg, kort, uniek en netjes', () => {
  for (const taal of [nl, en]) keur(taal);
});
function keur({ zin, welkom }) {
  const T = Object.values(zin).flat(),
    alles = [...T, ...welkom];
  assert.ok(T.length >= 60 && T.length <= 80, `${T.length} regels`);
  assert.equal(new Set(alles).size, alles.length);
  for (const [soort, L] of Object.entries(zin)) assert.ok(L.length >= 2, soort);
  for (const t of alles) {
    assert.ok(t.length <= 75, `te lang: ${t}`);
    assert.ok(leestijd(t) < 7.5);
    assert.equal(t, t.trim());
    assert.doesNotMatch(t, /!!|\.\.\.|[—–<>]/);
    assert.doesNotMatch(t.replaceAll('{halte}', ''), /[{}]/, t);
  }
}

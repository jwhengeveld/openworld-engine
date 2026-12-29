// Wat van een andere speler of uit een los spelpakket komt, wordt eerst nagekeken. En de haken waar een stad of spel aan hangt.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { cleanRoomCode } = await import('../../../game/engine/samen/network.js');
const { schoonPose, schoonMeta } = await import('../../../game/engine/samen/remote.js');
const { valideerModusDef } = await import('../../../game/engine/kern/modi.js');
const { haak, roep, eerste } = await import('../../../game/engine/kern/haken.js');

test('een kamercode houdt alleen letters, cijfers en streepjes over', () => {
  assert.equal(cleanRoomCode('  a b<c>-12 '), 'ABC-12');
  assert.equal(cleanRoomCode(null), '');
  assert.equal(cleanRoomCode('x'.repeat(99)).length, 16);
});

test('een onmogelijke plek van een andere speler wordt geweigerd', () => {
  for (const fout of ['hoi', null, [0, 0], [0, NaN, 0, 0], [1e7, 0, 0, 0]]) assert.equal(schoonPose(fout), null);
  assert.deepEqual(schoonPose([1, 2, 3, 0.5, 9999, 5, 0]).slice(0, 6), [1, 2, 3, 0.5, 200, 0.7]);
});

test('vreemde gegevens van een andere speler worden iets gewoons', () => {
  const m = schoonMeta({ color: 'url(x)', carType: '__proto__', mode: 'raket', c1: [9, -1, 0.5], fig: '../x' });
  assert.deepEqual([m.color, m.carType, m.mode, m.c1, m.fig], ['#ef4444', 'leon', 'walk', [1, 0, 0.5], 'ma06']);
});

test('een los spelpakket heeft een id, een naam en een beschrijving nodig', () => {
  const d = valideerModusDef({ id: 'Rondje', naam: 'Rondje', desc: 'Langs alle punten', aantal: 99 });
  assert.deepEqual([d.id, d.aantal, d.type], ['rondje', 30, 'checkpoint']);
  for (const fout of [
    null,
    { id: 'x y', naam: 'a', desc: 'b' },
    { id: 'rondje', desc: 'b' },
    { id: 'rondje', naam: 'a' },
  ])
    assert.throws(() => valideerModusDef(fout));
});

test('haken gaan op volgorde, zijn af te melden, en een fout houdt de rest niet tegen', t => {
  t.mock.method(console, 'error', () => {});
  const L = [],
    af = haak('proef', x => L.push('a' + x));
  haak('proef', () => {
    throw new Error('stuk');
  });
  haak('proef', x => L.push('b' + x));
  haak('proef', x => L.push('voor' + x), true);
  roep('proef', 1);
  af();
  roep('proef', 2);
  assert.deepEqual(L, ['voor1', 'a1', 'b1', 'voor2', 'b2']);
  assert.equal(console.error.mock.callCount(), 1, 'dezelfde fout komt één keer in de console');
});

test('eerste geeft het eerste antwoord dat iets is', () => {
  haak('vraag', () => null);
  haak('vraag', () => 'ja');
  assert.equal(eerste('vraag'), 'ja');
  assert.equal(eerste('niemand luistert'), null);
});

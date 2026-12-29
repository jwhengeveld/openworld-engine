// Toetst het inschatten van het apparaat: welke beeldstand hoort bij welke videokaart, en wat onthouden wordt als het te zwaar was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { geleerd, kies, kortNaam, onthoud, oordeel } from '../../../game/engine/kern/apparaat.js';

const angle = (merk, n) => `ANGLE (${merk}, ${n})`,
  trede = (naam, o = {}) => oordeel({ naam, kern: 8, mem: 8, ...o })[0];

test('gewone en goede computers houden hun stand', () => {
  for (const n of [
    angle('Apple', 'ANGLE Metal Renderer: Apple M1, Unspecified Version'),
    angle('NVIDIA', 'NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    angle('NVIDIA', 'NVIDIA GeForce GTX 1650 (0x00001F82) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    angle('AMD', 'AMD Radeon RX 6600 (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    angle('Intel', 'Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    angle('Intel', 'Intel(R) Arc(TM) A750 Graphics (0x000056A1) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    'intel gen-12lp',
    'Apple GPU',
    '',
  ])
    assert.equal(trede(n), 'middel', n);
  assert.equal(trede('Apple M2', { bureau: true }), 'ultra');
  assert.equal(trede('Apple M2', { bureau: true, kern: 4 }), 'hoog');
});
test('schoollaptops en Chromebooks krijgen de lichte stand', () => {
  for (const n of [
    angle('Intel', 'Mesa Intel(R) UHD Graphics 600 (GLK 2), OpenGL ES 3.2'),
    angle('Intel', 'Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    angle('Intel', 'Intel(R) HD Graphics 520 (0x00001916) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    angle('AMD', 'AMD Radeon(TM) R4 Graphics (0x000098E4) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    'intel gen-9',
    'Mali-G72',
  ])
    assert.equal(trede(n), 'licht', n);
  assert.equal(trede('Apple M1', { mem: 4 }), 'licht');
});
test('zonder videokaart, met weinig geheugen of een heel oude kaart: zuinig', () => {
  for (const n of [
    angle('Google', 'Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver'),
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    angle('Microsoft', 'Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11'),
    'Mali-T720',
    'Adreno (TM) 405',
    angle('Intel', 'Intel(R) HD Graphics 4000 (0x00000166) Direct3D11 vs_5_0 ps_5_0, D3D11'),
  ])
    assert.equal(trede(n), 'zuinig', n);
  assert.equal(trede('Adreno (TM) 640', { mobiel: true }), 'licht');
  assert.equal(trede('Adreno (TM) 640', { mobiel: true, mem: 2 }), 'zuinig');
});
test('de naam wordt leesbaar', () => {
  assert.equal(
    kortNaam(angle('Intel', 'Mesa Intel(R) UHD Graphics 600 (GLK 2), OpenGL ES 3.2')),
    'Intel UHD Graphics 600'
  );
  assert.equal(
    kortNaam(angle('NVIDIA', 'NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11')),
    'NVIDIA GeForce RTX 3060'
  );
  assert.equal(kortNaam(angle('Apple', 'ANGLE Metal Renderer: Apple M1, Unspecified Version')), 'Apple M1');
});
test('eigen keuze gaat voor, maar laag wordt licht op een zwakke kaart', () => {
  const zwak = { naam: 'intel gen-9', kern: 4, mem: 4 },
    goed = { naam: 'Apple M1', kern: 8, mem: 8 };
  assert.deepEqual([kies(zwak, 'hoog').q, kies(zwak, 'hoog').licht], ['hoog', false]);
  assert.deepEqual([kies(zwak, 'laag').q, kies(zwak, 'laag').licht], ['laag', true]);
  assert.deepEqual([kies(goed, 'laag').q, kies(goed, 'laag').licht], ['laag', false]);
  assert.deepEqual([kies(zwak).q, kies(zwak).licht, kies(zwak).vanzelf], ['laag', true, true]);
  assert.equal(kies(goed, 'zuinig').licht, true);
});
test('wat te zwaar was wordt een maand onthouden, per videokaart', () => {
  const M = new Map(),
    op = { getItem: k => M.get(k) ?? null, setItem: (k, v) => M.set(k, v) };
  assert.equal(onthoud('A', 'middel', 'traag', 1, 1000, op), 'licht');
  assert.equal(geleerd('A', 2000, op).trede, 'licht');
  assert.equal(geleerd('B', 2000, op), null);
  assert.equal(geleerd('A', 1000 + 31 * 864e5, op), null);
  assert.equal(kies({ naam: 'Apple M1', kern: 8, mem: 8 }, null, geleerd('A', 2000, op)).trede, 'licht');
  assert.equal(onthoud('A', 'zuinig', 'weg', 1, 1000, op), 'zuinig');
  assert.equal(kies({ naam: 'llvmpipe' }, null, { trede: 'licht', waarom: 'traag' }).trede, 'zuinig');
});

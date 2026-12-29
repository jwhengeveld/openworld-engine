// Het botsgeluid hangt af van waartegen, hoe hard en waarmee; niet bij elk tikje en niet ratelend.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import {
  botsKeuze,
  botsStof,
  schampt,
  maakRust,
  STOFFEN,
  DREMPEL,
  SCHUUR,
} from '../../../game/engine/geluid/botskeuze.js';

const namen = K => K.lagen.map(l => l.naam).join('+');
const bank = JSON.parse(fs.readFileSync(new URL('../../../game/snd/geluid.json', import.meta.url), 'utf8'));

test('onder de drempel hoor je niets', () => {
  for (const [waarmee, d] of Object.entries(DREMPEL)) assert.equal(botsKeuze({ v: d - 0.1, waarmee }), null);
});

test('elk materiaal klinkt anders en gebruikt bestaande opnamen', () => {
  const gehoord = new Set();
  for (const stof of STOFFEN) {
    for (const v of [2, 6, 14]) for (const l of botsKeuze({ stof, v }).lagen) assert.ok(l.naam in bank, l.naam);
    if (stof !== 'haag') gehoord.add(namen(botsKeuze({ stof, v: 6 })) + botsKeuze({ stof, v: 6 }).lagen[0].p);
  }
  assert.equal(gehoord.size, STOFFEN.length - 1);
  assert.ok(botsKeuze({ stof: 'haag', v: 6 }).ritsel && !botsKeuze({ stof: 'haag', v: 6 }).lagen.length);
});

test('tik, bonk en klap, en een bus is zwaarder en lager', () => {
  assert.deepEqual(
    [2, 6, 14].map(v => botsKeuze({ v }).sterkte),
    ['tik', 'bonk', 'klap']
  );
  const a = botsKeuze({ v: 6 }),
    z = botsKeuze({ v: 6, waarmee: 'zwaar' });
  assert.ok(z.lagen[0].p < a.lagen[0].p && z.lagen[0].v > a.lagen[0].v && z.lagen.length > a.lagen.length);
});

test('materiaal volgt uit wat je raakt', () => {
  assert.equal(botsStof({ s: { wie: 1234 } }), 'steen');
  assert.equal(botsStof({ s: { wie: 'zaakmuur' } }), 'glas');
  assert.equal(botsStof({ s: { wie: 'pui12' } }), 'glas');
  assert.equal(botsStof({ s: { wie: 'poot3' } }), 'paal');
  assert.equal(botsStof({ s: { wie: 1, zacht: true } }), 'haag');
  assert.equal(botsStof({ s: { wie: 1, stof: 'hout' } }), 'hout');
  assert.equal(botsStof({ ding: { breek: { soort: 'prullenbak' } } }), 'kunststof');
  assert.equal(botsStof({ ding: { breek: { soort: 'lamp' } } }), 'paal');
  assert.equal(botsStof({ boom: true }), 'hout');
  assert.equal(botsStof({}), 'metaal');
});

test('schampen schuurt, frontaal niet', () => {
  assert.ok(schampt(-1, 10) && !schampt(-8, 3));
  for (const stof of STOFFEN) if (stof !== 'haag' && stof !== 'stoep') assert.ok(SCHUUR[stof], stof);
});

test('rustpauze: niet ratelen, een hardere klap komt er wel doorheen', () => {
  const mag = maakRust(0.25);
  assert.ok(mag(1, 0));
  assert.ok(!mag(1.1, 0));
  assert.ok(mag(1.15, 2));
  assert.ok(!mag(1.2, 1));
  assert.ok(mag(1.5, 0));
});

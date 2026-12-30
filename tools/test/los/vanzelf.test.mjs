// Pakketten vanzelf bijwerken: wat mag zonder vragen, hoe vaak, en dat één fout de rest niet tegenhoudt.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aanDeBeurt,
  alleRegels,
  isGoed,
  magVanzelf,
  werkPakkettenBij,
} from '../../../game/engine/kern/bron/vanzelf.js';

const goed = { id: 'kabouters', naam: 'Kabouters', stempel: 'x', bytes: 1e3, updateUrl: 'https://raw.githubusercontent.com/iemand/kabouters/HEAD/pack.json' }, // prettier-ignore
  vreemd = { ...goed, id: 'vreemd', naam: 'Vreemd' },
  kaart = { id: 'dorp', naam: 'Dorp', bytes: 9e6, updateUrl: 'https://voorbeeld.nl/dorp/pack.json' },
  aanbod = alleRegels({ uitbreidingen: [{ id: 'kabouters', pakket: 'iemand/kabouters' }] });

test('code gaat alleen vanzelf mee als het pakket van dat adres in het aanbod staat', () => {
  assert.equal(isGoed(goed, aanbod), true);
  assert.equal(isGoed({ ...goed, updateUrl: goed.updateUrl.replace('iemand', 'anders') }, aanbod), false);
  assert.deepEqual([goed, vreemd, kaart].map(m => magVanzelf(m, aanbod)), [true, false, true]); // prettier-ignore
  assert.equal(magVanzelf(kaart, aanbod, true), false); // groot, op een mobiele verbinding
});

test('hooguit eens per uur, ook als de klok is teruggezet', () => {
  const d = {},
    opslag = { getItem: k => d[k], setItem: (k, v) => (d[k] = v) };
  assert.deepEqual([1e9, 1e9 + 60e3, 1e9 + 3600e3, 5e8].map(nu => aanDeBeurt(opslag, nu)), [true, false, true, true]); // prettier-ignore
});

test('wat klaarstaat niet nog eens, en één mislukt pakket houdt de rest niet tegen', async () => {
  const gehaald = [],
    r = await werkPakkettenBij({
      pakketten: [goed, vreemd, kaart, { ...kaart, id: 'stuk', naam: 'Stuk' }, { ...kaart, id: 'al', naam: 'Al' }],
      aanbod,
      straks: [{ id: 'al', versie: '2.0.0' }],
      check: async () => ({ nieuw: true, versie: '2.0.0' }),
      haal: async m => {
        if (m.id === 'stuk') throw new Error('controlegetal');
        gehaald.push(m.id);
      },
    });
  assert.deepEqual(gehaald, ['kabouters', 'dorp']);
  assert.deepEqual([r.klaar.map(k => k.id), r.wacht.map(k => k.id)], [['kabouters', 'dorp'], ['vreemd']]);
});

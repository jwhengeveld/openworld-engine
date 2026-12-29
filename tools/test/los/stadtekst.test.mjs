// stad.json is de Nederlandse bron; onder `stad` in taal/ staat dezelfde tekst nog eens, naast de vertaling. Deze test houdt ze gelijk en kijkt
// of elke sleutel echt bij een veld hoort en meewisselt met de taal.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
const { zetTaal, taalKlaar, plat } = await import('../../../game/engine/kern/taal/taal.js');

for (const stad of ['nieuwegein', 'ijsselstein'])
  test(`${stad}: de teksten uit stad.json zijn gelijk aan de catalogus en volgen de taal`, async () => {
    const map = `../../../game/steden/${stad}/`,
      bron = JSON.parse(readFileSync(new URL(map + 'stad.json', import.meta.url), 'utf8')),
      { STAD } = await import('../../../game/engine/kern/stad.js');
    for (const k in STAD) delete STAD[k];
    Object.assign(STAD, structuredClone(bron));
    await zetTaal('nl');
    await taalKlaar();
    await import(map + 'stadtekst.js');
    assert.deepEqual(JSON.parse(JSON.stringify(STAD)), bron, 'in het Nederlands verandert er niets');

    // welke velden zijn een getter geworden, en wat geven ze per taal
    const velden = [];
    const loop = (o, b) => {
      for (const k of Object.keys(o)) {
        if (Object.getOwnPropertyDescriptor(o, k).get) velden.push([o, k, b[k]]);
        else if (o[k] && typeof o[k] === 'object') loop(o[k], b[k]);
      }
    };
    loop(STAD, bron);
    const nl = plat((await import(map + 'taal/nl.js')).default.stad),
      en = plat((await import(map + 'taal/en.js')).default.stad),
      rij = L => L.map(v => JSON.stringify(v)).sort();
    assert.deepEqual(
      rij(velden.map(v => v[2])),
      rij(Object.values(nl)),
      'elke sleutel hoort bij een veld en is gelijk aan stad.json'
    );
    await zetTaal('en');
    assert.deepEqual(rij(velden.map(([o, k]) => o[k])), rij(Object.values(en)), 'in het Engels staat de vertaling er');
    await zetTaal('nl');
  });

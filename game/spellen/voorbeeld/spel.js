// Voorbeeldspel: haal een paar vlaggen voordat de tijd om is, te voet of met wat je onderweg vindt. Kopieer deze map voor je eigen spel (docs/SPELLEN.md).
import * as T from 'three';
import { G, ground } from '../../engine/kern/core.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { pl } from '../../engine/speler/player.js';
import { nearest, streetAt, FEET } from '../../engine/wereld/net.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { klok, ver } from '../deel.js';
import { beginBij } from '../start/start.js';

let zuil,
  spel = null; // spel: { aantal, gehaald, over, doel } zolang er een ronde loopt
const afstand = () => Math.hypot(spel.doel.x - pl.x, spel.doel.z - pl.z);

/** een nieuwe vlag langs een weg of pad, op loopafstand */
function nieuwDoel() {
  let q = null;
  for (let i = 0; i < 40 && !q; i++) {
    const h = Math.random() * 2 * Math.PI,
      d = 60 + Math.random() * 60;
    q = nearest(pl.x + Math.cos(h) * d, pl.z + Math.sin(h) * d, FEET, 30);
  }
  spel.doel = q || { x: pl.x, z: pl.z };
  zuil.position.set(spel.doel.x, ground(spel.doel.x, spel.doel.z).h, spel.doel.z);
}
function klaar(gewonnen) {
  const { aantal, gehaald, over } = spel;
  spel = null;
  zuil.visible = false;
  sfx[gewonnen ? 'win' : 'bad']();
  toonUitslag({
    kop: gewonnen ? 'Alle vlaggen!' : 'De tijd is om',
    baan: 'Vlaggen halen',
    meta: { gewonnen },
    rijen: [
      { naam: 'Vlaggen', tijd: `${gehaald} van ${aantal}`, ik: true },
      { naam: 'Tijd over', tijd: klok(over) },
    ],
    knoppen: [
      ['Nog een keer', () => G.switchMode('voorbeeld')],
      ['Rondlopen', () => G.switchMode('vrij')],
    ],
  });
}

export default {
  id: 'voorbeeld',
  naam: 'Vlaggen halen',
  desc: 'Het voorbeeldspel: haal alle vlaggen voordat de tijd om is.',
  beeld: false, // geen tex/spel/voorbeeld-klein.webp: de tegel toont de tekening
  tekening: 'M7 21V4M7 5h10l-3 3.5 3 3.5H7',
  instellingen: [
    { sleutel: 'aantal', naam: 'Aantal vlaggen', std: 3, opties: [3, 5, 8].map(n => ({ w: n, t: `${n}` })) },
    beginBij('voet'), // de speler staat dan al in de gekozen straat als start() komt
  ],
  bouw(scene) {
    // één keer, bij het laden
    zuil = new T.Mesh(
      new T.CylinderGeometry(1.2, 1.2, 9, 20, 1, true).translate(0, 4.5, 0),
      new T.MeshBasicMaterial({
        color: 0xffd24a,
        transparent: true,
        opacity: 0.4,
        side: T.DoubleSide,
        depthWrite: false,
      })
    );
    zuil.visible = false;
    scene.add(zuil);
  },
  start({ aantal = 3 } = {}) {
    spel = { aantal, gehaald: 0, over: aantal * 45 };
    zuil.visible = true;
    nieuwDoel();
  },
  stop() {
    spel = null;
    zuil.visible = false;
    sluitUitslag();
  },
  stap(dt) {
    // elk beeld
    if (!spel) return;
    if ((spel.over -= dt) <= 0) return klaar(false);
    if (afstand() > 4) return;
    if (++spel.gehaald === spel.aantal) return klaar(true);
    sfx.ok();
    ui.toast(`Nog ${spel.aantal - spel.gehaald} te gaan`, 'voorbeeld');
    nieuwDoel();
  },
  stand: () =>
    spel && {
      groot: spel.gehaald,
      eenheid: `van ${spel.aantal} vlaggen`,
      t: klok(spel.over),
      s: `${streetAt(spel.doel.x, spel.doel.z)} ${ver(afstand())}`,
    },
  markers: () => (spel ? [{ x: spel.doel.x, z: spel.doel.z, r: 9, c: '#ffd24a', s: '#78350f', tx: '⚑' }] : []),
};

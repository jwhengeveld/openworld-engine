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
import { t } from './taal/index.js'; // alle teksten staan in taal/nl.js, en.js, de.js en fr.js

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
    kop: t(gewonnen ? 'gewonnen' : 'tijdOm'),
    baan: t('naam'),
    meta: { gewonnen },
    rijen: [
      { naam: t('vlaggen'), tijd: t('van', { gehaald, aantal }), ik: true },
      { naam: t('tijdOver'), tijd: klok(over) },
    ],
    knoppen: [
      [t('weer'), () => G.switchMode('voorbeeld')],
      [t('rondlopen'), () => G.switchMode('vrij')],
    ],
  });
}

export default {
  id: 'voorbeeld',
  // een getter: de taal is pas bekend als het spel begint, en de speler kan wisselen
  get naam() {
    return t('naam');
  },
  get desc() {
    return t('desc');
  },
  beeld: false, // geen tex/spel/voorbeeld-klein.webp: de tegel toont de tekening
  tekening: 'M7 21V4M7 5h10l-3 3.5 3 3.5H7',
  instellingen: [
    {
      sleutel: 'aantal',
      get naam() {
        return t('aantal');
      },
      std: 3,
      opties: [3, 5, 8].map(n => ({ w: n, t: `${n}` })),
    },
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
    ui.toast(t('nog', { n: spel.aantal - spel.gehaald }), 'voorbeeld');
    nieuwDoel();
  },
  stand: () =>
    spel && {
      groot: spel.gehaald,
      eenheid: t('vanVlaggen', { n: spel.aantal }),
      t: klok(spel.over),
      s: `${streetAt(spel.doel.x, spel.doel.z)} ${ver(afstand())}`,
    },
  markers: () => (spel ? [{ x: spel.doel.x, z: spel.doel.z, r: 9, c: '#ffd24a', s: '#78350f', tx: '⚑' }] : []),
};

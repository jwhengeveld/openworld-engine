// Een compleet spel om van te vertrekken: haal een paar vlaggen voordat de tijd om is. Het werkt in elke stad.
// Alles van het spel komt uit 'openworld'; alleen three voer je los in. Wat je hier teruggeeft staat uitgelegd in docs/SPELLEN.md van de engine.
import * as T from 'three';
import { G, ground, pl, ui, sfx, nearest, streetAt, FEET } from 'openworld';
import { toonUitslag, sluitUitslag, klok, ver, beginBij, spelId, tekst } from 'openworld';

const GEEL = 0xffd24a;
let zuil,
  spel = null; // { aantal, gehaald, over, doel } zolang er een ronde loopt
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
    kop: tekst(gewonnen ? 'gewonnen' : 'verloren'),
    baan: tekst('naam'),
    meta: { gewonnen },
    rijen: [
      { naam: tekst('vlaggen'), tijd: tekst('van', { gehaald, aantal }), ik: true },
      { naam: tekst('over'), tijd: klok(over) },
    ],
    knoppen: [
      [tekst('opnieuw'), () => G.switchMode(spelId('vlaggen'))],
      [tekst('rondlopen'), () => G.switchMode('vrij')],
    ],
  });
}

export default {
  id: 'vlaggen', // dezelfde id als bij "spellen" in pack.json
  naam: tekst('naam'),
  desc: tekst('uitleg'),
  tekening: 'M7 21V4M7 5h10l-3 3.5 3 3.5H7', // voor de tegel als er geen beeld is
  instellingen: [
    { sleutel: 'aantal', naam: tekst('aantal'), std: 3, opties: [3, 5, 8].map(n => ({ w: n, t: `${n}` })) },
    beginBij('voet'),
  ],
  // één keer, bij het laden. Bouw dingen hier en zet ze daarna aan en uit met visible
  bouw(scene) {
    zuil = new T.Mesh(
      new T.CylinderGeometry(1.2, 1.2, 9, 20, 1, true).translate(0, 4.5, 0),
      new T.MeshBasicMaterial({ color: GEEL, transparent: true, opacity: 0.4, side: T.DoubleSide, depthWrite: false })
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
  // elk beeld
  stap(dt) {
    if (!spel) return;
    if ((spel.over -= dt) <= 0) return klaar(false);
    if (afstand() > 4) return;
    if (++spel.gehaald === spel.aantal) return klaar(true);
    sfx.ok();
    ui.toast(tekst('nog', { n: spel.aantal - spel.gehaald }), 'vlaggen');
    nieuwDoel();
  },
  // wat linksboven staat
  stand: () =>
    spel && {
      groot: spel.gehaald,
      eenheid: tekst('eenheid', { aantal: spel.aantal }),
      t: klok(spel.over),
      s: `${streetAt(spel.doel.x, spel.doel.z)} ${ver(afstand())}`,
    },
  markers: () => (spel ? [{ x: spel.doel.x, z: spel.doel.z, r: 9, c: '#ffd24a', s: '#78350f', tx: '⚑' }] : []),
};

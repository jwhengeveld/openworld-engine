// Blauw licht op de straat en de gevels rond de dichtstbijzijnde ambulance of brandweerwagen met zwaailicht.
// De politie heeft eigen lampen (spellen/actie/politie.js). Alles gaat via de vaste set echte lampen (beeld/licht.js), dus dit kost geen extra lamp.
import { G, U } from '../kern/core.js';
import { puntLamp } from '../beeld/licht.js';

const MEE = new Set(['ambu', 'brand']), // deze soorten hebben blauwe lampen in hun eigen model
  VER = 90;
let lamp = null,
  beste = null,
  bd = VER;

/** de lamp in de scène zetten, één keer bij het laden */
export function bouwZwaailicht(scene) {
  if (lamp) return;
  lamp = puntLamp(0x1450ff, 30, 1.45);
  scene.add(lamp);
}
/** aan het begin van elk beeld */
export function beginZwaai() {
  beste = null;
  bd = VER;
}
/** voor elke auto die getekend wordt; d = afstand tot de camera */
export function telZwaai(c, d) {
  if (c.nood && d < bd && MEE.has(c.type) && c.state !== 'wreck') {
    beste = c;
    bd = d;
  }
}
/** een dubbele flits, om en om van links en rechts, zoals de lampen op het dak */
export function eindZwaai() {
  if (!lamp) return;
  const nacht = U.uNight.value;
  if (!beste || nacht < 0.08) {
    lamp.intensity = 0;
    return;
  }
  const t = (G.time * 3.4) % 1, // twee kanten in één ronde van 1/1,7 seconde
    kant = Math.floor(G.time * 3.4) % 2 ? 1 : -1,
    fel = t < 0.2 || (t > 0.34 && t < 0.54) ? 1 : 0.06,
    s = Math.sin(beste.h) * kant * 0.9,
    c = Math.cos(beste.h) * kant * 0.9;
  lamp.position.set(beste.x + s, (beste.y || 0) + 3.3, beste.z + c);
  lamp.intensity = 60 * fel * nacht * Math.min(1, (VER - bd) / 25);
}

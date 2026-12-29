// Rekenwerk voor de camera en het lopen: standen te voet, looprichting, beeldhoek en de rustige snelheid van de rijcamera.

/** in de volgorde waarin de camerawissel ze langsgaat: eerst achter de speler, dan uit eigen ogen */
export const STANDEN = ['achter', 'schouder', 'ogen', 'breed', 'lijf'];
export const inOgen = s => s === 'ogen' || s === 'breed' || s === 'lijf';
/** welke stand er nu staat: fp = uit eigen ogen; ogen en achter zijn de laatst gekozen standen van elke soort */
export const standVan = (fp, ogen, achter) =>
  fp ? (inOgen(ogen) ? ogen : 'ogen') : achter === 'schouder' ? 'schouder' : 'achter';
/** de stand na s; gewapend heeft geen eigen lijf in beeld, daar zit het wapen al */
export function volgendeStand(s, gewapend = false) {
  const L = gewapend ? STANDEN.filter(q => q !== 'lijf') : STANDEN;
  return L[(L.indexOf(s) + 1) % L.length];
}
/** de beeldhoek uit eigen ogen in graden; basis is wat de speler instelde */
export const beeldhoek = (basis, stand) => {
  const b = Math.min(100, Math.max(60, +basis || 74));
  return stand === 'breed' ? Math.min(112, b + 18) : b;
};
/** van stick of toetsen (x opzij, y vooruit) naar de richting in de wereld bij kijkrichting yaw; schuin is niet sneller */
export function loopRichting(x, y, yaw) {
  const l = Math.hypot(x, y) || 1,
    s = Math.sin(yaw),
    c = Math.cos(yaw);
  return { x: (-s * y + c * x) / l, z: (-c * y - s * x) / l };
}
/** hoeveel van het verschil met de gewenste snelheid er in dt seconden bij komt: uit eigen ogen strak, erachter wat zachter */
export const optrek = (dt, fp, stil) => 1 - Math.exp(-dt * (fp ? (stil ? 28 : 20) : 9));
/** hoe ver omhoog en omlaag je kunt kijken, in radialen */
export const begrensKijk = p => Math.min(1.2, Math.max(-1.35, p));
export const HURK = { oog: 1.05, tempo: 1.3 };

/** de snelheid waar de rijcamera naar kijkt: loopt traag achter de echte aan, met hooguit 2 m/s per seconde.
 *  Zo pompen beeldhoek en afstand niet bij gas los en weer vast, schakelen of nitro */
export function rustigTempo(nu, v, dt) {
  const stap = (v - nu) * (1 - Math.exp(-dt * 0.4)),
    grens = 2 * dt;
  return nu + Math.min(grens, Math.max(-grens, stap));
}

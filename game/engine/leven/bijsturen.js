// Het verkeer bijsturen vanuit een spel: een auto laten vertragen, naar de kant sturen of laten stoppen voor mensen op straat.
// Een spel gebruikt deze ingangen en komt niet zelf aan de velden van een auto; laatRijden zet alles terug.
import { collide, clamp } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { cars, riders } from './actors.js';

/** laat een rijdende auto anders rijden dan hij zelf zou doen. tempo: deel van zijn eigen snelheid (0 = stoppen, 1 = gewoon).
    opzij: meters naar links (+) of rechts (-) van zijn baan, 0 = terug naar de baan, weglaten = laten zoals het is.
    Met dt erbij schuift ook een stilstaande auto rustig op. Elk beeld opnieuw aanroepen zolang het nodig is */
export function stuurBij(c, { tempo, opzij }, dt = 0) {
  if (tempo !== undefined) c.tempo = tempo;
  if (opzij === undefined) return;
  c.uitK = opzij;
  if (!opzij) return;
  const u = c.uit || 0;
  c.uitS = c.R.s + 60;
  c.uit = u + clamp(opzij - u, -1.3 * dt, 1.3 * dt);
}
/** de auto rijdt weer zoals hij zelf wil */
export function laatRijden(c) {
  c.tempo = 1;
  c.uitK = 0;
}
/** past de auto daar, k meter opzij van zijn baan: geen muur of paal een stukje verderop */
export function kanOpzij(c, k) {
  const q = c.R.at(c.R.s + 6, {}),
    p = { x: q.x + q.dz * k, z: q.z - q.dx * k },
    x = p.x,
    z = p.z;
  collide(p, 0.8, c.y, 1.3);
  return Math.hypot(p.x - x, p.z - z) < 0.1;
}
/** auto's en fietsers in de cirkel (cx, cz, straal R) stoppen voor deze mensen ({ x, z }) als ze vlak voor hen op straat staan. Elk beeld aanroepen */
export function remVoor(dt, mensen, { cx, cz, R }) {
  const rem = (c, lang) => {
    const fx = Math.cos(c.h),
      fz = -Math.sin(c.h),
      ver = 6 + lang + (c.v || 0) ** 2 / 7;
    for (const p of mensen) {
      const dx = p.x - c.x,
        dz = p.z - c.z,
        f = dx * fx + dz * fz;
      if (f > -0.5 && f < ver && Math.abs(dx * fz - dz * fx) < 2.6) {
        c.v = Math.max(0, c.v - 11 * dt);
        c.brake = true;
        return;
      }
    }
  };
  cars.near(cx, cz, R + 45, c => {
    if (c.state === 'ai' && c.v > 0) rem(c, TYPES[c.type].L / 2);
  });
  for (const b of riders) if (Math.abs(b.x - cx) < R + 20 && Math.abs(b.z - cz) < R + 20 && b.v > 0) rem(b, 0);
}

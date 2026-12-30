// De stad zoals de beweging hem ziet: vloeren, daken, muren en water. En de hoge plekken om te beginnen.
import { collide, cls, ground, plafond, terrain, rand, CLS, GEB } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { top, dakGlad } from '../vleugelpak/hoogte.js';

const binnenHuis = (x, z) => cls(x, z) === CLS.building;
/** een huis of een overdekte straat: in dit spel is dat één dicht blok, je komt er nooit in */
const massief = (x, z) => binnenHuis(x, z) || (!!STAD.hal?.bereik?.(x, z) && plafond(x, z, terrain(x, z) + 1) !== null);
const RAND = 0.2; // m: zo ver kan een vakje van de grondkaart buiten de gevel uitsteken

export const wereld = {
  massief,
  /** echt binnen de gevel, dus niet op straat er vlak tegenaan */
  diep: (x, z) =>
    massief(x, z) && massief(x + RAND, z) && massief(x - RAND, z) && massief(x, z + RAND) && massief(x, z - RAND),
  dak: (x, z) => dakGlad(x, z),
  /** de vloer onder voeten op hoogte y: binnen de gevel altijd het dak, vlak ertegenaan alleen als je erbovenuit komt, en anders de straat of het brugdek */
  vloer(x, z, y) {
    const g = Math.max(ground(x, z, y + 0.6).h, terrain(x, z)); // een vloer van een kelder of winkel telt hier niet
    if (!massief(x, z)) return g;
    const t = dakGlad(x, z);
    return y >= t - 1.1 || wereld.diep(x, z) ? Math.max(g, t) : g;
  },
  muur: (p, r, y, h, n) => collide(p, r, y, h, n),
  /** zit (x, y, z) in een huis of onder zijn dak? Voor de camera */
  dicht: (x, y, z) => massief(x, z) && y < dakGlad(x, z) + 0.2,
  water: (x, z, y) => cls(x, z) === CLS.water && y < terrain(x, z) + 0.6,
};

/** een vlak stuk dak op (x, z): { h, op } of null */
export function vlakDak(x, z) {
  if (!binnenHuis(x, z) || rand(x, z) < 10) return null;
  const h = top(x, z);
  for (let i = 0; i < 4; i++) {
    const a = x + (i < 2 ? (i ? -2.5 : 2.5) : 0),
      b = z + (i < 2 ? 0 : i === 2 ? 2.5 : -2.5);
    if (!binnenHuis(a, b) || Math.abs(top(a, b) - h) > 1.2) return null;
  }
  return { h, op: h - terrain(x, z) };
}

/** de hoogste daken rond (cx, cz), uit elkaar: daar is het slingeren het leukst. Werkt in elke stad */
export function hogePlekken(cx, cz, straal = 1400, aantal = 4) {
  const L = [];
  for (let x = cx - straal; x <= cx + straal; x += 7) {
    if (x < GEB.x + 20 || x > GEB.x + GEB.w - 20) continue;
    for (let z = cz - straal; z <= cz + straal; z += 7) {
      if (z < GEB.z + 20 || z > GEB.z + GEB.h - 20 || !binnenHuis(x, z)) continue;
      const op = top(x, z) - terrain(x, z);
      if (op > 6) L.push([op, x, z]);
    }
  }
  L.sort((a, b) => b[0] - a[0]);
  const uit = [];
  for (const [, x, z] of L) {
    if (uit.length >= aantal) break;
    if (uit.every(p => Math.hypot(p.x - x, p.z - z) > 220) && vlakDak(x, z)) uit.push({ x, z });
  }
  return uit;
}

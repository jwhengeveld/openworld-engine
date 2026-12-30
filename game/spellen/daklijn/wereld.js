// De stad zoals de beweging hem ziet: vloeren, daken, muren en water. En de hoge plekken om te beginnen.
import { collide, cls, ground, terrain, rand, CLS, GEB } from '../../engine/kern/core.js';
import { top } from '../vleugelpak/hoogte.js';

const binnenHuis = (x, z) => cls(x, z) === CLS.building;

export const wereld = {
  /** de vloer onder voeten op hoogte y: een dak als je erboven (of vlak eronder) bent, anders de straat of het brugdek */
  vloer(x, z, y) {
    const g = ground(x, z, y + 0.6).h;
    if (!binnenHuis(x, z)) return g;
    const t = top(x, z);
    return y >= t - 1.1 ? Math.max(g, t) : g;
  },
  muur: (p, r, y, h, n) => collide(p, r, y, h, n),
  /** diep in een huis, onder het dak */
  binnen(x, z, y) {
    return (
      binnenHuis(x, z) &&
      binnenHuis(x + 1.5, z) &&
      binnenHuis(x - 1.5, z) &&
      binnenHuis(x, z + 1.5) &&
      binnenHuis(x, z - 1.5) &&
      y < top(x, z) - 2 &&
      y > terrain(x, z) - 0.5
    );
  },
  /** zit (x, y, z) in een huis of onder zijn dak? Voor de camera */
  dicht: (x, y, z) => binnenHuis(x, z) && y < top(x, z) + 0.2,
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

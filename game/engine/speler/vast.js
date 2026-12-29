// Waar de speler en zijn auto tegenaan komen: de vaste dingen in de buurt en de cirkels waarmee een auto botst.
import { vloerObstakels as obstakels, G, collide, clamp } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { treeHash, velBoom, boomHoogte } from '../wereld/nature.js';
import { poles } from '../wereld/props.js';
import { sfx } from '../geluid/audio.js';
import { HOLTE, inGat } from '../kern/stad.js';
import { slaOm } from '../effect/sloop.js';
import { pl } from './player.js';
import { schud } from './camera.js';
import { crash } from './autorijden.js';

/** duwt positie p uit muren en voorwerpen en laat een snelle auto ze omverrijden */
export function solids(p, r, y, h, out, carVel, door = !!carVel) {
  // muren, bomen, palen, plantenbakken (snel rijdend slaat de auto palen en borden om!)
  let hit = collide(p, r, y, h, out, door);
  const c = o => {
    if (o.kapot) return;
    const dx = p.x - o.x,
      dz = p.z - o.z,
      d = Math.hypot(dx, dz),
      R = r + o.r;
    if (d < R && d > 1e-4) {
      if (carVel && o.breek) {
        const sp = Math.hypot(carVel.vx, carVel.vz);
        if (sp > 4.2) {
          slaOm(o, carVel.vx, carVel.vz, p.x, p.z, true);
          const k = o.breek.soort === 'lamp' || o.breek.soort === 'verkeerslicht' ? 0.91 : 0.96;
          pl.vx *= k;
          pl.vz *= k;
          schud(0.22);
          G.rumble?.(0.45, 0.35, 110);
          return;
        }
      }
      p.x = o.x + (dx / d) * R;
      p.z = o.z + (dz / d) * R;
      if (out) {
        out.x = dx / d;
        out.z = dz / d;
      }
      hit = true;
    }
  };
  {
    treeHash.near(p.x, p.z, 2, t => {
      if ((pl.deckNow || inGat(HOLTE, p.x, p.z)) && t.i !== undefined && Math.abs(boomHoogte(t.i) - y) > 1.5) return;
      if (carVel && !t.kapot) {
        const sp = Math.hypot(carVel.vx, carVel.vz),
          d = Math.hypot(p.x - t.x, p.z - t.z);
        /* een jong boompje gaat om, een dikke boom pas met een flinke klap; anders sta je stil tegen de stam */ if (
          d < r + t.r &&
          sp > 4 + (t.h || 8) * 0.9 * (pl.car && TYPES[pl.car.type].big ? 0.55 : 1)
        ) {
          velBoom(t, carVel.vx, carVel.vz);
          const k = 1 - clamp(0.12 + (t.h || 8) * 0.05, 0.2, 0.8) * (pl.car && TYPES[pl.car.type].big ? 0.6 : 1);
          if (k < 0.6) crash(sp * 0.8);
          pl.vx *= k;
          pl.vz *= k;
          carVel.vx = pl.vx;
          carVel.vz = pl.vz;
          schud(0.5);
          sfx.hit?.(0.8);
          G.rumble?.(0.8, 0.6, 220);
          return;
        }
      }
      c(t);
    });
  }
  poles.near(p.x, p.z, 3.5, o => {
    if (Math.abs((o.y ?? y) - y) < 2.5) c(o);
  });
  if (Math.abs(y - (obstakels.y ?? 1e9)) < 1.6) {
    for (const q of obstakels) {
      const dx = p.x - q[0],
        dz = p.z - q[1],
        d = Math.hypot(dx, dz),
        R = r + q[2];
      if (d < R && d > 1e-4) {
        p.x = q[0] + (dx / d) * R;
        p.z = q[1] + (dz / d) * R;
        if (out) {
          out.x = dx / d;
          out.z = dz / d;
        }
        hit = true;
      }
    }
  }
  return hit;
}
/** muren, bomen en palen voor de medespelers op hetzelfde scherm */
export const raakVast = (p, r, y, h) => solids(p, r, y, h, undefined, undefined, true);
/** roept f aan met de middelpunten van de botscirkels langs auto c */
export const carCircles = (c, f) => {
  const L = TYPES[c.type].L,
    co = Math.cos(c.h),
    si = -Math.sin(c.h);
  for (const k of L > 8 ? [-0.44, -0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33, 0.44] : [-0.33, 0, 0.33])
    f(c.x + co * L * k, c.z + si * L * k);
};

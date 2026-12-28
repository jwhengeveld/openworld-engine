// Met sirene en zwaailicht gaat het verkeer opzij: wie voor je rijdt of je tegemoet komt stuurt naar de kant en wacht, wie van opzij komt wacht voor het kruispunt.
// Het idee (aan de kant tot de hulpdienst voorbij is) is geleerd van BrendanH18/jev_fsd (MIT); de uitvoering hieronder is eigen.
import { G, collide, clamp } from '../../engine/kern/core.js';
import { ZIJ } from '../../engine/kern/stad.js';
import { moving } from '../../engine/leven/actors.js';

const wijkers = new Map(); // auto -> { pace, tot, k }
/** kan de auto daar aan de kant: geen muur of paal een stukje verderop */
function vrij(c, k) {
  const q = c.R.at(c.R.s + 6, {}), p = { x: q.x + q.dz * k, z: q.z - q.dx * k }, x = p.x, z = p.z;
  collide(p, .8, c.y, 1.3); return Math.hypot(p.x - x, p.z - z) < .1;
}

/** w = de wagen met sirene (of null). Geeft het aantal auto's dat nu plaatsmaakt */
export function stapWijken(dt, w) {
  if (w) {
    const fx = Math.cos(w.h), fz = -Math.sin(w.h);
    for (const c of moving) {
      if (c.state !== 'ai' || !c.R || c.rit) continue; // lijnbussen houden hun eigen dienstregeling
      const dx = c.x - w.x, dz = c.z - w.z, voor = dx * fx + dz * fz, zij = dx * -fz + dz * fx;
      if (voor < -6 || voor > 65 || Math.abs(zij) > 30 || Math.abs(c.y - w.y) > 3) continue;
      const gelijk = Math.cos(c.h - w.h);
      let k = null;
      if (Math.abs(gelijk) > .7 && Math.abs(zij) < 11) k = wijkers.get(c)?.k;
      else if (Math.abs(gelijk) <= .7 && voor > 7 && voor < 40 && Math.cos(c.h) * -dx - Math.sin(c.h) * -dz > 6) k = 0; // komt van opzij op je baan af: stoppen
      else continue;
      let q = wijkers.get(c);
      if (!q) {
        const groot = c.type === 'bus' || c.type === 'hgv';
        k = k ?? (!groot && vrij(c, -1.7 * ZIJ) ? -1.7 * ZIJ : vrij(c, -.8 * ZIJ) ? -.8 * ZIJ : 0);
        wijkers.set(c, q = { pace: c.pace, k, tot: 0 });
      }
      q.tot = G.time + 2.5;
    }
  }
  let n = 0;
  for (const [c, q] of wijkers) {
    if (!w || G.time > q.tot || c.state !== 'ai' || !c.R) { if (c.state === 'ai') { c.pace = q.pace; c.uitK = 0; } wijkers.delete(c); continue; }
    n++;
    const u = c.uit || 0, klaar = Math.abs(u - q.k) < .15;
    // al rijdend naar de kant; wie stilstaat schuift rustig op, anders blijft hij midden voor je wachten
    if (q.k) { c.uitK = q.k; c.uitS = c.R.s + 60; c.uit = u + clamp(q.k - u, -1.3 * dt, 1.3 * dt); }
    c.pace = klaar || !q.k ? 0 : q.pace * .35;
  }
  return n;
}
export function vergeetWijken() { for (const [c, q] of wijkers) if (c.state === 'ai') { c.pace = q.pace; c.uitK = 0; } wijkers.clear(); }

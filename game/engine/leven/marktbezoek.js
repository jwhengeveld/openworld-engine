// Bezoekers van de markt: ze kuieren langs de kramen, blijven staan kijken en lopen weer verder.
import { G, ground, angDiff } from '../kern/core.js';
import { outfit } from './kleding.js';
import { dress } from './aankleden.js';
import { drawHuman } from './tekenen.js';
import { dodge } from './voetgangers.js';

const AANTAL = { laag: 10, middel: 18, hoog: 26, ultra: 32 },
  doelen = [], // plekken vóór een kraam: [x, z, richting naar de kraam]
  volk = [];
let mx = 0,
  mz = 0;
/** kramen: lijst van { x, z, h }; de bezoekers staan op een armlengte van de toonbank */
export function buildMarktbezoek(kramen) {
  for (const s of kramen)
    for (const k of [-1.6, 0, 1.6]) {
      const c = Math.cos(s.h),
        q = -Math.sin(s.h),
        v = 2.5 + Math.random() * 0.9;
      doelen.push([s.x + c * v - q * k, s.z + q * v + c * k, s.h + Math.PI]);
    }
  for (const d of doelen) {
    mx += d[0] / doelen.length;
    mz += d[1] / doelen.length;
  }
}
const kies = h => {
  /* meestal een kraam verderop in dezelfde rij, soms de overkant */ let b = doelen[0],
    bd = 1e9;
  for (let i = 0; i < 5; i++) {
    const d = doelen[(Math.random() * doelen.length) | 0],
      r = Math.abs(Math.hypot(d[0] - h.x, d[1] - h.z) - 7);
    if (r < bd) {
      bd = r;
      b = d;
    }
  }
  h.doel = b;
};
function nieuw() {
  const d = doelen[(Math.random() * doelen.length) | 0],
    h = dress({ ...outfit(), x: d[0], z: d[1], h: d[2], v: 0, dx: 0, dz: 0, ph: Math.random() * 6, pose: 0 });
  h.sp = 0.75 + Math.random() * 0.5;
  h.px = h.x; // de eigen lijn; dx en dz zijn de uitwijking daarnaast
  h.pz = h.z;
  h.y = ground(h.x, h.z).h;
  h.rust = Math.random() * 9;
  h.doel = d;
  volk.push(h);
}
/** laat de bezoekers een stukje verder lopen; bij regen en laat op de avond blijven er minder over */
export function updateMarktbezoek(dt, pl) {
  if (!doelen.length || Math.hypot(G.eye.x - mx, G.eye.z - mz) > 130) return;
  const n = Math.round(AANTAL[G.qn] * (G.rain > 0.3 ? 0.45 : 1) * (G.night > 0.9 ? 0.3 : 1) * (G.crowd ?? 1));
  while (volk.length < n) nieuw();
  if (volk.length > n) volk.length = n;
  for (const h of volk) {
    let wil = h.doel[2],
      v = 0;
    h.act = null;
    if (h.rust > 0) {
      h.rust -= dt;
      h.act = h.ph > 3 ? 'luister' : null;
      if (h.rust <= 0) kies(h);
    } else {
      const dx = h.doel[0] - h.px,
        dz = h.doel[1] - h.pz,
        d = Math.hypot(dx, dz);
      if (d < 0.25) h.rust = 3 + Math.random() * 9;
      else {
        v = Math.min(h.sp, 0.3 + d);
        wil = Math.atan2(-dz, dx);
        h.px += (dx / d) * v * dt;
        h.pz += (dz / d) * v * dt;
      }
    }
    dodge(h, dt, pl, null);
    const x = h.px + h.dx,
      z = h.pz + h.dz,
      echt = dt > 0 ? Math.hypot(x - h.x, z - h.z) / dt : 0;
    if (echt > 1.5) wil = Math.atan2(-(z - h.z), x - h.x);
    h.h += angDiff(h.h, wil) * Math.min(1, dt * 5);
    h.v += (Math.max(v, echt > 0.2 ? echt : 0) - h.v) * Math.min(1, dt * 8);
    h.x = x;
    h.z = z;
    h.y = ground(x, z, h.y + 0.6).h;
  }
}
/** tekent de bezoekers die dichtbij genoeg zijn */
export function drawMarktbezoek(cx, cz) {
  for (const h of volk)
    if (Math.hypot(h.x - cx, h.z - cz) < 95) drawHuman(h, h.x, h.y, h.z, h.h, h.ph, h.pose, h.v);
}

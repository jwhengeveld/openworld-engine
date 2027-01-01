// Botsen met muren, hagen en losse dingen, en kijken of er een muur tussen twee punten staat.
import { G, clamp, lerp } from './staat.js';
import { inKelder, inGarage } from './ondergrond.js';

// ---- muren als botsingslijnen in een raster van 8 m; een muur is [ax,az,bx,bz,onder,boven], per eigenaar (tegel) weer weg te halen
const grid = new Map(),
  van = new Map(),
  GC = 8,
  gk = (i, j) => (i + 5000) * 10000 + j + 5000;
/** zet een muurstuk s in het botsraster onder eigenaar wie */
export function addSeg(s, wie = 0) {
  let L = van.get(wie);
  if (!L) van.set(wie, (L = new Set()));
  s.wie = wie;
  const x0 = Math.min(s[0], s[2]),
    x1 = Math.max(s[0], s[2]),
    z0 = Math.min(s[1], s[3]),
    z1 = Math.max(s[1], s[3]);
  for (let p = Math.floor((x0 - 1) / GC); p <= Math.floor((x1 + 1) / GC); p++)
    for (let q = Math.floor((z0 - 1) / GC); q <= Math.floor((z1 + 1) / GC); q++) {
      const k = gk(p, q);
      let l = grid.get(k);
      if (!l) grid.set(k, (l = []));
      l.push(s);
      L.add(k);
    }
}
/** haalt alle muurstukken van eigenaar wie uit het botsraster */
export function wegSeg(wie) {
  const L = van.get(wie);
  if (!L) return;
  for (const k of L) {
    const l = grid.get(k).filter(s => s.wie !== wie);
    if (l.length) grid.set(k, l);
    else grid.delete(k);
  }
  van.delete(wie);
}
/** een haag is zacht: een voertuig (door = true) rijdt erdoorheen; haag.t is het moment waarop dat het laatst gebeurde, haag.x/z de plek */
export const haag = { t: -9, x: 0, z: 0 };
/** het muurstuk dat de laatste collide() raakte, of null */
export let geraakt = null;
/** duwt cirkel p = {x,z} met straal r uit de muren; geeft true bij contact */
export function collide(p, r, y, hgt = 1.6, out, door) {
  geraakt = null;
  let hit = false;
  const l = grid.get(gk(Math.floor(p.x / GC), Math.floor(p.z / GC)));
  if (!l) return false;
  const kd = (y < 1 && inKelder(p.x, p.z, y)) || inGarage(p.x, p.z, y);
  for (let it = 0; it < 2; it++)
    for (const s of l) {
      if (y + hgt < s[4] || y + 0.35 > s[5] || (kd && s.wie > 0)) continue;
      const ax = s[0],
        az = s[1],
        dx = s[2] - ax,
        dz = s[3] - az,
        L = dx * dx + dz * dz;
      const t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / L, 0, 1),
        ex = p.x - ax - dx * t,
        ez = p.z - az - dz * t,
        d = Math.hypot(ex, ez);
      if (d < r) {
        if (door && s.zacht) {
          haag.t = G.time;
          haag.x = ax + dx * t;
          haag.z = az + dz * t;
          continue;
        }
        /* een gat in de gevel (effect/breuk.js): daar kun je te voet door */ if (
          s.gaten?.length &&
          !door &&
          s.gaten.some(g => Math.hypot(p.x - g.x, p.z - g.z) < g.b)
        )
          continue;
        let nx, nz;
        if (d > 1e-5) {
          nx = ex / d;
          nz = ez / d;
        } else {
          /* precies op de lijn: dwars eraf, terug naar waar je vandaan komt (of anders een vaste kant), niet erdoorheen */ const l =
              Math.sqrt(L),
            k = -dz * (p.vx || 0) + dx * (p.vz || 0) > 0 ? -1 : 1;
          nx = (-dz / l) * k;
          nz = (dx / l) * k;
        }
        p.x += nx * (r - d);
        p.z += nz * (r - d);
        hit = true;
        geraakt = s;
        if (out) {
          out.x = nx;
          out.z = nz;
        }
      }
    }
  return hit;
}
/** eerste muur op een lijn (voor de camera): fractie 0..1; glas en leuningen (dun) tellen niet */
export function rayWalls(x0, y0, z0, x1, y1, z1) {
  let best = 1;
  const kd = inKelder(x0, z0, y0 - 1.5) || inGarage(x0, z0, y0 - 1.0);
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4) + 1,
    seen = new Set();
  for (let q = 0; q <= n; q++) {
    const l = grid.get(gk(Math.floor(lerp(x0, x1, q / n) / GC), Math.floor(lerp(z0, z1, q / n) / GC)));
    if (l)
      for (const s of l) {
        if (seen.has(s) || s.dun || (kd && s.wie > 0)) continue;
        seen.add(s);
        const ax = s[0],
          az = s[1],
          bx = s[2] - ax,
          bz = s[3] - az,
          dx = x1 - x0,
          dz = z1 - z0,
          den = dx * bz - dz * bx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((ax - x0) * bz - (az - z0) * bx) / den,
          u = ((ax - x0) * dz - (az - z0) * dx) / den;
        if (t > 0 && t < best && u >= 0 && u <= 1) {
          const y = lerp(y0, y1, t);
          if (y < s[5] && y > s[4] - 1) best = t;
        }
      }
  }
  return best;
}
/** alle muren in de buurt */
export function muren(x, z, r, f) {
  const seen = new Set();
  for (let i = Math.floor((x - r) / GC); i <= Math.floor((x + r) / GC); i++)
    for (let j = Math.floor((z - r) / GC); j <= Math.floor((z + r) / GC); j++)
      for (const s of grid.get(gk(i, j)) || [])
        if (!seen.has(s)) {
          seen.add(s);
          f(s);
        }
}
/** ruimtelijk raster voor kleine obstakels (bomen, palen, auto's) */
export class Hash {
  constructor(c = 10) {
    this.c = c;
    this.m = new Map();
  }
  k(x, z) {
    return (Math.floor(x / this.c) + 5000) * 10000 + Math.floor(z / this.c) + 5000;
  }
  add(o) {
    const k = this.k(o.x, o.z);
    let l = this.m.get(k);
    if (!l) this.m.set(k, (l = []));
    l.push(o);
    o._k = k;
  }
  del(o) {
    const l = this.m.get(o._k);
    if (l) {
      const i = l.indexOf(o);
      if (i >= 0) l.splice(i, 1);
    }
  }
  move(o) {
    const k = this.k(o.x, o.z);
    if (k !== o._k) {
      this.del(o);
      this.add(o);
    }
  }
  near(x, z, r, f) {
    const c = this.c;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
        const l = this.m.get((i + 5000) * 10000 + j + 5000);
        if (l) for (let q = l.length - 1; q >= 0; q--) f(l[q]);
      }
  }
}
/** losse dingen op een vloer binnen: [x, z, straal]; .y is de hoogte van die vloer */
export const vloerObstakels = [];

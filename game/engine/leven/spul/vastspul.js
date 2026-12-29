// Wat blijft staan als je ertegen komt (een doeltje), en vaste spullen die een los voorwerp worden zodra er iets tegenaan kan komen.
import { G, TG, tk, TEGEL } from '../../kern/core.js';
import { TYPES } from '../../bouw/geo.js';
import { losbaar } from '../../wereld/detail.js';
import { SOORTEN, raster, wakker, zetNeer } from './lijst.js';
import { straal } from './natuurkunde.js';

/** Vaste spullen binnen r meter van (x, z) worden losse voorwerpen op dezelfde plek. Ze staan in rijen per 50 m, dus dit kost bijna niets. */
function maakLosBij(x, z, r) {
  for (const [id, sc] of losbaar) {
    if (!SOORTEN.has(id)) continue;
    let raak = null;
    sc.near(x, z, r, q => {
      if (!q.uit) (raak ||= []).push(q);
    });
    if (!raak) continue;
    for (const q of raak) {
      q.uit = 1;
      const t = TG.get(tk(Math.floor(q[0] / TEGEL), Math.floor(-q[2] / TEGEL)));
      zetNeer(id, q[0], q[2], q[3], { y: q[1], tegel: t || null });
    }
    sc.x = 1e9;
    sc.update(G.eye.x, G.eye.z);
  }
}
/** elk beeld, vóór de voeten en de wielen: rond de speler en rond alles wat rondvliegt */
export function maakLos(pl) {
  maakLosBij(pl.x, pl.z, 2.4 + Math.hypot(pl.vx || 0, pl.vz || 0) * 0.15 + (pl.mode === 'car' ? 3 : 0));
  for (const o of wakker) if (Math.hypot(o.vx, o.vz) > 0.4) maakLosBij(o.x, o.z, 2);
}

/** de plek (x, z) gezien vanuit voorwerp d: x naar voren, z naar rechts */
const naar = (d, x, z) => {
  const c = Math.cos(d.thuis[3]),
    s = -Math.sin(d.thuis[3]),
    dx = x - d.x,
    dz = z - d.z;
  return [dx * c + dz * s, -dx * s + dz * c];
};
/** en een richting weer terug naar de wereld */
const terug = (d, x, z) => {
  const c = Math.cos(d.thuis[3]),
    s = -Math.sin(d.thuis[3]);
  return [x * c - z * s, x * s + z * c];
};
/** Een vliegend of rollend voorwerp o tegen de staven en het net van een vast voorwerp. Verandert plek en snelheid van o; geeft de klap (m/s) */
export function tegenVast(o, d) {
  const { staven = [], net } = d.s,
    voet = d.y - d.s.maat[1],
    r = o.s.vorm === 'bol' ? o.s.maat[0] : straal(o.s),
    [ax, az] = naar(d, o.px, o.pz),
    [bx, bz] = naar(d, o.x, o.z),
    ay = o.py - voet,
    by = o.y - voet,
    n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.05));
  let was = net?.(ax, ay, az);
  for (let k = 1; k <= n; k++) {
    const u = k / n,
      x = ax + (bx - ax) * u,
      y = ay + (by - ay) * u,
      z = az + (bz - az) * u;
    for (const [x0, y0, z0, x1, y1, z1, dik] of staven) {
      const ex = x1 - x0,
        ey = y1 - y0,
        ez = z1 - z0,
        f = Math.max(0, Math.min(1, ((x - x0) * ex + (y - y0) * ey + (z - z0) * ez) / (ex * ex + ey * ey + ez * ez))),
        qx = x - x0 - ex * f,
        qy = y - y0 - ey * f,
        qz = z - z0 - ez * f,
        l = Math.hypot(qx, qy, qz);
      if (l >= r + dik || l < 1e-6) continue;
      const [nx, nz] = terug(d, qx / l, qz / l),
        ny = qy / l,
        vn = o.vx * nx + o.vy * ny + o.vz * nz;
      if (vn >= 0) continue; // hij gaat er al vandaan
      const j = (1 + o.s.stuiter) * vn,
        [wx, wz] = terug(d, x, z);
      o.vx -= j * nx;
      o.vy -= j * ny;
      o.vz -= j * nz;
      o.x = d.x + wx + nx * (r + dik - l);
      o.y = voet + y + ny * (r + dik - l);
      o.z = d.z + wz + nz * (r + dik - l);
      return -vn;
    }
    if (!net) continue;
    const nu = net(x, y, z);
    if (nu !== was && !d.s.mond(x, y, z)) {
      // door het net heen kan niet, van binnen niet en van buiten niet
      const v = Math.hypot(o.vx, o.vy, o.vz),
        [wx, wz] = terug(d, ax + ((bx - ax) * (k - 1)) / n, az + ((bz - az) * (k - 1)) / n);
      o.x = d.x + wx;
      o.y = Math.max(o.s.maat[1], ay + ((by - ay) * (k - 1)) / n) + voet;
      o.z = d.z + wz;
      o.vx *= -0.08;
      o.vz *= -0.08;
      o.vy = Math.min(0, o.vy * 0.3);
      return v * 0.3;
    }
    was = nu;
  }
  return 0;
}
/** o komt net op zijn nieuwe plek: staat daar iets vasts? */
export function langsVast(o) {
  let klap = 0;
  raster.near(o.x, o.z, 2, d => {
    if (d.s.muurvast && d !== o && !d.weg && Math.hypot(d.x - o.x, d.z - o.z) < 3)
      klap = Math.max(klap, tegenVast(o, d));
  });
  return klap;
}
/** duwt een cirkel (de speler, een stuk van een auto) uit het blok van een vast voorwerp */
function duwUit(p, r, y, d) {
  const [x0, x1, z0, z1, hoog] = d.s.blok,
    voet = d.y - d.s.maat[1];
  if (y > voet + hoog || y < voet - 2) return null;
  const [x, z] = naar(d, p.x, p.z),
    kx = Math.max(x0, Math.min(x1, x)),
    kz = Math.max(z0, Math.min(z1, z));
  let nx = x - kx,
    nz = z - kz,
    diep = r - Math.hypot(nx, nz);
  if (diep <= 0) return null;
  if (!nx && !nz) {
    // er middenin: de kortste weg naar buiten
    const L = [x - x0, x1 - x, z - z0, z1 - z],
      i = L.indexOf(Math.min(...L));
    nx = [-1, 1, 0, 0][i];
    nz = [0, 0, -1, 1][i];
    diep = L[i] + r;
  }
  const l = Math.hypot(nx, nz),
    n = terug(d, nx / l, nz / l);
  p.x += n[0] * diep;
  p.z += n[1] * diep;
  return n;
}
/** de speler, te voet, op de fiets of in een auto, tegen wat vaststaat */
export function spelerTegenVast(pl) {
  const t = pl.mode === 'car' && pl.car ? TYPES[pl.car.type] : null;
  raster.near(pl.x, pl.z, t ? t.L / 2 + 2 : 2, d => {
    if (!d.s.muurvast || !d.s.blok || d.weg) return;
    const r = t ? t.w : 0.3;
    for (const k of t ? [0.33, 0, -0.33] : [0]) {
      const af = k * (t?.L || 0),
        p = { x: pl.x + Math.cos(pl.h) * af, z: pl.z - Math.sin(pl.h) * af },
        wx = p.x,
        wz = p.z,
        n = duwUit(p, r, pl.y, d);
      if (!n) continue;
      pl.x += p.x - wx;
      pl.z += p.z - wz;
      const vn = (pl.vx || 0) * n[0] + (pl.vz || 0) * n[1];
      if (vn >= 0) continue;
      pl.vx -= vn * n[0];
      pl.vz -= vn * n[1];
      if (pl.mode === 'bike') pl.v *= 0.3;
    }
  });
}

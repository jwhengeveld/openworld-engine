// Boten op het water.
import { STAD } from '../kern/stad.js';
import * as T from 'three';
import { G, patch, hash2, clamp, lerp, angDiff } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { outfit } from './actors.js';
import { buildSchepen, breed, updateSchepen } from './schepen.js';
import { PI, scene } from './life.js';
import { Pool, pools, pool } from './bouwpakket.js';

export let boats = [];
let routes = [];
// ================= boten
/** bouwt de botenmodellen en legt de boten op het water */
export function fleet(W) {
  let b = new GB().mat(0.35);
  const hull = (L, w, h, col, k = 1) => {
    const xs = [
      [-L / 2, 0.78],
      [-L / 2 + L * 0.1, 0.95],
      [0, 1],
      [L * 0.28, 0.92],
      [L * 0.41, 0.62],
      [L / 2 - 0.02 * L, 0.12],
      [L / 2, 0.0],
    ];
    const R = xs.map(([x, q]) => [
      [x * 0.96, -0.35 * h, q * w * 0.62],
      [x, 0.35 * h, q * w * 0.94],
      [x + (x > L * 0.3 ? 0.03 * L : 0), h * (1 + (x > L * 0.2 ? 0.16 : 0)), q * w],
    ]);
    b.col(col);
    b.at().grid(R, false);
    b.grid(
      R.map(r => r.map(p => [p[0], p[1], -p[2]])),
      true
    );
    b.at(-L / 2 + 0.02, h * 0.4, 0).box(0.05, h * 1.2, w * 1.5);
  };
  hull(6.2, 1.05, 0.55, [0.03, 0.1, 0.2]);
  b.col([0.45, 0.28, 0.13]).mat(0.7).at(-0.4, 0.2, 0).box(4.6, 0.05, 1.6);
  b.col([0.75, 0.72, 0.66]).at(-1.6, 0.42, 0).box(0.5, 0.35, 1.5);
  b.at(0.4, 0.42, 0).box(0.45, 0.35, 1.5);
  b.col([0.4, 0.24, 0.1]).mat(0.4).at(0, 0, 0);
  {
    const rand = [
      [-3.1, 0.57, 0.82],
      [-2.48, 0.57, 1.0],
      [0, 0.57, 1.05],
      [1.74, 0.655, 0.965],
      [2.6, 0.655, 0.65],
      [3.06, 0.655, 0.13],
    ];
    for (const s of [1, -1])
      for (let i = 1; i < rand.length; i++) {
        const [x, y, z] = rand[i - 1],
          [u, v, w] = rand[i];
        b.bar(x, y, z * s, u, v, w * s, 0.045);
      }
  }
  b.col([0.05, 0.05, 0.055]).at(-3.05, 0.5, 0).box(0.35, 0.75, 0.4);
  b.bar(-2.6, 0.5, 0, -2.9, 1.7, 0, 0.02);
  b.col([0.65, 0.03, 0.02]).at(-3.0, 1.5, 0.16).box(0.02, 0.11, 0.34);
  b.col([0.85, 0.85, 0.85]).at(-3.0, 1.39, 0.16).box(0.02, 0.11, 0.34);
  b.col([0.02, 0.06, 0.3]).at(-3.0, 1.28, 0.16).box(0.02, 0.11, 0.34);
  pool('sloep', b, 60);
  b = new GB().mat(0.6);
  hull(58, 4.1, 2.0, [0.05, 0.055, 0.06]);
  b.col([0.28, 0.05, 0.04]).at(-2, 2.1, 0).box(47, 0.5, 7.2);
  b.col([0.45, 0.4, 0.3]).mat(0.95);
  for (let k = 0; k < 9; k++) b.at(-21 + k * 4.9, 2.5, 0, 0, k, 0).add(new T.ConeGeometry(3.1, 1.5, 12));
  b.col([0.85, 0.85, 0.82]).mat(0.4).at(-25.5, 3.0, 0).box(5.2, 2.0, 6.4);
  b.at(-24.2, 4.6, 0).box(2.6, 1.6, 3.6);
  b.col([0.02, 0.03, 0.035]).mat(0.05).at(-24.2, 4.85, 0).box(2.66, 0.8, 3.66);
  b.at(-25.5, 3.3, 0).box(5.26, 0.6, 5.6);
  b.col([0.85, 0.85, 0.82]).mat(0.4).at(-24.2, 5.44, 0).box(3, 0.1, 4);
  b.col([0.7, 0.05, 0.04]).at(-27.6, 2.6, 2.2).box(1.8, 0.9, 1.4);
  pool('schip', b, 7);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  /* kielzog: fijne belletjes die in een V uitwaaieren, met een waas eronder */ for (let i = 0; i < 9000; i++) {
    const u = Math.random() ** 1.3,
      s = Math.random() < 0.5 ? -1 : 1,
      mid = Math.random() < 0.3,
      y =
        256 +
        (mid ? (Math.random() - 0.5) * 90 * (0.4 + u) : s * (20 + u * 190) + (Math.random() - 0.5) * 60 * (0.25 + u)),
      w = i % 24 === 0,
      X = 1000 - u * 980,
      r = w ? 16 + u * 34 : 0.8 + Math.random() * 2,
      k = (1 - u) ** 1.4 * (w ? 0.1 : mid ? 0.14 : 0.24);
    if (w) {
      const v = g.createRadialGradient(X, y, 0, X, y, r);
      v.addColorStop(0, `rgba(255,255,255,${k})`);
      v.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = v;
    } else g.fillStyle = `rgba(255,255,255,${k})`;
    g.beginPath();
    g.arc(X, y, r, 0, 7);
    g.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  const wg = new T.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(-0.5, 0, 0);
  pools.kiel = new Pool(
    wg,
    patch(
      new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, color: 0xdfeae6, roughness: 0.6 }),
      { key: 'kiel', snow: '0.', eigenPlaats: true }
    ),
    40,
    false,
    false
  );
  pools.kiel.m.receiveShadow = false;
  routes = (W.vaar || []).map(({ p: a, b }) => {
    const p = [];
    let L = 0;
    for (let i = 0; i < a.length; i += 3) {
      if (p.length) L += Math.hypot(a[i] - p[p.length - 1].x, a[i + 1] - p[p.length - 1].z);
      p.push({ x: a[i], z: a[i + 1], y: a[i + 2], s: L });
    }
    return { p, L, b };
  });
  buildSchepen(scene, routes, STAD.schepen);
  for (const [i, R] of routes.entries()) {
    if (R.L < 220) continue;
    const groot = R.b > 14 && R.L > 500 && !breed(R),
      zet = (k, u, v, d) =>
        boats.push({
          k,
          R,
          s: R.L * u,
          v,
          d,
          h: 0,
          ph: hash2(i, u * 99) * 9,
          crew:
            k === 'sloep'
              ? [
                  [-2.1, 0],
                  [-1.55, -0.42],
                  [0.4, 0.4],
                  [0.4, -0.4],
                ]
                  .slice(0, (2 + hash2(u * 77, i) * 3) | 0)
                  .map(q => ({ ...outfit(), o: q, ph: 0 }))
              : [],
        });
    if (groot)
      for (let k = 0, n = Math.max(1, Math.round(R.L / 1100)); k < n; k++)
        zet('schip', (k + 0.28) / n, 2.1 + hash2(k, i) * 0.7, k % 2 ? -1 : 1);
    for (let k = 0, n = Math.max(1, Math.round(R.L / 520)); k < n; k++)
      zet('sloep', (k + 0.62) / n, 1.5 + hash2(i, k) * 0.9, k % 2 ? 1 : -1);
  }
}
const along = (R, s) => {
  const p = R.p;
  let lo = 0,
    hi = p.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    p[m].s <= s ? (lo = m) : (hi = m);
  }
  const a = p[lo],
    b = p[hi],
    u = clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), h: Math.atan2(-(b.z - a.z), b.x - a.x) };
};
/** laat de boten varen, keren aan het eind en zachtjes deinen */
export function updBoats(dt) {
  updateSchepen(dt, G.eye.x, G.eye.z);
  for (const b of boats) {
    b.s += b.v * b.d * dt;
    if (b.s > b.R.L - 20 || b.s < 20) b.d *= -1;
    const L = b.k === 'schip' ? 20 : 3,
      f = along(b.R, b.s + L * b.d),
      r = along(b.R, b.s - L * b.d),
      side = Math.min(b.k === 'schip' ? 7 : 3.2, b.R.b * 0.3),
      h = Math.atan2(-(f.z - r.z), f.x - r.x);
    b.h += angDiff(b.h, h) * Math.min(1, dt * 1.5);
    b.ph += dt;
    b.x = (f.x + r.x) / 2 + Math.sin(b.h) * side;
    b.z = (f.z + r.z) / 2 + Math.cos(b.h) * side;
    b.y = (f.y + r.y) / 2 + (b.k === 'schip' ? -0.4 : 0.02) + Math.sin(b.ph) * 0.015;
  }
}

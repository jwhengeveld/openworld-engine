// Dieren: honden, katten, eenden, zwanen en vogels in de lucht.
import { GEB, rand, kaartKlas, hash2, G, ground, cls, collide, lerp, angDiff } from '../kern/core.js';
import { say } from './actors.js';
import { pl } from '../speler/player.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { pool, anim, dierGeo } from './bouwpakket.js';
import { waterPts, pick, PI, PLACE } from './life.js';

// ================= dieren
export const birds = [],
  geese = [];
/** plaatst eenden, duiven, meeuwen, ganzen, honden en andere dieren in de stad */
export function animals(W) {
  const m = anim();
  pool('hond', dierGeo('hond'), 50, { col: true, mat: m });
  for (const [n, c] of [
    ['eend', 110],
    ['eendin', 80],
    ['duif', 130],
    ['meeuw', 24],
    ['gans', 40],
  ])
    pool(n, dierGeo(n), c, { mat: m });
  // eenden: op echt water; duiven en meeuwen: pleinen; ganzen: gras aan het water
  const xz = t => [GEB.x + hash2(t, 1) * GEB.w, GEB.z + hash2(t, 2) * GEB.h];
  let n = 0;
  for (let t = 0; t < 60000 && n < 300; t++) {
    const [x, z] = xz(t);
    if (kaartKlas(x, z) !== 17 || rand(x, z) < 40) continue;
    const k = (2 + hash2(t, 3) * 5) | 0;
    n++;
    for (let i = 0; i < k; i++)
      birds.push({
        k: i % 2 ? 'eendin' : 'eend',
        x: x + hash2(t, i + 9) * 4 - 2,
        z: z + hash2(i, t) * 4 - 2,
        h: hash2(t, i) * 6,
        ph: hash2(i, t + 3) * 9,
        w: 1,
        v: 0,
      });
    waterPts.push([x, z]);
  }
  const plein = [
    [58, 30, 12],
    [20, 60, 10],
    [-60, 20, 9],
    [-120, 70, 9],
    [80, -60, 8],
    [-370, -110, 7],
    [420, 150, 7],
    [110, 60, 7],
  ];
  for (let t = 0; t < 45000 && plein.length < 64; t++) {
    const [x, z] = xz(t + 5e4),
      c = kaartKlas(x, z);
    if (
      rand(x, z) < 40 ||
      !(c === 14 || (c === 5 && t % 9 === 0)) ||
      plein.some(q => Math.hypot(q[0] - x, q[1] - z) < 90)
    )
      continue;
    plein.push([x, z, (4 + hash2(t, 6) * 7) | 0]);
  }
  for (const [x, z, k] of plein)
    for (let i = 0; i < k; i++) {
      let px = x,
        pz = z;
      for (let t = 0; t < 12; t++) {
        px = x + (hash2(i + t, x) - 0.5) * 16;
        pz = z + (hash2(z, i + t) - 0.5) * 16;
        if ([14, 5, 6, 10, 15, 1].includes(kaartKlas(px, pz))) break;
      }
      birds.push({ k: hash2(i, x) < 0.88 ? 'duif' : 'meeuw', x: px, z: pz, h: i, ph: i * 2.1, v: 0 });
    }
  for (let i = 0; i < 26; i++) {
    const w = waterPts[(i * 7) % waterPts.length] || [0, 0];
    birds.push({
      k: 'meeuw',
      x: 60,
      z: 0,
      h: 0,
      ph: i * 4,
      circ: {
        x: [40, -380, 420, -200, 143][i] ?? w[0],
        z: [40, -100, -560, 560, 700][i] ?? w[1],
        r: 14 + (i % 9) * 5,
        y: 22 + (i % 9) * 4,
      },
    });
  }
  const wei = [
    [-90, 660, 7],
    [40, 760, 6],
    [-240, 640, 5],
  ];
  for (let t = 0; t < 60000 && wei.length < 26; t++) {
    const [x, z] = xz(t + 1e5);
    if (
      rand(x, z) < 40 ||
      kaartKlas(x, z) !== 10 ||
      ![
        [9, 0],
        [-9, 0],
        [0, 9],
        [0, -9],
      ].some(([a, b]) => kaartKlas(x + a, z + b) === 17) ||
      wei.some(q => Math.hypot(q[0] - x, q[1] - z) < 350)
    )
      continue;
    wei.push([x, z, 4 + (t % 5)]);
  }
  for (const [x, z, k] of wei)
    for (let i = 0; i < k; i++) {
      const px = x + (hash2(i, 5) - 0.5) * 14,
        pz = z + (hash2(i, 8) - 0.5) * 14,
        c = kaartKlas(px, pz);
      if (c === 17 || c === 18) continue;
      geese.push({ x: px, z: pz, hx: px, hz: pz, h: i * 2, ph: i, v: 0, boos: i === 0 });
    }
}
/** beweegt de vogels rond cx, cz en laat ze schrikken van de speler */
export function updBirds(dt, cx, cz) {
  for (const b of birds) {
    if (b.circ) {
      const c = b.circ,
        a = (G.time * 6) / c.r + b.ph;
      b.x = c.x + Math.cos(a) * c.r;
      b.z = c.z + Math.sin(a) * c.r;
      b.y = c.y + Math.sin(a * 2.3) * 3;
      b.h = -a - PI / 2;
      b.fly = 1;
      b.gl = Math.sin(a * 1.7) > 0.1;
      continue;
    }
    if (Math.abs(b.x - cx) > 170 || Math.abs(b.z - cz) > 170) continue;
    PLACE(b);
    b.ph += dt * (b.fly ? 7 : 1.6);
    const dx = b.x - pl.x,
      dz = b.z - pl.z,
      d = Math.hypot(dx, dz) || 1,
      near = d < 3.6 + Math.abs(pl.v) * 0.55 && Math.abs(b.y - pl.y) < 4 && pl.mode !== 'drone';
    if (b.w) {
      if (near) b.fl = 2;
      b.fl = Math.max(0, (b.fl || 0) - dt);
      const v = b.fl > 0 ? 1.7 : 0.22 + 0.15 * Math.sin(b.ph * 0.3);
      if (b.fl > 0) b.h = Math.atan2(-dz, dx);
      else b.h += Math.sin(b.ph * 0.37 + b.x) * dt * 0.5;
      const nx = b.x + Math.cos(b.h) * v * dt,
        nz = b.z - Math.sin(b.h) * v * dt;
      if (cls(nx + Math.cos(b.h) * 0.5, nz - Math.sin(b.h) * 0.5) === 17) {
        b.x = nx;
        b.z = nz;
      } else b.h += 2.4 * dt + 0.1;
      b.y = ground(b.x, b.z, -99).h - 0.03;
      continue;
    }
    if (!b.fly && near) {
      const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 1.2,
        L = 14 + Math.random() * 14;
      b.fly = 1;
      b.t = 0;
      b.x0 = b.x;
      b.z0 = b.z;
      b.y0 = b.y;
      b.x1 = b.x + Math.cos(a) * L;
      b.z1 = b.z + Math.sin(a) * L;
      if (rand(b.x1, b.z1) < 0 || cls(b.x1, b.z1) === 17) {
        b.x1 = b.x - Math.cos(a) * L;
        b.z1 = b.z - Math.sin(a) * L;
      }
      const g = ground(b.x1, b.z1);
      b.y1 = g.h;
      b.T = L / 6.5;
      if (!flap || G.time - flap > 0.7) {
        flap = G.time;
        sfx.flap?.();
      }
      G.ev?.('duif');
    }
    if (b.fly) {
      b.t += dt;
      const u = Math.min(1, b.t / b.T),
        e = u * u * (3 - 2 * u);
      b.x = lerp(b.x0, b.x1, e);
      b.z = lerp(b.z0, b.z1, e);
      b.y = lerp(b.y0, b.y1, e) + Math.sin(u * PI) * 5.5;
      b.h = Math.atan2(-(b.z1 - b.z0), b.x1 - b.x0);
      if (u >= 1) {
        b.fly = 0;
        b.y = b.y1;
        const p = { x: b.x, z: b.z };
        if (collide(p, 0.3, b.y)) {
          b.x = p.x;
          b.z = p.z;
        }
      }
    } else if (Math.sin(b.ph * 0.4 + b.h) > 0.4) {
      const v = 0.35;
      b.h += Math.sin(b.ph * 0.9) * dt * 1.5;
      b.x += Math.cos(b.h) * v * dt;
      b.z -= Math.sin(b.h) * v * dt;
      b.y = ground(b.x, b.z, b.y + 0.5).h;
    }
  }
  for (const g of geese) {
    if (Math.abs(g.x - cx) > 150 || Math.abs(g.z - cz) > 150) continue;
    g.y ??= ground(g.x, g.z).h;
    const dx = pl.x - g.x,
      dz = pl.z - g.z,
      d = Math.hypot(dx, dz);
    let v = 0,
      h = g.h;
    if (g.boos && (pl.mode === 'walk' || pl.mode === 'bike') && d < 11 && Math.hypot(g.x - g.hx, g.z - g.hz) < 60) {
      if (!g.mad) {
        g.mad = 1;
        sfx.gak?.();
        say(g, pick(['GAK! GAK!', 'GAK (dit gras is van mij)', 'Gak. Gak gak GAK!']));
        G.ev?.('gans');
      }
      v = 4.4;
      h = Math.atan2(-dz, dx);
      if (d < 0.9) {
        g.mad = 2;
        pl.vx += (dx / d) * 7;
        pl.vz += (dz / d) * 7;
        pl.vy = 2.6;
        pl.air = 0.2;
        sfx.gak?.();
        ui.toast(pick(['Gebeten door een gans. Vertel dit aan niemand', 'De gans wint. De gans wint altijd']));
        g.x -= (dx / d) * 1.6;
        g.z -= (dz / d) * 1.6;
      }
      if (Math.random() < dt * 0.8) sfx.gak?.();
    } else {
      if (d > 16) g.mad = 0;
      const bx = g.hx - g.x,
        bz = g.hz - g.z;
      if (Math.hypot(bx, bz) > 6) {
        v = 1.2;
        h = Math.atan2(-bz, bx);
      } else if (Math.sin(G.time * 0.2 + g.ph * 3) > 0.5) {
        v = 0.4;
        h += Math.sin(G.time * 0.5 + g.ph) * dt;
      }
    }
    g.h += angDiff(g.h, h) * Math.min(1, dt * 6);
    const p = { x: g.x + Math.cos(g.h) * v * dt, z: g.z - Math.sin(g.h) * v * dt };
    collide(p, 0.3, g.y);
    if (cls(p.x, p.z) !== 17) {
      g.x = p.x;
      g.z = p.z;
    }
    g.y = ground(g.x, g.z, g.y + 0.6).h;
    g.ph += dt * (1 + v * 3);
  }
}
let flap = 0;

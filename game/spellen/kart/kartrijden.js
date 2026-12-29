// Rijmodel van de karts: mens en computer rijden met precies dezelfde regels. Vooruit = (cos h, -sin h), stuur naar rechts is positief.
import { G, ground, collide, clamp, lerp, angDiff } from '../../engine/kern/core.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { poles } from '../../engine/wereld/props.js';
import { slaOm } from '../../engine/effect/sloop.js';
import { baan, bij, plekOpBaan, schansHoogte, wegHoogte } from './kartbaan.js';
import { puff, sparks, splash } from '../../engine/effect/fx.js';
import { sfx } from '../../engine/geluid/audio.js';
import { t as tekst } from './taal/index.js';
const PI = Math.PI,
  ZACHT = new Set([10, 11, 12, 13, 16, 22, 23]);
export const KLASSEN = [
  {
    id: 'rustig',
    get naam() {
      return tekst('klas.rustig');
    },
    top: 18.5,
    acc: 11,
    ai: 0.9,
  },
  {
    id: 'vlot',
    get naam() {
      return tekst('klas.vlot');
    },
    top: 23.5,
    acc: 13,
    ai: 0.96,
  },
  {
    id: 'fel',
    get naam() {
      return tekst('klas.fel');
    },
    top: 28,
    acc: 15,
    ai: 1,
  },
];
export const LADING = [0.75, 1.65, 2.75],
  STOOT = [0.65, 1.15, 1.8],
  VONK = [
    [0.35, 1.5, 6],
    [6, 2.6, 0.4],
    [3.4, 0.8, 6],
  ];
export const trap = l => (l > LADING[2] ? 3 : l > LADING[1] ? 2 : l > LADING[0] ? 1 : 0);
export const nieuweKart = o => ({
  x: 0,
  y: 0,
  z: 0,
  h: 0,
  v: 0,
  vy: 0,
  px: 0,
  pz: 0,
  draai: 0,
  stuur: 0,
  hoek: 0,
  rol: 0,
  duik: 0,
  rek: 0,
  dist: 0,
  i: 0,
  opzij: 0,
  s: 0,
  ronde: 0,
  cp: 0,
  weg: 0,
  plaats: 1,
  munten: 0,
  drift: 0,
  lading: 0,
  boost: 0,
  boostK: 1,
  spin: 0,
  draaiT: 0,
  klein: 0,
  ster: 0,
  kist: 0,
  ding: null,
  dingN: 0,
  sleept: null,
  slip: 0,
  trekt: 0,
  lucht: false,
  spring: false,
  truc: 0,
  terug: 0,
  rust: 0,
  tempo: 1,
  vast: 0,
  buiten: false,
  klaar: false,
  tijd: 0,
  rondes: [],
  rondeT: 0,
  lijn: 0,
  denk: 0,
  wasDrift: false,
  wasDing: false,
  gasT: 0,
  ...o,
});
const klank = (k, f) => {
  if (k.mens) f();
};
export function geefBoost(k, t, kr = 1) {
  if (t > k.boost) {
    if (k.boost < 0.1) klank(k, () => sfx.turbo?.(kr));
    k.boost = t;
    k.boostK = kr;
  }
}
export function raak(k, soort) {
  if (k.ster > 0 || k.rust > 0 || k.terug > 0 || k.spin > 0) return false;
  k.spin = soort === 'klap' ? 1.45 : 1.1;
  k.draaiT = k.spin;
  k.drift = 0;
  k.lading = 0;
  k.boost = 0;
  if (soort === 'klap') {
    k.vy = 6.5;
    k.lucht = true;
  }
  k.v *= 0.55;
  const kwijt = Math.min(3, k.munten);
  k.munten -= kwijt;
  if (kwijt) sparks(k.x, k.y + 0.8, k.z, 5);
  klank(k, () => {
    sfx.kartraak?.();
    G.shake?.(0.55);
    G.rumble?.(0.8, 0.6, 260);
  });
  return true;
}
export function zetTerug(k) {
  if (k.terug > 0) return;
  k.terug = 1.7;
  k.drift = 0;
  k.lading = 0;
  k.boost = 0;
  k.v = 0;
}

function muur(k, nx, nz, zacht) {
  const fx = Math.cos(k.h),
    fz = -Math.sin(k.h),
    vx = fx * k.v + k.px,
    vz = fz * k.v + k.pz,
    vn = vx * nx + vz * nz;
  if (vn >= 0) return;
  const s = Math.abs(k.v) || 1,
    r = clamp(-vn / s, 0, 1);
  k.px += nx * -vn * (zacht ? 0.9 : 0.65);
  k.pz += nz * -vn * (zacht ? 0.9 : 0.65);
  k.v *= 1 - r * (zacht ? 0.28 : 0.55);
  let tx = -nz,
    tz = nx;
  if (tx * fx + tz * fz < 0) {
    tx = -tx;
    tz = -tz;
  }
  if (k.v > 1) k.h += angDiff(k.h, Math.atan2(-tz, tx)) * (zacht ? 0.1 : 0.22);
  if (-vn > 5) {
    if (k.drift && -vn > 9) {
      k.drift = 0;
      k.lading = 0;
    }
    if (!(k.stootT > G.time)) {
      k.stootT = G.time + 0.3;
      klank(k, () => {
        sfx.hit(clamp(-vn / 26, 0.08, 0.6));
        G.shake?.(clamp(-vn / 30, 0.1, 0.5));
        G.rumble?.(0.4, 0.4, 120);
      });
      sparks(k.x - nx * 0.7, k.y + 0.4, k.z - nz * 0.7, 6);
    }
  }
}

export function stapKart(k, inp, dt, klas) {
  for (const n of ['spin', 'boost', 'klein', 'ster', 'rust', 'trekt']) if (k[n] > 0) k[n] = Math.max(0, k[n] - dt);
  k.rek = lerp(k.rek, 0, 1 - Math.exp(-dt * 9));
  if (k.terug > 0) {
    const w = k.terug;
    k.terug -= dt;
    if (w > 0.85 && k.terug <= 0.85) {
      /* twee keer op dezelfde plek gestrand (muur of water dwars over de baan): dan verder vooruit neerzetten, anders kom je er nooit langs */ const weer =
        k.vastI !== undefined && Math.abs(k.i - k.vastI) < 40 && G.time - k.vastT < 30;
      if (weer) k.vastN++;
      else {
        k.vastI = k.i;
        k.vastN = 0;
      }
      k.vastT = G.time;
      const p = bij(weer ? k.vastI + 10 * k.vastN : k.i - 2);
      Object.assign(k, {
        x: p.x,
        z: p.z,
        y: p.y + 3.2,
        h: p.h,
        v: 0,
        vy: 0,
        px: 0,
        pz: 0,
        lucht: true,
        spring: false,
        spin: 0,
        i: p.i,
      });
    }
    if (k.terug <= 0) {
      k.terug = 0;
      k.rust = 1.6;
    }
    if (k.terug > 0.85) return;
  }
  const vrij = k.spin <= 0 && k.terug <= 0,
    x = vrij ? inp.x : 0,
    gas = vrij ? clamp(inp.gas, 0, 1) : 0,
    rem = vrij ? inp.rem : 0,
    q = plekOpBaan(k.x, k.z, k.i);
  k.i = q.i;
  k.opzij = q.opzij;
  k.s = (q.p.s + q.langs + baan.L) % baan.L;
  const w = q.p.w,
    g0 = k.gr || ground(k.x, k.z, k.y + 1);
  k.buiten = Math.abs(q.opzij) > w + 0.55;
  const vlak = !k.buiten || k.lucht || k.boost > 0 || k.ster > 0 ? 1 : ZACHT.has(g0.c) ? 0.52 : 0.8;
  let top =
    klas.top *
    (1 + 0.007 * Math.min(10, k.munten)) *
    (k.klein > 0 ? 0.76 : 1) *
    (k.ster > 0 ? 1.17 : 1) *
    k.tempo *
    vlak;
  if (k.boost > 0) top *= 1 + 0.34 * k.boostK;
  const vol = Math.abs(k.v) / klas.top;
  if (gas > 0.05) {
    if (k.v < top)
      k.v = Math.min(
        top,
        k.v + klas.acc * gas * (k.boost > 0 ? 3 : 1) * (1.08 - 0.82 * clamp(k.v / top, 0, 1) ** 1.6) * dt
      );
  } else if (rem > 0.05) k.v = k.v > 0.3 ? Math.max(0, k.v - 25 * rem * dt) : Math.max(-6.5, k.v - 9 * rem * dt);
  else k.v -= clamp(k.v, -5.5 * dt, 5.5 * dt);
  if (k.v > top) k.v -= (k.v - top) * Math.min(1, dt * (vlak < 1 ? 3.2 : 1.5));
  if (k.spin > 0) k.v *= Math.exp(-dt * 1.9);
  if (k.boost > 0 && k.v < top * 0.9) k.v += 30 * dt;
  // springen en driften
  const druk = inp.drift && !k.wasDrift;
  k.wasDrift = inp.drift;
  if (druk && vrij) {
    if (k.lucht && k.spring && !k.truc) {
      k.truc = 0.55;
      klank(k, () => sfx.kartspring?.());
    } else if (!k.lucht) {
      k.vy = 2.7;
      k.lucht = true;
      k.spring = false;
      klank(k, () => sfx.kartspring?.());
    }
  }
  if (inp.drift && !k.drift && !k.lucht && Math.abs(x) > 0.25 && k.v > klas.top * 0.42 && vlak > 0.9) {
    k.drift = Math.sign(x);
    k.lading = 0;
  }
  let wil;
  if (k.drift) {
    const t0 = trap(k.lading),
      mee = x * k.drift;
    if (!inp.drift || k.v < klas.top * 0.3 || !vrij) {
      if (t0 && vrij) geefBoost(k, STOOT[t0 - 1], 0.8 + t0 * 0.1);
      k.drift = 0;
      k.lading = 0;
      wil = 0;
    } else {
      k.lading += dt * (k.lucht ? 0 : 0.72 + 0.55 * Math.max(0, mee));
      const t1 = trap(k.lading);
      if (t1 > t0) klank(k, () => sfx.kartlading?.(t1));
      wil = k.drift * (0.98 + 0.72 * mee) * lerp(1.35, 1.02, clamp(vol, 0, 1));
      if (!k.lucht && Math.random() < dt * 60) {
        const co = Math.cos(k.h),
          si = -Math.sin(k.h),
          t = trap(k.lading);
        for (const s of [-0.6, 0.6]) {
          const bx = k.x - co * 0.75 - si * s,
            bz = k.z - si * 0.75 + co * s;
          if (t)
            puff(
              2,
              bx,
              k.y + 0.1,
              bz,
              -co * 3 + (Math.random() - 0.5) * 3,
              1.2 + Math.random() * 2,
              -si * 3 + (Math.random() - 0.5) * 3,
              0.05 + 0.012 * t,
              0.22 + 0.06 * t,
              VONK[t - 1],
              1
            );
          else if (Math.random() < 0.4) puff(0, bx, k.y + 0.12, bz, 0, 0.4, 0, 0.26, 0.5, [0.72, 0.72, 0.74], 0.2);
        }
      }
    }
  } else
    wil =
      x *
      lerp(2.35, 1.34, clamp(vol, 0, 1)) *
      clamp(Math.abs(k.v) / 5, 0, 1) *
      (k.v < 0 ? -1 : 1) *
      (k.lucht ? 0.45 : 1) *
      (k.buiten ? 0.9 : 1);
  k.draai = lerp(k.draai, wil, 1 - Math.exp(-dt * (k.drift ? 7 : 11)));
  k.h -= k.draai * dt;
  k.stuur = lerp(k.stuur, x, 1 - Math.exp(-dt * 12));
  k.hoek = lerp(k.hoek, -k.drift * (0.36 + 0.16 * x * k.drift), 1 - Math.exp(-dt * 8));
  k.rol = lerp(k.rol, k.draai * vol * 0.075, 1 - Math.exp(-dt * 8));
  k.duik = lerp(k.duik, k.boost > 0 ? 0.09 : gas > 0.1 && vol < 0.6 ? 0.035 : rem ? -0.05 : 0, 1 - Math.exp(-dt * 7));
  if (k.draaiT > 0) k.draaiT = Math.max(0, k.draaiT - dt);
  if (k.truc > 0 && k.lucht) k.truc = Math.max(0.01, k.truc - dt);
  // verplaatsen in kleine stappen, met muren
  const f = Math.exp(-dt * 4.2),
    co = Math.cos(k.h),
    si = -Math.sin(k.h),
    vx = co * k.v + k.px,
    vz = si * k.v + k.pz,
    n = Math.ceil((Math.hypot(vx, vz) * dt) / 0.35) || 1;
  k.px *= f;
  k.pz *= f;
  const uit = {};
  for (let j = 0; j < n; j++) {
    const x0 = k.x,
      z0 = k.z;
    k.x += (vx * dt) / n;
    k.z += (vz * dt) / n;
    const p = { x: k.x, z: k.z };
    let hit = collide(p, 0.78, k.y + 0.15, 1.1, uit, true),
      nx = uit.x,
      nz = uit.z;
    treeHash.near(p.x, p.z, 2.4, t => {
      const dx = p.x - t.x,
        dz = p.z - t.z,
        d = Math.hypot(dx, dz),
        R = 0.62 + (t.r || 0.3);
      if (d < R && d > 0.01 && !t.kapot) {
        nx = dx / d;
        nz = dz / d;
        p.x = t.x + nx * R;
        p.z = t.z + nz * R;
        hit = true;
      }
    });
    poles.near(p.x, p.z, 2.4, t => {
      if (t.kapot || Math.abs((t.y ?? k.y) - k.y) > 2) return;
      const dx = p.x - t.x,
        dz = p.z - t.z,
        d = Math.hypot(dx, dz),
        R = 0.62 + t.r;
      if (d > R || d < 0.01) return;
      if (t.breek) {
        if (Math.abs(k.v) > 4) {
          slaOm(t, vx, vz, k.x, k.z, k.mens);
          k.v *= 0.96;
        }
        return;
      }
      if (Math.abs(q.opzij) < w - 0.4) return;
      nx = dx / d;
      nz = dz / d;
      p.x = t.x + nx * R;
      p.z = t.z + nz * R;
      hit = true;
    });
    k.x = p.x;
    k.z = p.z;
    if (hit && nx !== undefined) {
      muur(k, nx, nz, false);
      if (Math.hypot(k.x - x0, k.z - z0) > 2.5) {
        k.x = x0;
        k.z = z0;
      }
      break;
    }
  }
  {
    const e = plekOpBaan(k.x, k.z, k.i, 4),
      W = e.p.w + 1.0;
    if (e.p.wal && e.opzij * e.p.wal > W && e.opzij * e.p.wal < W + 4) {
      const d = (e.opzij * e.p.wal - W) * e.p.wal,
        nx = -(-e.p.tz) * e.p.wal,
        nz = -e.p.tx * e.p.wal;
      k.x += e.p.tz * d;
      k.z -= e.p.tx * d;
      muur(k, nx, nz, true);
    }
    if (Math.abs(e.opzij) > e.p.w + 13) zetTerug(k);
  }
  // hoogte
  const g = (k.gr = ground(k.x, k.z, k.y + 1.1)),
    sh = schansHoogte(k.x, k.z),
    gy = wegHoogte(plekOpBaan(k.x, k.z, k.i, 5), g.h, k.y) + sh;
  if (g.c === 17 && !g.deck && Math.abs(q.opzij) > w - 0.2 && k.y < g.h + 0.6) {
    /* op de baan zelf is water overbrugd */ if (k.terug <= 0) {
      splash(k.x, k.y, k.z, 40);
      klank(k, () => sfx.splash());
    }
    zetTerug(k);
    return;
  }
  if (k.lucht) {
    k.vy -= (k.spring ? 15 : 21) * dt;
    k.y += k.vy * dt;
    if (k.y <= gy) {
      k.y = gy;
      k.lucht = false;
      k.rek = clamp(k.vy * 0.05, -0.35, 0);
      if (k.spring) {
        if (k.truc) geefBoost(k, 0.95, 1);
        klank(k, () => {
          sfx.hit(0.12);
          G.rumble?.(0.3, 0.3, 90);
        });
        for (let j = 0; j < 5; j++)
          puff(
            0,
            k.x,
            k.y + 0.1,
            k.z,
            (Math.random() - 0.5) * 3,
            0.5,
            (Math.random() - 0.5) * 3,
            0.35,
            0.5,
            [0.7, 0.7, 0.7],
            0.3
          );
      }
      k.vy = 0;
      k.spring = false;
      k.truc = 0;
    }
  } else {
    const d = gy - k.y;
    if (sh === 0 && k.opSchans && k.v > 9) {
      k.lucht = k.spring = true;
      k.vy = 4.6 + k.v * 0.085;
      k.truc = 0;
      klank(k, () => sfx.kartvlieg?.());
    } else if (d < -0.45) {
      k.lucht = true;
      k.vy = 0;
    } else if (d > 0.75) {
      k.x -= co * k.v * dt * 1.5;
      k.z -= si * k.v * dt * 1.5;
      k.v *= -0.25;
    } else k.y += d * Math.min(1, dt * (d > 0 ? 28 : 20));
  }
  k.opSchans = sh > 0.25 && !k.lucht;
  if (k.y < bij(k.i).y - 5) zetTerug(k);
  k.dist += k.v * dt;
  // munten, kisten en platen
  for (const c of baan.munten)
    if (c.weg <= 0 && Math.abs(c.x - k.x) < 1.3 && Math.abs(c.z - k.z) < 1.3 && Math.abs(c.y - k.y) < 2.4) {
      c.weg = 9;
      k.munten = Math.min(10, k.munten + 1);
      k.v = Math.min(k.v + 0.8, top + 2);
      klank(k, () => sfx.munt?.());
    }
  for (const c of baan.kisten)
    if (c.weg <= 0 && Math.abs(c.x - k.x) < 1.35 && Math.abs(c.z - k.z) < 1.35 && Math.abs(c.y - k.y) < 2.6) {
      c.weg = 4;
      for (let j = 0; j < 12; j++)
        puff(
          2,
          c.x,
          c.y,
          c.z,
          (Math.random() - 0.5) * 7,
          Math.random() * 4,
          (Math.random() - 0.5) * 7,
          0.07,
          0.45,
          j & 1 ? [0.2, 0.8, 4] : [4, 2.8, 0.6],
          1
        );
      if (!k.ding && !k.kist && !k.klaar) k.kist = 2.3;
      klank(k, () => sfx.kist?.());
    }
  for (const c of baan.platen)
    if (!k.lucht && Math.abs(c.x - k.x) < 3 && Math.abs(c.z - k.z) < 3) {
      const dx = k.x - c.x,
        dz = k.z - c.z,
        c0 = Math.cos(c.h),
        s0 = -Math.sin(c.h);
      if (Math.abs(dx * c0 + dz * s0) < 2.6 && Math.abs(-dx * s0 + dz * c0) < 1.9) geefBoost(k, 0.95, 1);
    }
  if (k.boost > 0 && Math.random() < dt * 26) {
    const s = Math.random() < 0.5 ? -0.2 : 0.2;
    puff(
      2,
      k.x - co * 1.7 - si * s,
      k.y + 0.45,
      k.z - si * 1.7 + co * s,
      vx * 0.7 - co * 4 + Math.random() - 0.5,
      0.6 + Math.random(),
      vz * 0.7 - si * 4 + Math.random() - 0.5,
      0.028,
      0.22,
      [6, 2.2, 0.4],
      1
    );
  }
  if (k.buiten && !k.lucht && Math.abs(k.v) > 7 && Math.random() < dt * 22)
    puff(
      0,
      k.x - co,
      k.y + 0.1,
      k.z - si,
      -co * 2,
      0.8,
      -si * 2,
      0.3,
      0.7,
      g.c === 16 ? [0.66, 0.58, 0.42] : [0.3, 0.27, 0.2],
      0.32
    );
}
/** karts duwen elkaar opzij; wie een kroon heeft, rijdt de ander van de weg */
export function botsKarts(L) {
  for (let a = 0; a < L.length; a++)
    for (let b = a + 1; b < L.length; b++) {
      const p = L[a],
        q = L[b];
      if (p.terug > 0 || q.terug > 0) continue;
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz),
        R = 1.42;
      if (d > R || d < 0.01 || Math.abs(p.y - q.y) > 1.2) continue;
      const nx = dx / d,
        nz = dz / d,
        o = (R - d) / 2,
        mp = p.klein > 0 ? 0.55 : 1,
        mq = q.klein > 0 ? 0.55 : 1,
        vp = Math.cos(p.h) * p.v * nx - Math.sin(p.h) * p.v * nz,
        vq = Math.cos(q.h) * q.v * nx - Math.sin(q.h) * q.v * nz,
        r = Math.max(0, vp - vq);
      p.x -= nx * o;
      p.z -= nz * o;
      q.x += nx * o;
      q.z += nz * o;
      const j = 2.2 + r * 0.55,
        m = mp + mq;
      p.px -= (nx * j * 2 * mq) / m;
      p.pz -= (nz * j * 2 * mq) / m;
      q.px += (nx * j * 2 * mp) / m;
      q.pz += (nz * j * 2 * mp) / m;
      if (p.ster > 0) raak(q, 'klap');
      else if (q.ster > 0) raak(p, 'klap');
      if ((p.mens || q.mens) && !(p.botsT > G.time)) {
        p.botsT = G.time + 0.35;
        sfx.hit(clamp(0.12 + r * 0.03, 0.1, 0.45));
        sparks((p.x + q.x) / 2, p.y + 0.5, (p.z + q.z) / 2, 4);
      }
    }
}
/** achter een ander aan zuigen: na ruim een seconde krijg je een zetje */
export function slipstroom(L, dt) {
  for (const k of L) {
    let in_ = false;
    if (k.v > 13 && k.boost <= 0 && k.spin <= 0)
      for (const o of L) {
        if (o === k || o.v < 11) continue;
        const dx = o.x - k.x,
          dz = o.z - k.z,
          c = Math.cos(k.h),
          s = -Math.sin(k.h),
          f = dx * c + dz * s,
          z = -dx * s + dz * c;
        if (f > 2.2 && f < 12 && Math.abs(z) < 1.5) {
          in_ = true;
          break;
        }
      }
    k.slip = in_ ? k.slip + dt : Math.max(0, k.slip - dt * 2.5);
    if (k.slip > 1.25) {
      k.slip = 0;
      geefBoost(k, 0.85, 0.85);
    }
  }
}

// ---------- computertegenstanders: kijken vooruit, kiezen een lijn, driften en ontwijken
export function denkKart(k, dt, klas, gevaar, mens) {
  const v = Math.max(0, k.v),
    vooruit = Math.round((5 + v * 0.4) / 2),
    p = bij(k.i + vooruit);
  let c = 0;
  for (let j = 4; j < 16; j++) c += bij(k.i + j + (vooruit >> 1)).k;
  c /= 12;
  k.denk -= dt;
  if (k.denk < 0) {
    k.denk = 1.5 + Math.random() * 2.5;
    k.wens = (Math.random() - 0.5) * 1.1;
  }
  k.lijn = lerp(k.lijn, clamp(-c * 17, -0.62, 0.62) + (Math.abs(c) < 0.02 ? k.wens || 0 : 0), 1 - Math.exp(-dt * 1.8));
  let o = k.lijn * (p.w - 0.6);
  if (!k.ding && !k.kist) {
    let b = null,
      bd = 1e9;
    for (const q of baan.kisten) {
      if (q.weg > 0) continue;
      const d = (q.i - k.i + baan.N) % baan.N;
      if (d > 2 && d < 16) {
        const e = Math.abs(-(q.x - k.x) * -Math.sin(k.h) + (q.z - k.z) * Math.cos(k.h));
        if (e < bd) {
          bd = e;
          b = q;
        }
      }
    }
    if (b) {
      const r = bij(b.i);
      o = clamp(-(b.x - r.x) * r.tz + (b.z - r.z) * r.tx, -p.w + 0.5, p.w - 0.5);
    }
  }
  for (let j = 0; j < 16; j++) {
    const om = bij(k.i + j).om;
    if (om !== undefined) {
      o = om;
      break;
    }
  }
  let tx = p.x - p.tz * o,
    tz = p.z + p.tx * o;
  const co = Math.cos(k.h),
    si = -Math.sin(k.h);
  for (const g of gevaar) {
    const dx = g.x - k.x,
      dz = g.z - k.z,
      f = dx * co + dz * si,
      l = -dx * si + dz * co;
    if (f > 1 && f < 15 && Math.abs(l) < 1.5) {
      const s = l > 0 ? -1 : 1;
      tx += -si * s * 2.6;
      tz += co * s * 2.6;
      break;
    }
  }
  const d = angDiff(k.h, Math.atan2(-(tz - k.z), tx - k.x)),
    x = clamp(-d * 2.7, -1, 1),
    scherp = Math.abs(c) > 0.04 && klas.id !== 'rustig';
  if (!k.wasDrift)
    k.dr =
      scherp &&
      Math.abs(d) > 0.16 &&
      v > klas.top * 0.6 &&
      Math.sign(-c) === Math.sign(x) &&
      !k.buiten &&
      k.kunde > 0.35;
  else
    k.dr = k.drift
      ? Math.sign(-c) === k.drift && Math.abs(c) > 0.016 && !(Math.sign(x) !== k.drift && Math.abs(d) > 0.22)
      : k.lucht && scherp;
  if (k.spring && k.kunde > 0.5 && !k.truc && k.vy < 2) k.dr = !k.wasDrift;
  const voor = mens ? clamp((mens.weg - k.weg) / 260, -0.07, 0.1) : 0;
  k.tempo = klas.ai * (0.945 + 0.055 * k.kunde) + voor;
  const te = Math.abs(d) > 0.8 && v > klas.top * 0.55;
  return { x, gas: te ? 0 : 1, rem: te ? 0.7 : 0, drift: !!k.dr };
}

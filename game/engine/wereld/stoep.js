// Wat zaken buiten zetten: kisten fruit, emmers bloemen, rekken, potten, terrassen met parasols en stoepborden.
import * as T from 'three';
import { G, hash2, rng } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { Spul, DOEK, STAAL, VERF, GLAD } from '../bouw/waren.js';
import { uitstal, stoepBord, waarM } from './markt.js';
import { kleed } from './binnen.js';
const PI = Math.PI,
  HT = [
    [0.46, 0.32, 0.18],
    [0.34, 0.22, 0.12],
    [0.55, 0.42, 0.27],
    [0.24, 0.15, 0.09],
  ],
  STOF = [
    [0.52, 0.03, 0.03],
    [0.62, 0.56, 0.46],
    [0.03, 0.16, 0.1],
    [0.03, 0.08, 0.24],
    [0.7, 0.3, 0.03],
    [0.1, 0.1, 0.11],
  ];
/** alles staat hier met de voorkant naar +x; z loopt langs de gevel */
const bord = (s, x, z, i, h) => {
  const r = stoepBord(i);
  s.op(x, 0, z, h, 0, 0, () => {
    for (const q of [0, PI])
      s.op(0, 0, 0, q, 0, 0, () =>
        s.op(0.155, 0.5, 0, 0, 0, 0.24, () => {
          s.plank(0, 0, 0, 0.98, 0.018, 0.6, 0, [0.3, 0.2, 0.12], { rz: PI / 2 });
          for (const e of [-0.285, 0.285])
            s.plank(0.012, 0, e, 1.0, 0.026, 0.045, 0, [0.5, 0.36, 0.22], { rz: PI / 2 });
          for (const e of [-0.47, 0.32])
            s.plank(0.012, e, 0, 0.6, 0.026, 0.045, PI / 2, [0.5, 0.36, 0.22], { rx: PI / 2 });
          s.druk(0.0125, -0.07, 0, 0.52, 0.72, r, { ru: 0.7 });
        })
      );
  });
};
const stoel = (s, x, z, a, k) =>
  s.op(x, 0, z, a, 0, 0, () => {
    for (let i = 0; i < 5; i++) s.plank(-0.165 + i * 0.083, 0.452, 0, 0.42, 0.015, 0.068, PI / 2, k);
    for (let i = 0; i < 3; i++)
      s.plank(-0.232 - i * 0.017, 0.62 + i * 0.1, 0, 0.42, 0.013, 0.072, PI / 2, k, { rx: PI / 2 - 0.17 });
    const b = new GB().col([0.035, 0.036, 0.04]).mat(0.42, 0.5);
    for (const q of [-0.195, 0.195]) {
      b.bar(0.21, 0, q, -0.18, 0.44, q, 0.01, 6)
        .bar(-0.25, 0, q, 0.19, 0.44, q, 0.01, 6)
        .bar(-0.18, 0.44, q, -0.275, 0.88, q, 0.01, 6)
        .bar(-0.2, 0.438, q, 0.19, 0.438, q, 0.009, 6);
    }
    b.bar(0.13, 0.1, -0.195, 0.13, 0.1, 0.195, 0.008, 6).bar(-0.16, 0.1, -0.195, -0.16, 0.1, 0.195, 0.008, 6);
    s.gb(b, STAAL);
  });
const tafel = (s, x, z, k, K, i) =>
  s.op(x, 0, z, 0, 0, 0, () => {
    for (let q = 0; q < 6; q++) s.plank(-0.295 + q * 0.118, 0.742, 0, 0.7, 0.022, 0.112, PI / 2, k);
    const b = new GB().col([0.035, 0.036, 0.04]).mat(0.42, 0.5);
    for (const q of [-0.3, 0.3]) {
      b.bar(-0.3, 0, q, 0.28, 0.725, q, 0.012, 6)
        .bar(0.3, 0, q, -0.28, 0.725, q, 0.012, 6)
        .bar(-0.33, 0.722, q, 0.33, 0.722, q, 0.01, 6);
    }
    b.bar(0.0, 0.36, -0.3, 0, 0.36, 0.3, 0.01, 6);
    s.gb(b, STAAL);
    const Y = 0.755;
    s.zet('pot_glad', 0, Y, 0.02, 0, { s: 0.62 });
    s.zet('plant', 0, Y + 0.075, 0.02, i, { s: 0.42, sy: 1.6, ao: 0.5 });
    if (hash2(i, 3) < 0.75) {
      s.zet('mok_wit', 0.16, Y, 0.2, K.j(6), { s: 0.85 });
      s.zet('mok_wit', -0.14, Y, -0.21, K.j(6), { s: 0.85 });
    }
  });
const parasol = (s, x, z, k) => {
  const R = 1.42,
    Y = 2.52;
  s.dek = 0;
  s.vlak(
    48,
    5,
    (u, v) => {
      const a = u * 2 * PI,
        r = R * v * (1 - 0.045 * Math.abs(Math.sin(a * 4)) * v);
      return [x + Math.cos(a) * r, Y - 0.46 * v ** 1.25 - 0.03 * Math.abs(Math.sin(a * 4)) * v, z - Math.sin(a) * r];
    },
    { so: DOEK, k, uv: (u, v) => [u * 9, v * 1.5], w: (u, v) => 0.1 * v, ru: 0.8 }
  );
  s.vlak(
    64,
    1,
    (u, v) => {
      const a = u * 2 * PI,
        r = R * (1 - 0.045 * Math.abs(Math.sin(a * 4)));
      return [x + Math.cos(a) * r, Y - 0.46 - 0.03 * Math.abs(Math.sin(a * 4)) - v * 0.17, z - Math.sin(a) * r];
    },
    { so: DOEK, k: k.map(c => c * 0.92), uv: (u, v) => [u * 9, v * 0.17], w: (u, v) => v * 0.5, ru: 0.8 }
  );
  const b = new GB().col([0.62, 0.6, 0.56]).mat(0.35, 0.4).at(x, 1.28, z).cyl(0.021, 0.021, 2.52, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    b.bar(x, Y - 0.03, z, x + Math.cos(a) * R * 0.98, Y - 0.49, z - Math.sin(a) * R * 0.98, 0.008, 4);
  }
  b.col([0.3, 0.3, 0.29]).mat(0.85).at(x, 0.035, z).box(0.52, 0.07, 0.52);
  s.gb(b, VERF);
};
/** geweven vlak: twee kleuren om en om, zoals rotan */ const weef = (s, nu, nv, f, a, b) => {
  s.ruim((nu + 1) * (nv + 1), nu * nv * 6);
  const n0 = s.n,
    d = 1e-2;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv,
        p = f(u, v),
        q = f(u + d, v),
        r = f(u, v + d),
        X = q.map((c, e) => c - p[e]),
        Y = r.map((c, e) => c - p[e]),
        k = (i + j) % 2 ? a : b;
      s.punt(
        ...p,
        X[1] * Y[2] - X[2] * Y[1],
        X[2] * Y[0] - X[0] * Y[2],
        X[0] * Y[1] - X[1] * Y[0],
        u,
        v,
        ...k,
        0.9,
        VERF,
        0.7,
        0
      );
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const o = n0 + j * (nu + 1) + i;
      for (const e of [o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1]) s.i[s.m++] = e;
    }
};
/** bistrostoel van rotan, rug naar -x */
const rotan = (s, x, z, a, st) =>
  s.op(x, 0, z, a, 0, 0, () => {
    const b = new GB().col([0.44, 0.235, 0.085]).mat(0.42),
      W = [0.74, 0.66, 0.5],
      boog = (R, y0, y1, r, m = 10, q = 1.92) => {
        let o;
        for (let i = 0; i <= m; i++) {
          const f = -q + (2 * q * i) / m,
            p = [-0.02 - R * Math.cos(f), y0 + (y1 - y0) * (0.5 + 0.5 * Math.cos(f * 1.35)), R * Math.sin(f) * 1.02];
          if (o) b.bar(...o, ...p, r, 6);
          o = p;
        }
      };
    boog(0.245, 0.62, 0.87, 0.0135);
    boog(0.232, 0.57, 0.8, 0.01);
    boog(0.225, 0.455, 0.455, 0.012, 12, 3.1416);
    for (const e of [-1, 1]) {
      b.bar(0.2, 0, e * 0.2, 0.175, 0.45, e * 0.18, 0.0135, 6)
        .bar(0.175, 0.45, e * 0.18, 0.07, 0.635, e * 0.228, 0.0125, 6)
        .bar(-0.21, 0, e * 0.17, -0.165, 0.45, e * 0.155, 0.0135, 6)
        .bar(-0.165, 0.45, e * 0.155, -0.215, 0.8, e * 0.11, 0.0125, 6)
        .bar(0.19, 0.2, e * 0.19, -0.19, 0.2, e * 0.163, 0.009, 5)
        .bar(0.185, 0.24, e * 0.187, 0, 0.44, e * 0.2, 0.008, 5)
        .bar(-0.185, 0.24, e * 0.16, 0, 0.44, e * 0.2, 0.008, 5);
    }
    b.bar(0.187, 0.22, -0.19, 0.187, 0.22, 0.19, 0.009, 5).bar(-0.187, 0.22, -0.163, -0.187, 0.22, 0.163, 0.009, 5);
    s.gb(b, VERF);
    const zit = (u, v) => {
        const X = u * 2 - 1,
          Z = 1 - v * 2,
          k = 0.215 / Math.max(1, Math.hypot(X, Z) / 1.02 + 0.12 * Math.abs(X * Z));
        return [X * k * 0.98, 0.468 - 0.012 * (1 - X * X) * (1 - Z * Z), Z * k];
      },
      rug = o => (u, v) => {
        const f = (u * 2 - 1) * 0.92 * (o < 0 ? -1 : 1);
        return [
          -0.02 - (0.228 + o * 0.006 + v * 0.008) * Math.cos(f),
          0.5 + v * 0.27 * (0.72 + 0.28 * Math.cos(f * 1.5)),
          (0.228 + o * 0.006) * Math.sin(f),
        ];
      };
    weef(s, 13, 13, zit, W, st);
    weef(s, 14, 8, rug(1), W, st);
    weef(s, 14, 8, rug(-1), W, st);
  });
/** rond bistrotafeltje op een gietijzeren voet, met bloemen */
const BLOES = [
  [0.9, 0.62, 0.03],
  [0.8, 0.12, 0.34],
  [0.86, 0.84, 0.78],
  [0.42, 0.12, 0.6],
  [0.85, 0.22, 0.04],
];
const bloemen = (s, x, y, z, R, h, n, i) => {
  const b = new GB().mat(0.7);
  for (let q = 0; q < n; q++) {
    const a = hash2(q, i) * 6.283,
      r = R * Math.sqrt(hash2(i + 3, q)),
      Y = y + h * (0.72 + 0.28 * hash2(q + 9, i)) * (1.05 - (0.3 * r) / R);
    b.col(BLOES[(i + ((hash2(q, 5) * 2.4) | 0)) % 5])
      .at(x + Math.cos(a) * r, Y, z + Math.sin(a) * r, 0, a, 0, 1)
      .sph(0.018 + 0.022 * R + 0.012 * hash2(q, 77), 6, 4);
  }
  s.gb(b, VERF);
};
const rond = (s, x, z, i, K) =>
  s.op(x, 0, z, 0, 0, 0, () => {
    const b = new GB();
    b.col(i % 3 ? [0.74, 0.73, 0.71] : [0.3, 0.125, 0.05])
      .mat(i % 3 ? 0.22 : 0.45)
      .at(0, 0.742, 0)
      .cyl(0.345, 0.338, 0.024, 28);
    b.col([0.022, 0.022, 0.024]).mat(0.5, 0.4).at(0, 0.4, 0).cyl(0.019, 0.026, 0.66, 12);
    b.at(0, 0.09, 0).cyl(0.03, 0.055, 0.09, 12);
    b.at(0, 0.722, 0).cyl(0.12, 0.05, 0.02, 14);
    for (let q = 0; q < 4; q++) {
      const a = (q * PI) / 2 + 0.6,
        c = Math.cos(a),
        e = Math.sin(a);
      b.bar(c * 0.03, 0.1, e * 0.03, c * 0.16, 0.055, e * 0.16, 0.014, 6).bar(
        c * 0.16,
        0.055,
        e * 0.16,
        c * 0.25,
        0.012,
        e * 0.25,
        0.013,
        6
      );
    }
    s.gb(b, STAAL);
    s.zet('pot_glad', 0, 0.754, 0, 0, { s: 0.8 });
    s.zet('plant', 0, 0.85, 0, i, { s: 0.5, sy: 1.3, ao: 0.5 });
    bloemen(s, 0, 0.85, 0, 0.09, 0.12, 12, i);
    if (hash2(i, 3) < 0.7) s.zet('mok_wit', 0.19, 0.754, 0.16, K.j(6), { s: 0.85 });
  });
/** ronde plantenbakken in koraal met bloeiende struiken */
const bak = (s, i) => {
  const b = new GB();
  for (const [x, z, r, h, k] of [
    [0, 0, 0.34, 0.62, 0],
    [0.18, 0.62, 0.27, 0.46, 1],
    [-0.05, -0.6, 0.29, 0.5, 2],
  ]) {
    b.col([0.46, 0.085, 0.03])
      .mat(0.5)
      .at(x, h / 2, z)
      .cyl(r, r * 0.97, h, 28);
    b.col([0.05, 0.032, 0.02])
      .mat(0.95)
      .at(x, h - 0.01, z)
      .cyl(r * 0.95, r * 0.95, 0.03, 24);
    for (let q = 0; q < 5; q++) {
      const a = q * 1.257 + i,
        e = r * 0.45;
      s.zet('plant', x + Math.cos(a) * e, h - 0.02, z + Math.sin(a) * e, a, {
        s: 1.9 + r * 1.6,
        sy: 1.5 + (k ? 0 : 1.1),
        ao: 0.35,
      });
    }
    bloemen(s, x, h + 0.02, z, r * 1.05, k ? 0.3 : 0.62, 46, i + k);
  }
  s.gb(b, VERF);
};
/** draaibaar rek vol tassen */
const LEER = [
  [0.1, 0.038, 0.018],
  [0.32, 0.17, 0.08],
  [0.05, 0.11, 0.2],
  [0.46, 0.36, 0.25],
  [0.03, 0.03, 0.034],
  [0.2, 0.3, 0.38],
  [0.36, 0.1, 0.06],
  [0.42, 0.4, 0.36],
];
const tassen = (s, i) => {
  const b = new GB().col([0.6, 0.61, 0.63]).mat(0.3, 0.85);
  b.bar(0, 0.12, 0, 0, 1.72, 0, 0.019, 10);
  for (let q = 0; q < 4; q++) {
    const a = (q * PI) / 2 + 0.4,
      c = Math.cos(a),
      e = Math.sin(a);
    b.bar(0, 0.12, 0, c * 0.4, 0.1, e * 0.4, 0.017, 8);
    b.col([0.02, 0.02, 0.022])
      .at(c * 0.4, 0.045, e * 0.4, 0, a, 0)
      .sph(0.04, 10, 6);
    b.col([0.6, 0.61, 0.63]);
  }
  const l = new GB().mat(0.62);
  for (const [Y, n, R] of [
    [1.52, 9, 0.4],
    [0.92, 8, 0.42],
  ]) {
    for (let q = 0; q < 4; q++) {
      const a = (q * PI) / 2 + 0.1,
        c = Math.cos(a),
        e = Math.sin(a),
        X = -e * 0.07,
        Z = c * 0.07;
      for (const k of [-1, 1]) b.bar(k * X, Y, k * Z, c * R + k * X, Y, e * R + k * Z, 0.01, 6);
      b.bar(c * R + X, Y, e * R + Z, c * R - X, Y, e * R - Z, 0.01, 6);
    }
    for (let q = 0; q < n; q++) {
      const a = (q / n) * 6.283 + hash2(i, q) * 0.3,
        c = Math.cos(a),
        e = Math.sin(a),
        g = 0.85 + 0.4 * hash2(q, i + Y * 9),
        w = 0.27 * g,
        h = 0.22 * g,
        d = 0.1,
        r = R * 0.86,
        y = Y - 0.17 - h / 2 - 0.05 * hash2(q, 4),
        k = LEER[(q * 3 + i + (Y > 1 ? 0 : 5)) % 8];
      l.col(k)
        .at(c * r, y, e * r, 0, -a + PI / 2, (hash2(q, 8) - 0.5) * 0.12)
        .rbox(w, h, d, 0.035, 2);
      l.col(k.map(v => v * 0.7))
        .at(c * (r + d * 0.5), y + h * 0.22, e * (r + d * 0.5), 0, -a + PI / 2, 0)
        .rbox(w * 0.86, h * 0.46, 0.012, 0.005, 1);
      const X = -e * w * 0.3,
        Z = c * w * 0.3;
      for (const o of [-0.03, 0.03])
        for (const f of [-1, 1])
          l.bar(
            c * (r + o) + f * X,
            y + h * 0.46,
            e * (r + o) + f * Z,
            c * r * 0.92 + f * X * 0.15,
            Y + 0.012,
            e * r * 0.92 + f * Z * 0.15,
            0.006,
            5
          );
    }
  }
  s.gb(b, STAAL);
  s.gb(l, DOEK, 0.02);
};
const F = [
  ['appel', 'Elstar', '€ 1,99'],
  ['sinaas', 'Navels', '€ 2,49'],
  ['banaan', 'Krom', '€ 1,29'],
  ['peer', 'Conference', '€ 1,89'],
  ['tomaat', 'Trostomaat', '€ 2,19'],
  ['citroen', 'Zuur', '€ 0,45'],
  ['aardappel', 'Kruimig', '€ 1,99'],
  ['ui', 'Huilen', '€ 0,99'],
  ['komkommer', 'Recht', '€ 0,89'],
  ['perzik', 'Met velletje', '€ 2,99'],
  ['broccoli', 'Moet van mama', '€ 1,49'],
  ['sla', 'Krop', '€ 1,09'],
];
const POT = ['pot_terra', 'pot_zand', 'pot_koraal', 'pot_turk', 'pot_glad', 'pot_geel', 'pot_bruin'],
  TULP = [
    [0.82, 0.03, 0.04],
    [0.95, 0.62, 0.04],
    [0.92, 0.3, 0.48],
    [0.94, 0.92, 0.84],
    [0.34, 0.06, 0.42],
    [0.95, 0.3, 0.03],
  ];
/** zaken met een terras van rotan: tweede kleur van het vlechtwerk */ const ROTAN = {
  burcht: [0.05, 0.05, 0.055],
  hudson: [0.05, 0.12, 0.22],
  lapiazza: [0.05, 0.16, 0.09],
  levelt: [0.18, 0.055, 0.04],
};
/** alles voor de deur van een zaak in een model; plek(d, o) geeft [x, hoogte, z] of niets als daar geen ruimte is. Geeft ook de tafels terug, voor de gasten */
export function stoep(S, plek, h, bgc) {
  const { i, w, kind } = S,
    s = new Spul(6000, G.mobile),
    K = uitstal(s, rng(77 + i * 13)),
    tafels = [],
    nm = S.name.toLowerCase(),
    D0 = S.deur - w / 2,
    op = (d, o, f, a = 0) => {
      const q = plek(d, o);
      if (!q) return null;
      s.op(q[0], q[1], q[2], h + a, 0, 0, f);
      return [q[0], q[1], q[2], h + a];
    },
    zij = D0 > 0 ? -1 : 1,
    vrij = w / 2 + Math.abs(D0) - 0.75,
    mid = zij > 0 ? (D0 + 0.7 + w / 2) / 2 : (D0 - 0.7 - w / 2) / 2;
  if (hash2(i, 90) < 0.62) op(D0 + zij * -1.15, 1.75, () => bord(s, 0, 0, (hash2(i, 91) * 8) | 0, K.j(0.5)));
  if (ROTAN[S.merk]) {
    const st = ROTAN[S.merk],
      m = Math.max(1, Math.round(w / 2.15));
    for (let r = 0; r < 2; r++)
      for (let q = 0; q < m; q++)
        if (hash2(i + r, q + 50) < 0.93) {
          const p = op(
            ((q + 0.5 + (r ? 0.12 : -0.08)) * w) / m - w / 2,
            2.05 + r * 1.95,
            () => {
              rond(s, 0, 0, i * 7 + q + r * 3, K);
              for (const e of [-1, 1]) rotan(s, K.j(0.05), e * 0.7, (e * PI) / 2 + K.j(0.2), st);
              if (hash2(q + r, i) < 0.7) rotan(s, 0.7, K.j(0.05), PI + K.j(0.25), st);
            },
            r ? 0.35 : 0
          );
          if (p) tafels.push(p);
        }
    for (const e of [-1, 1]) op(e * (w / 2 - 0.15), 4.6, () => bak(s, i + e + 1), e * 0.5);
  } else if (S.merk === 'schoenmaker') {
    for (const e of [-1, 1]) if (Math.abs(e * 3.1 - D0) > 1.4) op(e * 3.1, 0.95, () => tassen(s, i + e + 1), i + e);
  } else if (kind === 'cafe' || kind === 'eten') {
    const m = Math.max(1, Math.floor(w / 2.3)),
      k = HT[i % 4],
      st = STOF[i % 6];
    for (let q = 0; q < m; q++)
      if (hash2(i, q + 50) < 0.85) {
        const p = op(((q + 0.5) * w) / m - w / 2, 2.55, () => {
          tafel(s, 0, 0, k, K, i * 7 + q);
          for (const e of [-1, 1]) stoel(s, K.j(0.05), e * 0.7, (e * PI) / 2 + K.j(0.2), k);
        });
        if (p) tafels.push(p);
        if (q % 2 === 0 && hash2(i, 71) < 0.7) op(((q + 1) * w) / m - w / 2 - 0.1, 2.6, () => parasol(s, 0, 0, st));
      }
    if (hash2(i, 72) < 0.5)
      for (const e of [-1, 1])
        op(e * (w / 2 - 0.1), 2.6, () => {
          s.zet('pot_bruin', 0, 0, 0, 0, { s: 3 });
          for (let q = 0; q < 3; q++)
            s.zet('plant', K.j(0.1), 0.36 + q * 0.1, K.j(0.1), q * 2, { s: 1.5 - q * 0.25, sy: 2, ao: 0.4 });
        });
  } else if (/vis|slager|poelier|keur/.test(nm)) {
    /* bord is genoeg */
  } else if (kind === 'super') {
    if (vrij > 1.7)
      op(mid, 0.2, () => {
        for (let r = 0; r < 2; r++)
          for (let q = 0; q < 3; q++) {
            const f = F[(i * 5 + r * 3 + q) % 12];
            K.kist(0.22 + (1 - r) * 0.4, 0.12 + r * 0.34, (q - 1) * 0.53, f[0], {
              kant: -0.24,
              k: [f[1], f[2], r ? 'per kilo' : ''],
            });
          }
        for (const e of [-0.8, 0.8]) {
          s.plank(0.42, 0.055, e, 0.86, 0.03, 0.06, 0, [0.4, 0.28, 0.17]);
          s.plank(0.24, 0.4, e, 0.4, 0.03, 0.06, 0, [0.4, 0.28, 0.17]);
          s.plank(0.06, 0.24, e, 0.46, 0.03, 0.06, 0, [0.4, 0.28, 0.17], { rz: PI / 2 });
        }
      });
  } else if (kind === 'bloemen') {
    for (let r = 0; r < 2; r++)
      for (let q = 0, m = Math.min(6, Math.floor(vrij / 0.34)); q < m; q++)
        op(mid + (q - (m - 1) / 2) * 0.34, 0.42 + r * 0.36, () =>
          K.emmer(
            0,
            0,
            0,
            q % 3 === 1 && r === 0 ? 'zonnebloem' : 'tulp',
            q % 3 === 1 && r === 0 ? null : [TULP[(q + r * 2 + i) % 6]],
            12
          )
        );
    for (let q = 0; q < 3; q++)
      op(-mid * 0.9 + (q - 1) * 0.5, 0.5, () => {
        s.zet(POT[(q + i) % 7], 0, 0, 0, 0, { s: 2.4 });
        s.zet('plant', 0, 0.27, 0, q, { s: 1.7, sy: 2.2, ao: 0.4 });
      });
  } else if (kind === 'bakker')
    op(mid, 0.5, () => {
      s.zet('mand', 0, 0, 0, PI / 2, { s: 1.7 });
      for (let q = 0; q < 7; q++)
        s.zet('stok', K.j(0.12), 0.3, K.j(0.2), K.j(6), { rz: PI / 2 - 0.12 + K.j(0.1), mid: 1, s: 0.95 });
    });
  else if (['kleding', 'sport', 'warenhuis'].includes(kind) && hash2(i, 13) < 0.7)
    op(mid, 1.25, () => {
      const b = new GB().col([0.62, 0.63, 0.65]).mat(0.25, 0.9),
        L = 1.3;
      b.bar(0, 1.46, -L / 2, 0, 1.46, L / 2, 0.014, 10);
      for (const e of [-L / 2, L / 2]) {
        b.bar(0, 0.08, e, 0, 1.46, e, 0.014, 10).bar(-0.26, 0.08, e, 0.26, 0.08, e, 0.014, 8);
        b.col([0.03, 0.03, 0.03]);
        for (const x of [-0.24, 0.24]) b.at(x, 0.035, e, PI / 2).cyl(0.035, 0.035, 0.025, 10);
        b.col([0.62, 0.63, 0.65]);
      }
      const kc = [0, 1, 2].map(q => [
          0.04 + 0.5 * hash2(i, q * 7 + 3),
          0.04 + 0.4 * hash2(i, q * 5 + 1),
          0.05 + 0.45 * hash2(i, q + 90),
        ]),
        kl = new GB().mat(0.95);
      for (let q = 0; q < 17; q++) {
        const lg = 0.62 + hash2(i, (q / 6) | 0) * 0.25,
          Z = -L / 2 + 0.07 + q * 0.072;
        kl.col(kc[(q / 6) | 0])
          .at(0, 1.33 - lg / 2, Z, 0, K.j(0.3), 0)
          .add(kleed(lg));
        b.bar(0, 1.46, Z, 0, 1.36, Z, 0.003, 3);
      }
      s.gb(b, GLAD);
      s.gb(kl, DOEK, 0.02);
    });
  else if (
    ['winkel', 'wonen', 'drogist', 'speelgoed', 'boeken', 'elektro', 'dieren'].includes(kind) &&
    hash2(i, 13) < 0.6
  ) {
    const m = Math.min(5, Math.floor(vrij / 0.42));
    for (let q = 0; q < m; q++)
      op(mid + (q - (m - 1) / 2) * 0.42, 0.42 + (q % 2) * 0.22, () => {
        if ((q + i) % 4 === 3) {
          K.stapel(['mand', 'mand_wit', 'mand_blauw'][q % 3], 0, 0, 0, 2 + ((hash2(i, q) * 2) | 0), PI / 2, {
            s: 1.5,
            dy: 0.8,
          });
          return;
        }
        const sc = 1.7 + hash2(i, q + 4) * 1.1;
        s.zet(POT[(q * 3 + i) % 7], 0, 0, 0, 0, { s: sc });
        s.zet('plant', 0, 0.115 * sc, 0, q * 2, { s: sc * 0.72, sy: 1.6 + hash2(q, i) * 1.2, ao: 0.4 });
      });
  }
  if (!s.n) return { m: null, tafels };
  waarM(G.uni);
  const m = s.mesh(new T.Color(...(kind === 'cafe' || kind === 'eten' ? STOF[i % 6] : [1, 1, 1])));
  return { m, tafels };
}
/** wat alleen van dichtbij te zien hoeft te zijn: [voorwerp, x, z, afstand] */
export const nabij = new Set();
let tel = 0;
/** toont of verbergt om de paar beelden de stoepspullen op afstand van x, z */
export function updateNabij(x, z) {
  if (++tel % 12) return;
  const k = G.w3 > 0.5 ? 1 : Math.max(1, (G.vr || 0) / 60);
  for (const q of nabij) q[0].visible = Math.hypot(q[1] - x, q[2] - z) < q[3] * k;
}

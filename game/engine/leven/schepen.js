// Binnenvaart op brede kanalen (de routes komen uit de kaart, de namen en ligplaatsen uit stad.json): motorschepen van 110 bij 11,4 meter met containers, zand of luiken, en een tanker.
// Ze houden rechts, bewaren afstand en gaan pas aan het eind van het kanaal terug naar het begin als er niemand kijkt.
import { STAD } from '../kern/stad.js';
import * as T from 'three';
import { patch, taak, hash2, eenmalig } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { inSpiegel, inVerte } from '../beeld/spiegel.js';
const PI = Math.PI,
  HP = PI / 2,
  LEN = 110,
  H = LEN / 2,
  W = 5.7,
  FB = 1.3,
  WIT = [0.72, 0.72, 0.69],
  ZWART = [0.016, 0.018, 0.022],
  GRIJS = [0.27, 0.28, 0.29],
  RUIT = [0.012, 0.018, 0.024],
  GEEL = [0.66, 0.42, 0.03],
  STAAL = [0.45, 0.46, 0.47],
  DOOS = 1,
  HUID = 2,
  DEK = 3;
const zacht = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  rng = z => () => {
    z = (z * 16807) % 2147483647;
    return z / 2147483647;
  };
const boord = x => FB + 1.3 * zacht(H - 15, H - 2, x) + 0.6 * zacht(-H + 14, -H + 4, x),
  dek = x => boord(x) - 0.95 * zacht(H - 17, H - 13, x) - 0.75 * zacht(-H + 15, -H + 11, x);
const half = x => {
  const u = (x - (H - 11)) / 11,
    s = (-H + 11 - x) / 11;
  return (
    W * (u > 0 ? Math.pow(Math.max(0, 1 - u ** 2.6), 0.52) : s > 0 ? 1 - 0.24 * s * s - 0.25 * zacht(0.86, 1, s) : 1)
  );
};
const X = [];
for (let i = 0; i <= 10; i++) X.push(-H + (11 * i) / 10);
for (let i = 1; i <= 12; i++) X.push(-H + 11 + ((LEN - 25) * i) / 12);
X.push(H - 12.5, H - 11);
for (let i = 1; i <= 16; i++) X.push(H - 11 + 11 * Math.sin((i / 16) * HP));
const P = (x, f, s, d = 0) => {
  const u = Math.max(0, (x - (H - 11)) / 11),
    y = f < 0 ? f : f * boord(x);
  return [x + Math.max(0, f) * u * u * 0.8, y, s * Math.max(0, half(x) - d) * (1 - 0.05 * (1 - Math.max(0, f)))];
};

/** romp met boeg naar +x: donkere huid, witte kop, berghout, gangboord en verschansing */
function romp(b, kl, kop, dk) {
  for (const s of [-1, 1]) {
    b.part = HUID;
    b.col(kl).mat(0.42, 0.05);
    b.at().grid(
      X.map(x => [-0.9, 0, 0.3, 0.55, 0.8].map(f => P(x, f, s))),
      s < 0
    );
    b.part = 0;
    b.col(kop).mat(0.4);
    b.grid(
      X.map(x => [0.8, 0.9, 1].map(f => P(x, f, s))),
      s < 0
    );
    b.col(GRIJS).mat(0.6);
    b.grid(
      X.map(x => [[...P(x, 1, s, 0.1)], [P(x, 1, s, 0.1)[0], dek(x) - 0.02, P(x, 1, s, 0.1)[2]]]),
      s < 0
    );
    b.col([0.05, 0.05, 0.052]).mat(0.7);
    for (let i = 0; i + 1 < X.length; i++) {
      b.bar(...P(X[i], 0.8, s), ...P(X[i + 1], 0.8, s), 0.085, 5).bar(
        ...P(X[i], 1, s, 0.05),
        ...P(X[i + 1], 1, s, 0.05),
        0.06,
        5
      );
    }
  }
  b.part = HUID;
  b.col(kl)
    .at()
    .grid(
      [-0.9, 0.3, 0.8, 1].map(f => [P(-H, f, -1), P(-H, f, 1)]),
      true
    );
  b.part = DEK;
  b.col(dk)
    .mat(0.8)
    .at()
    .grid(
      X.map(x => {
        const z = Math.max(0, half(x) - 0.06);
        return [
          [x, dek(x), z],
          [x, dek(x), 0],
          [x, dek(x), -z],
        ];
      }),
      false
    );
  b.part = 0;
  // voordek: ankerlieren, bolders, mast met toplicht, ankers in de kluis
  const y = dek(H - 8);
  b.col([0.03, 0.12, 0.07]).mat(0.5);
  for (const s of [-1, 1]) {
    b.at(H - 7.6, y + 0.5, s * 1.7).box(1.5, 0.75, 0.9);
    b.at(H - 7.0, y + 0.75, s * 1.7, HP).cyl(0.42, 0.42, 1.1, 14);
    b.col(ZWART);
    for (const x of [H - 5, H - 11.5])
      for (const e of [0, 0.55]) b.at(x + e, y + 0.35, s * Math.max(0.9, half(x) - 1.0)).cyl(0.14, 0.16, 0.7, 10);
    b.col([0.03, 0.12, 0.07]);
  }
  b.col(WIT)
    .mat(0.4)
    .bar(H - 9.6, y, 0, H - 9.6, y + 5.6, 0, 0.07, 8)
    .bar(H - 9.6, y + 4.4, -0.8, H - 9.6, y + 4.4, 0.8, 0.035, 6);
  b.mat(0.3, 0, 1)
    .at(H - 9.5, y + 5.5, 0)
    .box(0.2, 0.24, 0.2);
  b.col(ZWART).mat(0.6);
  for (const s of [-1, 1]) {
    const q = P(H - 5.2, 0.62, s);
    b.at(q[0], q[1], q[2] + s * 0.05, 0, s * 0.55, 0)
      .box(1.2, 0.22, 0.16)
      .box(0.18, 1.0, 0.16);
  }
}

function luifel(b, x0, x1, zz, y, h = 1) {
  b.col(WIT).mat(0.45);
  const r = [
    [x0, -zz],
    [x1, -zz],
    [x1, zz],
    [x0, zz],
  ];
  r.forEach((p, i) => {
    const q = r[(i + 1) % 4],
      n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.9);
    for (const v of [0.5, 1]) b.bar(p[0], y + h * v, p[1], q[0], y + h * v, q[1], 0.022, 5);
    for (let k = 0; k < n; k++) {
      const u = k / n,
        a = p[0] + (q[0] - p[0]) * u,
        c = p[1] + (q[1] - p[1]) * u;
      b.bar(a, y, c, a, y + h, c, 0.024, 5);
    }
  });
}
function auto(b, x, y, kl) {
  b.col(kl)
    .mat(0.25, 0.3)
    .at(x, y + 0.58, 0)
    .rbox(1.74, 0.58, 4.1, 0.16, 3);
  b.at(x, y + 1.02, -0.15).rbox(1.5, 0.56, 2.3, 0.2, 3);
  b.col(RUIT)
    .mat(0.06)
    .at(x, y + 1.04, -0.15)
    .rbox(1.54, 0.36, 2.05, 0.1, 2);
  b.at(x, y + 1.02, -0.15).rbox(1.3, 0.4, 2.36, 0.1, 2);
  b.col([0.02, 0.02, 0.02]).mat(0.8);
  for (const s of [-1, 1])
    for (const z of [-1.25, 1.3]) b.at(x + s * 0.78, y + 0.32, z, 0, 0, HP).cyl(0.32, 0.32, 0.22, 16);
  b.col([0.8, 0.8, 0.76]).mat(0.2);
  for (const s of [-0.6, 0.6]) b.at(x + s, y + 0.66, 2.03).box(0.32, 0.14, 0.06);
  b.col([0.4, 0.02, 0.02]);
  for (const s of [-0.62, 0.62]) b.at(x + s, y + 0.68, -2.03).box(0.28, 0.14, 0.06);
}

/** achterschip: roef met ramen, stuurhuis, radar, de auto van de schipper op het dak, vlag en bijboot */
function roef(b, R, accent) {
  const y = dek(-H + 14),
    x0 = -H + 5,
    x1 = -H + 20,
    m = (x0 + x1) / 2,
    h = 2.45,
    zz = 4.55;
  b.col(WIT)
    .mat(0.42)
    .at(m, y + h / 2, 0)
    .box(x1 - x0, h, zz * 2);
  b.col(accent)
    .mat(0.45)
    .at(m, y + 0.18, 0)
    .box(x1 - x0 + 0.06, 0.36, zz * 2 + 0.06);
  b.col(GRIJS)
    .mat(0.7)
    .at(m, y + h + 0.05, 0)
    .box(x1 - x0 + 0.5, 0.1, zz * 2 + 0.5);
  b.col(WIT)
    .at(m, y + h - 0.03, 0)
    .box(x1 - x0 + 0.54, 0.1, zz * 2 + 0.54);
  const raam = (x, v, z, br, ho, licht) => {
    const s = Math.sign(z);
    b.col([0.1, 0.1, 0.11])
      .mat(0.5)
      .at(x, v, z)
      .box(br + 0.12, ho + 0.12, 0.05);
    b.col(RUIT)
      .mat(0.05)
      .at(x, v, z + s * 0.02)
      .box(br, ho, 0.04);
    if (licht)
      b.col([0.6, 0.44, 0.26])
        .mat(0.3, 0, 1)
        .at(x, v + ho * 0.06, z + s * 0.035)
        .box(br * 0.9, ho * 0.8, 0.02);
    b.col([0.62, 0.6, 0.55]).mat(0.8);
    for (const e of [-1, 1]) b.at(x + e * br * 0.4, v, z + s * 0.045).box(br * 0.17, ho * 0.94, 0.012);
  };
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      if (k === 3) {
        b.col(accent)
          .mat(0.45)
          .at(x0 + 1.4 + k * 2.4, y + 1.12, s * (zz + 0.02))
          .box(0.85, 2.0, 0.06);
        continue;
      }
      raam(x0 + 1.4 + k * 2.4, y + 1.5, s * (zz + 0.01), 1.15, 0.82, R() < 0.6);
    }
  }
  luifel(b, x0 - 0.1, x1 + 0.1, zz + 0.1, y + h + 0.1);
  // stuurhuis
  const v = y + h + 0.1,
    q = x1 - 3.4;
  b.col(WIT)
    .mat(0.4)
    .at(q, v + 0.55, 0)
    .box(5, 1.1, 5.2);
  b.col(RUIT)
    .mat(0.04)
    .at(q, v + 1.72, 0)
    .box(4.9, 1.25, 5.1);
  b.col(WIT).mat(0.4);
  for (const [a, c] of [
    [-2.45, -2.55],
    [2.45, -2.55],
    [-2.45, 2.55],
    [2.45, 2.55],
    [2.45, -0.85],
    [2.45, 0.85],
    [0, 2.55],
    [0, -2.55],
    [-2.45, 0],
  ])
    b.at(q + a, v + 1.72, c).box(0.12, 1.26, 0.12);
  b.at(q + 0.1, v + 2.45, 0).rbox(5.9, 0.24, 6.1, 0.08);
  b.col([0.55, 0.4, 0.22])
    .mat(0.3, 0, 1)
    .at(q - 1.4, v + 1.9, 0)
    .box(0.06, 0.5, 3.2);
  b.col(WIT).bar(q - 0.8, v + 2.5, 0, q - 0.8, v + 4.6, 0, 0.07, 8);
  b.at(q - 0.8, v + 4.0, 0).box(0.4, 0.3, 0.4);
  b.at(q - 0.8, v + 4.25, 0, 0, 0.5).box(0.16, 0.12, 2.6);
  b.at(q - 1.7, v + 2.8, 1.6).sph(0.26, 14, 10);
  b.col(ZWART).mat(0.5);
  for (const z of [-2, -1.6, 2.2]) b.bar(q - 1.9, v + 2.5, z, q - 1.95, v + 5.2, z, 0.013, 4);
  for (const z of [-1.4, 1.4]) {
    b.at(q + 2.1, v + 2.8, z).cyl(0.13, 0.13, 0.22, 12);
    b.col([0.9, 0.88, 0.8])
      .mat(0.1, 0, 1)
      .at(q + 2.22, v + 2.82, z, 0, 0, HP)
      .cyl(0.11, 0.11, 0.04, 14)
      .col(ZWART)
      .mat(0.5);
  }
  b.mat(0.3, 0, 1)
    .col([0.02, 0.8, 0.22])
    .at(q + 1.4, v + 1.0, 2.78)
    .box(0.3, 0.2, 0.16)
    .col([0.85, 0.02, 0.02])
    .at(q + 1.4, v + 1.0, -2.78)
    .box(0.3, 0.2, 0.16);
  b.col([0.8, 0.78, 0.7])
    .at(-H + 0.9, y + 1.5, 0)
    .box(0.12, 0.18, 0.18);
  b.mat(0.5)
    .col([0.02, 0.08, 0.42])
    .at(q + 1.2, v + 1.7, 3.2)
    .box(0.05, 0.95, 0.95);
  b.col(WIT)
    .at(q + 1.22, v + 1.7, 3.2)
    .box(0.05, 0.16, 0.16);
  // dak achter het stuurhuis: auto, kraantje, bloembakken; op het hek de vlag en de bijboot
  auto(
    b,
    x0 + 4.2,
    v,
    [
      [0.3, 0.02, 0.02],
      [0.02, 0.05, 0.16],
      [0.42, 0.43, 0.44],
      [0.02, 0.02, 0.022],
    ][(R() * 4) | 0]
  );
  b.col(GEEL)
    .mat(0.45)
    .bar(x0 + 7.1, v, -3.6, x0 + 7.1, v + 2.0, -3.6, 0.13, 10)
    .bar(x0 + 7.1, v + 1.95, -3.6, x0 + 2.0, v + 2.6, -3.3, 0.1, 8)
    .bar(x0 + 7.1, v + 1.1, -3.6, x0 + 5.0, v + 2.1, -3.5, 0.05, 6);
  for (const z of [-3.9, 3.9]) {
    b.col([0.22, 0.1, 0.06])
      .mat(0.9)
      .at(x0 + 0.5, v + 0.16, z)
      .box(0.35, 0.3, 1.2);
    b.col([0.05, 0.13, 0.03]);
    for (let k = 0; k < 5; k++) {
      b.at(x0 + 0.5, v + 0.4, z - 0.5 + k * 0.25).sph(0.17, 6, 5);
      if (k % 2)
        b.col([0.55, 0.05, 0.16])
          .at(x0 + 0.4, v + 0.54, z - 0.5 + k * 0.25)
          .sph(0.07, 5, 4)
          .col([0.05, 0.13, 0.03]);
    }
  }
  {
    const fx = -H + 0.4,
      fy = y + 0.6,
      n = 9;
    b.col(WIT)
      .mat(0.4)
      .bar(fx, fy, 0, fx - 0.7, fy + 3.1, 0, 0.03, 6);
    [
      [0.42, 0.02, 0.03],
      [0.72, 0.72, 0.7],
      [0.01, 0.05, 0.26],
    ].forEach((kl, i) => {
      const rij = [0, 1].map(e => {
        const L = [];
        for (let k = 0; k <= n; k++) {
          const u = k / n;
          L.push([
            fx - 0.68 - u * 1.7 + 0.02 * i,
            fy + 3.02 - (i + e) * 0.36 - u * u * 0.35,
            Math.sin(u * 7) * 0.16 * u,
          ]);
        }
        return L;
      });
      b.col(kl).mat(0.8).at().grid(rij, true).grid(rij, false);
    });
  }
  b.col([0.6, 0.16, 0.03])
    .mat(0.5)
    .at(-H + 2.9, y + 0.9, -2.2)
    .rbox(1.5, 0.6, 3.4, 0.25, 3);
  b.col([0.05, 0.05, 0.05])
    .at(-H + 2.9, y + 1.18, -2.2)
    .box(1.1, 0.1, 2.8);
}

const den = (b, kl, h) => {
  const a = -H + 23,
    e = H - 18;
  b.col(kl)
    .mat(0.5, 0.1)
    .at((a + e) / 2, FB + h / 2, 0)
    .box(e - a, h, 9.7);
  b.col(kl.map(v => v * 0.82));
  for (let x = a + 1; x < e; x += 2.35) for (const s of [-1, 1]) b.at(x, FB + h / 2, s * 4.88).box(0.09, h * 0.96, 0.1);
  b.at((a + e) / 2, FB + h, 0).box(e - a + 0.1, 0.12, 9.95);
  return [a, e, FB + h];
};
const LADING = {
  /** containers in twee en drie lagen */ doos(b, R) {
    const [a, e] = den(b, [0.2, 0.21, 0.22], 1.15),
      K = [
        [0.23, 0.035, 0.025],
        [0.018, 0.065, 0.17],
        [0.5, 0.2, 0.03],
        [0.32, 0.33, 0.33],
        [0.03, 0.12, 0.08],
        [0.55, 0.55, 0.52],
        [0.1, 0.03, 0.05],
        [0.02, 0.1, 0.2],
      ];
    let x = a + 0.4;
    while (x + 12.2 < e) {
      const L = 2 + (R() < 0.55),
        kort = R() < 0.22;
      for (let z = 0; z < 4; z++)
        for (let l = 0; l < L - (R() < 0.12); l++)
          for (let k = 0; k < (kort ? 2 : 1); k++) {
            const len = kort ? 6.04 : 12.16,
              cx = x + len / 2 + k * 6.12,
              cy = 1.46 + l * 2.62,
              cz = -3.72 + z * 2.48;
            b.part = DOOS;
            b.col(K[(R() * K.length) | 0])
              .mat(0.55, 0.1)
              .at(cx, cy, cz)
              .box(len, 2.59, 2.42);
            b.part = 0;
            b.mat(0.5, 0.4).col([0.3, 0.3, 0.3]);
            for (const u of [-0.75, -0.3, 0.3, 0.75])
              b.bar(cx - len / 2 - 0.03, cy - 1.15, cz + u, cx - len / 2 - 0.03, cy + 1.15, cz + u, 0.022, 4);
          }
      x += 12.45;
    }
  },
  /** open ruim met zand of grind */ zand(b, R) {
    const [a, e, y] = den(b, [0.24, 0.05, 0.035], 1.9),
      kl = R() < 0.6 ? [0.44, 0.335, 0.2] : [0.27, 0.255, 0.235],
      rij = [],
      fa = R() * 9;
    for (let i = 0; i <= 90; i++) {
      const u = i / 90,
        L = [],
        t = 1.15 + 0.55 * Math.sin(u * 46 + fa) * zacht(0, 0.1, u) * zacht(1, 0.9, u) + 0.25 * Math.sin(u * 113);
      for (let k = 0; k <= 14; k++) {
        const q = -1 + k / 7;
        L.push([
          a + 0.3 + u * (e - a - 0.6),
          y -
            0.5 +
            Math.min(1, 1.15 * zacht(0, 0.035, u) * zacht(1, 0.965, u)) * t * (1 - Math.abs(q) ** 1.7) +
            0.07 * Math.sin(k * 5.1 + i * 1.7),
          q * 4.7,
        ]);
      }
      rij.push(L);
    }
    b.part = DEK;
    b.col(kl).mat(0.96).at().grid(rij, true);
    b.part = 0;
  },
  /** dichte aluminium luiken */ luik(b) {
    const [a, e, y] = den(b, [0.1, 0.12, 0.15], 1.7),
      n = 26,
      w = (e - a) / n;
    b.col([0.5, 0.51, 0.52]).mat(0.38, 0.55);
    for (let i = 0; i < n; i++) {
      const x = a + (i + 0.5) * w,
        o = i % 2 ? 0.16 : 0.04;
      b.at(x, y + 0.1 + o, 0).box(w + 0.12, 0.1, 9.7);
      for (const u of [-0.8, 0, 0.8]) b.at(x + u, y + 0.18 + o, 0).box(0.1, 0.07, 9.7);
    }
    b.col(GEEL).mat(0.45);
    for (const s of [-1, 1]) {
      b.at(a + 9, y + 1.0, s * 5.1).box(0.4, 2.6, 0.35);
    }
    b.at(a + 9, y + 2.3, 0).box(0.45, 0.4, 10.4);
  },
  /** tanker: trunkdek vol leidingen */ tank(b) {
    const a = -H + 22,
      e = H - 17,
      y = FB + 0.95;
    b.part = DEK;
    b.col([0.26, 0.06, 0.045])
      .mat(0.7)
      .at((a + e) / 2, FB + 0.47, 0)
      .box(e - a, 0.95, 9.3);
    b.part = 0;
    [
      [-1.5, STAAL],
      [-0.9, [0.42, 0.4, 0.06]],
      [-0.3, STAAL],
      [0.5, [0.05, 0.16, 0.35]],
      [1.1, STAAL],
    ].forEach(([z, kl]) => {
      b.col(kl)
        .mat(0.35, 0.5)
        .bar(a + 1, y + 0.5, z, e - 1, y + 0.5, z, 0.12, 8);
    });
    b.col(GRIJS).mat(0.6);
    for (let x = a + 2; x < e; x += 4.4) b.at(x, y + 0.22, -0.2).box(0.12, 0.44, 3.2);
    for (let k = 0; k < 10; k++) {
      const x = a + 4 + (k * (e - a - 8)) / 9;
      for (const z of [-3.1, 2.9]) {
        b.col([0.62, 0.62, 0.6])
          .mat(0.5)
          .at(x, y + 0.32, z)
          .cyl(0.55, 0.55, 0.64, 16);
        b.col(ZWART)
          .at(x, y + 0.68, z)
          .cyl(0.6, 0.6, 0.08, 16);
        b.col([0.45, 0.04, 0.03])
          .at(x + 0.9, y + 0.55, z, HP)
          .tor(0.2, 0.035, 5, 14);
      }
    }
    const m = (a + e) / 2;
    for (let k = 0; k < 6; k++) {
      b.col(k % 2 ? STAAL : [0.42, 0.4, 0.06])
        .mat(0.35, 0.5)
        .bar(m - 3 + k * 1.2, y + 0.75, -4.4, m - 3 + k * 1.2, y + 0.75, 4.4, 0.11, 8);
      b.col([0.4, 0.05, 0.04]);
      for (const s of [-1, 1]) b.at(m - 3 + k * 1.2, y + 0.75, s * 4.42, HP).cyl(0.21, 0.21, 0.08, 12);
    }
    b.col(GEEL)
      .mat(0.45)
      .bar(m + 6, y, 0, m + 6, y + 4.4, 0, 0.16, 10)
      .bar(m + 6, y + 4.2, 0, m - 2.4, y + 5.4, 0, 0.11, 8);
    b.col([0.03, 0.03, 0.03]).bar(m - 2.2, y + 5.3, 0, m - 2.2, y + 1.3, 0, 0.05, 6);
    luifel(b, a + 0.3, e - 0.3, 0.55, y + 0.62, 0.95);
    b.col([0.02, 0.1, 0.5])
      .mat(0.5)
      .at(-H + 23, FB + 3.4, 3.4, PI)
      .add(new T.ConeGeometry(0.32, 0.62, 14));
    b.col(WIT).bar(-H + 23, FB, 3.4, -H + 23, FB + 3.9, 3.4, 0.03, 5);
  },
};
const VLOOT = [
  ['doos', ZWART, WIT, [0.09, 0.12, 0.1], [0.02, 0.06, 0.16], 11],
  ['tank', [0.012, 0.03, 0.075], WIT, [0.2, 0.06, 0.045], [0.24, 0.03, 0.025], 29],
  ['zand', [0.045, 0.012, 0.012], [0.62, 0.58, 0.48], [0.12, 0.12, 0.12], [0.03, 0.12, 0.07], 47],
  ['luik', [0.012, 0.045, 0.032], WIT, [0.1, 0.13, 0.12], [0.02, 0.1, 0.06], 83],
  ['doos', [0.02, 0.035, 0.06], [0.62, 0.1, 0.03], [0.11, 0.12, 0.13], [0.5, 0.12, 0.03], 131],
];
function bouw(i) {
  const [soort, kl, kop, dk, acc, z] = VLOOT[i % VLOOT.length],
    b = new GB(),
    R = rng(z * 7919);
  R();
  romp(b, kl, kop, dk);
  roef(b, R, acc);
  LADING[soort](b, R);
  return b.build();
}

let mt;
const schipMat = () =>
  (mt ||= patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'schip',
    envS: '.7',
    vHead: 'attribute vec3 aRM; attribute float aP; varying vec3 vRM,vL,vLN; varying float vP;',
    vBegin: 'vRM=aRM; vP=aP; vL=position; vLN=normal;',
    fHead:
      'varying vec3 vRM,vL,vLN; varying float vP; float golf(float x){ float f=fract(x/.278); return smoothstep(.0,.22,f)*smoothstep(.72,.50,f); }',
    fColor: /* glsl */ `float af=smoothstep(110.,30.,length(vW-cameraPosition)); if(vP>2.5){ diffuseColor.rgb*=.62+.62*fbm(vL.xz*1.3)+.18*vn(vL.xz*9.); } else if(vP>1.5){ float st=vn(vec2(vL.x*2.6,vL.y*.35)),pl=smoothstep(.0,.03,abs(fract(vL.x/6.1)-.5)); diffuseColor.rgb*=(.80+.32*st)*mix(.86,1.,pl); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.065,.028),.55*smoothstep(.70,.86,st)*smoothstep(1.4,.2,vL.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.055,.028),smoothstep(.34,.08,vL.y+.12*vn(vL.xz*2.))); }
 else if(vP>.5){ vec2 q=vec2(abs(vLN.x)>.5?vL.z:vL.x,vL.y); if(abs(vLN.y)<.5)diffuseColor.rgb*=mix(.86,.72+.36*golf(q.x),af); diffuseColor.rgb*=.80+.30*vn(vec2(q.x*1.7,q.y*.5)+floor(vL.y/2.62)*3.)+.1*vn(vL.xz*7.); } else diffuseColor.rgb*=.93+.12*fbm(vL.xz*1.7+vL.y);`,
    fRough:
      'roughnessFactor=mix(vRM.x,vRM.x*.5,uWet); if(vP>1.5&&vP<2.5)roughnessFactor=mix(.12,roughnessFactor,smoothstep(.0,.22,vL.y));',
    fNormal:
      'if(vP>.5&&vP<1.5&&abs(vLN.y)<.5&&af>.01){ float qx=abs(vLN.x)>.5?vL.z:vL.x; float g=(golf(qx+.02)-golf(qx-.02))*.55*af; vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 tw=normalize(vec3(nw.z+1e-5,0.,-nw.x)); normal=normalize((viewMatrix*vec4(normalize(nw-tw*g*sign(abs(vLN.x)>.5?-vLN.x:vLN.z)),0.)).xyz); }',
    fEmis:
      'metalnessFactor=vRM.y; totalEmissiveRadiance+=vColor.rgb*(vRM.z>.5?uNight*5.:0.); totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.5);',
  }));

// namen op de boeg, een vel met acht regels (uit STAD.schepenNamen of algemene binnenvaartnamen)
const NAAM = STAD.schepenNamen?.length
  ? STAD.schepenNamen
  : [
      'DE WATERLELIE',
      'GEERTRUIDA',
      'ZONDER HAAST',
      'NOORDSTER I',
      'DE JONGE SCHIPPER',
      'NOG EVEN DOOR',
      'HOOP OP KOFFIE',
      'STORMVOGEL',
    ];
const THUISHAVEN = (STAD.naam || 'NEDERLAND').toUpperCase();
let naamT;
function naamMesh(i, wit) {
  if (!naamT) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const g = c.getContext('2d');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    NAAM.slice(0, 8).forEach((n, k) => {
      g.font = '700 74px "Helvetica Neue",Arial,sans-serif';
      const w = Math.min(1, 940 / g.measureText(n).width);
      g.save();
      g.translate(512, k * 128 + 50);
      g.scale(w, 1);
      g.fillStyle = '#fff';
      g.fillText(n, 0, 0);
      g.restore();
      g.font = '600 32px "Helvetica Neue",Arial,sans-serif';
      g.fillText(THUISHAVEN, 512, k * 128 + 108);
    });
    naamT = eenmalig(new T.CanvasTexture(c));
    naamT.colorSpace = T.SRGBColorSpace;
    naamT.anisotropy = 8;
  }
  const g = new T.BufferGeometry(),
    p = [],
    n = [],
    u = [],
    ix = [],
    k = i % NAAM.length,
    v0 = 1 - (k + 1) / 8,
    v1 = 1 - k / 8;
  const vlak = (a, b, c, d, nn) => {
    const o = p.length / 3;
    p.push(...a, ...b, ...c, ...d);
    for (let e = 0; e < 4; e++) n.push(...nn);
    u.push(0, v0, 1, v0, 1, v1, 0, v1);
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const x0 = H - 25,
    L = 7.4,
    y0 = 0.16,
    y1 = 1.0,
    z = W * 0.985 + 0.03;
  vlak([x0, y0, z], [x0 + L, y0, z], [x0 + L, y1, z], [x0, y1, z], [0, 0, 1]);
  vlak([x0 + L, y0, -z], [x0, y0, -z], [x0, y1, -z], [x0 + L, y1, -z], [0, 0, -1]);
  vlak([-H - 0.03, 0.3, -2.6], [-H - 0.03, 0.3, 2.6], [-H - 0.03, 0.95, 2.6], [-H - 0.03, 0.95, -2.6], [-1, 0, 0]);
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  const m = new T.Mesh(
    g,
    (naamMat ||= patch(
      new T.MeshStandardMaterial({
        map: naamT,
        transparent: true,
        depthWrite: false,
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      { key: 'schipnaam', snow: '0.' }
    ))
  );
  m.renderOrder = 1;
  return m;
}
let naamMat;

const vloot = [],
  vormen = new Map();
let sc;
const mesh = i => {
  const k = i % VLOOT.length;
  if (!vormen.has(k)) vormen.set(k, bouw(k));
  const g = new T.Group(),
    m = new T.Mesh(vormen.get(k), schipMat());
  m.castShadow = m.receiveShadow = true;
  inVerte(inSpiegel(m));
  g.add(m, naamMesh(i));
  g.visible = false;
  g.name = 'schip';
  sc.add(g);
  return g;
};
/** routes: middellijnen { p: [{x, y, z, s}], L, b }. Brede kanalen krijgen verkeer in twee richtingen; `vast` zijn afgemeerde schepen [x, z, waterstand of null, richting] */
export function buildSchepen(scene, routes, vast = []) {
  sc = scene;
  let n = 0;
  for (const R0 of routes) {
    if (!breed(R0)) continue;
    const R = verleng(R0),
      k = Math.max(2, Math.round(R.L / 1050));
    for (let i = 0; i < k; i++) {
      const d = i % 2 ? -1 : 1,
        u = (i + 0.35 + 0.3 * hash2(i, n)) / k;
      vloot.push({
        i: n++,
        R,
        d,
        s: R.L * u,
        v: 0,
        vm: d > 0 ? 3.5 : 3.1,
        h: null,
        ph: i * 2.3,
        side: Math.min(17, R.b * 0.38),
      });
    }
  }
  vast.forEach(q => {
    if (q[2] === null) {
      let b = 1e9;
      for (const r of routes)
        for (const p of r.p) {
          const d = Math.hypot(p.x - q[0], p.z - q[1]);
          if (d < b) {
            b = d;
            q[2] = p.y;
          }
        }
    }
    vloot.push({ i: n++, vast: q, ph: n });
  });
  taak(
    (function* () {
      for (const b of vloot) {
        yield;
        b.g = mesh(b.i);
        yield;
      }
    })()
  );
}
/** geeft aan of een vaarroute breed en lang genoeg is voor vrachtschepen */
export const breed = R => R.b > 30 && R.L > 1500;
/** route aan beide einden recht doortrekken, zodat een schip niet midden in beeld ophoudt */
function verleng(R) {
  const p = R.p.map(q => ({ ...q })),
    punt = (a, b, l) => {
      const d = Math.hypot(a.x - b.x, a.z - b.z) || 1;
      return { x: a.x + ((a.x - b.x) / d) * l, y: a.y, z: a.z + ((a.z - b.z) / d) * l };
    },
    n = Math.min(8, p.length - 1);
  p.unshift(punt(p[0], p[n], 240));
  p.push(punt(p[p.length - 1], p[p.length - 1 - n], 240));
  let L = 0;
  p.forEach((q, i) => {
    if (i) L += Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z);
    q.s = L;
  });
  return { p, L, b: R.b };
}
const langs = (R, s) => {
  const p = R.p;
  let lo = 0,
    hi = p.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    p[m].s <= s ? (lo = m) : (hi = m);
  }
  const a = p[lo],
    b = p[hi],
    u = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
};
/** laat de schepen varen met afstand tot elkaar, rond punt cx, cz */
export function updateSchepen(dt, cx, cz) {
  for (const b of vloot) {
    b.ph += dt;
    if (b.vast) {
      const [x, z, y, h] = b.vast;
      b.x = x;
      b.z = z;
      b.y = y + Math.sin(b.ph * 0.4) * 0.02;
      b.h = h;
      b.v = 0;
      continue;
    }
    // afstand houden tot de voorganger, uitlopen voor het einde
    let gat = (b.d > 0 ? b.R.L - b.s : b.s) - 62;
    for (const q of vloot)
      if (q !== b && q.R === b.R && q.d === b.d) {
        const a = (q.s - b.s) * b.d;
        if (a > 0) gat = Math.min(gat, a - 175);
      }
    const wil = Math.max(0, Math.min(b.vm, gat * 0.06));
    b.v += Math.max(-0.25 * dt, Math.min(0.12 * dt + (b.h === null ? 9 : 0), wil - b.v));
    b.s += b.v * b.d * dt;
    if (b.v < 0.15 && (b.d > 0 ? b.R.L - b.s : b.s) < 90 && Math.hypot(b.x - cx, b.z - cz) > 1100) {
      const s0 = b.d > 0 ? 60 : b.R.L - 60,
        p = langs(b.R, s0);
      if (
        Math.hypot(p.x - cx, p.z - cz) > 1100 &&
        !vloot.some(q => q !== b && q.R === b.R && q.d === b.d && Math.abs(q.s - s0) < 190)
      ) {
        b.s = s0;
        b.h = null;
        b.v = b.vm;
      }
    }
    const f = langs(b.R, b.s + 38 * b.d),
      r = langs(b.R, b.s - 38 * b.d),
      h = Math.atan2(-(f.z - r.z), f.x - r.x);
    b.h = b.h === null ? h : b.h + Math.atan2(Math.sin(h - b.h), Math.cos(h - b.h)) * Math.min(1, dt * 0.8);
    b.x = (f.x + r.x) / 2 + Math.sin(b.h) * b.side;
    b.z = (f.z + r.z) / 2 + Math.cos(b.h) * b.side;
    b.y = Math.min(f.y, r.y) - 0.05 + Math.sin(b.ph * 0.5) * 0.02;
  }
}
/** kiel(x, y, z, richting, lengte, breedte) legt schuim op het water */
export function drawSchepen(cx, cz, kiel) {
  for (const b of vloot) {
    if (!b.g || b.x === undefined) continue;
    const d = Math.hypot(b.x - cx, b.z - cz);
    b.g.visible = d < 2400;
    if (!b.g.visible) continue;
    b.g.position.set(b.x, b.y, b.z);
    b.g.rotation.set(Math.sin(b.ph * 0.35) * 0.003, b.h, 0);
    if (b.v > 0.5 && d < 1300) {
      const c = Math.cos(b.h),
        s = -Math.sin(b.h),
        k = b.v / 3.3;
      kiel(b.x + c * (H - 1), b.y + 0.06, b.z + s * (H - 1), b.h, 95 * k, 30);
      kiel(b.x - c * (H - 4), b.y + 0.07, b.z - s * (H - 4), b.h, 85 * k, 13);
    }
  }
}
/** voor de proefpagina */ export const proef = { bouw, naamMesh, schipMat };

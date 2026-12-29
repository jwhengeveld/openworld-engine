// Losse delen voor aan een pui: luifel, uithangbord, scherm, vlag, krijtbord, neon, posters.
import { hash2, ground } from '../../kern/core.js';
import { ratio, heeftLogo } from '../../bouw/logo.js';
import { ZWART } from './puien.js';
import { licht } from '../shops.js';

// ---- gevouwen spanten van de Markt en de winkelstraat
/** binnenrand van een veelhoek tegen de klok in; dk(i, j) = hoe ver de lijn van punt i naar j naar binnen schuift */
export const krimp = (P, dk) => {
  const n = P.length,
    E = P.map((A, i) => {
      const B = P[(i + 1) % n],
        x = B[0] - A[0],
        y = B[1] - A[1],
        l = Math.hypot(x, y) || 1;
      return [-y / l, x / l, dk(i, (i + 1) % n)];
    });
  return P.map((A, i) => {
    const p = E[(i + n - 1) % n],
      q = E[i],
      D = p[0] * q[1] - p[1] * q[0];
    let x, y;
    if (Math.abs(D) < 0.05) {
      x = (p[0] * p[2] + q[0] * q[2]) / 2;
      y = (p[1] * p[2] + q[1] * q[2]) / 2;
    } else {
      x = (p[2] * q[1] - q[2] * p[1]) / D;
      y = (p[0] * q[2] - q[0] * p[2]) / D;
    }
    const m = Math.hypot(x, y),
      g = 5 * Math.max(p[2], q[2]);
    if (m > g) {
      x *= g / m;
      y *= g / m;
    }
    return [A[0] + x, A[1] + y];
  });
};
/** plat vlakje met de normaal uit de hoekpunten */
export const vier = (g, A, B, C, D) => {
  let a = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
    b = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
  if (Math.hypot(...b) < 1e-4) b = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    l = Math.hypot(...n) || 1,
    o = g.p.length / 3;
  for (const q of [A, B, C, D]) {
    g.p.push(...q);
    g.n.push(n[0] / l, n[1] / l, n[2] / l);
    g.c.push(...g.cc);
    g.r.push(...g.rm);
    g.a.push(0);
  }
  g.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
};
/** spant uit een net van knopen: K [langs, hoog], V vakken en R omtrek (knopen tegen de klok in), dk(a, b) = halve breedte van een balk. Elke balk heeft een nok met twee schuine kanten en diepe zijkanten, met verstek in de knopen. Geeft de binnenrand van elk vak */
export function spant(g, at, K, V, R, dk, o0, o1, nok, rug = 1) {
  const uit = [];
  for (const [L, buiten] of [...V.map(v => [v, 0]), [[...R].reverse(), 1]]) {
    const P = L.map(k => K[k]),
      J = krimp(P, (i, j) => dk(L[i], L[j])),
      n = L.length;
    if (!buiten) uit.push(J);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (!dk(L[i], L[j])) continue;
      const A = P[i],
        B = P[j],
        I = J[i],
        M = J[j];
      vier(g, at(A[0], A[1], o1 + nok), at(B[0], B[1], o1 + nok), at(M[0], M[1], o1), at(I[0], I[1], o1));
      vier(g, at(I[0], I[1], o1), at(M[0], M[1], o1), at(M[0], M[1], o0), at(I[0], I[1], o0));
      if (rug && Math.max(A[1], B[1]) > 5)
        vier(g, at(I[0], I[1], o0), at(M[0], M[1], o0), at(B[0], B[1], o0), at(A[0], A[1], o0));
    }
  }
  return uit;
}
/** knopen, vakken en omtrek van een spant over een vak met halve breedte E; p = hart van de poot, h1/h2 schouders, ha/xa punt van de ruit, top/xt hoogste punt; soort: laag (onder de brug), vlak (Markt) of rijk (winkelstraat) */
export function spantNet(soort, E, p, h1, h2, ha, xa, top, xt) {
  const K = [
      [-p, 0],
      [p, 0],
      [p + 0.05, 3.0],
      [p - 0.56, h2],
      [xa, ha],
      [-p + 0.56, h1],
      [-p - 0.05, 3.0],
      [-E + 0.11, h1 + 0.55],
      [E - 0.11, h2 + 0.55],
    ],
    W = [0, 1, 2, 3, 4, 5, 6];
  if (soort === 'laag') {
    K.push([-E + 0.3, top], [E - 0.3, top], [xa * 0.6, top]);
    return { K, V: [W, [6, 5, 9, 7], [3, 2, 8, 10], [5, 4, 11, 9], [4, 3, 10, 11]], R: [0, 1, 2, 8, 10, 11, 9, 7, 6] };
  }
  if (soort === 'vlak') {
    const m = (ha + top) / 2;
    K.push(
      [-E + 0.4, top - 0.55],
      [E - 0.4, top - 0.48],
      [-E * 0.37 + xa * 0.5, m + 0.02],
      [E * 0.35 + xa * 0.5, m - 0.04],
      [xt * 0.5, top - 0.3],
      [-E * 0.47, top],
      [E * 0.45, top + 0.06]
    );
    return {
      K,
      V: [
        W,
        [6, 5, 9, 7],
        [3, 2, 8, 10],
        [5, 4, 11, 9],
        [4, 3, 10, 12],
        [9, 11, 13, 14],
        [4, 12, 13, 11],
        [13, 12, 10, 15],
      ],
      R: [0, 1, 2, 8, 10, 15, 13, 14, 9, 7, 6],
    };
  }
  K.push(
    [-E + 0.34, h1 + 1.72],
    [E - 0.34, h2 + 1.66],
    [-E * 0.47 + xa * 0.4, ha + 0.66],
    [E * 0.45 + xa * 0.4, ha + 0.6],
    [-E * 0.41 + xt * 0.3, ha + 1.62],
    [E * 0.4 + xt * 0.3, ha + 1.55],
    [xt * 0.8, ha + 1.98],
    [-E + 0.52, top - 1.35],
    [-E * 0.5 + xt * 0.3, top - 0.5],
    [xt, top],
    [E * 0.48 + xt * 0.3, top - 0.56],
    [E - 0.52, top - 1.42]
  );
  return {
    K,
    V: [
      W,
      [6, 5, 9, 7],
      [3, 2, 8, 10],
      [5, 4, 11, 9],
      [4, 3, 10, 12],
      [9, 11, 13, 17, 16],
      [12, 10, 20, 19, 14],
      [4, 12, 14, 15, 13, 11],
      [13, 15, 18, 17],
      [15, 14, 19, 18],
    ],
    R: [0, 1, 2, 8, 10, 20, 19, 18, 17, 16, 9, 7, 6],
  };
}
/** gereedschap voor een stuk gevel: (x, y, z) = midden onderaan, n = naar buiten; at(langs, hoog, uit) geeft de plek. doos en vlak gaan naar het gewone model, bord, quad en bak naar de vlakken met een stof en eventueel een logo */
export const tuig = (M, x, y, z, nx, nz) => {
  const { pb, BB } = M,
    tx = nz,
    tz = -nx,
    N = [nx, 0, nz],
    as = [[tx, 0, tz], [0, 1, 0], N],
    at = (d, v, o = 0) => [x + tx * d + nx * o, y + v, z + tz * d + nz * o],
    duw = (P, W) => {
      const o = pb.p.length / 3;
      for (const q of P) {
        pb.p.push(q[0], q[1], q[2]);
        pb.n.push(W[0], W[1], W[2]);
        pb.c.push(pb.cc[0], pb.cc[1], pb.cc[2]);
        pb.r.push(pb.rm[0], pb.rm[1], pb.rm[2]);
        pb.a.push(0);
      }
      pb.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    },
    T1 = as[0],
    T0 = T1.map(v => -v);
  const doos = (a, b, v0, v1, o0, o1) => {
    duw([at(a, v0, o1), at(b, v0, o1), at(b, v1, o1), at(a, v1, o1)], N);
    duw([at(b, v0, o1), at(b, v0, o0), at(b, v1, o0), at(b, v1, o1)], T1);
    duw([at(a, v0, o0), at(a, v0, o1), at(a, v1, o1), at(a, v1, o0)], T0);
    duw([at(a, v1, o1), at(b, v1, o1), at(b, v1, o0), at(a, v1, o0)], as[1]);
    duw([at(a, v0, o0), at(b, v0, o0), at(b, v0, o1), at(a, v0, o1)], [0, -1, 0]);
  };
  return {
    M,
    pb,
    BB,
    x,
    y,
    z,
    nx,
    nz,
    tx,
    tz,
    N,
    as,
    at,
    doos,
    vlak: (P, W) =>
      duw(
        P.map(q => at(...q)),
        W
      ),
    quad: (P, W, UV, k, lg) => BB.quad(P, W, UV, k, lg),
    bak: (...q) => BB.bak(at, [tx, tz, nx, nz], ...q),
    bord: (a, b, v0, v1, o, k, lg, uv) =>
      BB.quad(
        [at(a, v0, o), at(b, v0, o), at(b, v1, o), at(a, v1, o)],
        N,
        uv || [
          [a, v0],
          [b, v0],
          [b, v1],
          [a, v1],
        ],
        k,
        lg
      ),
    cl: () => M.cl(x, z),
  };
};
/** past in b x h: [hoogte, breedte] */
export const past = (id, b, h) => {
  const r = ratio(id),
    H = Math.min(h * (r < 1.7 ? 1.14 : 1), b / r);
  return [H, H * r];
};
/** losse tekst (t:...) of logo plat op een vlak */
export const tekst = (g, id, d, v, b, h, o, li = 0.6) => {
  if (!heeftLogo(id)) return 0;
  const r = ratio(id),
    H = Math.min(h, b / r) / 2,
    B = H * r,
    at = g.at;
  g.cl().plat(id, [at(d - B, v - H, o), at(d + B, v - H, o), at(d + B, v + H, o), at(d - B, v + H, o)], g.N, li);
  return H * 2;
};
const NEON = [
  [0.62, 0.035, 0.03],
  [0.05, 0.16, 0.42],
  [0.8, 0.36, 0.02],
  [0.03, 0.24, 0.14],
  [0.36, 0.03, 0.22],
  [0.03, 0.03, 0.035],
];
/** poster met een grote kreet en een kleine */
export const poster = (g, d, v, b, h, o, nr, lijst = 1) => {
  const { pb, doos, bord } = g,
    q = (nr % 6) + 1,
    k = NEON[(nr * 5 + (nr >> 2)) % 6];
  if (lijst) {
    pb.col(ZWART).mat(0.4, 0.4);
    doos(d - b / 2 - 0.035, d + b / 2 + 0.035, v - h / 2 - 0.035, v + h / 2 + 0.035, o - 0.05, o - 0.004);
  }
  bord(d - b / 2, d + b / 2, v - h / 2, v + h / 2, o, [k, 16]);
  tekst(g, 't:p' + q, d, v + h * 0.08, b * 0.86, h * 0.34, o + 0.004, 0.7);
  tekst(g, 't:q' + q, d + b * 0.05, v - h * 0.24, b * 0.74, h * 0.14, o + 0.004, 0.7);
};
/** blaadjes uit een plantenwand: k = groentinten */
export const blaadjes = (g, a, b, v0, v1, o, n, z = 1) => {
  const h = Math.atan2(g.nz, g.nx);
  for (let k = 0; k < n; k++) {
    const r = q => hash2(z * 13 + k, q),
      P = g.at(a + (b - a) * r(1), v0 + (v1 - v0) * r(2), o),
      l = 0.14 + 0.2 * r(3);
    g.pb
      .col([0.018 + 0.045 * r(4), 0.058 + 0.085 * r(5), 0.011 + 0.022 * r(6)])
      .mat(0.55)
      .blad(P, h + (r(7) - 0.5) * 2.4, 0.9 - 1.5 * r(8), l, l * (0.28 + 0.25 * r(9)), 0.5 + r(10) * 0.7, 0.25, 4);
  }
};
/** haaks uithangbord met zwarte kast, aan twee kanten bedrukt */
export const uithang = (g, S, d0, v0, b, h, o0, k, a0 = 0.02, T2 = 0.045) => {
  if (!S.logo) return;
  const { at, quad, doos, pb, tx, tz } = g,
    o1 = o0 + b,
    [H, B] = past(S.logo, b * 0.84, h * 0.82);
  for (const s of [1, -1]) {
    const P = [
      [s > 0 ? o1 : o0, v0],
      [s > 0 ? o0 : o1, v0],
      [s > 0 ? o0 : o1, v0 + h],
      [s > 0 ? o1 : o0, v0 + h],
    ].map(([o, v]) => at(d0 + s * T2, v, o));
    quad(
      P,
      [tx * s, 0, tz * s],
      [
        [-b / 2, -h / 2],
        [b / 2, -h / 2],
        [b / 2, h / 2],
        [-b / 2, h / 2],
      ],
      [k, 6],
      [S.logo, 0, 0, B / 2, H / 2]
    );
  }
  const e = T2 + 0.008;
  pb.col([0.022, 0.023, 0.026]).mat(0.36, 0.3);
  doos(d0 - e, d0 + e, v0 + h, v0 + h + 0.028, o0 - 0.028, o1 + 0.028);
  doos(d0 - e, d0 + e, v0 - 0.028, v0, o0 - 0.028, o1 + 0.028);
  doos(d0 - e, d0 + e, v0, v0 + h, o0 - 0.028, o0);
  doos(d0 - e, d0 + e, v0, v0 + h, o1, o1 + 0.028);
  for (const v of [v0 + h * 0.24, v0 + h * 0.76]) doos(d0 - 0.016, d0 + 0.016, v - 0.016, v + 0.016, a0, o0 - 0.02);
};
/** uitvalscherm: doek dat iets doorhangt, zwarte voorlijst, volant met de naam en knikarmen */
export const scherm = (g, d0, d1, v, uit, k, naam) => {
  const { vlak, doos, at, pb, nx, nz } = g,
    zak = uit * 0.27,
    L = Math.hypot(uit, zak),
    n = [(nx * zak) / L, uit / L, (nz * zak) / L],
    ne = n.map(q => -q),
    m = Math.max(4, Math.round((d1 - d0) / 0.55)),
    o0 = 0.3,
    o1 = o0 + uit,
    hang = u => -0.035 * Math.sin(u * Math.PI) * Math.sin(u * m * Math.PI) ** 2,
    k2 = k.map(c => c * 0.55);
  for (let q = 0; q < m; q++) {
    const a = d0 + ((d1 - d0) * q) / m,
      b = d0 + ((d1 - d0) * (q + 1)) / m,
      P = (d, u) => [d, v - zak * u - 0.05 * Math.sin(u * Math.PI), o0 + uit * u];
    for (let j = 0; j < 3; j++) {
      const u = j / 3,
        w = (j + 1) / 3;
      pb.col(k.map(c => c * (0.94 + 0.08 * hash2(q, 3)))).mat(0.92);
      vlak([P(a, u), P(a, w), P(b, w), P(b, u)], n);
      pb.col(k2);
      vlak(
        [P(b, u), P(b, w), P(a, w), P(a, u)].map(e => [e[0], e[1] - 0.012, e[2]]),
        ne
      );
    }
  }
  const vb = v - zak;
  pb.col(k).mat(0.92);
  vlak(
    [
      [d0, vb - 0.29, o1 + 0.085],
      [d1, vb - 0.29, o1 + 0.085],
      [d1, vb - 0.04, o1 + 0.085],
      [d0, vb - 0.04, o1 + 0.085],
    ],
    g.N
  );
  pb.col(k2);
  vlak(
    [
      [d1, vb - 0.29, o1 + 0.078],
      [d0, vb - 0.29, o1 + 0.078],
      [d0, vb - 0.04, o1 + 0.078],
      [d1, vb - 0.04, o1 + 0.078],
    ],
    [-nx, 0, -nz]
  );
  pb.col([0.028, 0.029, 0.032]).mat(0.35, 0.5);
  doos(d0 - 0.04, d1 + 0.04, vb - 0.05, vb + 0.055, o1 - 0.02, o1 + 0.095);
  doos(d0, d1, v - 0.05, v + 0.09, o0 - 0.14, o0 + 0.02);
  for (const e of [d0 + 0.35, d1 - 0.35]) {
    const A = at(e, v - 0.12, o0),
      B = at(e + (e < (d0 + d1) / 2 ? 0.5 : -0.5), v - 0.16 - zak * 0.45, o0 + uit * 0.5),
      C = at(e, vb - 0.02, o1);
    pb.bar(...A, ...B, 0.02, 6).bar(...B, ...C, 0.017, 6);
  }
  if (naam) tekst(g, naam, (d0 + d1) / 2, vb - 0.168, (d1 - d0) * 0.55, 0.135, o1 + 0.091, 0.5);
};
/** kaartenwand en kaartenmolen */
export const kaartwand = (g, a, b, v0, v1, o, kop, kk) => {
  const { pb, doos, bord } = g;
  pb.col([0.05, 0.05, 0.055]).mat(0.4, 0.4);
  doos(a, b, 0.0, 0.12, o - 0.3, o);
  doos(a, b, v1, v1 + 0.2, o - 0.1, o + 0.02);
  for (const e of [a, b - 0.03]) doos(e, e + 0.03, 0.1, v1, o - 0.1, o + 0.015);
  bord(a + 0.03, b - 0.03, v0, v1, o, [[1, 1, 1], 17], null, [
    [a + g.x, v0],
    [b + g.x, v0],
    [b + g.x, v1],
    [a + g.x, v1],
  ]);
  pb.col([0.45, 0.46, 0.47]).mat(0.3, 0.8);
  for (let v = v0 + 0.185; v < v1; v += 0.185) doos(a + 0.03, b - 0.03, v - 0.012, v - 0.004, o, o + 0.035);
  bord(a + 0.01, b - 0.01, v1 + 0.015, v1 + 0.185, o + 0.022, [kk, 6]);
  tekst(g, kop, (a + b) / 2, v1 + 0.1, (b - a) * 0.8, 0.105, o + 0.026, 0.8);
};
/** zet een draaibaar kaartenrek met opschrift kop voor de pui */
export const kaartmolen = (g, d, o, dr, kop, kk) => {
  const P = g.at(d, 0, o),
    c = Math.cos(dr),
    s = Math.sin(dr),
    { pb } = g;
  pb.col([0.05, 0.05, 0.055])
    .mat(0.4, 0.4)
    .at(P[0], P[1] + 0.03, P[2])
    .cyl(0.27, 0.29, 0.06, 20);
  pb.at(P[0], P[1] + 0.95, P[2]).cyl(0.03, 0.03, 1.8, 8);
  for (let k = 0; k < 4; k++) {
    const [X, Z] = [
        [c, s],
        [-s, c],
        [-c, -s],
        [s, -c],
      ][k],
      q = tuig(g.M, P[0], P[1], P[2], X, Z);
    q.bord(-0.205, 0.205, 0.22, 1.7, 0.21, [[1, 1, 1], 17], null, [
      [k * 0.5 + P[0], 0.185],
      [k * 0.5 + P[0] + 0.405, 0.185],
      [k * 0.5 + P[0] + 0.405, 1.665],
      [k * 0.5 + P[0], 1.665],
    ]);
    pb.col([0.45, 0.46, 0.47]).mat(0.3, 0.8);
    for (let v = 0.22; v < 1.71; v += 0.185) q.doos(-0.215, 0.215, v - 0.012, v - 0.004, 0.2, 0.245);
    for (const e of [-0.215, 0.205]) q.doos(e, e + 0.01, 0.2, 1.72, 0.19, 0.235);
    q.bord(-0.205, 0.205, 1.73, 1.88, 0.215, [kk, 6]);
    tekst(q, kop, 0, 1.805, 0.36, 0.09, 0.22, 0.8);
  }
};
/** Markt en winkelstraat: mahonie winkelpui met een hoge vijfhoekige ruit erboven, wit betonnen spant ervoor, strekmetaal tussen de poten en houten planken of open lucht achter de kroon */
export const DOEK = {
    burcht: [0.7, 0.37, 0.07],
    barista: [0.085, 0.21, 0.06],
    bagels: [0.55, 0.11, 0.025],
    woktogo: [0.45, 0.035, 0.025],
    feelings: [0.05, 0.27, 0.29],
    lapiazza: [0.03, 0.11, 0.055],
    levelt: [0.1, 0.035, 0.02],
    hudson: [0.035, 0.045, 0.06],
    bakkerbart: [0.6, 0.2, 0.03],
  },
  BETON = [0.64, 0.625, 0.595];
/** stoepbord met een poster, aan twee kanten */
export const abord = (g, d, o, nr) => {
  const P = g.at(d, 0, o),
    y = ground(P[0], P[2], P[1] + 1).h;
  if (Math.abs(y - P[1]) > 0.4) return;
  for (const s of [1, -1]) {
    const q = tuig(g.M, P[0], y, P[2], g.tx * s, g.tz * s),
      sch = (e, v) => q.at(e, v, 0.27 - 0.19 * v),
      k = NEON[(nr * 5 + (nr >> 2)) % 6],
      b = 0.34,
      no = [q.nx * 0.98, 0.19, q.nz * 0.98];
    q.quad(
      [sch(-b, 0.12), sch(b, 0.12), sch(b, 1.12), sch(-b, 1.12)],
      no,
      [
        [-b, 0],
        [b, 0],
        [b, 1],
        [-b, 1],
      ],
      [k, 16]
    );
    const t = (id, v, h) => {
      if (!heeftLogo(id)) return;
      const r = ratio(id),
        H = Math.min(h, 0.56 / r) / 2,
        B = H * r,
        u = (e, f) => {
          const w = sch(e, f);
          return [w[0] + q.nx * 0.006, w[1], w[2] + q.nz * 0.006];
        };
      g.cl().plat(id, [u(-B, v - H), u(B, v - H), u(B, v + H), u(-B, v + H)], no, 0.5);
    };
    t('t:p' + ((nr % 6) + 1), 0.7, 0.3);
    t('t:q' + ((nr % 6) + 1), 0.4, 0.12);
    g.pb.col([0.7, 0.71, 0.72]).mat(0.3, 0.85);
    for (const [A, B] of [
      [sch(-b, 0.02), sch(-b, 1.15)],
      [sch(b, 0.02), sch(b, 1.15)],
      [sch(-b, 0.1), sch(b, 0.1)],
      [sch(-b, 1.14), sch(b, 1.14)],
    ])
      g.pb.bar(...A, ...B, 0.014, 6);
  }
};
/** hoge wapperende reclamevlag met het logo overdwars */
export const vlag = (g, S, d, o) => {
  const P = g.at(d, 0, o),
    y = ground(P[0], P[2], P[1] + 1).h;
  if (!S.logo || Math.abs(y - P[1]) > 0.4) return;
  const q = tuig(g.M, P[0], y, P[2], g.tx, g.tz),
    { pb } = g,
    k = g.bgk[1] || licht(g.bgk[0]) > 0.8 ? S.accent : g.bgk[0],
    X = v => 0.02 + 0.1 * Math.max(0, v - 2.0) ** 2,
    B = v =>
      0.55 *
      Math.sin((Math.min(1, (3.0 - v) / 1.1) * Math.PI) / 2) ** 0.8 *
      (v < 0.75 ? 0.55 + (0.45 * (v - 0.5)) / 0.25 : 1),
    W = (e, v, s) => q.at(X(v) + e, v, s * 0.004 + 0.05 * Math.sin(v * 2.4 + e * 3 + S.i)),
    n = 14,
    [H, L] = past(S.logo, 1.75, 0.36);
  pb.col([0.05, 0.05, 0.055]).mat(0.5, 0.4);
  q.doos(-0.32, 0.32, 0, 0.05, -0.05, 0.05);
  q.doos(-0.05, 0.05, 0, 0.05, -0.32, 0.32);
  for (let v = 0; v < 2.95; v += 0.25)
    pb.bar(...q.at(X(v), v, 0), ...q.at(X(Math.min(3, v + 0.25)), Math.min(3, v + 0.25), 0), 0.011, 6);
  for (const s of [1, -1])
    for (let j = 0; j < n; j++) {
      const v0 = 0.5 + (2.48 * j) / n,
        v1 = 0.5 + (2.48 * (j + 1)) / n,
        R = [
          [X(v0), v0, 0],
          [X(v0) + B(v0), v0, B(v0)],
          [X(v1) + B(v1), v1, B(v1)],
          [X(v1), v1, 0],
        ],
        I = s > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2];
      q.quad(
        I.map(e => W(R[e][2], R[e][1], s)),
        [q.nx * s, 0, q.nz * s],
        I.map(e => [R[e][1], s > 0 ? -R[e][2] : R[e][2]]),
        [k, 5],
        [S.logo, 1.62, s > 0 ? -0.27 : 0.27, L / 2, H / 2]
      );
    }
};

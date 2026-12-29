// Alles wat gebouwd is wegschrijven als dezelfde bestanden die een stad uit tools/maak_stad.py heeft (zie tools/tegels.py en tools/hemel.py). Zo hoeft de engine niet te weten dat een stad live gemaakt is.
import { PakUit, vlak16, vlak24, vlak8, bmp } from './pakker.js';
import { vulLeeg, glad, rang } from './meetkunde.js';
import { KLEUR } from './grond.js';
const cm = v => Math.max(-32767, Math.min(32767, Math.round(v * 100))),
  hoekje = a =>
    Math.round((((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / Math.PI) * 32767 - 32767),
  WEG = new Set([1, 2, 3, 4, 7, 19]);
const groep = (L, f) => {
  const M = new Map();
  for (const v of L) {
    const [x, y] = f(v),
      k = Math.floor(x / 250) + '_' + Math.floor(y / 250),
      l = M.get(k);
    if (l) l.push(v);
    else M.set(k, [v]);
  }
  return M;
};
/** losse punten per 60 m bij elkaar, dat pakt kleiner in en tekent sneller */ const buurt = L =>
  L.sort((a, b) => Math.floor(a[1] / 60) - Math.floor(b[1] / 60) || Math.floor(a[0] / 60) - Math.floor(b[0] / 60));

/** klaarzetten wat elke tegel nodig heeft */
export function verdeelTegels(K) {
  K.muurT = groep(K.muur, v => [(v[0] + v[2]) / 2, (v[1] + v[3]) / 2]);
  K.hekT = groep(K.hek, v => [(v[0] + v[3]) / 2, (v[1] + v[4]) / 2]);
  K.struikT = groep(K.struik, v => v);
}
/** schrijft tegel ix, iy met grond, panden, muren en meer als spelbestand */
export function tegelBestand(K, T, ix, iy) {
  const p = new PakUit({ ix, iy }),
    ox = (ix + 0.5) * 250,
    oy = (iy + 0.5) * 250,
    k = ix + '_' + iy,
    X0 = ix * 250,
    Y1 = (iy + 1) * 250;
  p.bij('grond', T.G.grond(), T.G.nv, T.G.ix.length);
  const d = K.pandT.get(k)?.bij;
  if (d?.nv) p.bij('pand', d.pand(), d.nv, d.ix.length);
  const m = K.muurT.get(k);
  if (m)
    p.bij(
      'muur',
      vlak16(
        m.flatMap(v => [cm(v[0] - ox), cm(v[1] - oy), cm(v[2] - ox), cm(v[3] - oy), cm(v[4]), cm(v[5])]),
        6
      ),
      m.length
    );
  const h = K.hekT.get(k);
  if (h)
    p.bij(
      'hek',
      vlak16(
        h.flatMap(v => [
          cm(v[0] - ox),
          cm(v[1] - oy),
          cm(v[2]),
          cm(v[3] - ox),
          cm(v[4] - oy),
          cm(v[5]),
          cm(v[6]),
          v[7],
        ]),
        8
      ),
      h.length
    );
  const s = K.struikT.get(k);
  if (s)
    p.bij(
      'struik',
      [
        vlak16(
          s.flatMap(v => [Math.round((v[0] - ox) * 50), Math.round((v[1] - oy) * 50), cm(v[2])]),
          3
        ),
        vlak8(
          s.flatMap(v => [Math.round(v[3] * 80), v[4]]),
          2
        ),
      ],
      s.length
    );
  const c0 = Math.round((X0 - K.V.x) * 2),
    r0 = Math.round((-K.V.z - Y1) * 2),
    stuk = A => {
      const u = new Uint8Array(250000);
      for (let r = 0; r < 500; r++) u.set(A.subarray((r0 + r) * K.W2 + c0, (r0 + r) * K.W2 + c0 + 500), r * 500);
      return u;
    };
  p.bij('klas', stuk(K.kl));
  const t = stuk(K.top);
  if (t.some(v => v)) p.bij('top', t);
  const H = new Int16Array(127 * 127);
  for (let r = 0; r < 127; r++)
    for (let c = 0; c < 127; c++) {
      let z = 0,
        w = 0,
        n = 0;
      for (const a of [0.5, 1.5])
        for (const b of [0.5, 1.5]) {
          const x = X0 + (c - 1) * 2 + a,
            y = Y1 - (r - 1) * 2 - b,
            q = K.op(x, y),
            g = K.hoog(x, y, q);
          z += g / 4;
          if (WEG.has(q)) {
            w += g;
            n++;
          }
        }
      H[r * 127 + c] = cm(n ? w / n : z);
    }
  p.bij('hoogte', vlak16(H));
  if (K.dek) {
    const D = new Int16Array(252 * 252).fill(-32768);
    let er = false;
    for (let r = 0; r < 252; r++)
      for (let c = 0; c < 252; c++) {
        const z = K.dek.bij(X0 + c - 0.5, Y1 - r + 0.5);
        if (z === z && z !== undefined) {
          D[r * 252 + c] = cm(z);
          er = true;
        }
      }
    if (er) p.bij('dek', vlak16(D));
  }
  return p.bytes();
}
const VOOR = new Uint8Array(32);
[
  [1, 9],
  [2, 8],
  [3, 7],
  [4, 7],
  [17, 6],
  [18, 5],
  [19, 9],
].forEach(([k, v]) => (VOOR[k] = v));
/** basis.bin: grove kaart en hoogte van het hele gebied, en de bomen */
export function basis(K, tegels) {
  const { V } = K,
    w = V.w / 2,
    h = V.h / 2,
    A = new Uint8Array(w * h);
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      let b = 0;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const o = (r * 4 + j) * K.W2 + c * 4 + i,
            k = K.top[o] || K.kl[o];
          if (!b || VOOR[k] > VOOR[b]) b = k;
        }
      A[r * w + c] = (r && c && r < h - 1 && c < w - 1) || (K.zee && b === 17) ? b : 10;
    }
  const n = V.w / 10,
    m = V.h / 10,
    H = new Float32Array(n * m),
    rand = [];
  for (let r = 0; r < m; r++)
    for (let c = 0; c < n; c++) {
      let z = 0,
        l = 1e9,
        q = 0;
      for (let j = 1; j < 10; j += 2)
        for (let i = 1; i < 10; i += 2) {
          const x = V.x + c * 10 + i,
            y = -V.z - r * 10 - j,
            k = K.op(x, y),
            g = K.hoog(x, y, k);
          z += g / 25;
          if (g < l) l = g;
          if (k === 17) q++;
        }
      H[r * n + c] = q ? l - 1.6 : z;
      if (!q && (!r || !c || r === m - 1 || c === n - 1)) rand.push(H[r * n + c]);
    }
  const md = rand.length ? rang(rand, 0.5) : 0;
  K.randhoogte = md;
  for (let r = 0; r < m; r++)
    for (let c = 0; c < n; c++)
      if (
        (!r || !c || r === m - 1 || c === n - 1) &&
        !(
          K.zee &&
          A[(r ? (r === m - 1 ? h - 1 : r * 5 + 2) : 0) * w + (c ? (c === n - 1 ? w - 1 : c * 5 + 2) : 0)] === 17
        )
      )
        H[r * n + c] = md; // de buitenste strook loopt door tot de horizon: gras, en aan de kust zee
  const x0 = V.x - 100,
    x1 = V.x + V.w + 100,
    z0 = V.z - 100,
    z1 = V.z + V.h + 100,
    G = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ],
    R = [];
  for (let r = 0; r < V.h / 25; r++)
    for (let c = 0; c < V.w / 25; c++) {
      const x = V.x + 12.5 + c * 25,
        z = V.z + 12.5 + r * 25;
      R.push(Math.round(Math.min(x - x0, x1 - x, z - z0, z1 - z)));
    }
  const B = [],
    L = [];
  for (const [k, l] of [...groep(K.boom, v => v)].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    L.push([...k.split('_').map(Number), B.length, l.length]);
    B.push(...l);
  }
  return new PakUit({ venster: [V.x, V.z, V.w, V.h], tegel: 250, tegels, grens: G, speel: G, bomen: L })
    .bij('kaart', A, w)
    .bij('hoogte', vlak16(H.map(v => Math.round(v * 100))), n)
    .bij('rand', vlak16(R), V.w / 25)
    .bij(
      'boom',
      [
        vlak16(
          B.flatMap(b => [Math.round(b[0] * 8), Math.round(b[1] * 8), cm(b[2])]),
          3
        ),
        vlak8(
          B.flatMap(b => [
            Math.min(255, Math.round(b[3] * 8)),
            Math.min(255, Math.max(1, Math.round(b[4] * 30))),
            b[5],
            ...b[6].map(Math.round),
          ]),
          6
        ),
      ],
      B.length
    )
    .bytes();
}
/** schrijft alle watervlakken uit lijst L samen als één bestand */
export function water(L) {
  const p = new PakUit({ b: [] }),
    D = [];
  for (const [ix, iy, w] of L)
    if (w.nv) {
      p.h.b.push([ix, iy, w.nv, w.ix.length]);
      D.push(...w.water());
    }
  return p.bij('water', D).bytes();
}
/** gebouwen voor in de verte, per vijf bij vijf tegels: [[a, b, bytes]] */
export function verte(K) {
  const M = new Map(),
    uit = [];
  for (const [k, g] of K.pandT)
    if (g.ver.nv) {
      const q = Math.floor(g.ix / 5) + '_' + Math.floor(g.iy / 5);
      (M.get(q) || M.set(q, []).get(q)).push([k, g]);
    }
  for (const [q, l] of M) {
    const p = new PakUit({ b: l.map(([, g]) => [g.ix, g.iy]) });
    for (const [k, g] of l) p.bij(k, g.ver.pand(), g.ver.nv, g.ver.ix.length);
    uit.push([...q.split('_').map(Number), p.bytes()]);
  }
  return uit;
}
/** schrijft de plek en richting van geparkeerde auto's als bestand */
export const geparkeerdBestand = K => {
  const a = buurt(K.auto);
  return new PakUit()
    .bij(
      'auto',
      [
        vlak24(
          a.flatMap(v => [Math.round(v[0] * 100), Math.round(v[1] * 100)]),
          2
        ),
        vlak16(
          a.flatMap(v => [cm(v[2]), hoekje(v[3])]),
          2
        ),
      ],
      a.length
    )
    .bytes();
};
/** net.bin en world.json */
export function net(K, L, ver) {
  const E = K.edges,
    p = new PakUit(),
    P = E.flatMap(e => e.p),
    n = P.length / 3;
  p.bij(
    'weg',
    [
      vlak16(
        E.flatMap(e => [e.a, e.b, e.n, e.p.length / 3]),
        4
      ),
      vlak8(
        E.flatMap(e => [e.k, e.o]),
        2
      ),
    ],
    E.length
  );
  const xy = [],
    z = [];
  for (let i = 0; i < n; i++) {
    xy.push(Math.round(P[i * 3] * 100), Math.round(P[i * 3 + 1] * 100));
    z.push(cm(P[i * 3 + 2]));
  }
  p.bij('punt', [vlak24(xy, 2), vlak16(z), vlak8(E.flatMap(e => e.r.map(v => Math.round(v * 50))))], n);
  const nm = [...new Set((K.ding.naam || []).map(v => v[4]))].sort(),
    srt = Object.keys(K.ding).filter(k => K.ding[k].length);
  for (const s of srt) {
    const a = buurt(K.ding[s]),
      b = [
        vlak24(
          a.flatMap(v => [Math.round(v[0] * 100), Math.round(v[1] * 100)]),
          2
        ),
        vlak16(
          a.flatMap(v => [cm(v[2]), hoekje(v[3])]),
          2
        ),
      ];
    if (s === 'naam') b.push(vlak16(a.map(v => nm.indexOf(v[4]))));
    p.bij('i_' + s, b, a.length);
  }
  return [
    p.bytes(),
    {
      names: K.names,
      nodes: K.nodes,
      rails: L.rails,
      lijnen: [],
      haltes: [],
      addr: L.addr,
      vaar: L.vaar,
      ver,
      bordnamen: nm,
      soorten: srt,
    },
  ];
}
/** hemel.webp en hoog.webp (de inhoud is een gewone BMP, de browser kijkt naar de inhoud): hoeveel hemel er te zien is en hoe hoog alles is, per 2 m */
export function hemel(K) {
  const { V } = K,
    w = V.w / 2,
    h = V.h / 2,
    n = w * h,
    G = new Float32Array(n),
    D = new Float32Array(n).fill(-99),
    B = new Float32Array(n),
    huis = new Uint8Array(n);
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      const i = r * w + c,
        x = V.x + c * 2 + 1,
        y = -V.z - r * 2 - 1;
      let z = K.hoog(x, y, K.op(x, y));
      if (K.dek) {
        const d = K.dek.bij(x, y);
        if (d === d && d > z) z = d;
      }
      G[i] = z;
      let p = 0;
      for (const [a, b] of [
        [-0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5],
        [0.5, -0.5],
      ])
        p ||= K.wie(x + a, y + b);
      if (p && K.P[p - 1].hi - z > 1.8) {
        D[i] = K.P[p - 1].hi;
        huis[i] = 1;
      }
    }
  for (const b of K.boom) {
    const R = Math.max(1, b[4]),
      k = Math.ceil(R / 2),
      c0 = ((b[0] - V.x) / 2) | 0,
      r0 = ((-V.z - b[1]) / 2) | 0;
    for (let r = -k; r <= k; r++)
      for (let c = -k; c <= k; c++) {
        const x = c0 + c,
          y = r0 + r,
          i = y * w + x;
        if (x < 0 || y < 0 || x >= w || y >= h || huis[i]) continue;
        const d = (Math.hypot(c, r) * 2) / R;
        if (d < 1.05) B[i] = Math.max(B[i], b[3] * (1 - 0.45 * d * d));
      }
  }
  // langs acht richtingen de steilste hoek zoeken; gebouwen en grond dicht, bomen laten een deel door
  const v0 = new Float32Array(n),
    v1 = new Float32Array(n),
    vb = new Float32Array(n),
    ST = [1, 2, 3, 5, 8, 13, 21];
  for (let a = 0; a < 8; a++) {
    const dx = Math.round(Math.cos((a * Math.PI) / 4)),
      dy = Math.round(Math.sin((a * Math.PI) / 4)),
      l = Math.hypot(dx, dy) * 2,
      T = ST.map(s => [dx * s, dy * s, 1 / (l * s)]);
    for (let r = 0; r < h; r++)
      for (let c = 0; c < w; c++) {
        const i = r * w + c,
          g = G[i];
        let t0 = 0,
          t1 = 0,
          tb = 0;
        for (const [sx, sy, q] of T) {
          const x = c + sx,
            y = r + sy;
          if (x < 0 || y < 0 || x >= w || y >= h) break;
          const j = y * w + x,
            d = Math.max(D[j], G[j]) - g;
          if (d * q > t0) t0 = d * q;
          if ((d - 10) * q > t1) t1 = (d - 10) * q;
          const b = (G[j] + B[j] * 0.92 - g) * q;
          if (B[j] && b > tb) tb = b;
        }
        const f = t => 1 - (t * t) / (1 + t * t);
        v0[i] += f(t0) / 8;
        v1[i] += f(t1) / 8;
        vb[i] += f(Math.max(t0, tb)) / 8;
      }
  }
  for (let i = 0; i < n; i++) {
    const b = Math.max(0, Math.min(1, (B[i] - 2.5) / 4));
    vb[i] = ((v0[i] * 0.45 + vb[i] * 0.55) / Math.max(v0[i], 0.02)) * (1 - b * 0.55);
    if (huis[i]) v0[i] = v1[i] = vb[i] = NaN;
  }
  const zacht = [v0, vb, v1].map(a => glad(vulLeeg(a, w, h), w, h, 1, 1)),
    I = new Uint8Array(n * 3),
    O = new Uint8Array(n * 3),
    md = K.randhoogte,
    b8 = (v, s) => Math.max(0, Math.min(255, Math.round((v + 4) / s)));
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      const i = r * w + c,
        d = Math.min(r, c, h - 1 - r, w - 1 - c),
        f = Math.min(1, d / 24),
        s = f * f * (3 - 2 * f),
        g = d < 4 ? md : G[i];
      for (let k = 0; k < 3; k++)
        I[i * 3 + k] = Math.round(
          255 * (1 - (1 - Math.max(0, Math.min(1, k === 2 ? Math.max(zacht[2][i], zacht[0][i]) : zacht[k][i]))) * s)
        );
      O[i * 3] = b8(d < 4 ? md : Math.max(g, huis[i] ? D[i] : B[i] > 2.2 ? G[i] + B[i] * 0.6 : g), 0.3);
      O[i * 3 + 1] = O[i * 3 + 2] = b8(g, 0.1);
    }
  return [bmp(I, w, h), bmp(O, w, h)];
}
/** geen luchtfoto: de kaart van boven geschilderd, 1 m per punt */
export function verf(K) {
  const w = K.V.w,
    h = K.V.h,
    d = new Uint8ClampedArray(w * h * 4);
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      const x = K.V.x + c + 0.5,
        y = -K.V.z - r - 0.5,
        p = K.wie(x, y),
        k = K.opTop(x, y) || K.op(x, y),
        q = p ? K.P[p - 1].dakkl || [120, 96, 88] : KLEUR[k] || [120, 120, 118],
        o = (r * w + c) * 4;
      d[o] = q[0];
      d[o + 1] = q[1];
      d[o + 2] = q[2];
      d[o + 3] = 255;
    }
  return d;
}

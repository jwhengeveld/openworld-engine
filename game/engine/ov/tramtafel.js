// De stuurtafel van de tram en zijn scherm.
// Tafel, hendel en schermen zijn overgenomen en aangepast uit Ratikka van Emilia (github.com/emiliarepo/ratikka: vehicles/artic/cab.ts, dashboard.ts en vehicles/desk).
// Eigen maten van de tafel: de neus staat op z = 0, vooruit is -z en rechts is +x. De groep wordt een kwartslag gedraaid in de cabine gezet.
import * as T from 'three';
import { G } from '../kern/core.js';
import { V, TAFEL, donker, rubber, staal, zilver, maakBediening } from './cabinebouw.js';
import { t as zeg } from '../taal/index.js';
import { ZIJ, cabPlan } from './cabine.js';
import { WIT, GROEN, GRIJS, AMBER, INKT, tekenvel, meter } from './meters.js';

/** de tafel van de tram */
export function tramTafel() {
  const B = maakBediening(),
    b = B.vast,
    S = B.deel,
    { h, d: diep, a, stap } = TAFEL,
    sn = Math.sin(a),
    cs = Math.cos(a);
  const op = (x, y, d) => [x, h + y * cs + d * sn, diep - y * sn + d * cs],
    blok = (q, kl, x, y, d, w, hh, z, licht = 0) => q.box(kl, ...op(x, y, d), w, hh, z, { licht, rx: -a });
  b.box(0x36434d, 0, 0.882, 0.8, 1.25, 0.613, 0.47);
  b.box(0x222e39, 0, 1.126, 0.717, 1.59, 0.145, 0.63);
  const X = [-1.135, -1.06, -0.93, -0.824, -0.787, -0.768, -0.57, 0, 0.57, 0.768, 0.787, 0.824, 0.93, 1.06, 1.135],
    pr = [
      [0.042, -0.205, 0.34],
      [0.113, -0.095, 0.68],
      [0.133, -0.043, 0.97],
      [0.135, 0.015, 1.29],
      [0.13, 0.028, 1.51],
      [0.118, 0.031, 0.78],
      [0.111, -0.015, 0.42],
      [0.095, -0.015, 1],
      [-0.092, -0.015, 0.79],
      [-0.116, -0.014, 0.36],
      [-0.124, 0.011, 0.44],
      [-0.14, 0.033, 0.88],
      [-0.184, 0.114, 1.03],
      [-0.208, 0.153, 1.27],
      [-0.222, 0.159, 0.91],
      [-0.242, 0.151, 0.57],
      [-0.398, 0.034, 0.31],
    ];
  b.net(0x46525b, X.length, pr.length, (i, j) => {
    const x = X[i],
      u = Math.max(0, Math.abs(x) - 0.77),
      [y, d, t] = pr[j],
      z = Math.min(0.138, u * 0.79);
    return [...op(x, y - z, d + u * 0.88 + z * 0.52), t * (1 - 0.83 * u)];
  });
  for (const s of ZIJ) {
    b.box(0x404c54, s * 1.152, 0.811, 1.12, 0.071, 0.795, 1.08);
    b.box(0x293841, s * 0.92, 1.03, 1.18, 0.53, 0.321, 0.608);
    for (let k = 0; k < 6; k++) {
      const x = s * (0.832 + k * 0.018),
        u = Math.abs(x) - 0.77,
        z = Math.min(0.138, u * 0.79);
      blok(b, rubber, x, -z, 0.88 * u + z * 0.52 - 0.01, 0.009, 0.118, 0.016);
    }
    b.box(0x2d3942, s * 0.947, 0.845, 0.951, 0.39, 0.641, 0.865);
    b.box(0x46535d, s * 1.126, 1.185, 1.131, 0.091, 0.087, 1.03);
  }
  const mat = [
    [-0.143, 0.043],
    [-0.149, 0.056],
    [-0.181, 0.114],
    [-0.189, 0.127],
  ];
  b.net(0x26323a, 4, 4, (i, j) => [...op([-0.365, -0.36, 0.36, 0.365][i], ...mat[j]), i === 0 || i === 3 ? 0.46 : 1]);
  blok(b, 0x20292e, 0, -0.116, 0.007, 1.55, 0.009, 0.012);
  const lijst = [
    [0, -0.014, 0.24],
    [0.003, 0.009, 0.72],
    [0.006, 0.014, 1.66],
    [0.009, 0.014, 0.85],
    [0.019, 0.011, 0.63],
    [0.022, -0.001, 0.17],
  ];
  for (const x of [-stap, 0, stap]) {
    blok(b, rubber, x, 0, -0.012, 0.343, 0.215, 0.016);
    b.net(
      0x434d56,
      16,
      lijst.length,
      (i, j) => {
        const [n, d, t] = lijst[j],
          q = i >> 2,
          g = (q * Math.PI) / 2 + ((i % 4) * Math.PI) / 6,
          r = Math.max(0.002, 0.012 - n * 0.44),
          px = (q === 0 || q === 3 ? 1 : -1) * (0.174 - n - r) + r * Math.cos(g),
          py = (q < 2 ? 1 : -1) * (0.11 - n - r) + r * Math.sin(g);
        return [...op(x + px, py, d), t * (1 + (0.24 * py) / 0.11)];
      },
      true
    );
    for (const s of ZIJ)
      for (const t of ZIJ)
        b.staaf(staal, op(x + s * 0.161, t * 0.097, 0.011), op(x + s * 0.161, t * 0.097, 0.014), 0.0035, 0, 6);
    blok(b, 0x86d7a1, x + 0.131, -0.096, 0.013, 0.009, 0.002, 0.001, 1.4);
  }
  const TOETS = [
      ['power', 0x87938e],
      ['brake', 0x5c6e73],
      ['bel', 0xc98e33],
      ['richting', 0x577380],
      ['deur', 0x459577],
    ],
    ROND = [
      ['deur', 0x288765, 0x5cd5a5],
      ['bel', 0xb27921, 0xffcd6a],
      ['emergency', 0x9e3432, 0xe05a48],
    ];
  for (const s of ZIJ) {
    TOETS.forEach(([n, kl], i) => {
      const x = (s * stap) / 2,
        y = 0.078 - i * 0.039,
        q = S(n);
      blok(b, rubber, x, y, -0.002, 0.041, 0.037, 0.036);
      blok(q, kl, x, y, 0.017, 0.03, 0.025, 0.01, 0.16);
      if (i < 2) {
        blok(q, donker, x, y, 0.023, 0.014, 0.003, 0.002);
        if (!i) blok(q, donker, x, y, 0.023, 0.003, 0.014, 0.002);
      } else if (i === 2) for (const o of [-0.004, 0.004]) blok(q, donker, x + o, y, 0.023, 0.003, 0.012, 0.002);
      else
        for (const u of ZIJ)
          for (const v of ZIJ)
            q.staaf(rubber, op(x + u * 0.003, y, 0.023), op(x + u * 0.009, y + 0.006 * v, 0.023), 0.0014);
    });
    ROND.forEach(([n, k0, k1], i) => {
      const x = s * (0.596 + i * 0.063),
        q = S(n);
      if (i === 2) {
        const r = S('richting');
        blok(b, rubber, x, 0.05, -0.002, 0.052, 0.075, 0.037);
        blok(r, 0x5d6a71, x, 0.066, 0.019, 0.042, 0.032, 0.018);
        blok(r, 0x34414b, x, 0.034, 0.023, 0.042, 0.03, 0.025);
        blok(r, s === 1 ? 0xffba57 : 0x9fe0c8, x, 0.068, 0.029, 0.019, 0.004, 0.002, 1.2);
        blok(r, zilver, x, 0.034, 0.037, 0.012, 0.002, 0.002);
      } else {
        const r = S(i ? 'ruit' : 'licht'),
          h_ = (i - 1) * 0.63 * s,
          w = (l, d) => op(x + l * Math.sin(h_), 0.05 + l * Math.cos(h_), d);
        b.staaf(staal, op(x, 0.05, -0.02), op(x, 0.05, 0.002), 0.026, 0, 16);
        r.staaf(0x1e272d, op(x, 0.05, 0), op(x, 0.05, 0.024), 0.022, 0, 16);
        r.staaf(0x56616a, op(x, 0.05, 0.024), op(x, 0.05, 0.026), 0.019, 0, 16);
        r.staaf(rubber, w(-0.015, 0.028), w(0.015, 0.028), 0.006);
        r.staaf(zilver, w(0.003, 0.034), w(0.017, 0.034), 0.0025);
        for (let j = 0; j < 5; j++) {
          const g = (j - 2) * 0.63;
          blok(b, zilver, x + 0.033 * Math.sin(g), 0.05 + 0.033 * Math.cos(g), -0.014, 0.003, 0.004, 0.003);
        }
      }
      b.staaf(rubber, op(x, -0.038, -0.02), op(x, -0.038, 0.005), 0.027, 0, 16);
      b.staaf(staal, op(x, -0.038, 0.005), op(x, -0.038, 0.008), 0.024, 0, 16);
      q.staaf(k0, op(x, -0.038, 0.008), op(x, -0.038, 0.015), 0.02, 0.2, 16);
      q.staaf(k1, op(x, -0.038, 0.015), op(x, -0.038, 0.019), 0.017, 0.35, 16);
      if (i === 1) blok(q, rubber, x, -0.038, 0.022, 0.016, 0.004, 0.002);
      else
        for (const u of ZIJ)
          for (const v of ZIJ)
            q.staaf(
              rubber,
              op(x + u * (i ? 0.003 : 0.011), -0.038, 0.02),
              op(x + u * 0.007, -0.038 + v * 0.006, 0.02),
              0.0016
            );
    });
  }
  const VEUG = [
      ['power', 0x323d47],
      ['deur', 0x414f55],
      ['bel', 0xad6a24],
      ['brake', 0x384551],
    ],
    EXTRA = [
      ['zand', 0x9a7b3c],
      ['ruit', 0x3b5566],
      ['licht', 0x5a5f48],
      ['deur', 0x414f55],
    ];
  for (const s of ZIJ) {
    b.box(0x394550, s * 0.49, 0.969, 1.17, 0.326, 0.409, 0.591);
    b.box(0x59646c, s * 0.49, 1.17, 1.17, 0.322, 0.036, 0.574);
    b.box(0x1e272e, s * 0.49, 1.187, 1.163, 0.298, 0.012, 0.516);
    b.box(donker, s * 0.292, 1.007, 1.395, 0.065, 0.09, 0.375);
    for (let i = 0; i < 8; i++) b.box(rubber, s * (0.365 + i * 0.032), 1.202, 0.908, 0.014, 0.008, 0.072);
    for (let j = 0; j < (s < 0 ? 1 : 3); j++)
      for (let k = 0; k < 4; k++) {
        const x = s * (0.387 + k * 0.068),
          z = 0.99 + j * 0.075,
          [n, kl] = j === 1 ? EXTRA[k] : VEUG[(j + k) % 4],
          q = S(n);
        b.box(rubber, x, 1.198, z, 0.061, 0.018, 0.062);
        q.box(0x6a7377, x, 1.209, z, 0.052, 0.018, 0.051);
        q.box(kl, x, 1.218, z, 0.047, 0.01, 0.046);
        q.box(!j && k === 1 ? 0x91f7b2 : zilver, x, 1.2235, z - 0.009, 0.021, 0.003, 0.004, { licht: 0.6 });
      }
    b.box(0x252f35, s * 0.49, 1.204, 1.37, 0.29, 0.04, 0.109);
  }
  b.box(0x59646b, -0.477, 1.198, 1.177, 0.122, 0.01, 0.282);
  b.box(rubber, -0.477, 1.204, 1.176, 0.068, 0.008, 0.26);
  for (let i = -4; i <= 4; i++)
    b.box(i ? staal : 0xebb144, -0.403, 1.196, 1.175 + i * 0.029, i ? 0.017 : 0.031, 0.007, 0.004);
  for (let i = 0; i < 4; i++)
    b.staaf(0x222931, [-0.477, 1.206 + i * 0.012, 1.161], [-0.477, 1.219 + i * 0.012, 1.161], 0.05 - i * 0.006);
  {
    // de rijhendel draait om zijn voet, dus alles staat ten opzichte van het draaipunt
    const q = S('hendel'),
      o = [-0.477, 1.235, 1.161],
      p = (x, y, z) => [x - o[0], y - o[1], z - o[2]],
      G_ = [
        [-0.548, 0.003],
        [-0.543, 0.036],
        [-0.53, 0.048],
        [-0.506, 0.051],
        [-0.483, 0.045],
        [-0.41, 0.039],
        [-0.385, 0.045],
        [-0.368, 0.042],
        [-0.358, 0.028],
        [-0.356, 0.002],
      ];
    q.stof(0.3, 0.8)
      .staaf(staal, p(...o), p(-0.447, 1.362, 1.086), 0.022)
      .stof(0.5);
    q.net(
      0x34414b,
      12,
      G_.length,
      (i, j) => {
        const [x, r] = G_[j],
          g = (i * Math.PI) / 6;
        return [...p(x, 1.362 + r * Math.cos(g), 1.086 + r * 1.23 * Math.sin(g)), 1 + 0.45 * Math.cos(g)];
      },
      true
    );
    for (let i = 0; i < 5; i++) {
      const x = -0.48 + i * 0.014;
      q.staaf(0x192631, p(x, 1.362, 1.086), p(x + 0.004, 1.362, 1.086), 0.048 - i * 0.001, 0, 12);
    }
    q.staaf(staal, p(-0.381, 1.362, 1.086), p(-0.376, 1.362, 1.086), 0.046);
    q.staaf(0xcb8125, p(-0.362, 1.362, 1.086), p(-0.352, 1.362, 1.086), 0.023);
  }
  {
    // de vloer onder de tafel: rubbermat met ribbels, een schuine voetenplank met het pedaal en een drempel
    b.stof(0.95);
    b.box(0x1b2126, 0, 0.648, 1.3, 2.16, 0.01, 1.78);
    for (let z = 1.22; z < 2.15; z += 0.075) b.box(0x2b333a, 0, 0.656, z, 0.78, 0.008, 0.028);
    for (const s of ZIJ) b.box(0xc79a2c, s * 0.43, 0.657, 1.66, 0.025, 0.008, 0.98);
    b.stof(0.55, 0.5);
    b.box(0x59646c, 0, 0.72, 1.0, 0.66, 0.025, 0.42, { rx: 0.3 });
    b.stof(0.9);
    b.box(0x11161a, -0.13, 0.752, 1.04, 0.2, 0.022, 0.24, { rx: 0.3 });
    b.box(0x11161a, 0.15, 0.745, 1.04, 0.13, 0.022, 0.2, { rx: 0.3 });
    b.box(0xc79a2c, -0.13, 0.722, 1.17, 0.2, 0.012, 0.016, { rx: 0.3 });
    b.stof(0.62);
  }
  {
    // de cabine van binnen: zijwanden tot onder de ruit met vensterbank, stijlen aan weerskanten van het zijraam, bovenlijst, plafond en de stoel. Zonder dit keek je bij omkijken zo de straat op
    b.stof(0.85);
    for (const s of ZIJ) {
      b.box(0x8f969c, s * 1.235, 0.87, 1.36, 0.05, 0.46, 1.62);
      b.box(0x2b333a, s * 1.205, 1.11, 1.36, 0.12, 0.035, 1.62);
      b.box(0x39424a, s * 1.205, 0.7, 1.36, 0.02, 0.09, 1.62);
      /* de voorste stijl loopt schuin mee met de voorruit, zodat hij aansluit op de neus */
      b.box(0x39424a, s * 1.17, 1.8, 0.56, 0.07, 1.72, 0.3, { rx: 0.332 });
      b.box(0x4a545c, s * 1.24, 1.76, 2.05, 0.045, 1.3, 0.22);
      b.box(0x4a545c, s * 1.21, 2.56, 1.45, 0.07, 0.14, 1.5);
      b.staaf(0xf2b21c, [s * 1.16, 1.3, 2.08], [s * 1.16, 2.05, 2.08], 0.014, 0, 8);
    }
    b.box(0x8b9399, 0, 2.645, 1.6, 2.46, 0.03, 1.14);
    b.box(0xfff6e4, 0, 2.627, 1.7, 0.5, 0.008, 0.6, { licht: 0.5 });
    b.stof(0.92);
    b.box(0x1d232a, 0, 1.17, 1.98, 0.5, 0.1, 0.4);
    b.box(0x1d232a, 0, 1.46, 2.14, 0.48, 0.48, 0.09, { rx: 0.1 });
    for (const s of ZIJ) b.box(0x2b333a, s * 0.3, 1.34, 1.99, 0.07, 0.05, 0.34);
    b.stof(0.5, 0.4);
    b.staaf(0x4a5259, [0, 0.66, 1.98], [0, 1.13, 1.98], 0.07, 0, 12);
    b.box(0x39424a, 0, 0.665, 1.98, 0.42, 0.025, 0.42);
    b.stof(0.62);
  }
  eend(b, -0.62, 1.535, 0.55);
  b.staaf(0xe8e6df, [0.8, 1.36, 0.8], [0.8, 1.45, 0.8], 0.036, 0, 18);
  b.staaf(0x3a2415, [0.8, 1.449, 0.8], [0.8, 1.4505, 0.8], 0.032, 0, 18);
  b.ring(0xe8e6df, 0.842, 1.405, 0.8, 0.024, 0.006);
  B.klaar();
  B.knop.get('hendel').position.set(-0.477, 1.235, 1.161);
  B.scherm = tramScherm();
  B.scherm.mesh.position.set(0, h, diep);
  B.scherm.mesh.rotation.x = -a;
  B.groep.add(B.scherm.mesh);
  B.druk = new V(0, -sn, -cs).multiplyScalar(0.005);
  B.wis = wissers(B.groep);
  return B;
}
/** badeend: rijdt al jaren mee */
export function eend(b, x, y, z, m = 1) {
  const g = 0xffdc2a;
  b.stof(0.35);
  b.bol(g, x, y, z, 0.055 * m).bol(g, x, y + 0.075 * m, z + 0.03 * m, 0.036 * m);
  b.box(0xf98a28, x, y + 0.072 * m, z + 0.07 * m, 0.03 * m, 0.012 * m, 0.03 * m);
  for (const s of ZIJ) b.bol(0x050505, x + s * 0.016 * m, y + 0.088 * m, z + 0.056 * m, 0.006 * m);
  b.stof(0.62);
}
/** twee ruitenwissers die over de schuine voorruit gaan */
function wissers(groep) {
  const g = new T.BufferGeometry(),
    N = 104, // per kant twee armen van 14 punten, een houder van 8 en een blad van 16
    P = new T.BufferAttribute(new Float32Array(N * 3), 3);
  P.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', P);
  const ix = [],
    m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x10161b, side: T.DoubleSide }));
  m.frustumCulled = false;
  groep.add(m);
  let oud,
    t = 0;
  return (dt, aan, sneeuw) => {
    const cy = sneeuw ? 2.55 : 1.65;
    t = aan || (t % cy > 0.05 && t % cy < 1.52) ? t + dt : 0;
    const f = Math.min(1, (t % cy) / 1.52),
      h = 0.245 + ((1.275 * (1 - Math.cos(f * 2 * Math.PI))) / 2) * 1.15;
    if (h === oud) return;
    oud = h;
    const dx = 0.483 * Math.cos(h),
      dy = 0.483 * Math.sin(h);
    let i = 0;
    const punt = (x, y, d) => P.setXYZ(i++, x, y, 0.345 * (y - 0.97) + 0.221 * (x / 1.062) ** 2 + d),
      strook = (x, y, u, v, w, d, n) => {
        const k = w / Math.hypot(u, v);
        for (let j = 0; j <= n; j++) {
          if (j && !g.index) ix.push(i - 2, i - 1, i, i, i - 1, i + 1);
          const a = x + (u * j) / n,
            b = y + (v * j) / n;
          punt(a - v * k, b + u * k, d);
          punt(a + v * k, b - u * k, d);
        }
      };
    for (const s of ZIJ) {
      const x = s * (0.547 + dx),
        y = 1.32 + dy;
      for (const q of [-0.015, 0.015]) strook(s * (0.547 + q), 1.32, s * dx, dy, 0.007, 0.03, 6);
      strook(x, y - 0.028, 0, 0.085, 0.023, 0.022, 3);
      strook(x, y - 0.095, 0, 0.846, 0.011, 0.012, 7);
    }
    if (!g.index) g.setIndex(ix);
    P.needsUpdate = true;
  };
}
function tramScherm() {
  const v = tekenvel(1200, 224),
    { c, vlak, tekst } = v,
    g = new T.BufferGeometry(),
    P = [],
    U = [],
    I = [];
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * TAFEL.stap,
      j = i * 4;
    for (const y of ZIJ)
      for (const s of ZIJ) {
        P.push(x + s * 0.15, y * 0.084, 0);
        U.push((i + (s + 1) / 2) / 3, (y + 1) / 2);
      }
    I.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, v.mat),
    tint = c.createLinearGradient(0, 0, 0, 224);
  tint.addColorStop(0, '#243646');
  tint.addColorStop(1, '#0b1118');
  let oud;
  return {
    mesh,
    teken(s) {
      const kmu = Math.round(Math.abs(s.v) * 3.6),
        kr = Math.round(20 * (s.rem > 0 ? -s.rem : s.trek)),
        gat = Math.ceil(s.deur * 6),
        m = s.afstand === null ? null : Math.round(Math.max(0, s.afstand));
      v.mat.color.setScalar(1 - 0.55 * (G.night || 0));
      const k = [
        s.lijn,
        s.naar,
        kmu,
        kr,
        gat,
        s.deur === 1,
        s.terug,
        s.kant,
        s.klok,
        s.lim,
        s.halte,
        m,
        s.verschil,
        s.slip,
        cabPlan.t,
      ].join('|');
      if (k === oud) return;
      oud = k;
      vlak(0, 0, 1200, 224, tint);
      vlak(0, 0, 400, 62, '#305773');
      vlak(0, 0, 82, 62, '#d7e8f0');
      tekst(s.lijn, 41, 49, 49, INKT, 76, 'center');
      tekst(s.naar, 96, 46, 41, WIT, 290);
      tekst(cabPlan.t || 'VOLGENDE HALTE', 14, 98, 25, GRIJS, 200);
      if (s.verschil) tekst(s.verschil, 386, 98, 25, s.laat ? AMBER : GROEN, 170, 'right');
      tekst(s.halte || '—', 14, 151, 47, WIT, 372);
      vlak(14, 167, 372, 2, '#597281');
      tekst(s.klok, 14, 211, 41, GROEN, 180, 'left', true);
      if (m !== null) tekst(m + ' m', 385, 211, 39, WIT, 190, 'right', true);
      meter(v, 552, 151, kmu, s.lim);
      tekst(s.terug ? 'ACHTERUIT' : 'VOORUIT', 743, 195, 24, s.terug ? AMBER : GROEN, 98, 'center');
      tekst(
        s.slip ? 'SLIPT' : kr < 0 ? 'REMMEN' : kr > 0 ? 'TREKKEN' : 'UITROL',
        745,
        136,
        23,
        kr < 0 || s.slip ? AMBER : GRIJS,
        95,
        'center'
      );
      vlak(697, 146, 94, 10, '#465964');
      vlak(697, 146, (94 * Math.abs(kr)) / 20, 10, kr < 0 ? AMBER : GROEN);
      vlak(800, 0, 400, 48, '#354959');
      tekst(zeg('cabinescherm.deuren'), 815, 35, 30);
      tekst('TRAM  ' + s.nr, 1184, 35, 27, GRIJS, 236, 'right');
      const kl = gat ? AMBER : GROEN;
      for (let i = 0; i < 5; i++) {
        const x = 845 + i * 77;
        vlak(x - 32, 68, 64, 76, '#526372');
        vlak(x - 29, 71, 58, 70, INKT);
        for (const z of ZIJ) {
          const l = x + z * (12 + gat * 1.5) - 10;
          vlak(l, 77, 20, 58, kl);
          vlak(l + 4, 84, 12, 25, INKT);
        }
      }
      tekst(
        gat
          ? `${zeg(s.kant === 1 ? 'cabinescherm.rechts' : 'cabinescherm.links')}  ·  ${zeg(s.deur === 1 ? 'cabinescherm.isOpen' : 'cabinescherm.beweegt')}`
          : zeg('cabinescherm.allesDicht'),
        1000,
        201,
        40,
        kl,
        368,
        'center'
      );
      v.map.needsUpdate = true;
    },
  };
}

// Aangebouwde details (gevel.js) rond de camera, en tuinen, pleinen en stoepen vol spullen.
import * as T from 'three';
import { G, ground, cls, collide, hash2, clamp, TG, elk, taak, weesTaak } from '../kern/core.js';
import { GB, Scatter, propMat, maakPropMat } from '../bouw/geo.js';
import { GAT_LOS, breukWaarden } from '../effect/breukvlak.js';
import { INGERICHT, inGat } from '../kern/stad.js';
import { treeHash } from './nature.js';
import { zetVakken } from '../beeld/afstand.js';
import { season } from '../beeld/sky.js';
import { opTegel, afTegel, celDetail } from './world.js';
import { poles } from './props.js';
const DOEK = [
    [0.72, 0.26, 0.03],
    [0.55, 0.44, 0.24],
    [0.05, 0.22, 0.12],
    [0.05, 0.12, 0.32],
    [0.5, 0.05, 0.04],
    [0.62, 0.58, 0.48],
  ],
  BLOEM = [
    [0.75, 0.05, 0.08],
    [0.85, 0.55, 0.05],
    [0.75, 0.2, 0.55],
    [0.8, 0.78, 0.72],
    [0.4, 0.12, 0.6],
  ];
const live = new Map();
let scene,
  deelMat, // raamdorpels en zonneschermen verdwijnen waar een gat in de gevel zit
  bezig = 0,
  sz = '',
  tel = 0;
const weg = (k, m) => {
  if (m?.isMesh) {
    scene.remove(m);
    m.geometry.dispose();
  }
  live.delete(k);
};
/** vakken van 50 m rond de camera laten opbouwen, verre vakken opruimen */
export function updateDetail(cx, cz) {
  if (!scene) return;
  if (sz !== season.name) {
    sz = season.name;
    for (const [k, m] of live) weg(k, m);
  }
  const R = G.vr
    ? clamp(G.vr * 0.8, 70, 190)
    : G.q.kaal
      ? 55
      : { laag: 75, middel: 125, hoog: 185, ultra: 245 }[G.qn] || 125;
  if (bezig < 2) {
    let best = null,
      bd = R + 20;
    for (const t of TG.values()) {
      if (!t.vakken) continue;
      for (let c = 0; c < 25; c++) {
        if (!((t.vakken >> c) & 1)) continue;
        const d = Math.hypot(t.ix * 250 + (c % 5) * 50 + 25 - cx, -(t.iy * 250 + ((c / 5) | 0) * 50 + 25) - cz);
        if (d < bd && !live.has(t.k * 100 + c)) {
          bd = d;
          best = [t, c];
        }
      }
    }
    if (best) {
      const [t, c] = best,
        k = t.k * 100 + c,
        s = sz;
      live.set(k, 1);
      bezig++;
      celDetail(t, c, s).then(
        v => {
          bezig--;
          if (!TG.has(t.k) || s !== sz || !live.has(k)) {
            live.delete(k);
            return;
          }
          if (!v) return;
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.BufferAttribute(v.p, 3));
          g.setAttribute('normal', new T.BufferAttribute(v.n, 3));
          g.setAttribute('color', new T.BufferAttribute(v.c, 3));
          g.setAttribute('aRM', new T.BufferAttribute(v.r, 3));
          if (v.ix) g.setIndex(new T.BufferAttribute(v.ix, 1));
          if (v.bol) g.boundingSphere = new T.Sphere(new T.Vector3(...v.bol), v.bol[3]);
          else g.computeBoundingSphere();
          const m = new T.Mesh(g, (deelMat ||= G.q?.snel ? propMat() : maakPropMat('deel', breukWaarden(), GAT_LOS)));
          m.castShadow = m.receiveShadow = true;
          m.matrixAutoUpdate = false;
          if (v.L) zetVakken(m, v.L);
          scene.add(m);
          live.set(k, m);
          G.schaduwNu = 1;
        },
        () => {
          bezig--;
          setTimeout(() => {
            if (live.get(k) === 1) live.delete(k);
          }, 5000); /* vak vrijgeven, maar niet meteen weer hetzelfde proberen */
        }
      );
    }
  }
  if (++tel % 40 === 0)
    for (const [k, m] of live) {
      const c = k % 100,
        q = Math.floor(k / 100),
        x = (Math.floor(q / 1000) - 500) * 250 + (c % 5) * 50 + 25,
        z = -(((q % 1000) - 500) * 250 + ((c / 5) | 0) * 50 + 25);
      const d = Math.hypot(x - cx, z - cz);
      if (d > R + 90) weg(k, m);
      else if (m.isMesh) m.castShadow = d < 80;
    }
}
afTegel.push(t => {
  for (let c = 0; c < 25; c++) {
    const k = t.k * 100 + c;
    if (live.has(k)) weg(k, live.get(k));
  }
});
// ================= tuinen en straten vol spullen
/** vaste spullen die ook als los voorwerp bestaan: [soort, tekenrij]. Komt er iemand vlakbij, dan maakt leven/spul/vastspul.js er een los voorwerp van */
export const losbaar = [];
export const works = []; // wegwerkers, bemenst door life.js
/** maakt de modellen en plekken van spullen in tuinen, op pleinen en op stoepen */
export function buildClutter(sc, W) {
  scene = sc;
  const q = { laag: 0.55, middel: 1, hoog: 1, ultra: 1.25 }[G.qn] || 1,
    P = {};
  const def = (n, f, o = {}) => {
    const b = new GB();
    f(b);
    P[n] = { b, o, it: [] };
  };
  const leaf = (b, x, y, z, r, s = 1) => {
    const V = T.Vector3,
      n = 230,
      q = new T.Quaternion(),
      Z = new V(0, 0, 1),
      H = k => hash2(k, s * 31);
    b.mat(0.95)
      .col([0.022, 0.06, 0.014])
      .at(x, y + r * 0.72, z)
      .add(new T.SphereGeometry(r * 0.64, 9, 7));
    b.mat(0.72);
    for (let k = 0; k < n; k++) {
      const v = 1 - ((2 * (k + 0.5)) / n) * 0.82,
        a = k * 2.39996,
        d = Math.sqrt(1 - v * v),
        R = r * (0.66 + 0.36 * H(k)),
        nr = new V(Math.cos(a) * d, v, Math.sin(a) * d),
        p = nr.clone().multiplyScalar(R),
        t = nr
          .clone()
          .add(new V(H(k + 9) - 0.5, H(k + 19) - 0.3, H(k + 29) - 0.5).multiplyScalar(1.1))
          .normalize();
      q.setFromUnitVectors(Z, t);
      const w = r * (0.15 + 0.09 * H(k + 5)),
        L = w * 1.9,
        sh = (0.55 + 0.45 * v) * (0.7 + 0.6 * H(k + 3));
      b.cc = [0.085 * sh, 0.21 * sh, 0.045 * sh];
      b.leafQ(new V(x, y + r * 0.72, z).add(p), q, w, L, nr);
    }
  };
  const fl = (b, r, n, cs, h = 0.3) => {
    b.mat(0.85);
    for (let k = 0; k < n; k++) {
      const a = k * 2.4,
        d = Math.sqrt(k / n) * r,
        x = Math.cos(a) * d,
        z = Math.sin(a) * d,
        y = h * (0.6 + 0.6 * hash2(k, n));
      b.col([0.05, 0.15, 0.03])
        .at(x, y / 2, z, 0.1, k, 0.1)
        .add(new T.ConeGeometry(0.016, y, 4));
      for (const q of [0, 2.2])
        b.at(x + Math.cos(q + k) * 0.05, y * 0.35, z + Math.sin(q + k) * 0.05, 0.5, q + k, 0.5).add(
          new T.ConeGeometry(0.022, y * 0.55, 3)
        );
      b.col(cs[k % cs.length]).at(x, y, z, 0.35 * Math.sin(k), k, 0.35 * Math.cos(k * 2));
      for (let j = 0; j < 5; j++) {
        const e = j * 1.2566;
        b.add(new T.SphereGeometry(1, 5, 3).scale(0.034, 0.008, 0.022).translate(0.034, 0, 0).rotateY(e));
      }
      b.col([0.75, 0.5, 0.05]).add(new T.SphereGeometry(0.014, 5, 4));
    }
  };
  def('perk', b => {
    b.col([0.05, 0.032, 0.02]).mat(0.95).at(0, 0.03, 0).cyl(0.95, 1.02, 0.08, 12);
    fl(
      b,
      0.85,
      46,
      [
        [0.75, 0.05, 0.1],
        [0.85, 0.6, 0.05],
        [0.75, 0.2, 0.55],
        [0.8, 0.78, 0.72],
      ],
      0.34
    );
  });
  def('perk2', b => {
    fl(
      b,
      0.9,
      40,
      [
        [0.45, 0.14, 0.65],
        [0.6, 0.3, 0.75],
        [0.8, 0.75, 0.8],
      ],
      0.42
    );
    leaf(b, 0.4, 0, 0.2, 0.4, 2);
  });
  def('struik', b => leaf(b, 0, 0, 0, 0.75, 4));
  def('bol', b => {
    leaf(b, 0, 0.2, 0, 0.48, 12);
    b.mat(0.9);
    b.col([0.3, 0.13, 0.07]).at(0, 0.14, 0).cyl(0.28, 0.2, 0.3, 12);
  });
  def('zit', b => {
    b.mat(0.7).col([0.33, 0.2, 0.1]);
    b.at(0, 0.74, 0).cyl(0.6, 0.6, 0.04, 18);
    b.col([0.25, 0.25, 0.25]).at(0, 0.37, 0).cyl(0.04, 0.04, 0.74, 8);
    b.at(0, 0.02, 0).cyl(0.3, 0.3, 0.03, 14);
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2 + 0.4,
        c = Math.cos(a),
        s = Math.sin(a);
      b.col([0.3, 0.18, 0.09]);
      b.at(c * 1.0, 0.43, s * 1.0, 0, -a, 0).box(0.46, 0.04, 0.46);
      b.at(c * 1.23, 0.72, s * 1.23, 0, -a, 0).box(0.04, 0.52, 0.46);
      for (const [x, z] of [
        [-0.2, 0.2],
        [0.2, 0.2],
        [0.2, -0.2],
        [-0.2, -0.2],
      ])
        b.at(c * 1.0 + c * x - s * z, 0.21, s * 1.0 + s * x + c * z).box(0.035, 0.43, 0.035);
    }
  });
  def(
    'parasol',
    b => {
      b.mat(0.85).col([1, 1, 1]);
      b.at(0, 2.35, 0).add(new T.ConeGeometry(1.45, 0.45, 8));
      b.col([0.4, 0.4, 0.4]).at(0, 1.2, 0).cyl(0.025, 0.025, 2.4, 8);
    },
    { colors: DOEK, sz: 1 }
  );
  def('trampoline', b => {
    b.mat(0.7).col([0.02, 0.02, 0.02]);
    b.at(0, 0.72, 0).cyl(1.45, 1.45, 0.02, 26);
    b.col([0.03, 0.2, 0.45])
      .at(0, 0.75, 0, PI / 2)
      .tor(1.55, 0.1, 6, 30);
    b.col([0.35, 0.36, 0.37]).mat(0.4, 0.7);
    for (let k = 0; k < 6; k++) {
      const a = (k * PI) / 3;
      b.at(Math.cos(a) * 1.6, 1.2, Math.sin(a) * 1.6).cyl(0.025, 0.025, 2.4, 6);
    }
    b.at(0, 2.4, 0, PI / 2).tor(1.6, 0.02, 5, 30);
  });
  def('bbq', b => {
    b.mat(0.35, 0.3).col([0.03, 0.03, 0.035]);
    b.at(0, 0.85, 0).sph(0.3, 16, 10);
    b.col([0.5, 0.5, 0.5]).at(0, 1.17, 0).cyl(0.03, 0.03, 0.06, 8);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1;
      b.bar(Math.cos(a) * 0.15, 0.65, Math.sin(a) * 0.15, Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32, 0.014);
    }
  });
  def('droogmolen', b => {
    b.mat(0.4, 0.6).col([0.5, 0.5, 0.5]);
    b.at(0, 1, 0).cyl(0.025, 0.025, 2, 8);
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2,
        c = Math.cos(a),
        s = Math.sin(a);
      b.mat(0.4, 0.6)
        .col([0.5, 0.5, 0.5])
        .bar(0, 1.5, 0, c * 1.2, 1.98, s * 1.2, 0.012);
      b.mat(0.95);
      for (let j = 0; j < 3; j++) {
        b.col(
          [
            [0.7, 0.68, 0.62],
            [0.12, 0.22, 0.45],
            [0.65, 0.1, 0.1],
            [0.8, 0.6, 0.2],
          ][(k + j) % 4]
        );
        b.at(
          (c + Math.cos(a + PI / 2)) * 0.55 * 1.0 + (Math.cos(a + PI / 2) - c) * (0.3 - j * 0.3),
          1.6,
          (s + Math.sin(a + PI / 2)) * 0.55 + (Math.sin(a + PI / 2) - s) * (0.3 - j * 0.3),
          0,
          -a - PI * 0.75,
          0
        ).box(0.34, 0.55, 0.015);
      }
    }
  });
  def(
    'badje',
    b => {
      b.mat(0.4)
        .col([0.75, 0.3, 0.45])
        .at(0, 0.16, 0, PI / 2)
        .tor(0.85, 0.14, 10, 26);
      b.col([0.05, 0.3, 0.75])
        .at(0, 0.33, 0, PI / 2)
        .tor(0.85, 0.1, 10, 26);
      b.col([0.1, 0.42, 0.5]).mat(0.04).at(0, 0.24, 0).cyl(0.82, 0.82, 0.02, 24);
      b.col([0.9, 0.7, 0.04]).mat(0.3).at(0.2, 0.32, 0.2).sph(0.09, 10, 8);
    },
    { sz: 1 }
  );
  def('glijbaan', b => {
    b.mat(0.4).col([0.75, 0.1, 0.05]);
    b.at(0.5, 0.75, 0, 0, 0, -0.62).box(2.1, 0.05, 0.5);
    for (const s of [0.25, -0.25]) b.at(0.5, 0.85, s, 0, 0, -0.62).box(2.1, 0.2, 0.04);
    b.col([0.05, 0.25, 0.5]);
    for (const s of [0.22, -0.22]) b.bar(-0.85, 0, s, -0.35, 1.45, s, 0.03);
    for (let k = 1; k < 5; k++) b.bar(-0.85 + k * 0.1, k * 0.29, -0.22, -0.85 + k * 0.1, k * 0.29, 0.22, 0.02);
  });
  def('kabouter', b => {
    // zelfde maten en kleuren als het losse voorwerp (spellen/spul/tuinspul.js): bij aanraken mag je geen verschil zien
    b.mat(0.5).col([0.05, 0.13, 0.42]).at(0, 0.16, 0).cyl(0.075, 0.105, 0.22, 12);
    b.col([0.08, 0.05, 0.03]).at(0, 0.13, 0).cyl(0.1, 0.103, 0.025, 12);
    b.col([0.75, 0.52, 0.4]).at(0, 0.32, 0).sph(0.075, 12, 9).at(0.075, 0.32, 0).sph(0.018, 6, 5);
    b.col([0.85, 0.84, 0.8]).at(0.035, 0.265, 0, 0, 0, 0.3).sph(0.066, 10, 8);
    b.col([0.72, 0.03, 0.02])
      .at(-0.005, 0.46, 0, 0, 0, 0.08)
      .add(new T.ConeGeometry(0.082, 0.24, 12));
    b.col([0.05, 0.03, 0.02]);
    for (const s of [0.05, -0.05]) b.at(0.035, 0.025, s).box(0.12, 0.05, 0.06);
    for (const s of [0.028, -0.028]) b.at(0.068, 0.345, s).sph(0.008, 5, 4);
  });
  def('hout', b => {
    b.mat(0.9);
    for (let r = 0; r < 5; r++)
      for (let k = 0; k < 9; k++) {
        b.col([0.38 - 0.1 * hash2(r, k), 0.24 - 0.06 * hash2(k, r), 0.12]);
        b.at(-0.9 + k * 0.2 + (r % 2) * 0.1, 0.12 + r * 0.17, 0, PI / 2).cyl(0.09, 0.09, 0.4, 7);
      }
  });
  def('bak', b => {
    b.mat(0.75).col([0.4, 0.39, 0.37]).at(0, 0.32, 0).box(1.5, 0.62, 1.5);
    b.col([0.05, 0.035, 0.02]).at(0, 0.64, 0).box(1.36, 0.02, 1.36);
    fl(b.at(), 0.0, 0, [[1, 1, 1]]);
    leaf(b, 0, 0.6, 0, 0.62, 7);
    leaf(b, 0.35, 0.6, 0.3, 0.4, 8);
  });
  def('abord', b => {
    b.mat(0.5);
    for (const s of [1, -1]) {
      b.col([0.26, 0.15, 0.07])
        .at(s * 0.17, 0.52, 0, 0, 0, s * 0.28)
        .box(0.03, 1.04, 0.62);
      b.col([0.02, 0.03, 0.03])
        .at(s * 0.185, 0.55, 0, 0, 0, s * 0.28)
        .box(0.03, 0.8, 0.52);
      b.col([0.75, 0.74, 0.7]);
      for (let k = 0; k < 4; k++)
        b.at(s * (0.202 + (0.0 - k * 0.045) + 0.03), 0.82 - k * 0.15, (hash2(k, 3) - 0.5) * 0.1, 0, 0, s * 0.28).box(
          0.012,
          0.035,
          0.22 + hash2(k, 8) * 0.18
        );
    }
  });
  def('kar', b => {
    b.mat(0.3, 0.8).col([0.5, 0.51, 0.52]);
    for (let k = 0; k < 8; k++) {
      b.bar(-0.4 + k * 0.11, 0.48, -0.26, -0.4 + k * 0.11, 0.95, -0.28, 0.006, 4);
      b.bar(-0.4 + k * 0.11, 0.48, 0.26, -0.4 + k * 0.11, 0.95, 0.28, 0.006, 4);
      b.bar(-0.4 + k * 0.11, 0.48, -0.26, -0.4 + k * 0.11, 0.48, 0.26, 0.006, 4);
    }
    for (const y of [0.5, 0.7, 0.95]) for (const s of [0.27, -0.27]) b.bar(-0.42, y, s, 0.42, y, s, 0.008, 4);
    for (const x of [-0.42, 0.42]) for (const y of [0.6, 0.8, 0.95]) b.bar(x, y, -0.27, x, y, 0.27, 0.007, 4);
    b.bar(-0.5, 1.02, -0.27, -0.5, 1.02, 0.27, 0.016);
    for (const s of [0.24, -0.24]) {
      b.bar(-0.4, 0.5, s, -0.35, 0.15, s, 0.012);
      b.bar(-0.35, 0.15, s, 0.42, 0.15, s, 0.012);
      b.col([0.04, 0.04, 0.04])
        .at(-0.35, 0.06, s, PI / 2)
        .cyl(0.06, 0.06, 0.03, 10);
      b.at(0.4, 0.06, s, PI / 2).cyl(0.06, 0.06, 0.03, 10);
      b.col([0.5, 0.51, 0.52]);
    }
  });
  def('pion', b => {
    // zelfde maten en kleuren als het losse voorwerp (spellen/spul/straatspul.js)
    b.mat(0.7).col([0.02, 0.02, 0.022]).at(0, 0.02, 0).box(0.36, 0.04, 0.36);
    b.col([0.85, 0.15, 0.01]).mat(0.5).at(0, 0.31, 0).cyl(0.022, 0.13, 0.56, 14);
    b.col([0.88, 0.88, 0.85]).at(0, 0.34, 0).cyl(0.079, 0.107, 0.14, 14);
    b.at(0, 0.5, 0).cyl(0.046, 0.061, 0.07, 14);
  });
  def('hek', b => {
    b.mat(0.5);
    for (const y of [0.55, 0.95])
      for (let k = 0; k < 8; k++) {
        b.col(k % 2 ? [0.75, 0.04, 0.03] : [0.85, 0.85, 0.83]);
        b.at(0, y, -1.05 + k * 0.3).box(0.03, 0.22, 0.3);
      }
    b.col([0.04, 0.04, 0.04]);
    for (const s of [1, -1]) {
      b.at(0, 0.5, s * 0.95).box(0.06, 1.1, 0.06);
      b.at(0, 0.05, s * 0.95).box(0.8, 0.1, 0.25);
    }
    b.mat(0.4, 0, 2).col([0.9, 0.45, 0.02]).at(0, 1.2, 0.95).sph(0.09, 10, 8);
  });
  def('graver', b => {
    b.mat(0.4).col([0.85, 0.48, 0.01]);
    b.at(-0.3, 1.55, 0).box(2.2, 0.9, 1.9);
    b.at(-1.2, 1.5, 0).box(0.7, 0.8, 1.8);
    b.col([0.02, 0.03, 0.035]).mat(0.06).at(0.35, 2.35, 0.35).box(1.2, 1.1, 0.95);
    b.col([0.85, 0.48, 0.01]).mat(0.4).at(0.35, 2.95, 0.35).box(1.3, 0.1, 1.05);
    b.bar(0.8, 1.7, -0.45, 2.6, 3.4, -0.45, 0.16, 4);
    b.bar(2.6, 3.4, -0.45, 3.9, 1.6, -0.45, 0.12, 4);
    b.col([0.4, 0.4, 0.4]).bar(1.2, 1.6, -0.45, 2.1, 2.7, -0.45, 0.07);
    b.col([0.12, 0.12, 0.12]).mat(0.7).at(4.0, 1.2, -0.45, 0, 0, 0.5).box(0.7, 0.6, 0.8);
    for (const s of [0.75, -0.75]) {
      b.col([0.03, 0.03, 0.03]).mat(0.9).at(0, 0.4, s).box(2.4, 0.8, 0.45);
      for (const x of [1.2, -1.2]) b.at(x, 0.4, s, PI / 2).cyl(0.4, 0.4, 0.45, 16);
    }
  });
  def('zand', b => {
    b.mat(0.97).col([0.42, 0.33, 0.2]);
    b.at(0, 0.1, 0).add(new T.SphereGeometry(1.7, 18, 8, 0, 7, 0, 1.4).scale(1, 0.55, 0.9));
  });
  def('picknick', b => {
    b.mat(0.85).col([0.32, 0.22, 0.13]);
    b.at(0, 0.74, 0).box(1.8, 0.06, 0.75);
    for (const s of [0.7, -0.7]) b.at(0, 0.45, s).box(1.8, 0.05, 0.28);
    for (const x of [0.65, -0.65]) {
      b.at(x, 0.42, 0).box(0.07, 0.06, 1.6);
      for (const s of [1, -1]) b.bar(x, 0.72, s * 0.2, x, 0, s * 0.55, 0.04, 4);
    }
  });
  def('zak', b => {
    b.mat(0.35).col([0.02, 0.02, 0.025]);
    b.at(0, 0.24, 0).sph(0.27, 10, 7);
    b.at(0.4, 0.2, 0.15).sph(0.23, 10, 7);
    b.at(0.1, 0.5, 0).cyl(0.02, 0.07, 0.1, 6);
    b.col([0.36, 0.23, 0.12]).mat(0.9).at(-0.45, 0.2, 0.1, 0, 0.4).box(0.45, 0.4, 0.4);
  });
  def(
    'weide',
    b =>
      fl(
        b,
        1.3,
        40,
        [
          [0.85, 0.75, 0.1],
          [0.85, 0.84, 0.8],
          [0.75, 0.08, 0.06],
          [0.35, 0.25, 0.7],
        ],
        0.26
      ),
    { sz: 2 }
  );
  def('boeket', b => {
    b.mat(0.6).col([0.02, 0.02, 0.02]).at(0, 0.3, 0).cyl(0.17, 0.13, 0.6, 12);
    fl(b, 0, 1, [[1, 1, 1]]);
    for (let k = 0; k < 14; k++) {
      b.col(BLOEM[k % 5])
        .at(Math.cos(k * 2.4) * 0.13, 0.72 + hash2(k, 1) * 0.12, Math.sin(k * 2.4) * 0.13)
        .add(new T.OctahedronGeometry(0.06));
    }
  });
  const NO_SH = new Set([
    'kabouter',
    'boeket',
    'perk',
    'perk2',
    'weide',
    'pion',
    'zak',
    'badje',
    'bbq',
    'droogmolen',
    'glijbaan',
    'hout',
    'abord',
  ]);
  const CAP = { laag: 0.45, middel: 1, hoog: 1.6, ultra: 2.1 }[G.qn] || 1,
    RR = { laag: 60, middel: 95, hoog: 140, ultra: 185 }[G.qn] || 95;
  for (const n in P) {
    const { b, o } = P[n],
      small = ['kabouter', 'boeket', 'bbq', 'pion'].includes(n);
    P[n].s = new Scatter(sc, b.build(), [], {
      R: small ? RR * 0.7 : n === 'graver' ? 260 : RR,
      cap: Math.ceil((n === 'graver' ? 6 : 300) * CAP),
      step: 7,
      kleur: !!o.colors,
      shadow: !NO_SH.has(n),
    });
    if (o.sz) P[n].s.sz = o.sz;
    if (n === 'kabouter' || n === 'pion') losbaar.push([n, P[n].s]);
  }
  const COL_R = {
    bak: 0.92,
    picknick: 0.95,
    graver: 1.8,
    zand: 1.4,
    hek: 0.95,
    zit: 0.85,
    trampoline: 1.55,
    bol: 0.42,
    hout: 0.65,
    kar: 0.45,
  };
  const addCol = (t, x, y, z, r, breek) => {
    const o = { x, z, y, r };
    if (breek) o.breek = breek;
    poles.add(o);
    (t.colPoles ||= []).push(o);
  };
  const put = (n, x, z, r, s = 1, y, t = null) => {
      if (t && inGat(INGERICHT, x, z)) return;
      const o = P[n].o,
        yy = y ?? ground(x, z).h;
      const q = P[n].s.add([x, yy, z, r, s, o.colors && o.colors[Math.abs((x * 7 + z * 3) | 0) % o.colors.length]]);
      if (t && COL_R[n])
        addCol(
          t,
          x,
          yy,
          z,
          COL_R[n] * (n === 'bol' || n === 'bak' ? Math.max(0.75, s) : 1),
          n === 'graver' || n === 'zand' ? null : { soort: 'spul', sc: P[n].s, item: q, h: r, kleur: q[5] || null }
        );
    },
    trees = (x, z, r) => {
      let n = false;
      treeHash.near(x, z, r, t => {
        if (Math.hypot(t.x - x, t.z - z) < r) n = true;
      });
      return n;
    },
    free = (x, z, r) => !collide({ x, z }, r, ground(x, z).h);
  const zakken = [],
    deuren = G.shops || [];
  elk('container', (x, y, z) => {
    const a = hash2(x | 0, 3) * 6;
    zakken.push([x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, a]);
  });
  // tuinen, velden en pleinen van een tegel inrichten, een rij vakjes tegelijk
  const voor = (x, z) => {
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4;
      for (const d of [2.5, 5]) {
        const c = cls(x + Math.cos(a) * d, z + Math.sin(a) * d);
        if (c > 0 && c < 8) return true;
      }
    }
    return false;
  }; // voortuin: de straat of stoep is vlakbij
  const GX = 3.3;
  function* richtIn(t) {
    const X0 = t.ix * 250,
      Z0 = -(t.iy + 1) * 250,
      in_ = (x, z) => x >= X0 && x < X0 + 250 && z >= Z0 && z < Z0 + 250;
    for (let i = Math.floor(X0 / GX) - 1; i <= (X0 + 250) / GX; i++) {
      if (i % 3 === 0) yield;
      for (let j = Math.floor(Z0 / GX) - 1; j <= (Z0 + 250) / GX; j++) {
        const h = hash2(i, j),
          x = (i + hash2(i, j + 999)) * GX,
          z = (j + hash2(j, i + 777)) * GX;
        if (h > 0.78 * q || !in_(x, z)) continue;
        const c = cls(x, z);
        if (c === 13) {
          const u = hash2(j + 31, i),
            r = hash2(i + 5, j) * 6.28;
          if (!free(x, z, 0.55)) continue;
          if (u >= 0.69 && voor(x, z)) {
            if (u < 0.84) put(u < 0.76 ? 'perk' : 'struik', x, z, r, 0.6 + hash2(i, 4) * 0.5);
            continue;
          }
          if (u < 0.24) put('perk', x, z, r, 0.6 + hash2(i, 4) * 0.5);
          else if (u < 0.4) put('perk2', x, z, r, 0.7 + hash2(i, 4) * 0.4);
          else if (u < 0.6) put('struik', x, z, r, 0.7 + hash2(j, 4) * 0.7);
          else if (u < 0.69) put('bol', x, z, r, 0.8 + hash2(j, 9) * 0.5, undefined, t);
          else if (u < 0.8) {
            if (free(x, z, 1.4)) {
              put('zit', x, z, r, 1, undefined, t);
              if (hash2(i, 12) < 0.6) put('parasol', x, z, r);
            }
          } else if (u < 0.835) {
            if (free(x, z, 1.9)) put('trampoline', x, z, r, 1, undefined, t);
          } else if (u < 0.87) put('bbq', x, z, r);
          else if (u < 0.9) put('droogmolen', x, z, r);
          else if (u < 0.92) put('badje', x, z, r);
          else if (u < 0.94) put('glijbaan', x, z, r);
          else if (u < 0.955) put('hout', x, z, (Math.round(r) * PI) / 2, 1, undefined, t);
          else if (u < 0.985) put('kabouter', x, z, r);
        } else if (c === 10) {
          if (h < 0.2 && hash2(Math.floor(i / 6), Math.floor(j / 6)) < 0.33) put('weide', x, z, h * 30, 0.8 + h * 2);
          else if (h > 0.775 * q - 0.0012) {
            if (free(x, z, 1.6)) put('picknick', x, z, h * 900, 1, undefined, t);
          }
        } else if (c === 14 && h < 0.035) {
          if (free(x, z, 1.8) && !(x > 24 && x < 80 && z > 25 && z < 45)) {
            put('bak', x, z, 0, 1, undefined, t);
          }
        } else if (c === 5 || c === 2) {
          if (h < 0.0012) put('kar', x, z, h * 9e3, 1, undefined, t);
        }
      }
    }
    for (const [x, z, a] of zakken) if (in_(x, z)) put('zak', x, z, a);
    yield;
    // wegwerkzaamheden: er wordt vooral overlegd
    if (hash2(t.ix + 40, t.iy + 7) < 0.13) {
      const goed = (x, z) => in_(x, z) && [10, 5, 14].includes(cls(x, z));
      for (let k = 0; k < 160; k++) {
        const X = X0 + 12 + hash2(k, t.ix + 3) * 226,
          Z = Z0 + 12 + hash2(t.iy + 5, k) * 226;
        if (!(goed(X, Z) && goed(X + 4, Z) && goed(X - 4, Z) && goed(X, Z + 3) && free(X, Z, 4.5) && !trees(X, Z, 7.5)))
          continue;
        put('graver', X, Z, 0.3, 1, undefined, t);
        put('zand', X - 3.4, Z + 1.5, 0, 1, undefined, t);
        for (let k = 0; k < 9; k++) put('pion', X + Math.cos(k * 0.7) * 5.6, Z + Math.sin(k * 0.7) * 4.4, k);
        put('hek', X + 5.4, Z, 0, 1, undefined, t);
        put('hek', X - 5.6, Z, 0, 1, undefined, t);
        const w = { x: X, z: Z, k: t.k };
        works.push(w);
        G.opWerk?.(w);
        break;
      }
    }
  }
  opTegel.push(t => taak(richtIn(t), t));
  afTegel.push(t => {
    weesTaak(t);
    for (const n in P) P[n].s.wis(t);
    if (t.colPoles) {
      for (const o of t.colPoles) poles.del(o);
      t.colPoles = null;
    }
    for (let i = works.length - 1; i >= 0; i--)
      if (works[i].k === t.k) {
        works.splice(i, 1);
      }
  });
  return P;
}
const PI = Math.PI;
/** zomerspullen weg in herfst en winter */
export function clutterSeason() {
  const w = season.name === 'winter' || season.name === 'herfst';
  for (const s of G.scatters)
    if (s.sz) s.mesh.visible = s.mesh.count > 0 && (s.sz === 2 ? season.name !== 'winter' : !w);
}

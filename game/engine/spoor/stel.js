// Alle treinen van een rit: de reizigerstreinen (bakken.js), een goederentrein, en de coupé en de cabine waar je zelf in zit.
// Elke bak ligt met zijn neus naar +x, het midden op 0 en de railkop op hoogte 0.
import * as T from 'three';
import { G, Veel } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';
import { SOORT, TYPE } from './soorten.js';
import { maakCabine, CABINE } from './cabine.js';
import { maakCoupe, COUPE } from './coupe.js';
import { Bakken } from './bakken.js';
export { SOORT, TYPE, CABINE, COUPE };

const GOED = TYPE.goederen;
const RUIT = [0.022, 0.028, 0.034],
  STAAL = [0.2, 0.2, 0.21],
  ZWART = [0.05, 0.05, 0.055];

function draaistel(b, x) {
  b.col([0.09, 0.09, 0.095]).mat(0.7, 0.3);
  b.at(x, 0.55, 0).box(3.2, 0.32, 2.1);
  for (const e of [-1.28, 1.28])
    for (const s of [1, -1]) {
      b.col(STAAL).mat(0.35, 0.8);
      b.at(x + e, 0.45, s * 0.75, Math.PI / 2).cyl(0.45, 0.45, 0.13, 18);
    }
}
/** huid van de bak: doorsnedes langs x, zijkant en dak in een eigen kleur */
function huid(b, R, prof, kl) {
  const n = prof.length;
  for (let i = 0; i < n - 1; i++) {
    b.col(kl[i]).mat(i >= n - 3 ? 0.6 : 0.3);
    for (const s of [1, -1])
      b.at().grid(
        R.map(([x, k, zak = 0]) =>
          [prof[i], prof[i + 1]].map(([y, z]) => [x, Math.min(y, prof[n - 1][0] - zak), s * z * k])
        ),
        s < 0
      );
  }
}
const PROF = [
  [0.72, 1.3],
  [1.02, 1.41],
  [1.62, 1.44],
  [1.86, 1.44],
  [3.1, 1.41],
  [3.55, 1.24],
  [3.86, 0.8],
  [3.96, 0],
];
function goederenloc() {
  const b = new GB(),
    L = GOED.kop,
    rood = [0.32, 0.035, 0.025];
  huid(b, [[-L / 2 + 1.1, 1], [L / 2 - 1.1, 1]], PROF, [ZWART, rood, [0.5, 0.5, 0.48], rood, rood, ZWART, ZWART]); // prettier-ignore
  for (const s of [1, -1]) {
    const x = s * (L / 2 - 1.1);
    b.col(rood).mat(0.35);
    b.at(x + s * 0.35, 1.5, 0, 0, 0, s * 0.12).box(0.75, 1.65, 2.8);
    b.col(rood);
    b.at(x + s * 0.08, 3.4, 0).box(0.35, 0.5, 2.5);
    b.col(RUIT).mat(0.08);
    b.at(x + s * 0.3, 2.72, 0, 0, 0, s * 0.35).box(0.1, 0.95, 2.35);
    for (const e of [1, -1]) {
      b.col([1, 0.96, 0.86]).mat(0.2, 0, 2);
      b.at(x + s * 0.78, 1.35, e * 0.95).box(0.06, 0.18, 0.28);
      b.col(RUIT).mat(0.1);
      b.at(x - s * 0.9, 2.55, e * 1.44).box(0.8, 0.75, 0.02);
    }
    b.col(ZWART).mat(0.6);
    b.at(x + s * 0.8, 0.95, 0).box(0.3, 0.4, 2.5);
  }
  for (const e of [1, -1])
    for (let x = -4.6; x < 5; x += 1.5) {
      b.col([0.1, 0.1, 0.1]).mat(0.7);
      b.at(x, 2.75, e * 1.44).box(1.2, 0.6, 0.03);
    }
  b.col([0.1, 0.1, 0.105]).mat(0.5, 0.5);
  b.at(0, 4.05, 0).box(9, 0.3, 1.4);
  for (const x of [-6.6, 6.6]) draaistel(b, x);
  return b.build();
}
function goederenwagen(k) {
  const b = new GB(),
    L = GOED.kop;
  b.col([0.13, 0.085, 0.06]).mat(0.8);
  b.at(0, 1.08, 0).box(L - 1, 0.28, 2.5);
  if (k < 3) {
    /* containers met ribbels */ const kl = [[0.03, 0.11, 0.24], [0.42, 0.14, 0.03], [0.05, 0.2, 0.11]][k]; // prettier-ignore
    for (const [x, l] of k === 1
      ? [
          [-4.6, 7.8],
          [4.6, 7.8],
        ]
      : [[0, 14.6]]) {
      // prettier-ignore
      b.col(kl).mat(0.55);
      b.at(x, 2.54, 0).box(l, 2.62, 2.42);
      b.col(kl.map(c => c * 0.72));
      for (let i = -l / 2 + 0.35; i < l / 2; i += 0.55)
        for (const s of [1, -1]) b.at(x + i, 2.52, s * 1.22).box(0.2, 2.3, 0.05);
      b.at(x, 3.86, 0).box(l - 0.4, 0.05, 2.1);
    }
  } else {
    b.col([0.36, 0.37, 0.37]).mat(0.4, 0.4);
    b.at(0, 2.5, 0, 0, 0, Math.PI / 2).cyl(1.32, 1.32, L - 2.6, 20);
    b.col([0.5, 0.32, 0.02]).mat(0.5);
    b.at(0, 2.5, 0, 0, 0, Math.PI / 2).cyl(1.335, 1.335, 0.5, 20);
    b.col(ZWART);
    b.at(0, 3.9, 0).cyl(0.35, 0.4, 0.3, 10);
  }
  for (const x of [-6.6, 6.6]) draaistel(b, x);
  return b.build();
}

const M4 = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(0, 0, 0, 'YZX'),
  P = new T.Vector3(),
  EEN = new T.Vector3(1, 1, 1);
/** alle treinen in één keer tekenen: per soort bak één tekenopdracht */
export class Stellen {
  constructor(groep) {
    const m = propMat(),
      k = G.q?.simpel ? 1 : 2,
      veel = (g, n) => {
        const v = new Veel(g, m, n, { vorig: true });
        v.castShadow = v.receiveShadow = true;
        v.nu = 0;
        groep.add(v);
        return v;
      };
    this.groep = groep;
    this.bakken = new Bakken(groep, 2);
    this.bakken.klaarzetten('sprinter');
    this.goed = [veel(goederenloc(), 2), ...[0, 1, 2, 3].map(i => veel(goederenwagen(i), 8 * k))];
    this.coupes = new Map();
    this.zit('sprinter');
    this.bediening = maakCabine();
    this.cabine = this.bediening.groep;
    this.cabine.visible = false;
    groep.add(this.cabine);
  }
  /** de coupé die bij dit type hoort: in een langere bak staan meer banken */
  zit(type) {
    const n = Math.min(12, Math.floor((TYPE[type].mid - 1) / COUPE.stap));
    if (this.binnen) this.binnen.visible = false;
    if (!this.coupes.has(n)) {
      const m = maakCoupe(n);
      m.frustumCulled = false;
      this.groep.add(m);
      this.coupes.set(n, m);
    }
    this.binnen = this.coupes.get(n);
    this.binnen.visible = false;
    return this.binnen;
  }
  begin(cam) {
    this.bakken.begin(cam);
    for (const v of this.goed) v.nu = 0;
  }
  /** een trein van n bakken; zie Bakken.zet */
  zet(type, n, s, k, plek, o) {
    if (type !== 'goederen') return this.bakken.zet(type, n, s, k, plek, o);
    const a = GOED.draai[0],
      A = {},
      B = {};
    for (let i = 0; i < n; i++) {
      const m = s - k * (i + 0.5) * GOED.kop,
        v = i ? this.goed[1 + ((i * 7 + (i >> 2)) % 4)] : this.goed[0];
      if (v.nu >= v.cap) continue;
      plek(m + k * a, A);
      plek(m - k * a, B);
      E.set(0, Math.atan2(-(A.z - B.z), A.x - B.x), Math.atan2(A.y - B.y, a * 2));
      M4.compose(P.set((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), Q.setFromEuler(E), EEN);
      v.leg(v.nu++, M4);
    }
    return null;
  }
  /** een los model (coupé of cabine) op de stand van een bak zetten */
  leg(o, st) {
    o.position.set(st.x, st.y, st.z);
    o.rotation.set(0, st.h, st.hel, 'YZX');
  }
  klaar() {
    this.bakken.klaar();
    for (const v of this.goed) v.klaar(v.nu);
  }
}

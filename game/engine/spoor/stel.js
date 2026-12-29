// Eigen treinen: een stoptrein, een intercity en een goederentrein, van buiten en van binnen. Bedachte kleuren, van geen enkel bedrijf.
// Elke bak ligt met zijn neus naar +x, het midden op 0 en de railkop op hoogte 0.
import * as T from 'three';
import { G, Veel } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';
import { SOORT } from './soorten.js';
export { SOORT };

export const lengte = (soort, n = SOORT[soort].n) => SOORT[soort].bak * n;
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
function reizigersbak(soort, kop) {
  const b = new GB(),
    L = SOORT[soort].bak,
    ic = soort === 'intercity',
    romp = ic ? [0.022, 0.085, 0.062] : [0.62, 0.64, 0.63],
    band = ic ? [0.62, 0.55, 0.4] : [0.012, 0.16, 0.19],
    dak = ic ? [0.16, 0.17, 0.17] : [0.24, 0.25, 0.26],
    neus = ic ? [0.62, 0.55, 0.4] : [0.012, 0.16, 0.19],
    x0 = -L / 2 + 0.3,
    x1 = kop ? L / 2 - (ic ? 3.4 : 2.4) : L / 2 - 0.3;
  huid(b, [[x0, 1], [x1, 1]], PROF, [ZWART, romp, band, romp, romp, dak, dak]); // prettier-ignore
  if (kop) {
    const p = L / 2;
    huid(
      b,
      ic
        ? [[x1, 1], [p - 2.3, 0.985, 0.1], [p - 1.3, 0.93, 0.7], [p - 0.6, 0.82, 1.5], [p - 0.15, 0.62, 2.2]] // prettier-ignore
        : [[x1, 1], [p - 1.5, 0.98, 0.06], [p - 0.75, 0.93, 0.45], [p - 0.25, 0.85, 1.25], [p, 0.74, 1.9]], // prettier-ignore
      PROF,
      [ZWART, neus, neus, neus, neus, neus, dak]
    );
    const x = ic ? p - 0.15 : p,
      w = ic ? 0.62 : 0.74,
      h = ic ? 1.76 : 2.06;
    b.col(neus).mat(0.32);
    b.at(x - 0.02, (h + 0.72) / 2, 0).box(0.05, h - 0.72, 2.75 * w);
    /* voorruit: schuin tegen de neus aan */ b.col(RUIT).mat(0.08);
    b.at(ic ? p - 1.02 : p - 0.43, ic ? 2.72 : 2.72, 0, 0, 0, ic ? 0.95 : 0.62).box(0.08, ic ? 1.45 : 1.35, 1.95);
    b.col(ZWART).mat(0.6);
    b.at(x + 0.05, 0.9, 0).box(0.45, 0.34, 1.7);
    b.at(x + 0.32, 1.02, 0).box(0.3, 0.18, 0.3);
    for (const s of [1, -1]) {
      b.col([1, 0.96, 0.86]).mat(0.2, 0, 2);
      b.at(x + 0.03, 1.4, s * (ic ? 0.55 : 0.72)).box(0.06, 0.15, 0.3);
      b.col([0.5, 0.01, 0.01]).mat(0.3);
      b.at(x + 0.03, 1.22, s * (ic ? 0.55 : 0.72)).box(0.05, 0.09, 0.22);
    }
    b.col([1, 0.96, 0.86]).mat(0.2, 0, 2);
    b.at(ic ? p - 1.75 : p - 0.85, 3.42, 0).box(0.12, 0.1, 0.3);
  }
  // raamband met ruiten, deuren
  const van = x0 + 0.5,
    tot = x1 - (kop ? 0.2 : 0.5),
    deur = ic ? [van + 0.9, ...(kop ? [] : [tot - 0.9])] : kop ? [-5.4, 3.1] : [-5.4, 5.4];
  for (const s of [1, -1]) {
    b.col(RUIT).mat(0.1);
    b.at((van + tot) / 2, 2.42, s * 1.432, s * 0.024).box(tot - van, 0.96, 0.02);
    for (let x = van + 0.9; x < tot - 0.8; x += 1.75)
      if (deur.every(d => Math.abs(d - x) > 1.5)) {
        b.col([0.075, 0.064, 0.044]).mat(0.05, 0, 1);
        b.at(x, 2.43, s * 1.441, s * 0.024).box(1.45, 0.78, 0.014);
      }
    for (const d of deur) {
      b.col(ic ? band : [0.012, 0.16, 0.19]).mat(0.35);
      b.at(d, 2.02, s * 1.438, s * 0.012).box(1.5, 2.1, 0.035);
      b.col([0.075, 0.064, 0.044]).mat(0.05, 0, 1);
      for (const e of [-0.37, 0.37]) b.at(d + e, 2.42, s * 1.46, s * 0.012).box(0.46, 0.92, 0.014);
      b.col(ZWART).mat(0.6);
      b.at(d, 2.02, s * 1.457, s * 0.012).box(0.025, 2.1, 0.015);
    }
  }
  b.col([0.12, 0.125, 0.13]).mat(0.7, 0.2);
  b.at(0, 0.78, 0).box(L * 0.42, 0.52, 2.45);
  for (const x of kop ? [-5.2, -0.4] : [-6, 0, 6]) {
    b.col([0.3, 0.31, 0.32]).mat(0.6);
    b.at(x, 4.02, 0).box(3, 0.24, 1.6);
  }
  if (!kop) {
    b.col(ZWART).mat(0.4, 0.7);
    for (const s of [1, -1]) {
      b.bar(-8.2, 4.1, s * 0.5, -7, 4.75, s * 0.45, 0.03);
      b.bar(-7, 4.75, s * 0.45, -7.8, 5.42, s * 0.6, 0.025);
    }
    b.bar(-7.8, 5.45, -0.85, -7.8, 5.45, 0.85, 0.035);
  }
  for (const s of kop ? [-1] : [1, -1]) {
    b.col(ZWART).mat(0.85);
    b.at(s * (L / 2 - 0.29), 2.3, 0).box(0.04, 2.8, 2.6);
    b.at(s * (L / 2 - 0.06), 2.25, 0).box(0.4, 2.4, 1.9);
  }
  for (const x of [-SOORT[soort].draai, SOORT[soort].draai]) draaistel(b, x);
  return b.build();
}
function goederenloc() {
  const b = new GB(),
    L = SOORT.goederen.bak,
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
    L = SOORT.goederen.bak;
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

/** de coupé waarin je meerijdt: vloer, stoelen, ramen zonder glas ervoor, bagagerek en lampen */
export const COUPE = { L: 21, vloer: 1.18, raam: [1.92, 2.98], stap: 2.1, half: 1.34 };
function binnen() {
  const b = new GB(),
    { L, vloer: f, raam, stap, half: w } = COUPE,
    wand = [0.52, 0.51, 0.48],
    hout = [0.32, 0.2, 0.11],
    stof = [0.035, 0.1, 0.13],
    n = Math.round(L / stap);
  b.col([0.11, 0.115, 0.12]).mat(0.8);
  b.at(0, f - 0.04, 0).box(L, 0.08, w * 2);
  b.col([0.6, 0.6, 0.58]).mat(0.7);
  b.at(0, 3.44, 0).box(L, 0.06, w * 2 - 0.3);
  for (const s of [1, -1]) {
    b.col(wand).mat(0.6);
    b.at(0, (f + raam[0]) / 2, s * w).box(L, raam[0] - f, 0.08);
    b.at(0, (raam[1] + 3.45) / 2, s * w).box(L, 3.45 - raam[1], 0.08);
    b.at(0, 3.36, s * (w - 0.16), s * 0.75).box(L, 0.3, 0.06);
    b.col(hout).mat(0.45);
    b.at(0, raam[0] + 0.01, s * (w - 0.06)).box(L, 0.04, 0.16);
    b.col([0.1, 0.1, 0.105]).mat(0.5);
    b.at(0, raam[1], s * (w - 0.02)).box(L, 0.05, 0.1);
    for (let i = 0; i <= n; i++) {
      b.col(wand).mat(0.6);
      b.at(-L / 2 + i * stap, (raam[0] + raam[1]) / 2, s * w).box(0.3, raam[1] - raam[0], 0.085);
    }
    // bagagerek en lichtlijn
    b.col([0.4, 0.41, 0.42]).mat(0.35, 0.7);
    for (const e of [0.12, 0.24, 0.36]) b.at(0, 3.06, s * (w - e)).box(L - 0.6, 0.025, 0.03);
    b.col([1, 0.93, 0.8]).mat(0.4, 0, 2);
    b.at(0, 3.395, s * 0.55).box(L - 1.2, 0.02, 0.12);
  }
  // banken: steeds twee rijen tegenover elkaar met een tafeltje ertussen
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * stap,
      om = i & 1 ? 1 : -1;
    for (const s of [1, -1])
      for (const e of [0.4, 0.94]) {
        b.col(stof).mat(0.95);
        b.at(x + om * 0.1, f + 0.43, s * e).rbox(0.5, 0.14, 0.46, 0.05, 2);
        b.at(x + om * 0.4, f + 0.86, s * e, 0, 0, -om * 0.12).rbox(0.13, 0.82, 0.46, 0.05, 2);
        b.col([0.5, 0.3, 0.05]).mat(0.9);
        b.at(x + om * 0.38, f + 1.24, s * e, 0, 0, -om * 0.12).rbox(0.15, 0.2, 0.34, 0.04, 2);
        b.col([0.16, 0.165, 0.17]).mat(0.5);
        if (e < 0.5) b.at(x + om * 0.15, f + 0.2, s * 0.67).box(0.1, 0.4, 0.8);
      }
    if (i % 2 === 0 && i < n - 1)
      for (const s of [1, -1]) {
        b.col(hout).mat(0.4);
        b.at(x + stap / 2, f + 0.72, s * (w - 0.3)).box(0.46, 0.035, 0.52);
        b.col([0.2, 0.2, 0.2]).mat(0.5);
        b.at(x + stap / 2, f + 0.36, s * (w - 0.12)).box(0.05, 0.7, 0.06);
      }
  }
  // kopwanden met een glazen deur
  for (const s of [1, -1]) {
    const x = (s * L) / 2;
    b.col(wand).mat(0.6);
    for (const e of [1, -1]) b.at(x, (f + 3.45) / 2, e * (w + 0.42) * 0.5).box(0.08, 3.45 - f, w - 0.42);
    b.at(x, 3.3, 0).box(0.08, 0.35, 0.9);
    b.col([0.3, 0.33, 0.34]).mat(0.35, 0.5);
    b.at(x, f + 0.5, 0).box(0.05, 1, 0.82);
    b.col(RUIT).mat(0.08);
    b.at(x, f + 1.45, 0).box(0.03, 0.95, 0.8);
  }
  return b.build();
}
/** plaats van de machinist en van het scherm op de tafel, gerekend vanaf het midden van de voorste bak */
export const CABINE = { oog: [8.15, 2.86, -0.1], scherm: [9.12, 2.02, -0.1] };
function cabine() {
  const b = new GB(),
    f = 1.18,
    x = 9.3,
    w = 1.36;
  b.col([0.1, 0.105, 0.11]).mat(0.85);
  b.at(7.9, f - 0.04, 0).box(4.2, 0.08, w * 2);
  b.at(8, 3.62, 0).box(4.4, 0.08, w * 2);
  b.col([0.16, 0.175, 0.185]).mat(0.7);
  for (const s of [1, -1]) {
    b.at(7.6, f + 0.42, s * w).box(3.6, 0.9, 0.08);
    b.at(7.6, 3.42, s * w).box(3.6, 0.42, 0.08);
    b.at(6.1, 2.5, s * w).box(0.9, 1.6, 0.08);
    /* stijl van de voorruit */ b.bar(8.95, f + 0.85, s * (w - 0.02), 8.35, 3.5, s * (w - 0.06), 0.07, 4);
    b.bar(9.9, 1.95, s * 1.02, 8.6, 3.55, s * 1.02, 0.055, 4);
  }
  b.at(5.7, 2.4, 0).box(0.08, 2.5, w * 2);
  // tafel: schuin blad, donkere kap boven het scherm
  b.col([0.055, 0.06, 0.066]).mat(0.75);
  b.at(x + 0.05, 1.66, 0, 0, 0, 0.16).box(1.15, 0.12, w * 2 - 0.1);
  b.at(x - 0.4, 1.38, 0).box(0.1, 0.5, w * 2 - 0.1);
  b.at(x - 0.02, 2.0, -0.1, 0, 0, 0.42).rbox(0.1, 0.52, 1.2, 0.04, 2);
  b.at(x + 0.02, 2.29, -0.1, 0, 0, 0.1).box(0.3, 0.035, 1.24);
  // hendels, knoppen en de hoornknop
  for (const [z, kl] of [
    [-0.86, [0.5, 0.06, 0.04]],
    [0.66, [0.02, 0.2, 0.24]],
  ]) {
    // prettier-ignore
    b.col(STAAL).mat(0.3, 0.8);
    b.at(x - 0.3, 1.86, z, 0, 0, -0.2).cyl(0.018, 0.018, 0.26, 8);
    b.col(kl).mat(0.45);
    b.at(x - 0.275, 2.0, z).rbox(0.1, 0.07, 0.16, 0.03, 2);
  }
  for (let i = 0; i < 6; i++) {
    b.col([[0.5, 0.36, 0.03], [0.03, 0.26, 0.1], [0.4, 0.03, 0.02]][i % 3]).mat(0.4); // prettier-ignore
    b.at(x - 0.08, 1.755, 0.86 + (i % 2) * 0.12 - Math.floor(i / 2) * 0.0, 0, 0, 0.16).at(x - 0.2 + Math.floor(i / 2) * 0.11, 1.74 + Math.floor(i / 2) * 0.018, 0.9 + (i % 2) * 0.12).cyl(0.025, 0.028, 0.03, 10); // prettier-ignore
  }
  // stoel
  b.col([0.05, 0.055, 0.06]).mat(0.9);
  b.at(7.75, f + 0.52, -0.1).rbox(0.52, 0.14, 0.52, 0.05, 2);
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
      veel = (g, n) => {
        const v = new Veel(g, m, n, { vorig: true });
        v.castShadow = v.receiveShadow = true;
        groep.add(v);
        return v;
      };
    const k = G.q?.simpel ? 1 : 2;
    this.v = {
      sprinter: [veel(reizigersbak('sprinter', true), 6 * k), veel(reizigersbak('sprinter', false), 8 * k)],
      intercity: [veel(reizigersbak('intercity', true), 6 * k), veel(reizigersbak('intercity', false), 14 * k)],
      goederen: [veel(goederenloc(), 2), ...[0, 1, 2, 3].map(i => veel(goederenwagen(i), 8 * k))],
    };
    const los = g => {
      const o = new T.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      o.visible = false;
      o.frustumCulled = false;
      groep.add(o);
      return o;
    };
    this.binnen = los(binnen());
    this.cabine = los(cabine());
    this.n = new Map();
  }
  begin() {
    this.n.clear();
  }
  /** Eén trein: kop op s, rijrichting k (1 met de lijn mee, -1 ertegenin). plek(s, uit) geeft { x, y, z } in de wereld. sla: bak die niet getekend wordt; geeft de stand van die bak terug */
  zet(soort, s, k, plek, sla = -1, n = SOORT[soort].n) {
    const { bak, draai } = SOORT[soort],
      A = {},
      B = {};
    let uit = null;
    for (let i = 0; i < n; i++) {
      const m = s - k * (i + 0.5) * bak;
      plek(m + k * draai, A);
      plek(m - k * draai, B);
      const h = Math.atan2(-(A.z - B.z), A.x - B.x),
        hel = Math.atan2(A.y - B.y, draai * 2),
        laatst = i === n - 1 && i && soort !== 'goederen';
      if (i === sla) {
        uit = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2, h, hel };
        continue;
      }
      const L = this.v[soort],
        v = soort === 'goederen' ? (i ? L[1 + ((i * 7 + (i >> 2)) % 4)] : L[0]) : i && !laatst ? L[1] : L[0],
        q = this.n.get(v) || 0;
      if (q >= v.cap) continue;
      this.n.set(v, q + 1);
      E.set(0, h + (laatst ? Math.PI : 0), laatst ? -hel : hel);
      M4.compose(P.set((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), Q.setFromEuler(E), EEN);
      v.leg(q, M4);
    }
    return uit;
  }
  /** een los model (coupé of cabine) op de stand van een bak zetten */
  leg(o, st) {
    o.position.set(st.x, st.y, st.z);
    o.rotation.set(0, st.h, st.hel, 'YZX');
  }
  klaar() {
    for (const k in this.v) for (const v of this.v[k]) v.klaar(this.n.get(v) || 0);
  }
}

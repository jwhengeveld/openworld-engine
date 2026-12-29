// Reizigerstreinen bouwen: van de maten in treintypes.js een kop of een tussenbak, dichtbij met alle details en ver weg een lichte uitvoering.
// Elke bak ligt met zijn neus naar +x, het midden op 0 en de railkop op hoogte 0. Ramen en kleurvlakken liggen als dunne vlakken op de huid; deuren schuiven in de shader.
import * as T from 'three';
import { G, patch } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { TYPE } from './soorten.js';
import { VORM, GEEL, BLAUW, WIT, ZWART, DAK } from './treintypes.js';

const STAAL = [0.24, 0.24, 0.25],
  SPLEET = 0.28;
/** wat een vlak is, voor de shader: lak, ruit van reizigers, ruit van de machinist, witte lamp, rode lamp, bestemming, nummer, deurblad en deurruit */
const LAK = 20,
  RUIT = 21,
  DONKER = 22,
  WITLICHT = 23,
  ROOD = 24,
  BORD = 25,
  NUMMER = 26,
  DEUR = 40,
  DEURRUIT = 41;

/** rechte lijnen door punten [y, waarde] */
const lijn = P => y => {
  if (y <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++)
    if (y <= P[i][0]) {
      const [a, u] = P[i - 1],
        [b, v] = P[i];
      return u + ((v - u) * (y - a)) / (b - a);
    }
  return P.at(-1)[1];
};
const kleurOp = (banen, y) => banen.find(q => y < q[0])[1],
  norm = v => {
    const l = Math.hypot(...v) || 1;
    return v.map(q => q / l);
  };
/** hoogtes van een vlak met ronde hoeken, met hoeveel het daar smaller is; `tussen`: hoogtes die erbij moeten omdat de huid er buigt */
function rijen(y0, y1, r, tussen = [], grof = false) {
  r = Math.min(r, (y1 - y0) / 2);
  const Y = [y0, y1];
  if (r > 0) for (const k of grof ? [1] : [0.12, 0.4, 1]) Y.push(y0 + r * k, y1 - r * k);
  for (const y of tussen) if (y > y0 + 0.01 && y < y1 - 0.01) Y.push(y);
  Y.sort((a, b) => a - b);
  return Y.filter((y, i) => !i || y - Y[i - 1] > 1e-4).map(y => {
    const d = Math.max(0, r - Math.min(y - y0, y1 - y));
    return [y, r - Math.sqrt(Math.max(0, r * r - d * d))];
  });
}
/** rooster van punten met hun richting; keer: het vlak kijkt de andere kant op */
function rooster(b, R, keer) {
  const o = b.p.length / 3,
    n = R[0].length;
  for (const r of R)
    for (const q of r) {
      b.p.push(...q.p);
      b.n.push(...q.n);
      b.c.push(...(q.kl || b.cc));
      b.r.push(...b.rm);
      b.a.push(b.part);
    }
  for (let i = 0; i < R.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = o + i * n + j,
        c = a + n;
      b.i.push(...(keer ? [a, c + 1, a + 1, a, c, c + 1] : [a, a + 1, c + 1, a, c + 1, c]));
    }
}
/** de rechte zijwand als vlak om op te tekenen */
class Wand {
  constructor(b, prof, licht) {
    this.b = b;
    this.W = lijn(prof);
    this.Y = prof.map(q => q[0]);
    this.licht = licht;
  }
  punt(x, y, s, off = 0) {
    const d = (this.W(y + 0.07) - this.W(y - 0.07)) / 0.14,
      [, ny, nz] = norm([0, -d, 1]);
    return { p: [x, y + ny * off, s * (this.W(y) + nz * off)], n: [0, ny, s * nz] };
  }
  /** vlak van x0 tot x1 en y0 tot y1 op beide zijden (of op zijde `zij`); scheef: zoveel schuift het per meter hoogte naar voren; bord: de kleur is de plek op de tekstplaat [u0, v0, u1, v1] */
  vlak(x0, x1, y0, y1, { r = 0, off = 0.006, kl, part = LAK, ruw = 0.3, schuif = 0, scheef = 0, bord, zij } = {}) {
    const { b } = this;
    b.part = part;
    b.mat(ruw, 0, schuif);
    if (kl) b.col(kl);
    if (this.licht) off *= 2.5;
    for (const s of zij ? [zij] : [1, -1])
      rooster(
        b,
        rijen(y0, y1, r, this.Y, this.licht).map(([y, in_]) =>
          [x0 + in_, x1 - in_].map((x, i) => {
            const q = this.punt(x + (y - y0) * scheef, y, s, off);
            if (bord) q.kl = [bord[s > 0 === !!i ? 2 : 0], bord[1] + ((bord[3] - bord[1]) * (y1 - y)) / (y1 - y0), 0];
            return q;
          })
        ),
        s < 0
      );
  }
}
/** Het gebogen vlak van een neus: op elke hoogte een halve superellips van de ene zijwand naar de andere. x0: waar de neus begint; k: 1 naar voren, -1 naar achteren */
class Neus {
  constructor(b, { prof, x0, lang, n, c, k = 1 }, licht) {
    Object.assign(this, { b, x0, lang, n, k, licht });
    this.W = lijn(prof);
    this.c = lijn(c);
    this.Y = [...new Set([...prof, ...c].map(q => q[0]))].sort((a, b) => a - b).filter((y, i, A) => !i || y - A[i - 1] > 0.03 || i === A.length - 1); // prettier-ignore
  }
  bij(y, f) {
    const c = Math.cos(f),
      s = Math.sin(f),
      r = (Math.abs(c) ** this.n + Math.abs(s) ** this.n) ** (-1 / this.n);
    return [this.x0 + this.k * (this.lang - this.c(y)) * r * s, y, this.W(y) * r * c];
  }
  /** hoek waaronder je op hoogte y dwars op plek z uitkomt */
  hoek(y, z) {
    const u = Math.min(0.9999, Math.abs(z) / this.W(y)),
      f = Math.atan2((1 - u ** this.n) ** (1 / this.n), u);
    return z < 0 ? Math.PI - f : f;
  }
  punt(y, f, off = 0) {
    const e = 0.05,
      top = this.Y.at(-1),
      a = this.bij(Math.min(top, y + e), f),
      o = this.bij(Math.max(this.Y[0], y - e), f),
      g = Math.max(0.0001, Math.min(Math.PI - 0.0001, f)),
      l = this.bij(y, Math.min(Math.PI, g + 0.03)),
      r = this.bij(y, Math.max(0, g - 0.03)),
      u = a.map((v, i) => v - o[i]),
      w = l.map((v, i) => v - r[i]);
    let n = norm([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
    if (n[0] * this.k < 0 || (Math.abs(n[0]) < 0.02 && n[2] * Math.cos(f) < 0)) n = n.map(v => -v);
    /* aan de zijkant loopt hij glad over in de wand */ const p = this.bij(y, f);
    return { p: p.map((v, i) => v + n[i] * off), n };
  }
  huid(banen, cols) {
    const { b, k } = this,
      Y = [...new Set([...this.Y, ...banen.map(q => q[0]).filter(y => y > this.Y[0] && y < this.Y.at(-1))])].sort((a, b) => a - b); // prettier-ignore
    b.part = LAK;
    b.mat(0.3);
    for (let i = 0; i < Y.length - 1; i++) {
      b.col(kleurOp(banen, (Y[i] + Y[i + 1]) / 2));
      rooster(
        b,
        [Y[i], Y[i + 1]].map(y => Array.from({ length: cols + 1 }, (_, j) => this.punt(y, (Math.PI * j) / cols))),
        k < 0
      );
    }
  }
  /** vlak op de neus: van z0 tot z1 op hoogte y0 tot y1; bz: halve breedte onder en boven als het symmetrisch om het midden ligt */
  vlak(y0, y1, z0, z1, { r = 0, off = 0.016, kl, part = LAK, ruw = 0.3, scheef = 0, cols = 12, bord } = {}) {
    const { b, k } = this;
    b.part = part;
    b.mat(ruw, 0, 0);
    if (kl) b.col(kl);
    if (this.licht) cols = Math.max(2, cols >> 1);
    r = Math.min(r, Math.abs((z1[0] ?? z1) - (z0[0] ?? z0)) * 0.48);
    const A = lijn([[y0, z0[0] ?? z0], [y1, z0[1] ?? z0]]), // prettier-ignore
      B = lijn([[y0, z1[0] ?? z1], [y1, z1[1] ?? z1]]); // prettier-ignore
    rooster(
      b,
      rijen(y0, y1, r, this.Y, this.licht).map(([y, in_]) => {
        const a = A(y) + in_,
          e = B(y) - in_,
          fa = this.hoek(y, e + scheef * (y - y0)),
          fe = this.hoek(y, a + scheef * (y - y0));
        return Array.from({ length: cols + 1 }, (_, j) => {
          const q = this.punt(y, fa + ((fe - fa) * j) / cols, off);
          if (bord) q.kl = [bord[0] + ((bord[2] - bord[0]) * j) / cols, bord[1] + ((bord[3] - bord[1]) * (y1 - y)) / (y1 - y0), 0]; // prettier-ignore
          return q;
        });
      }),
      k < 0
    );
  }
}
/** een draaistel, los van de bak: bij sommige treinen rusten er twee bakken op */
export function draaistel(licht) {
  const b = new GB();
  b.part = 1;
  b.col([0.07, 0.07, 0.075]).mat(0.75, 0.2);
  if (licht) {
    for (const s of [1, -1]) b.at(0, 0.6, s * 1.02).box(3.1, 0.3, 0.18);
    b.col(STAAL).mat(0.4, 0.6);
    for (const e of [-1.28, 1.28])
      for (const s of [1, -1]) b.at(e, 0.45, s * 0.8, Math.PI / 2).cyl(0.45, 0.45, 0.16, 8);
    return b.build();
  }
  for (const s of [1, -1]) {
    /* langsligger met een knik, asbussen, veren en demper */
    b.at(0, 0.66, s * 1.02).rbox(1.5, 0.2, 0.16, 0.04, 2);
    for (const e of [1, -1]) {
      b.at(e * 1.12, 0.57, s * 1.02, 0, 0, e * 0.16).rbox(0.95, 0.17, 0.15, 0.04, 2);
      b.col([0.12, 0.12, 0.125]);
      b.at(e * 1.28, 0.46, s * 1.03).rbox(0.3, 0.3, 0.2, 0.05, 2);
      b.col([0.3, 0.3, 0.31]).mat(0.45, 0.5);
      b.at(e * 1.28, 0.46, s * 1.14, Math.PI / 2).cyl(0.1, 0.1, 0.05, 14);
      b.col([0.16, 0.16, 0.165]).mat(0.6, 0.3);
      b.at(e * 0.5, 0.86, s * 1.02).cyl(0.13, 0.13, 0.24, 12);
      b.col([0.07, 0.07, 0.075]).mat(0.75, 0.2);
    }
    b.at(0, 0.8, s * 1.2, 0, 0, 0.1).box(0.9, 0.06, 0.06);
  }
  b.at(0, 0.62, 0).box(0.7, 0.24, 2);
  for (const e of [-1.28, 1.28]) {
    b.col(STAAL).mat(0.4, 0.7);
    b.at(e, 0.45, 0, Math.PI / 2).cyl(0.08, 0.08, 1.7, 10);
    for (const s of [1, -1]) {
      b.col(STAAL).mat(0.3, 0.85);
      b.at(e, 0.45, s * 0.76, Math.PI / 2).cyl(0.45, 0.45, 0.13, 26);
      b.col([0.13, 0.12, 0.115]).mat(0.7, 0.3);
      b.at(e, 0.45, s * 0.835, Math.PI / 2).cyl(0.36, 0.36, 0.02, 24);
      b.at(e, 0.45, s * 0.86, Math.PI / 2).cyl(0.13, 0.15, 0.05, 14);
    }
    b.col([0.09, 0.09, 0.095]).mat(0.7, 0.3);
    b.at(e * 0.56, 0.5, 0.1, Math.PI / 2).cyl(0.26, 0.26, 0.8, 14);
  }
  return b.build();
}
/** stroomafnemer op hoogte h van het dak: isolatoren, raam, schaar en sleepstuk tegen de rijdraad */
function stroomafnemer(b, x, h, licht) {
  const draad = 5.42,
    knie = h + (draad - h) * 0.56,
    n = licht ? 3 : 8;
  b.col([0.3, 0.06, 0.035]).mat(0.35);
  if (!licht) for (const e of [-0.6, 0.6]) for (const s of [1, -1]) b.at(x + e, h + 0.06, s * 0.55).cyl(0.05, 0.07, 0.2, 10); // prettier-ignore
  b.col([0.2, 0.05, 0.035]).mat(0.5, 0.4);
  for (const s of [1, -1]) {
    b.bar(x - 0.75, h + 0.18, s * 0.55, x + 0.75, h + 0.18, s * 0.55, 0.03, n);
    b.bar(x - 0.55, h + 0.22, s * 0.38, x + 0.95, knie, s * 0.28, 0.032, n);
    b.bar(x + 0.95, knie, s * 0.28, x - 0.25, draad, s * 0.42, 0.02, n);
  }
  b.col([0.09, 0.09, 0.095]).mat(0.5, 0.3);
  if (licht) return void b.at(x - 0.25, 5.47, 0).box(0.3, 0.05, 1.6);
  for (const e of [-0.75, 0.75]) b.bar(x + e, h + 0.18, -0.55, x + e, h + 0.18, 0.55, 0.03, 8);
  b.bar(x + 0.95, knie, -0.3, x + 0.95, knie, 0.3, 0.035, 8);
  for (const e of [-0.13, 0.13]) {
    b.at(x - 0.25 + e, 5.47, 0).rbox(0.06, 0.05, 1.1, 0.02, 2);
    for (const s of [1, -1]) b.bar(x - 0.25 + e, 5.47, s * 0.55, x - 0.25 + e, 5.32, s * 0.82, 0.018, 6);
  }
}
/** kasten op het dak: airco met roosters; [plaats, lengte, breedte, hoogte] */
function dakkast(b, [x, l, w, h], nok, licht) {
  b.col([0.27, 0.28, 0.285]).mat(0.7);
  if (licht) return void b.at(x, nok - 0.06 + h / 2, 0).box(l, h, w);
  b.at(x, nok - 0.06 + h / 2, 0).rbox(l, h, w, 0.06, 2);
  b.col([0.1, 0.105, 0.11]).mat(0.8);
  for (let i = -l / 2 + 0.3; i < l / 2 - 0.2; i += 0.2) b.at(x + i, nok - 0.055 + h, 0).box(0.08, 0.012, w * 0.72);
  for (const s of [1, -1]) b.at(x, nok - 0.04 + h / 2, (s * w) / 2).box(l * 0.8, h * 0.4, 0.02);
}
const DAKEN = {
  dubbeldekker: { kop: [[-9.4, 2.2, 1.1, 0.12], [3.6, 2.6, 1.1, 0.12]], mid: [[-9.6, 2.2, 1.1, 0.12], [5, 2.6, 1.1, 0.12]], arm: ['kop', -6.4] }, // prettier-ignore
  nieuw: { kop: [[4.2, 3.4, 1.7, 0.3], [-1.2, 4.6, 1.8, 0.34], [-7.6, 3.6, 1.7, 0.3]], mid: [[4.4, 4.2, 1.8, 0.34], [-0.6, 3, 1.7, 0.3]], arm: ['mid', -6.2] }, // prettier-ignore
  doorloop: { kop: [[0.6, 2.8, 1.4, 0.24], [-4.6, 2.2, 1.3, 0.2]], mid: [[5.4, 2.8, 1.4, 0.24], [0, 2.4, 1.3, 0.2]], arm: ['kop', -9.6] }, // prettier-ignore
  laagvloer: { kop: [[4.6, 2.6, 1.7, 0.4], [0.6, 3.6, 1.8, 0.42], [-5.6, 4.2, 1.8, 0.42]], mid: [[3.9, 4, 1.8, 0.42], [-0.4, 2.8, 1.7, 0.4]], arm: ['mid', -5.2] }, // prettier-ignore
  sprinter: { kop: [[4.2, 2.4, 1.6, 0.34], [-0.4, 4, 1.7, 0.36], [-5.6, 3, 1.6, 0.34]], mid: [[3.4, 3.6, 1.7, 0.36], [-0.6, 2.4, 1.6, 0.34]], arm: ['mid', -4.8] }, // prettier-ignore
  regio: { kop: [[4.4, 2.6, 1.7, 0.38], [-1, 4.6, 1.8, 0.4], [-6.6, 3, 1.6, 0.38]], mid: [[4, 4.2, 1.8, 0.4], [-0.4, 2.6, 1.6, 0.36]], arm: ['mid', -5] }, // prettier-ignore
};
/** verdeelt x0 tot x1 in ramen van ongeveer b breed met g ertussen */
function verdeel(x0, x1, b, g) {
  const n = Math.round((x1 - x0 + g) / (b + g)),
    w = (x1 - x0 + g) / n - g;
  return n < 1 || w < 0.45 ? [] : Array.from({ length: n }, (_, i) => [x0 + i * (w + g), x0 + i * (w + g) + w]);
}
function neusdelen(b, V, N, H, p, licht) {
  const g = V.gezicht,
    fijn = !licht,
    { ruit, masker, lamp, bord } = g;
  if (masker) N.vlak(masker.y0, masker.y1, [-masker.z0, -masker.z1], [masker.z0, masker.z1], { r: masker.r, kl: ZWART, ruw: 0.14, cols: 24 }); // prettier-ignore
  const voorruit = (S, q) => {
    S.vlak(q.y0, q.y1, [-q.z0, -q.z1], [q.z0, q.z1], { r: q.r, off: 0.032, kl: [0.02, 0.026, 0.032], part: DONKER, ruw: 0.05, cols: 22 }); // prettier-ignore
    if (q.stijl) S.vlak(q.y0, q.y1, -0.05, 0.05, { off: 0.046, kl: ZWART, cols: 2 });
    if (!fijn) return;
    b.part = 1;
    b.col([0.015, 0.015, 0.016]).mat(0.5);
    for (const s of [1, -1]) {
      const a = S.punt(q.y0 - 0.06, S.hoek(q.y0 - 0.06, s * 0.36), 0.07).p,
        o = S.punt(q.y0 + 0.5, S.hoek(q.y0 + 0.5, s * 0.5), 0.07).p,
        t = S.punt(q.y0 + 0.18, S.hoek(q.y0 + 0.18, s * 0.44), 0.06).p,
        e = S.punt(q.y1 - 0.12, S.hoek(q.y1 - 0.12, s * 0.56), 0.06).p;
      b.bar(...a, ...o, 0.014, 6);
      b.bar(...t, ...e, 0.01, 6);
    }
  };
  if (ruit) voorruit(N, ruit);
  if (H) voorruit(H, V.bult.ruit);
  if (bord) {
    N.vlak(bord.y - bord.h / 2 - 0.03, bord.y + bord.h / 2 + 0.03, -bord.b / 2 - 0.05, bord.b / 2 + 0.05, { r: 0.03, off: 0.03, kl: ZWART, ruw: 0.14 }); // prettier-ignore
    N.vlak(bord.y - bord.h / 2, bord.y + bord.h / 2, -bord.b / 2, bord.b / 2, { off: 0.042, part: BORD, ruw: 0.2, bord: [0, 0, 0.8, 1] }); // prettier-ignore
  }
  if (g.paneel) {
    /* de dichtgemaakte doorgang onder de cabine: een naad rondom en een vlak in het midden */ const { y0, y1, z } =
      g.paneel;
    N.vlak(y0, y1, -z - 0.035, z + 0.035, { r: 0.1, kl: ZWART, ruw: 0.7 });
    N.vlak(y0 + 0.035, y1 - 0.035, -z, z, { r: 0.08, off: 0.028, kl: GEEL });
  }
  if (g.streep)
    for (const s of [1, -1]) {
      const [a, e] = s > 0 ? [0.6, 1.36] : [-1.36, -0.6];
      N.vlak(2.02, 2.66, a, e, { off: 0.02, kl: BLAUW, cols: 8 });
    }
  if (g.opening) N.vlak(g.opening.y0, g.opening.y1, -g.opening.z, g.opening.z, { r: g.opening.r, kl: ZWART, ruw: 0.8 });
  // ---- lampen: wit en rood in één huis
  for (const s of [1, -1]) {
    const { y, z, b: w, h, r, scheef = 0, twee = 0 } = lamp,
      o = { scheef: -s * scheef, cols: 6 },
      Z = (c, m) => [s * c - m, s * c + m];
    N.vlak(y - h / 2 - 0.03, y + h / 2 + 0.03, ...Z(z - twee / 2, w / 2 + 0.03 + twee / 2), { ...o, r: r + 0.03, off: 0.03, kl: ZWART, ruw: 0.12 }); // prettier-ignore
    const m = twee ? w / 2 : w * 0.28;
    N.vlak(y - h / 2, y + h / 2, ...Z(twee ? z - twee : z - w / 2 + m, m), { ...o, r, off: 0.044, kl: [0.55, 0.55, 0.54], part: WITLICHT, ruw: 0.08 }); // prettier-ignore
    const k = twee ? w * 0.4 : w * 0.2;
    N.vlak(y - h * 0.36, y + h * 0.36, ...Z(twee ? z : z + w / 2 - k, k), { ...o, r: r * 0.8, off: 0.044, kl: [0.26, 0.015, 0.012], part: ROOD, ruw: 0.1 }); // prettier-ignore
  }
  if (g.top) (g.top.bult ? H : N).vlak(g.top.y - 0.05, g.top.y + 0.05, -0.12, 0.12, { r: 0.04, off: 0.044, kl: [0.55, 0.55, 0.54], part: WITLICHT, ruw: 0.1, cols: 4 }); // prettier-ignore
  if (!fijn) return;
  const [nz, ny, nb] = g.nummer;
  N.vlak(ny - nb / 6, ny + nb / 6, nz - nb / 2, nz + nb / 2, { off: 0.05, part: NUMMER, ruw: 0.3, cols: 4, bord: [0.8, 0, 1, 1] }); // prettier-ignore
  // ---- koppeling, baanruimer
  b.part = 1;
  b.col([0.06, 0.06, 0.065]).mat(0.65, 0.3);
  b.at(p - 0.14, 0.95, 0).rbox(0.55, 0.24, 0.34, 0.05, 2);
  b.col(STAAL).mat(0.4, 0.7);
  b.at(p + 0.15, 0.97, 0).rbox(0.12, 0.32, 0.32, 0.05, 2);
  b.col([0.03, 0.03, 0.033]).mat(0.8);
  for (const s of [1, -1]) b.at(p - 0.95, 0.42, s * 0.52, 0, s * 0.3, 0).box(0.06, 0.34, 1.05);
  if (V.prof[0][0] > 0.6) b.at(p - 1.15, 0.76, 0).box(0.3, 0.5, 1.9);
}
/** Een bak van dit type; kop is met neus en cabine, licht is de uitvoering voor ver weg */
export function reizigersbak(type, kop, licht = false) {
  const b = new GB(),
    t = TYPE[type],
    V = VORM[type],
    L = kop ? t.kop : t.mid,
    p = L / 2,
    { prof, vloer, deur, neus, vrij } = V,
    w = new Wand(b, prof, licht),
    onder = prof[0][0],
    nok = prof.at(-1)[0],
    a = -p + SPLEET,
    e = kop ? p - neus.lang : p - SPLEET,
    deuren = kop ? deur.kop : deur.mid,
    open = [t.draai[kop ? 0 : 2] || p, kop ? t.draai[1] || -p : -(t.draai[2] || p)],
    hb = deur.b / 2;
  // ---- de huid: tussen de deuren door, en open boven de draaistellen
  const X = [a, e],
    Y = [...prof.map(q => q[0]), ...V.banen.map(q => q[0]).filter(y => y < nok)],
    voeg = (A, van, tot, ...q) => q.forEach(v => v > van + 0.01 && v < tot - 0.01 && A.push(v));
  for (const d of deuren) voeg(X, a, e, d - hb, d + hb);
  if (vrij) for (const o of open) voeg(X, a, e, o - 1.95, o + 1.95);
  voeg(Y, onder, nok, deur.y0, deur.y1, vrij);
  const uniek = A => A.sort((q, r) => q - r).filter((v, i, B) => !i || v - B[i - 1] > 0.004),
    XX = uniek(X),
    YY = uniek(Y);
  b.part = LAK;
  for (let j = 0; j < YY.length - 1; j++) {
    const y = (YY[j] + YY[j + 1]) / 2;
    if (y > nok) break;
    b.col(kleurOp(V.banen, y)).mat(0.3);
    for (let i = 0; i < XX.length - 1; i++) {
      const x = (XX[i] + XX[i + 1]) / 2;
      if (y > deur.y0 && y < deur.y1 && deuren.some(d => Math.abs(x - d) < hb)) continue;
      if (y < vrij && open.some(o => Math.abs(x - o) < 1.95)) continue;
      for (const s of [1, -1])
        rooster(
          b,
          [YY[j], YY[j + 1]].map(q => [XX[i], XX[i + 1]].map(x => w.punt(x, q, s))),
          s < 0
        );
    }
  }
  // ---- donkere raamband en andere kleurvlakken
  const eindband = kop ? e + 0.02 : e;
  if (V.band && !licht) {
    let x = a + 0.35;
    for (const d of [...deuren, kop ? eindband + hb : e - 0.35 + hb]) {
      w.vlak(x, d - hb, V.band.y0, V.band.y1, { off: 0.008, kl: V.band.kl, ruw: 0.2 });
      x = d + hb;
    }
  } else if (V.band) w.vlak(a, eindband, V.band.y0, V.band.y1, { off: 0.004, kl: V.band.kl, ruw: 0.2 });
  if (type === 'dubbeldekker') {
    /* twee blauwe banen langs de rijen ramen, die bij de deuren in elkaar overlopen */ const van = deuren[0] + hb,
      tot = deuren[1] - hb;
    w.vlak(van, tot, 2.84, 3.82, { off: 0.008, kl: BLAUW });
    w.vlak(van, tot, 0.96, 1.88, { off: 0.008, kl: BLAUW });
    for (const [x, k] of [[van, 1], [tot, -1]]) w.vlak(k > 0 ? x : x - 1.1, k > 0 ? x + 1.1 : x, 1.88, 2.84, { off: 0.008, kl: BLAUW }); // prettier-ignore
    if (kop) w.vlak(tot + deur.b + 0.16, tot + deur.b + 0.75, 0.62, 3.9, { off: 0.008, kl: BLAUW, scheef: -0.12 });
  }
  if (type === 'doorloop' && kop) w.vlak(e - 1.5, e - 1.05, 1.8, 3.06, { off: 0.012, kl: GEEL, scheef: 0.28 });
  if (V.strepen) {
    /* schuine witte strepen aan het eind van de bak */ const o = kop ? e - 1.35 : p - 2.0;
    if (kop) {
      w.vlak(e - 0.75, e + 0.01, 0.56, 3.12, { off: 0.012, kl: GEEL });
      for (const q of [0, 0.42]) w.vlak(o - 0.35 + q, o - 0.12 + q, 1.42, 3.1, { off: 0.016, kl: WIT, scheef: 0.3 });
    }
  }
  if (type === 'sprinter' && kop) w.vlak(e - 1.35, e + 0.01, 0.6, 3.1, { off: 0.012, kl: GEEL });
  if (type === 'nieuw')
    for (const d of deuren) w.vlak(d + hb + 0.05, d + hb + 0.3, 0.7, 3.02, { off: 0.012, kl: BLAUW });
  // ---- ramen, per stuk tussen de deuren
  const glas = (x0, x1, q) => {
    if (!licht)
      w.vlak(x0 - 0.035, x1 + 0.035, q.y0 - 0.035, q.y1 + 0.035, { r: 0.13, off: 0.016, kl: ZWART, ruw: 0.5 });
    w.vlak(x0, x1, q.y0, q.y1, {
      r: licht ? 0 : 0.1,
      off: 0.02,
      kl: [q.vloer / 10, q.dak / 10, 0.5],
      part: RUIT,
      ruw: 0.05,
    });
  };
  const grens = [a + 0.5, ...deuren.flatMap(d => [d - hb - 0.34, d + hb + 0.34]), kop ? p - V.voor : e - 0.5];
  for (let i = 0; i < grens.length; i += 2) {
    const eind = !i || i === grens.length - 2;
    for (const q of deuren.length > 1 && !eind ? V.raam.binnen : V.raam.eind)
      for (const [x0, x1] of verdeel(grens[i], grens[i + 1], q.b, q.g)) glas(x0, x1, q);
  }
  if (kop && V.cab) {
    const c = V.cab,
      x0 = p - c.x0,
      x1 = Math.min(p - c.x1, e - 0.05);
    w.vlak(x0, x1, c.y0, c.y1, { r: 0.12, off: 0.024, kl: [0.02, 0.026, 0.032], part: DONKER, ruw: 0.05 });
  }
  // ---- deuren: omlijsting, bladen met een ruit en rubber ertussen
  for (const d of deuren) {
    const { y0, y1 } = deur;
    if (!licht) {
      for (const s of [-1, 1]) w.vlak(d + s * (hb + 0.07) - 0.07, d + s * (hb + 0.07) + 0.07, y0 - 0.04, y1 + 0.1, { off: 0.014, kl: deur.om }); // prettier-ignore
      w.vlak(d - hb, d + hb, y1, y1 + 0.1, { off: 0.014, kl: deur.om });
      w.vlak(d + hb + 0.17, d + hb + 0.25, vloer + 0.98, vloer + 1.14, { r: 0.03, off: 0.024, kl: WIT });
    }
    for (const k of deur.enkel ? [0] : [-1, 1]) {
      const [x0, x1] = k ? [Math.min(d, d + k * hb), Math.max(d, d + k * hb)] : [d - hb, d + hb],
        schuif = k ? k * hb * 0.96 : -deur.b * 0.97;
      w.vlak(x0, x1, y0, y1, { off: 0, kl: deur.kl, part: DEUR, schuif });
      w.vlak(x0 + 0.13, x1 - 0.13, vloer + 0.72, y1 - 0.2, { r: licht ? 0 : 0.08, off: 0.012, kl: [0.03, 0.04, 0.045], part: DEURRUIT, schuif, ruw: 0.05 }); // prettier-ignore
      if (licht) continue;
      for (const x of [x0, x1 - 0.022])
        w.vlak(x, x + 0.022, y0, y1, { off: 0.012, kl: ZWART, part: DEUR, schuif, ruw: 0.8 });
    }
    /* bestemming naast de deur, boven de ramen */ const by = Math.min(V.banen.at(-2)[0] - 0.1, y1 + (type === 'dubbeldekker' ? -0.75 : 0.02)); // prettier-ignore
    if (!licht && d > 0 === deuren.at(-1) > 0) {
      const x0 = type === 'dubbeldekker' ? d - hb - 2.05 : d - hb - 1.95;
      w.vlak(x0 - 0.03, x0 + 1.63, by - 0.23, by + 0.03, { r: 0.03, off: 0.026, kl: ZWART, ruw: 0.15 });
      w.vlak(x0, x0 + 1.6, by - 0.2, by, { off: 0.034, part: BORD, ruw: 0.2, bord: [0, 0, 0.8, 1] });
    }
  }
  if (!licht) w.vlak(a + 2.5, a + 3.1, onder + 0.42, onder + 0.62, { off: 0.03, part: NUMMER, bord: [0.8, 0, 1, 1] });
  // ---- neus
  if (kop) {
    const N = new Neus(b, { prof, x0: e, ...neus }, licht);
    N.huid(neus.banen, licht ? 12 : 36);
    let H = null;
    if (V.bult) {
      const u = V.bult,
        x1 = p - u.x - u.lang + u.lang * 0,
        x0 = x1 - u.recht,
        W2 = new Wand(b, u.prof, licht);
      H = new Neus(b, { prof: u.prof, x0: x1, lang: u.lang, n: u.n, c: u.c }, licht);
      H.huid(u.banen, licht ? 10 : 28);
      new Neus(b, { prof: u.prof, x0, lang: u.achter, n: u.n, c: u.ca, k: -1 }, licht).huid(u.banen, licht ? 8 : 20);
      const YB = [...new Set([...u.prof.map(q => q[0]), u.banen[0][0]])].sort((q, r) => q - r);
      b.part = LAK;
      b.mat(0.3);
      for (let j = 0; j < YB.length - 1; j++) {
        b.col(kleurOp(u.banen, (YB[j] + YB[j + 1]) / 2));
        for (const s of [1, -1]) rooster(b, [YB[j], YB[j + 1]].map(q => [x0, x1].map(x => W2.punt(x, q, s))), s < 0); // prettier-ignore
      }
      W2.vlak(x0 + u.zij.x0, x0 + u.zij.x1, u.zij.y0, u.zij.y1, { r: 0.1, off: 0.02, kl: [0.02, 0.026, 0.032], part: DONKER, ruw: 0.05 }); // prettier-ignore
    }
    neusdelen(b, V, N, H, p, licht);
  }
  // ---- dichte kopwand en de balg naar de volgende bak
  b.part = 1;
  b.mat(0.9);
  const rond = prof.filter(q => q[0] > 0.7),
    schijf = (x, s, k, kl) => {
      b.col(kl);
      rooster(b, rond.map(([y, z]) => [-1, 1].map(m => ({ p: [x, 2.3 + (y - 2.3) * k, m * z * k], n: [s, 0, 0] }))), s > 0); // prettier-ignore
    };
  for (const s of kop ? [-1] : [1, -1]) {
    schijf(s * (p - SPLEET), s, 1, [0.05, 0.05, 0.055]);
    const n = licht ? 1 : 4;
    for (let i = 0; i < n; i++) {
      const x0 = s * (p - SPLEET + (i * SPLEET) / n),
        x1 = s * (p - SPLEET + ((i + 1) * SPLEET) / n),
        k = i % 2 ? 0.88 : 0.93;
      b.col(i % 2 ? [0.02, 0.02, 0.022] : [0.045, 0.045, 0.05]);
      for (const m of [1, -1])
        rooster(
          b,
          rond.map(([y, z]) => [x0, x1].map(x => ({ p: [x, 2.3 + (y - 2.3) * k, m * z * k], n: [0, y > 3.4 ? 0.8 : 0, m * (y > 3.4 ? 0.6 : 1)] }))), // prettier-ignore
          s * m < 0
        );
    }
  }
  // ---- onderkant: een donkere plaat, en tussen de draaistellen de bak of losse kasten
  b.col([0.05, 0.05, 0.055]).mat(0.85);
  const kopv = kop ? e + neus.lang * 0.35 : e;
  b.at((a + kopv) / 2, vloer - 0.05, 0).box(kopv - a, 0.08, 2.6);
  const l0 = open[1] + 2,
    l1 = open[0] - 2;
  if (vrij) b.at((l0 + l1) / 2, (onder + vloer) / 2, 0).box(l1 - l0, vloer - onder - 0.06, prof[0][1] * 2 - 0.06);
  else
    for (const [x, l, h] of [
      [0.2, 2.1, 0.5],
      [2.6, 1.2, 0.42],
      [4.1, 2.5, 0.52],
      [7, 1.5, 0.4],
      [8.8, 2.4, 0.5],
      [11.5, 1.9, 0.45],
    ])
      // prettier-ignore
      for (const s of [1, -1]) {
        if (l0 + x + l > l1) continue;
        b.col([0.105, 0.11, 0.115]).mat(0.75, 0.15);
        if (licht) {
          b.at(l0 + x + l / 2, vloer - 0.18 - h / 2, s * 0.82).box(l, h, 0.78);
          continue;
        }
        b.at(l0 + x + l / 2, vloer - 0.18 - h / 2, s * 0.82).rbox(l, h, 0.78, 0.04, 2);
        b.col([0.16, 0.165, 0.17]);
        for (let i = 0.3; i < l - 0.15; i += 0.42) b.at(l0 + x + i, vloer - 0.18 - h / 2, s * 1.215).box(0.3, h * 0.55, 0.02); // prettier-ignore
      }
  // ---- wat je door een open deur ziet: vloer, stangen, tussenwanden en een bank
  if (!licht)
    for (const d of deuren) {
      b.col([0.13, 0.14, 0.15]).mat(0.85);
      b.at(d, vloer, 0).box(deur.b + 1.2, 0.03, 2.7);
      b.col([0.2, 0.22, 0.25]).mat(0.8);
      const h = deur.y1 - vloer + 0.1;
      for (const k of [1, -1]) b.at(d + k * (hb + 0.3), vloer + h / 2, 0).box(0.05, h, 2.62);
      b.at(d, vloer + h, 0).box(deur.b + 0.6, 0.04, 2.6);
      b.col([0.8, 0.5, 0.03]).mat(0.35);
      for (const s of [1, -1]) b.at(d + hb * 0.8, vloer + h / 2, s * 0.7).cyl(0.018, 0.018, h, 8);
      b.col([0.02, 0.05, 0.16]).mat(0.95);
      b.at(d, vloer + 0.46, 0).rbox(0.44, 0.12, 0.9, 0.04, 2);
    }
  // ---- het dak
  const D = DAKEN[type];
  for (const q of D[kop ? 'kop' : 'mid']) dakkast(b, q, nok, licht);
  if (!licht) {
    b.col([0.18, 0.185, 0.19]).mat(0.85);
    for (const s of [1, -1]) b.at((a + e) / 2 - 0.4, nok - 0.03, s * 0.42).box(e - a - 1.4, 0.03, 0.07);
  }
  if (D.arm[0] === (kop ? 'kop' : 'mid')) stroomafnemer(b, D.arm[1], nok, licht);
  return b.build();
}

// ================= teksten: van elke trein die rijdt één regel, met de bestemming en het nummer
const REGELS = 16,
  RH = 64,
  RB = 640;
let cv = null,
  c2 = null,
  plaat = null,
  volgend = 0;
const regels = new Map();
function doek() {
  if (plaat) return plaat;
  cv = document.createElement('canvas');
  cv.width = RB;
  cv.height = REGELS * RH;
  c2 = cv.getContext('2d');
  c2.fillStyle = '#000';
  c2.fillRect(0, 0, RB, cv.height);
  plaat = new T.CanvasTexture(cv);
  plaat.anisotropy = 4;
  return plaat;
}
/** nummer van de regel met deze bestemming en dit treinnummer; de oudste regel maakt plaats voor een nieuwe */
export function regelVan(tekst, nummer) {
  const k = `${tekst}|${nummer}`;
  if (regels.has(k)) return regels.get(k);
  doek();
  const i = volgend++ % REGELS,
    y = i * RH;
  for (const [q, j] of regels) if (j === i) regels.delete(q);
  regels.set(k, i);
  c2.fillStyle = '#000';
  c2.fillRect(0, y, RB, RH);
  c2.fillStyle = '#fff';
  c2.textBaseline = 'middle';
  c2.textAlign = 'center';
  let px = 50;
  do c2.font = `bold ${px}px Overpass, Arial, sans-serif`;
  while (c2.measureText(tekst).width > RB * 0.8 - 20 && (px -= 2) > 18);
  c2.fillText(tekst, RB * 0.4, y + RH / 2 + 3);
  c2.font = 'bold 48px Overpass, Arial, sans-serif';
  c2.fillText(nummer, RB * 0.9, y + RH / 2 + 3, RB * 0.19);
  plaat.needsUpdate = true;
  return i;
}
// ================= het ene materiaal voor alle treinen
const TEKEN = /* glsl */ `varying vec3 vO,vNO,vRM; varying vec4 vI; varying float vP; uniform sampler2D tB; float gR,gM; vec3 gE;`;
const KLEUR = /* glsl */ `gE=vec3(0.); gR=vRM.x; gM=vRM.y; int pt=int(vP+.5); vec3 o=vO,c=vColor.rgb; float voor=step(0.,vI.z),nacht=uNight; vec2 tu=vec2(vColor.r,1.-(floor(vI.w+.5)+vColor.g)/${REGELS}.); float tk=texture(tB,tu).r;
float px=max(length(vec2(length(dFdx(o)),length(dFdy(o)))),.0005);
if(pt==20){
  /* naden in de beplating en vuil van onderaf */ float nd=abs(fract(o.x/3.5+.25)-.5)*3.5; c*=1.-.35*(1.-smoothstep(.004,.004+px,nd))*step(o.y,1.95)*step(px,.05);
  float vuil=smoothstep(1.5,.6,o.y)*(.30+.60*fbm(vec2(o.x*.9,o.y*2.2)))+smoothstep(3.3,3.8,o.y)*.5*fbm(vec2(o.x*1.4,o.z*2.)); c=mix(c,vec3(.085,.070,.055),clamp(vuil,0.,1.)*.36); gR+=.25*vuil;
  if(!gl_FrontFacing){ c=o.y<1.9?vec3(.05,.07,.11):vec3(.17,.17,.16); gR=.8; gE=vec3(.03,.028,.024)+vec3(.10,.085,.06)*nacht; } }
else if(pt==21){
  /* achter het glas: banken tegen de onderkant, een lichte wand en 's avonds lampen langs het plafond */ float vl=vColor.r*10.,pl=vColor.g*10.,h=(o.y-vl)/(pl-vl); float bk=fract(o.x/.92+.25*step(0.,o.z)); float rug=(1.-smoothstep(.30,.34,abs(bk-.5)))*step(h,.52+.03*sin(floor(o.x/.92)*2.7)); float hf=(1.-smoothstep(.16,.20,abs(bk-.5)))*step(h,.60);
  c=mix(vec3(.028,.036,.042),vec3(.080,.086,.088),smoothstep(.45,.85,h)); c=mix(c,vec3(.012,.030,.080),max(rug,0.)); c=mix(c,vec3(.10,.085,.02),hf*step(.52,h)); float la=smoothstep(.80,.86,h)*(1.-smoothstep(.90,.95,h)); gE=vec3(1.,.82,.56)*mix(.40+.35*h,.10,rug)*nacht+vec3(1.,.90,.70)*la*(.10+.9*nacht); gR=.05; }
else if(pt==22){ c=mix(c,c*2.1,smoothstep(-.3,.9,vNO.y)); gE=vec3(.10,.13,.16)*.35*nacht; }
else if(pt==23){ gE=vec3(1.,.96,.88)*voor*(1.8+nacht*7.); }
else if(pt==24){ gE=vec3(1.,.03,.015)*(1.-voor)*(1.6+nacht*2.6); }
else if(pt==25){ vec3 am=vec3(1.,.56,.08); c=vec3(.010)+am*tk*.35; gE=am*tk*(.75+.6*nacht); gR=.25; }
else if(pt==26){ if(tk<.35)discard; c=vec3(.012,.014,.018); gR=.4; if(vNO.x<.2)c=vec3(.50); }
else if(pt==40){ if(!gl_FrontFacing)c=vec3(.13,.14,.16); }
else if(pt==41){ gE=vec3(1.,.82,.56)*.36*nacht; gR=.05; }
else c*=.80+.36*fbm(o.xy*2.3+o.z);
diffuseColor.rgb=c;`;
let stof = null;
export const bakStof = () =>
  (stof ||= patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }), {
    key: 'treinbak',
    refl: G.q?.simpel ? undefined : '1.',
    snow: '.6',
    envK: '(gR<.2?1.:.6)',
    uniforms: { tB: { value: doek() } },
    vHead:
      'attribute vec3 aRM; attribute float aP; attribute vec4 iO; varying vec3 vO,vNO,vRM; varying vec4 vI; varying float vP;',
    vNormal: 'vNO=normal;',
    /* iO: hoe ver de deuren aan +z en aan -z open zijn, of deze kop voorop (1) of achteraan (-1) rijdt, en de regel op de tekstplaat. Bij een deur is aRM.z hoe ver het blad opzij schuift */ vBegin:
      'vO=position;vRM=aRM;vP=aP;vI=iO; { int dp=int(aP+.5); if(dp==40||dp==41){ float op=position.z>0.?iO.x:iO.y; transformed.z+=sign(position.z)*.085*smoothstep(0.,.25,op); transformed.x+=smoothstep(.12,1.,op)*aRM.z; } }',
    fHead: TEKEN,
    fColor: KLEUR,
    fRough: 'roughnessFactor=clamp(mix(gR,gR*.55,uWet),.03,1.);',
    fEmis: 'metalnessFactor=gM; totalEmissiveRadiance+=gE+diffuseColor.rgb*lampLight(vW,.6);',
  }));

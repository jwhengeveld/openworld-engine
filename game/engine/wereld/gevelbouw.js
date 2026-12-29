// De bouwdoos voor gevels: blokken en vlakken in een net, en de kleuren.
// Draait in de hulpdraad (tegelwerk.js), dus zonder three.js. De maten zijn die van de gevelshader in gevelstijl.js.
import { SZ } from './gevel.js';

export const fr = Math.fround,
  /** het deel van x achter de komma */
  fract = x => x - Math.floor(x),
  /** vaste schijnbaar toevallige waarde tussen 0 en 1 uit getal p */
  h11 = p => {
    p = fr(fract(fr(fr(p) * fr(0.1031))));
    p = fr(p * fr(p + fr(33.33)));
    p = fr(p * fr(p + p));
    return fract(p);
  };
//            0    1    2    3    4    5    6   7   8   9   10  11  12   verdiepingshoogte, stramien, raambreedte, raamhoogte, borstwering
export const STY = [
  [3.1, 2.1, 1, 1.75, 0.75],
  [2.75, 2.75, 2.05, 1.32, 0.9],
  [2.8, 2.3, 1.25, 1.5, 0.85],
  [3, 2.2, 1.25, 2.2, 0.35],
  [2.8, 3.4, 2.7, 1.55, 0.85],
  [3, 3, 1.9, 2.35, 0.25],
  [3.5, 1.8, 1.62, 1.95, 0.95],
  [4, 3.6, 3.2, 2.9, 0.35],
  [4.5, 6, 2.4, 1.1, 2.4],
  [2.6, 3, 0, 0, 1],
  [4, 1.5, 1.44, 3.55, 0.2],
  [3.7, 2.4, 2.2, 1.9, 0.95],
  [9, 4.2, 1.5, 5.5, 2],
];
/** Losse deur in een gevel zonder rijtjesstramien. k = 0 tot en met 15 kiest de plek; geeft het midden c en de breedte b. Zelfde regel als deurM() in gevelstijl.js. */
export function losseDeur(W, s, k) {
  if (s === 8 || s === 9) return { c: W < 2.4 ? W / 2 : 0.9 + ((W - 1.8) * k) / 15, b: 1 };
  const ssp = STY[s] ? STY[s][1] : 3,
    m = W < ssp * 1.4 ? 0.1 : 0.35,
    nc = Math.max(1, Math.floor((W - 2 * m) / ssp + 0.35)),
    cw = (W - 2 * m) / nc;
  return {
    c: m + (Math.floor((k / 15) * (nc - 1) + 0.5) + 0.5) * cw,
    b: s <= 3 ? Math.min(1.02, cw - 0.2) : Math.min(s < 6 ? cw - 0.3 : cw - 0.12, 1.9),
  };
}
/** de deur die een schuur aan de straat al heeft: een garagedeur of een houten deur. Zelfde regel als in de gevelshader */
export function schuurDeur(W, sd) {
  const hs = h11(sd * 2.31 + 0.7);
  if (W > 4.2 || (W > 3 && hs < 0.35)) return { c: W / 2, b: W - 0.5, garage: true };
  return { c: hs < 0.5 ? 0.81 : W - 0.81, b: 0.92, garage: false };
}
// ---- snelle bouwer: blokken in een eigen assenstelsel
/** snelle bouwer van blokken en vlakken in een eigen assenstelsel */
export class Bk {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.r = [];
    this.i = [];
  }
  frame(o, a, b, d) {
    this.o = o;
    this.a = a;
    this.b = b;
    this.d = d;
    const cx = a[1] * b[2] - a[2] * b[1],
      cy = a[2] * b[0] - a[0] * b[2],
      cz = a[0] * b[1] - a[1] * b[0];
    this.f = cx * d[0] + cy * d[1] + cz * d[2] < 0;
    return this;
  }
  col(c, r = 0.6, m = 0, e = 0) {
    this.cc = c;
    this.rr = [r, m, e];
    return this;
  }
  pt(u, v, w) {
    const { o, a, b, d } = this;
    return [
      o[0] + a[0] * u + b[0] * v + d[0] * w,
      o[1] + a[1] * u + b[1] * v + d[1] * w,
      o[2] + a[2] * u + b[2] * v + d[2] * w,
    ];
  }
  quad(A, B, C, D) {
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1,
      s = this.f ? -1 : 1,
      o = this.p.length / 3;
    n = [(n[0] / l) * s, (n[1] / l) * s, (n[2] / l) * s];
    this.p.push(...A, ...B, ...C, ...D);
    for (let k = 0; k < 4; k++) {
      this.n.push(n[0], n[1], n[2]);
      this.c.push(this.cc[0], this.cc[1], this.cc[2]);
      this.r.push(this.rr[0], this.rr[1], this.rr[2]);
    }
    this.f ? this.i.push(o, o + 2, o + 1, o, o + 3, o + 2) : this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // hoeken: onder (4) en boven (4), tegen de klok in van voren gezien
  hex(q, back = true) {
    const [a, b, c, d, e, f, g, h] = q;
    /* a b c d voorvlak, e f g h achtervlak */ this.quad(a, b, c, d);
    if (back) this.quad(f, e, h, g);
    this.quad(b, f, g, c);
    this.quad(e, a, d, h);
    this.quad(d, c, g, h);
    this.quad(e, f, b, a);
  }
  box(u0, u1, v0, v1, w0, w1, back = false) {
    const p = (u, v, w) => this.pt(u, v, w);
    this.hex(
      [
        p(u0, v0, w1),
        p(u1, v0, w1),
        p(u1, v1, w1),
        p(u0, v1, w1),
        p(u0, v0, w0),
        p(u1, v0, w0),
        p(u1, v1, w0),
        p(u0, v1, w0),
      ],
      back
    );
    return this;
  }
  pipe(u, w, v0, v1, r, n = 7) {
    const o = this.p.length / 3;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * 6.2832,
        c = Math.cos(a),
        s = Math.sin(a),
        N = [this.a[0] * c + this.d[0] * s, this.a[1] * c + this.d[1] * s, this.a[2] * c + this.d[2] * s];
      for (const v of [v0, v1]) {
        this.p.push(...this.pt(u + c * r, v, w + s * r));
        this.n.push(...N);
        this.c.push(...this.cc);
        this.r.push(...this.rr);
      }
      if (k < n) {
        const q = o + k * 2;
        this.f ? this.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) : this.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
    if (this.cap !== false) {
      const c0 = this.p.length / 3;
      this.p.push(...this.pt(u, v1, w));
      this.n.push(...this.b);
      this.c.push(...this.cc);
      this.r.push(...this.rr);
      for (let k = 0; k < n; k++) {
        const q = o + k * 2 + 1;
        this.f ? this.i.push(c0, q, q + 2) : this.i.push(c0, q + 2, q);
      }
    }
    return this;
  }
  build() {
    return this.i.length
      ? {
          p: new Float32Array(this.p),
          n: new Float32Array(this.n),
          c: new Float32Array(this.c),
          r: new Float32Array(this.r),
          ix: new Uint32Array(this.i),
        }
      : null;
  }
}
export const DOEK = [
    [0.72, 0.26, 0.03],
    [0.55, 0.44, 0.24],
    [0.05, 0.22, 0.12],
    [0.05, 0.12, 0.32],
    [0.5, 0.05, 0.04],
    [0.62, 0.58, 0.48],
  ],
  ANT = [0.035, 0.038, 0.042],
  PV = [0.014, 0.018, 0.032],
  WIT = [0.62, 0.61, 0.57],
  ZINK = [0.3, 0.31, 0.32],
  GROEN = [
    [0.05, 0.14, 0.03],
    [0.08, 0.2, 0.04],
    [0.03, 0.1, 0.04],
  ],
  BLOEM = [
    [0.75, 0.05, 0.08],
    [0.85, 0.55, 0.05],
    [0.75, 0.2, 0.55],
    [0.8, 0.78, 0.72],
    [0.4, 0.12, 0.6],
  ];
/** kiest uit lijst a met een getal h tussen 0 en 1 */
export const pick = (a, h) => a[Math.min(a.length - 1, (h * a.length) | 0)];
/** bouwt een plantje van toevallig geplaatste blaadjes op plek u, v, w */
export function plant(b, u, v, w, h, sc = 1) {
  const c = pick(GROEN, h11(h)),
    n = 16;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + h,
      r = (0.05 + 0.16 * h11(h + k * 1.7)) * sc,
      y = v + (0.06 + 0.36 * h11(h + k * 2.9)) * sc,
      l = 0.1 * sc,
      x = u + Math.cos(a) * r,
      z = w + Math.sin(a) * r,
      s = 0.7 + 0.6 * h11(h + k);
    b.col([c[0] * s, c[1] * s, c[2] * s], 0.85);
    const dx = Math.cos(a),
      dz = Math.sin(a),
      A = b.pt(x - dx * 0.02, y - l * 0.5, z - dz * 0.02),
      B = b.pt(x - dz * l * 0.45, y + l * 0.2, z + dx * l * 0.45),
      C = b.pt(x + dx * l * 0.8, y + l * 0.75, z + dz * l * 0.8),
      D = b.pt(x + dz * l * 0.45, y + l * 0.2, z - dx * l * 0.45);
    b.quad(A, B, C, D);
    b.quad(A, D, C, B);
  }
  if (SZ !== 'winter') {
    b.col(pick(BLOEM, h11(h + 5)), 0.8);
    for (let k = 0; k < 6; k++) {
      const a = h11(h + k * 3.1) - 0.5,
        d = h11(h + k * 4.3) - 0.5,
        y = v + (0.32 + h11(h + k) * 0.22) * sc,
        q = 0.032 * sc;
      for (const f of [0, 1]) {
        const p = [
          b.pt(u + a * 0.36 * sc - q, y, w + d * 0.32 * sc),
          b.pt(u + a * 0.36 * sc, y + 0.01, w + d * 0.32 * sc + q),
          b.pt(u + a * 0.36 * sc + q, y, w + d * 0.32 * sc),
          b.pt(u + a * 0.36 * sc, y - 0.01, w + d * 0.32 * sc - q),
        ];
        f ? b.quad(p[0], p[3], p[2], p[1]) : b.quad(...p);
      }
    }
  }
}

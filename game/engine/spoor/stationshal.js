// Stationsgebouwen: van een dorpsgebouw met een zadeldak tot de tien grote stations, die elk een eigen vorm hebben zodat je ze herkent.
// Maten: u langs het spoor vanaf het midden, w van het spoor af de stad in, y omhoog vanaf het land.
import { S } from './vel.js';

const STEEN = [
    [0.27, 0.1, 0.06],
    [0.33, 0.16, 0.1],
    [0.36, 0.27, 0.17],
    [0.24, 0.13, 0.1],
  ],
  WIT = [0.62, 0.6, 0.55],
  LEI = [0.075, 0.08, 0.09],
  PAN = [0.24, 0.085, 0.05],
  STAAL = [0.13, 0.17, 0.18],
  LICHT = [0.42, 0.45, 0.46],
  RUIT = [0.16, 0.24, 0.27];
/** lengte langs het spoor, diepte en hoogte per gebouw */
export const MAAT = {
  '': [0, 0, 0],
  dorp: [22, 9, 5],
  kiosk: [16, 7, 4.4],
  middel: [58, 13, 8],
  glas: [64, 20, 12],
  golf: [130, 34, 15],
  paleis: [190, 26, 17],
  punt: [120, 44, 24],
  kubus: [104, 40, 22],
  klokkentoren: [110, 18, 10],
  wit: [120, 16, 11],
  schelp: [96, 34, 17],
  achtkant: [104, 18, 11],
  vierkant: [92, 15, 10],
  ring: [70, 24, 13],
};
export class Raam {
  constructor(V, P, plek) {
    Object.assign(this, { V, P, ...plek, h: P.p.h });
  }
  pt(u, w, y) {
    return this.P.D(this.k * (this.v0 + w), y, u);
  }
  blok(u, w, l, b, y, hg, kl, soort = S.effen) {
    const [x, , z] = this.pt(u, w, 0);
    this.V.kleur(kl, soort).doos(x, y, z, l, hg, b, this.h);
    return this;
  }
  /** vlak met zijn goede kant van punt m af */
  vlak(H, m, uv) {
    const [a, b, , d] = H,
      n = [
        (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]),
        (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]),
        (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]),
      ],
      goed = n[0] * (a[0] - m[0]) + n[1] * (a[1] - m[1]) + n[2] * (a[2] - m[2]) >= 0;
    if (goed) this.V.vier(...H, uv);
    else this.V.vier(H[3], H[2], H[1], H[0], uv && [uv[3], uv[2], uv[1], uv[0]]);
  }
  dubbel(H, uv) {
    this.V.vier(...H, uv);
    this.V.vier(H[3], H[2], H[1], H[0], uv && [uv[3], uv[2], uv[1], uv[0]]);
  }
  /** zadeldak met de nok langs u (of langs w met dwars) */
  zadel(u, w, l, b, y, hg, kl, dwars = false, gevel) {
    const a = l / 2 + 0.4,
      c = b / 2 + 0.4,
      Q = (i, j, z) => (dwars ? this.pt(u + j * a, w + i * c, z) : this.pt(u + i * a, w + j * c, z)),
      m = this.pt(u, w, y - 1),
      L = dwars ? b : l,
      s = Math.hypot(dwars ? a : c, hg);
    this.V.kleur(kl, S.dak);
    for (const j of [1, -1])
      this.vlak([Q(-1, j, y), Q(1, j, y), Q(1, 0, y + hg), Q(-1, 0, y + hg)], m, [[0, 0], [L, 0], [L, s], [0, s]]); // prettier-ignore
    this.V.kleur(gevel || kl, S.effen);
    for (const i of [1, -1]) this.vlak([Q(i * 0.97, -1, y), Q(i * 0.97, 1, y), Q(i * 0.97, 0, y + hg), Q(i * 0.97, 0, y + hg)], m); // prettier-ignore
  }
  /** torentje of koepel: n hoeken, met een spits erop */
  toren(u, w, r, n, y, hg, spits, kl, dak = LEI, soort = S.effen) {
    const P = (i, z, q = 1) => {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        return this.pt(u + Math.cos(a) * r * q, w + Math.sin(a) * r * q, z);
      },
      m = this.pt(u, w, y + hg / 2),
      l = 2 * r * Math.sin(Math.PI / n);
    for (let i = 0; i < n; i++) {
      this.V.kleur(kl, soort);
      this.vlak([P(i, y), P(i + 1, y), P(i + 1, y + hg), P(i, y + hg)], m, [[0, 0], [l, 0], [l, hg], [0, hg]]); // prettier-ignore
      this.V.kleur(dak, S.dak);
      const t = this.pt(u, w, y + hg + spits);
      this.vlak([P(i, y + hg, 1.08), P(i + 1, y + hg, 1.08), t, t], m);
    }
  }
  /** glazen pui met stijlen en een dakrand */
  pui(u, w, l, b, y, hg) {
    this.blok(u, w, l, b, y, hg, RUIT, S.glas).blok(u, w, l + 1.6, b + 1.6, y + hg, 0.5, LICHT, S.metaal);
    for (let i = 0; i <= l / 6; i++) this.blok(u - l / 2 + i * 6, w + b / 2 + 0.5, 0.28, 0.28, y, hg, STAAL, S.metaal);
  }
  naam(borden, tekst, u, w, y, br) {
    borden.push({ soort: 'naam', tekst, p: this.pt(u, w, y), h: this.h - (this.k * Math.PI) / 2, b: br, hg: br * 0.2 });
  }
  klok(borden, u, w, y, d, om = 1) {
    borden.push({
      soort: 'klok',
      tekst: '',
      p: this.pt(u, w, y),
      h: this.h - (om * this.k * Math.PI) / 2,
      b: d,
      hg: d,
    });
  }
}
/** elk gebouw: (R, q, borden) met R in het raam van de plek; wm = midden van de diepte */
export const HAL = {
  dorp(R, q, B) {
    const kl = STEEN[(q.soort.zaad * 97) & 3],
      w = R.diep / 2;
    R.blok(0, w, 13, R.diep, -0.3, 4.6, kl, S.gevel).zadel(0, w, 13, R.diep, 4.3, 3.2, PAN, false, kl);
    for (const e of [-1, 1]) R.blok(e * 8.7, w, 4.6, R.diep - 2, -0.3, 3.6, kl, S.gevel).zadel(e * 8.7, w, 4.6, R.diep - 2, 3.3, 2, PAN, false, kl); // prettier-ignore
    R.blok(0, R.diep + 0.05, 2.2, 0.2, 0, 2.7, [0.08, 0.15, 0.12]);
    R.blok(3.6, w, 0.7, 0.7, 6.4, 2, kl);
    R.naam(B, q.naam, 0, R.diep + 0.2, 3.35, 3.4);
    R.klok(B, 0, R.diep + 0.56, 5.1, 0.95);
    R.blok(0, R.diep + 0.27, 1.2, 0.5, 4.5, 1.2, STAAL);
  },
  kiosk(R, q, B) {
    R.pui(0, R.diep / 2, 14, 6, 0, 3.4);
    R.blok(-4.6, R.diep / 2, 4.4, 5.6, 0, 3.3, STEEN[2], S.gevel);
    R.blok(0, R.diep / 2 + 2, 17, 11, 3.9, 0.35, LICHT, S.metaal);
    for (const e of [-7.6, 7.6]) R.blok(e, R.diep + 3, 0.25, 0.25, 0, 3.9, STAAL, S.metaal);
    R.naam(B, q.naam, 2, R.diep + 4.1, 4.6, 4.2);
    R.klok(B, 6.6, R.diep + 4.2, 4.6, 0.9);
  },
  middel(R, q, B) {
    const kl = STEEN[(q.soort.zaad * 53) & 3],
      w = R.diep / 2;
    R.blok(0, w, 18, R.diep + 1.5, -0.3, 8.9, kl, S.gevel).zadel(0, w, 18, R.diep + 1.5, 8.6, 4.2, LEI, true, kl);
    for (const e of [-1, 1]) {
      R.blok(e * 19, w, 20, R.diep - 3, -0.3, 6, kl, S.gevel).zadel(e * 19, w, 20, R.diep - 3, 5.7, 3, LEI, false, kl);
      R.blok(e * 28.5, w, 1, R.diep - 2, -0.3, 6.6, WIT);
    }
    for (const e of [-5, 0, 5]) R.blok(e, R.diep + 0.8, 3.2, 0.2, 0, 3.6, RUIT, S.glas);
    R.blok(0, R.diep + 2, 19, 3, 3.7, 0.25, STAAL, S.metaal);
    R.naam(B, q.naam, 0, R.diep + 0.95, 5.2, 7);
    R.klok(B, 0, R.diep + 1.3, 9.4, 1.8);
  },
  glas(R, q, B) {
    const g = q.soort.maat === 'knoop' ? 1 : 0.62,
      l = R.lang * g;
    R.pui(0, R.diep / 2, l, R.diep, 0, R.hoog * g);
    R.blok(
      l * 0.62,
      R.diep / 2,
      l * 0.36,
      R.diep * 0.8,
      -0.3,
      R.hoog * g * 0.7,
      STEEN[(q.soort.zaad * 31) & 3],
      S.gevel
    );
    R.blok(0, R.diep + 3, l * 0.8, 6, R.hoog * g * 0.55, 0.35, LICHT, S.metaal);
    R.naam(B, q.naam, 0, R.diep + 6.1, R.hoog * g * 0.55 + 1, 8 * g + 1);
    R.klok(B, l * 0.36, R.diep + 6.15, R.hoog * g * 0.55 + 1.1, 1.8);
  },
  /** brede hal onder een golvend wit dak */
  golf(R, q, B) {
    R.pui(0, R.diep / 2, R.lang, R.diep, 0, 9);
    golfdak(R, -R.lang / 2 - 5, R.lang / 2 + 5, -4, R.diep + 7, 12.6);
    for (let u = -R.lang / 2; u <= R.lang / 2; u += 13)
      R.blok(u, R.diep + 5, 0.7, 0.7, 0, 10.9 + Math.sin(u / 8.5) * 1.1, LICHT, S.metaal);
    R.naam(B, q.naam, 0, R.diep + 1.4, 8, 12);
    R.klok(B, 24, R.diep + 1.4, 8, 2.2);
  },
  /** lang bakstenen gebouw met een middendeel tussen twee torens */
  paleis(R, q, B) {
    const kl = STEEN[0],
      w = R.diep / 2;
    R.blok(0, w, 42, R.diep, -0.3, 17, kl, S.gevel).zadel(0, w, 42, R.diep, 16.7, 9, LEI, true, kl);
    for (const e of [-1, 1]) {
      R.blok(e * 24, w + 3, 9, 12, -0.3, 29, kl, S.gevel);
      R.toren(e * 24, w + 3, 6.4, 4, 28.7, 1, 13, WIT);
      R.blok(e * 55, w, 54, R.diep - 6, -0.3, 11.5, kl, S.gevel).zadel(
        e * 55,
        w,
        54,
        R.diep - 6,
        11.2,
        6,
        LEI,
        false,
        kl
      );
      R.blok(e * 88, w, 14, R.diep - 2, -0.3, 14, kl, S.gevel).zadel(e * 88, w, 14, R.diep - 2, 13.7, 7, LEI, true, kl);
      R.klok(B, e * 24, R.diep + 2.2, 22, 4.4);
      for (const y of [4.6, 9.4]) R.blok(e * 55, w, 54.3, R.diep - 5.7, y, 0.35, WIT);
    }
    for (const u of [-12, 0, 12]) R.blok(u, R.diep + 0.1, 7, 0.4, 0, 8, [0.06, 0.05, 0.045]);
    R.naam(B, q.naam, 0, R.diep + 0.4, 10.4, 12);
  },
  /** stalen hal die schuin oploopt tot een punt boven de ingang */
  punt(R, q, B) {
    const a = R.lang / 2,
      p = (u, w, y) => R.pt(u, w, y),
      top = p(-14, R.diep + 14, 27),
      m = p(0, 12, 2),
      H = [p(-a, 0, 9), p(a, 0, 7), p(a * 0.62, R.diep, 8)];
    R.pui(0, R.diep / 2 - 3, R.lang * 0.94, R.diep - 8, 0, 6.6);
    R.V.kleur([0.44, 0.46, 0.47], S.metaal);
    for (const T of [[H[0], H[1], top, top], [H[1], H[2], top, top], [H[0], p(-a * 0.72, R.diep, 7), top, top]]) R.dubbel(T, [[0, 0], [50, 0], [25, 40], [25, 40]]); // prettier-ignore
    R.V.kleur(RUIT, S.glas);
    R.vlak([p(-a * 0.72, R.diep, 0), p(a * 0.62, R.diep, 0), p(a * 0.62, R.diep, 8), top], m, [[0, 0], [80, 0], [80, 8], [28, 27]]); // prettier-ignore
    R.vlak([p(-a * 0.72, R.diep, 0), top, p(-a * 0.72, R.diep, 7), p(-a * 0.72, R.diep, 7)], m, [[0, 0], [28, 27], [0, 7], [0, 7]]); // prettier-ignore
    R.naam(B, q.naam, 4, R.diep + 0.5, 6.4, 13);
    R.klok(B, 22, R.diep + 0.5, 6.4, 2.2);
  },
  /** hoge glazen doos met ruiten in het dak en slanke kolommen */
  kubus(R, q, B) {
    R.pui(0, R.diep / 2, R.lang, R.diep, 0, 20);
    for (let u = -R.lang / 2 + 6.5; u < R.lang / 2; u += 13)
      for (let w = 6.5; w < R.diep; w += 13) R.toren(u, w, 8.6, 4, 20.5, 0.2, 2.4, LICHT, [0.3, 0.38, 0.41]);
    R.blok(0, R.diep + 4, 70, 8, 6, 0.4, LICHT, S.metaal);
    R.naam(B, q.naam, 0, R.diep + 8.1, 7.3, 13);
    R.klok(B, 26, R.diep + 8.15, 7.4, 2.2);
  },
  /** lage lange hal met een slanke klokkentoren op de hoek */
  klokkentoren(R, q, B) {
    const kl = STEEN[2];
    R.blok(0, 9, R.lang, R.diep, -0.3, 10, kl, S.gevel).blok(0, 9, R.lang + 1.4, R.diep + 1.4, 9.7, 0.5, WIT);
    R.blok(-6, R.diep + 0.2, 60, 0.5, 0.2, 7.6, RUIT, S.glas);
    R.blok(R.lang / 2 - 7, R.diep - 1, 7, 7, -0.3, 34, kl);
    R.blok(R.lang / 2 - 7, R.diep - 1, 8, 8, 33.7, 0.8, WIT);
    R.klok(B, R.lang / 2 - 7, R.diep + 2.62, 29.6, 5);
    R.naam(B, q.naam, -6, R.diep + 0.75, 8.7, 11);
  },
  /** wit gepleisterd, met een hoog midden en twee koppen */
  wit(R, q, B) {
    const w = R.diep / 2;
    R.blok(0, w, 26, R.diep + 2, -0.3, 13, WIT, S.gevel).zadel(0, w, 26, R.diep + 2, 12.7, 4, LEI, true, WIT);
    for (const e of [-1, 1]) {
      R.blok(e * 31, w, 36, R.diep - 3, -0.3, 8.2, WIT, S.gevel).zadel(
        e * 31,
        w,
        36,
        R.diep - 3,
        7.9,
        3,
        LEI,
        false,
        WIT
      );
      R.blok(e * 54, w, 11, R.diep, -0.3, 11, WIT, S.gevel).zadel(e * 54, w, 11, R.diep, 10.7, 3, LEI, true, WIT);
    }
    for (const u of [-8, -4, 0, 4, 8]) R.blok(u, R.diep + 2.4, 0.8, 0.8, 0, 6, WIT);
    R.blok(0, R.diep + 2.2, 19, 3, 6, 0.9, WIT);
    R.naam(B, q.naam, 0, R.diep + 3.8, 6.45, 4.4);
    R.klok(B, 0, R.diep + 1.2, 13.4, 2.4);
  },
  /** in elkaar gedraaide schalen die naar de ingang toe opengaan */
  schelp(R, q, B) {
    R.pui(0, R.diep / 2, R.lang * 0.8, R.diep * 0.8, 0, 7);
    for (const [u, l, h, d] of [[-22, 58, 13, 0], [10, 66, 17, 6], [34, 40, 11, 2]]) schaal(R, u, l, -3, R.diep + d, h, [0.55, 0.55, 0.53]); // prettier-ignore
    R.naam(B, q.naam, 8, R.diep + 1, 5.6, 11);
    R.klok(B, 26, R.diep + 1, 5.6, 2);
  },
  /** rijk versierde baksteen met een achthoekige hal en een puntdak */
  achtkant(R, q, B) {
    const kl = STEEN[1],
      w = R.diep / 2;
    R.toren(0, w, 13, 8, -0.3, 13, 10, kl, LEI, S.gevel);
    R.toren(0, w, 2.4, 8, 20.5, 3, 5, WIT);
    for (const e of [-1, 1]) {
      R.blok(e * 28, w, 34, R.diep - 5, -0.3, 8, kl, S.gevel).zadel(
        e * 28,
        w,
        34,
        R.diep - 5,
        7.7,
        4.4,
        LEI,
        false,
        kl
      );
      R.blok(e * 28, w, 34.3, R.diep - 4.7, 4, 0.35, WIT);
      R.blok(e * 47, w, 9, R.diep, -0.3, 10, kl, S.gevel).toren(e * 47, w, 7, 4, 9.7, 0.4, 7, WIT);
      R.toren(e * 9.5, R.diep + 3, 2, 8, -0.3, 14, 6, kl);
    }
    R.blok(0, R.diep + 4, 9, 0.4, 0, 6, [0.07, 0.06, 0.05]);
    R.naam(B, q.naam, 0, R.diep + 4.4, 6.9, 8);
    R.klok(B, 0, R.diep + 4.4, 10, 2.6);
  },
  /** baksteen met een vierkante toren naast de ingang */
  vierkant(R, q, B) {
    const kl = STEEN[3],
      w = R.diep / 2;
    R.blok(0, w, R.lang, R.diep, -0.3, 9.4, kl, S.gevel).zadel(0, w, R.lang, R.diep, 9.1, 4.6, PAN, false, kl);
    R.blok(16, R.diep, 8, 8, -0.3, 24, kl, S.gevel).toren(16, R.diep, 6.2, 4, 23.7, 0.5, 6, WIT);
    R.blok(0, R.diep + 0.3, 14, 0.6, 0, 6.6, RUIT, S.glas);
    R.klok(B, 16, R.diep + 4.2, 20, 3);
    R.naam(B, q.naam, 0, R.diep + 0.75, 7.6, 8);
  },
  /** glazen hal met een grote witte ring ervoor */
  ring(R, q, B) {
    R.pui(0, R.diep / 2, R.lang, R.diep, 0, 10);
    R.V.kleur(WIT, S.effen);
    const r = 13,
      n = 20,
      P = (a, q, w) => R.pt(Math.cos(a) * r * q, R.diep + w, Math.sin(a) * r * q);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI,
        b = ((i + 1) / n) * Math.PI;
      for (const [q0, w0, q1, w1] of [[1, 1, 1.16, 1], [1.16, 1, 1.16, 9], [1, 9, 1.16, 9], [1, 1, 1, 9]]) R.dubbel([P(a, q0, w0), P(b, q0, w0), P(b, q1, w1), P(a, q1, w1)]); // prettier-ignore
    }
    R.naam(B, q.naam, 0, R.diep + 1.2, 8, 11);
    R.klok(B, 0, R.diep + 1.2, 11.4, 2.4);
  },
};
function golfdak(R, u0, u1, w0, w1, y) {
  const n = 24,
    m = 6,
    P = (i, j) => {
      const u = u0 + ((u1 - u0) * i) / n,
        w = w0 + ((w1 - w0) * j) / m;
      return R.pt(u, w, y + Math.sin(u / 8.5) * 1.1 + Math.sin(w / 11 + 1) * 1.6);
    };
  R.V.kleur(WIT, S.effen);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) R.dubbel([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]);
}
function schaal(R, u, l, w0, w1, h, kl) {
  const n = 12,
    P = (i, e) => {
      const a = (i / n) * Math.PI;
      return R.pt(
        u - Math.cos(a) * l * (0.36 + 0.14 * e) + e * 5,
        w0 + (w1 - w0) * e,
        Math.sin(a) * h * (0.6 + 0.4 * e)
      );
    };
  R.V.kleur(kl, S.effen);
  for (let i = 0; i < n; i++) for (const [a, b] of [[0, 0.5], [0.5, 1]]) R.dubbel([P(i, a), P(i + 1, a), P(i + 1, b), P(i, b)]); // prettier-ignore
}

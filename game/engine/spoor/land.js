// Het land langs het spoor als driehoeken: weiland, akkers, water, wegen, huizen met daken, bomenrijen en alles wat daarboven uitsteekt.
// Krijgt één kaartvak (bronnen.js) en het stuk spoorlijn dat erdoor loopt. Draait in de hulpdraad (landwerker.js), dus zonder three.js.
import { driehoeken, opp, zwaar, rechthoek, dun, binnen, doos, toeval } from '../maak/meetkunde.js';
import { VAK } from './bronnen.js';
import { Vel, S } from './vel.js';

const KLEUR = {
  gras: [0.075, 0.108, 0.036],
  ruig: [0.078, 0.092, 0.038],
  akker: [0.125, 0.098, 0.06],
  bos: [0.036, 0.05, 0.022],
  boomgaard: [0.07, 0.1, 0.036],
  water: [0.02, 0.032, 0.034],
  weg: [0.105, 0.105, 0.108],
  steen: [0.16, 0.155, 0.15],
  stad: [0.105, 0.112, 0.07],
  zand: [0.36, 0.3, 0.21],
  heide: [0.1, 0.075, 0.062],
};
const STOF = { akker: S.akker, water: S.water, weg: S.weg, steen: S.effen, zand: S.effen };
const MUUR = [
    [0.3, 0.13, 0.082],
    [0.25, 0.105, 0.07],
    [0.36, 0.2, 0.13],
    [0.42, 0.32, 0.21],
    [0.2, 0.092, 0.066],
    [0.56, 0.53, 0.47],
  ],
  DAK = [
    [0.2, 0.066, 0.034],
    [0.06, 0.06, 0.066],
    [0.075, 0.068, 0.062],
    [0.15, 0.056, 0.034],
  ];

/** afstand tot het spoor: `lijn` is een rij x, y, hoogte om de tien meter, met NaN waar de lijn het vak verlaat */
class Spoor {
  constructor(lijn) {
    this.l = lijn;
    this.c = new Map();
    for (let i = 0; i + 5 < lijn.length; i += 3) {
      if (Number.isNaN(lijn[i]) || Number.isNaN(lijn[i + 3])) continue;
      const k = this.k(lijn[i], lijn[i + 1]),
        q = this.c.get(k);
      if (q) q.push(i);
      else this.c.set(k, [i]);
    }
  }
  k(x, y) {
    return Math.floor(x / 100) * 4096 + Math.floor(y / 100);
  }
  /** { d, i, u } tot `max` meter ver; daarbuiten d = max */
  bij(x, y, max = 400) {
    const uit = { d: max, i: -1, u: 0 },
      l = this.l,
      R = Math.ceil(max / 100),
      a = Math.floor(x / 100),
      b = Math.floor(y / 100);
    for (let r = 0; r <= R; r++) {
      if (uit.i >= 0 && uit.d < (r - 1) * 100) break;
      for (let i = a - r; i <= a + r; i++)
        for (let j = b - r; j <= b + r; j += r && i !== a - r && i !== a + r ? 2 * r : 1)
          for (const n of this.c.get(i * 4096 + j) || []) {
            const dx = l[n + 3] - l[n],
              dy = l[n + 4] - l[n + 1],
              u = Math.max(0, Math.min(1, ((x - l[n]) * dx + (y - l[n + 1]) * dy) / (dx * dx + dy * dy || 1))),
              d = Math.hypot(x - l[n] - u * dx, y - l[n + 1] - u * dy);
            if (d < uit.d) {
              uit.d = d;
              uit.i = n;
              uit.u = u;
            }
          }
    }
    return uit;
  }
  /** snijdt het stuk a-b het spoor? geeft de plek en de spoorhoogte */
  snij(ax, ay, bx, by) {
    const l = this.l,
      gezien = new Set(),
      n = Math.ceil(Math.hypot(bx - ax, by - ay) / 60) + 1;
    for (let q = 0; q <= n; q++) {
      const px = Math.floor((ax + ((bx - ax) * q) / n) / 100),
        py = Math.floor((ay + ((by - ay) * q) / n) / 100);
      for (let i = px - 1; i <= px + 1; i++)
        for (let j = py - 1; j <= py + 1; j++) {
          const k = i * 4096 + j;
          if (gezien.has(k)) continue;
          gezien.add(k);
          for (const m of this.c.get(k) || []) {
            const cx = l[m],
              cy = l[m + 1],
              dx = l[m + 3] - cx,
              dy = l[m + 4] - cy,
              ex = bx - ax,
              ey = by - ay,
              D = ex * dy - ey * dx;
            if (Math.abs(D) < 1e-9) continue;
            const t = ((cx - ax) * dy - (cy - ay) * dx) / D,
              u = ((cx - ax) * ey - (cy - ay) * ex) / D;
            if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { t, x: ax + ex * t, y: ay + ey * t, z: l[m + 2] };
          }
        }
    }
    return null;
  }
}
/** een lint van breedte b langs lijn p op hoogte y(x, y), met meters langs en dwars als soortgetallen */
function lint(V, p, b, y) {
  const n = p.length / 2;
  if (n < 2) return;
  let s = 0,
    v = -1;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2,
      c = Math.min(n - 1, i + 1) * 2,
      dx = p[c] - p[a],
      dy = p[c + 1] - p[a + 1],
      l = Math.hypot(dx, dy) || 1,
      nx = (-dy / l) * (b / 2),
      ny = (dx / l) * (b / 2),
      x = p[i * 2],
      z = p[i * 2 + 1];
    if (i) s += Math.hypot(x - p[i * 2 - 2], z - p[i * 2 - 1]);
    const h = y(x, z, s),
      q = V.punt(x + nx, h, -z - ny, 0, 1, 0, s, b / 2);
    V.punt(x - nx, h, -z + ny, 0, 1, 0, s, -b / 2);
    if (v >= 0) V.i.push(v, v + 1, q, v + 1, q + 1, q);
    v = q;
  }
}
/** in stukken van hooguit `l` meter */
function fijn(p, l) {
  const u = [p[0], p[1]];
  for (let i = 2; i < p.length; i += 2) {
    const n = Math.ceil(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / l);
    for (let q = 1; q <= n; q++)
      u.push(p[i - 2] + ((p[i] - p[i - 2]) * q) / n, p[i - 1] + ((p[i + 1] - p[i - 1]) * q) / n);
  }
  return u;
}

/** een huis: gevels met ramen, een zadeldak als het een rechthoek is, anders plat */
function huis(V, e, d, h2) {
  let r = dun(e.r[0].concat(e.r[0][0], e.r[0][1]), d < 200 ? 0.5 : 1.6, true);
  r = r.slice(0, -2);
  if (r.length < 6) return;
  if (opp(r) < 0) {
    const q = [];
    for (let i = r.length - 2; i >= 0; i -= 2) q.push(r[i], r[i + 1]);
    r = q;
  }
  const A = opp(r);
  if (A < 9) return;
  const B = rechthoek(r),
    recht = B && B.L * B.B < A * 1.22,
    kas = e.t === 'kas',
    zadel = !kas && !e.hoog && recht && B.B < 15 && B.B > 3 && (!e.h || e.h < 13),
    muur = kas ? [0.42, 0.5, 0.5] : MUUR[(h2 * MUUR.length) | 0],
    goot = kas
      ? 4
      : e.h
        ? zadel
          ? Math.max(2.4, e.h - B.B * 0.4)
          : e.h
        : e.hoog
          ? Math.min(62, 15 + h2 * 22 + (A < 900 ? 12 : 0))
          : zadel
            ? A < 45
              ? 2.3
              : A > 320
                ? 3.4 + h2 * 1.2
                : 3 + ((h2 * 7) % 1) * 2.6
            : A > 1500
              ? 7 + h2 * 5
              : A < 40
                ? 2.6
                : 3.4 + h2 * 3.4;
  const vlak = !kas && (A < 45 || (A > 1500 && !e.hoog)) ? S.effen : S.gevel;
  V.kleur(
    vlak === S.effen && A > 1500 ? [0.3 + h2 * 0.2, 0.32 + h2 * 0.18, 0.33 + h2 * 0.16] : muur,
    kas ? S.glas : vlak
  );
  const n = r.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n,
      a = [r[i], r[i + 1]],
      b = [r[j], r[j + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    V.vier(
      [a[0], -0.4, -a[1]],
      [b[0], -0.4, -b[1]],
      [b[0], goot, -b[1]],
      [a[0], goot, -a[1]],
      [
        [0, -0.4],
        [l, -0.4],
        [l, goot],
        [0, goot],
      ]
    );
  }
  const dak = kas ? [0.5, 0.58, 0.58] : DAK[((h2 * 97) % 1) * DAK.length | 0]; // prettier-ignore
  if (zadel || (kas && B)) {
    const { c, u, v, L } = B,
      o = kas ? 0 : 0.35,
      kappen = kas ? Math.max(1, Math.round(B.B / 6.4)) : 1,
      b = B.B / kappen;
    for (let q = 0; q < kappen; q++) {
      const top = goot + (kas ? 1.5 : b * 0.42),
        P = (s, t, h) => [c[0] + u[0] * s + v[0] * t, h, -(c[1] + u[1] * s + v[1] * t)],
        t0 = b * q,
        sch = Math.hypot(b / 2, top - goot);
      V.kleur(dak, kas ? S.glas : S.dak);
      /* onderkant dak een stukje over de gevel heen */ const y0 = goot - (o * (top - goot)) / (b / 2);
      V.vier(P(-o, t0 - o, y0), P(L + o, t0 - o, y0), P(L + o, t0 + b / 2, top), P(-o, t0 + b / 2, top), [[0, 0], [L, 0], [L, sch], [0, sch]]); // prettier-ignore
      V.vier(P(L + o, t0 + b + o, y0), P(-o, t0 + b + o, y0), P(-o, t0 + b / 2, top), P(L + o, t0 + b / 2, top), [[0, 0], [L, 0], [L, sch], [0, sch]]); // prettier-ignore
      V.kleur(muur, kas ? S.glas : S.effen);
      V.drie(P(0, t0 + b, goot), P(0, t0, goot), P(0, t0 + b / 2, top));
      V.drie(P(L, t0, goot), P(L, t0 + b, goot), P(L, t0 + b / 2, top));
    }
    if (!kas && d < 260 && A > 45 && A < 320) {
      const p = [c[0] + u[0] * L * 0.2 + v[0] * b * 0.42, c[1] + u[1] * L * 0.2 + v[1] * b * 0.42];
      V.kleur(muur, S.effen).doos(p[0], goot + b * 0.2, -p[1], 0.7, b * 0.32, 0.6, Math.atan2(u[1], u[0]));
    }
  } else {
    V.kleur([0.13, 0.13, 0.135], S.effen).plat(driehoeken([r]), goot);
    if (d < 300 && A > 200) {
      const [x, y] = zwaar(r);
      if (binnen([r], x, y)) V.kleur([0.34, 0.34, 0.34], S.effen).doos(x, goot, -y, 3.2, 1.6, 2.6, h2 * 3);
    }
  }
  if (e.t === 'kerk' && B) {
    /* een toren met een spits aan de korte kant: die zie je uit de trein van ver */ const w = Math.min(7, B.B * 0.6),
      x = B.c[0] + (B.v[0] * B.B) / 2 - (B.u[0] * w) / 2,
      y = B.c[1] + (B.v[1] * B.B) / 2 - (B.u[1] * w) / 2,
      a = Math.atan2(B.u[1], B.u[0]),
      hg = 20 + h2 * 14;
    V.kleur(muur, S.effen).doos(x, -0.4, -y, w, hg, w, a);
    V.kleur([0.05, 0.062, 0.062], S.effen);
    const H = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => [x + ((i * Math.cos(a) - j * Math.sin(a)) * w) / 2, hg - 0.4, -(y + ((i * Math.sin(a) + j * Math.cos(a)) * w) / 2)]); // prettier-ignore
    for (let i = 0; i < 4; i++) V.drie(H[(i + 1) % 4], H[i], [x, hg + w * 2.1, -y]);
  }
}

/** Een weg die over het spoor heen gaat: dek op pijlers, met aan weerskanten een oprit van aarde */
function viaduct(V, w, z, einden) {
  const Y = z + 7.7,
    OP = 95,
    p = fijn(w.p, 8),
    uit = (a, b) => {
      const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
        ux = (a[0] - b[0]) / l,
        uy = (a[1] - b[1]) / l,
        q = [];
      for (let s = 6; s <= OP; s += 8) q.push([a[0] + ux * s, a[1] + uy * s, s]);
      return q;
    },
    n = p.length,
    vrij = (x, y) => !einden.some(([a, b]) => Math.hypot(a - x, b - y) < 4 && (a !== x || b !== y)),
    b = w.b + 1.6,
    zacht = s => Y * (1 - s / OP);
  const kant = [];
  if (vrij(p[0], p[1])) kant.push(uit([p[0], p[1]], [p[2], p[3]]));
  if (vrij(p[n - 2], p[n - 1])) kant.push(uit([p[n - 2], p[n - 1]], [p[n - 4], p[n - 3]]));
  V.kleur(KLEUR.weg, S.weg);
  lint(V, p, b, () => Y);
  // betonrand en hek aan weerskanten, en de onderkant
  V.kleur([0.4, 0.4, 0.39], S.effen);
  for (let i = 2; i < n; i += 2) {
    const dx = p[i] - p[i - 2],
      dy = p[i + 1] - p[i - 1],
      l = Math.hypot(dx, dy) || 1,
      nx = (-dy / l) * (b / 2),
      ny = (dx / l) * (b / 2),
      P = (q, k, h) => [p[q] + nx * k, h, -(p[q + 1] + ny * k)];
    for (const k of [1, -1]) {
      const [e, f] = k > 0 ? [i, i - 2] : [i - 2, i];
      V.vier(P(e, k, Y - 1.1), P(f, k, Y - 1.1), P(f, k, Y + 0.35), P(e, k, Y + 0.35));
      V.vier(P(f, k * 0.96, Y - 0.1), P(e, k * 0.96, Y - 0.1), P(e, k * 0.96, Y + 0.35), P(f, k * 0.96, Y + 0.35));
      V.vier(P(e, k, Y + 0.35), P(f, k, Y + 0.35), P(f, k * 0.96, Y + 0.35), P(e, k * 0.96, Y + 0.35));
      V.vier(P(e, k, Y + 1), P(f, k, Y + 1), P(f, k * 0.99, Y + 1.06), P(e, k * 0.99, Y + 1.06));
    }
    V.vier(P(i - 2, 1, Y - 1.1), P(i, 1, Y - 1.1), P(i, -1, Y - 1.1), P(i - 2, -1, Y - 1.1));
  }
  for (const e of [0, n - 2]) {
    const a = e ? n - 4 : 2,
      h = Math.atan2(p[e + 1] - p[a + 1], p[e] - p[a]);
    V.doos(p[e], -0.5, -p[e + 1], 1.2, Y - 0.6, b, h);
  }
  for (const q of kant) {
    if (!q.length) continue;
    const begin = q === kant[0] && vrij(p[0], p[1]) ? [p[0], p[1], 0] : [p[n - 2], p[n - 1], 0],
      L = [begin, ...q],
      pl = L.flatMap(k => [k[0], k[1]]);
    V.kleur(KLEUR.weg, S.weg);
    lint(V, pl, b, (x, y, s) => zacht(Math.min(OP, s)) + 0.05);
    V.kleur(KLEUR.gras, S.gras);
    for (let i = 1; i < L.length; i++) {
      const A = L[i - 1],
        B = L[i],
        l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1,
        nx = -(B[1] - A[1]) / l,
        ny = (B[0] - A[0]) / l,
        ha = zacht(Math.min(OP, A[2])),
        hb = zacht(Math.min(OP, B[2])),
        P = (K, k, w2, h) => [K[0] + nx * k * (b / 2 + w2), h, -(K[1] + ny * k * (b / 2 + w2))];
      for (const k of [1, -1]) {
        const F = [P(A, k, ha * 1.7, -0.1), P(B, k, hb * 1.7, -0.1), P(B, k, 0, hb), P(A, k, 0, ha)];
        V.vier(...(k < 0 ? F : [F[1], F[0], F[3], F[2]]));
      }
    }
  }
}

/** F: het vak (bronnen.js); lijn: het spoor erdoorheen; o: { ver: tot hoe ver van het spoor, licht: telefoonstand, vakken: deling } */
export function maakLand(F, lijn, { ver = 1e9, licht = false, deel = 4, zaad = 1, vrij = [] } = {}) {
  const spoor = new Spoor(lijn),
    R = toeval(zaad),
    V = Array.from({ length: deel * deel }, () => new Vel()),
    cel = (x, y) =>
      V[
        Math.max(0, Math.min(deel - 1, Math.floor((x / VAK) * deel))) * deel +
          Math.max(0, Math.min(deel - 1, Math.floor((y / VAK) * deel)))
      ],
    bomen = [] /* x, z, hoogte, straal, soort, draai, tint */,
    vee = [] /* x, z, draai, soort */,
    dingen = [],
    overweg = [];
  /** hier staat straks het station met zijn plein: { x, y, h, lang, a, b } met a tot b meter links van het spoor */
  const bezet = (x, y, m = 0) =>
    vrij.some(q => {
      const c = Math.cos(q.h),
        s = Math.sin(q.h),
        u = (x - q.x) * c + (y - q.y) * s,
        v = -(x - q.x) * s + (y - q.y) * c;
      return Math.abs(u) < q.lang / 2 + m && v > q.a - m && v < q.b + m;
    });
  const boom = (x, y, h, k, sm = 0.3) => {
    if (x < 0 || y < 0 || x > VAK || y > VAK || bezet(x, y, 2)) return;
    bomen.push(x, -y, h, h * (sm + R() * 0.1), k, R() * 6.283, 0.8 + R() * 0.4);
  };
  const isLoof = () => [0, 1, 3, 6, 1, 3][(R() * 6) | 0];
  // ---- grond
  const laagje = [0, 0.05, 0.1];
  let uitNr = 0;
  for (const e of F.vlak) {
    const [x0, y0, x1, y1] = doos(e.r.slice(0, 1)),
      mx = (x0 + x1) / 2,
      my = (y0 + y1) / 2,
      dd = Math.max(0, spoor.bij(mx, my, 900).d - Math.hypot(x1 - x0, y1 - y0) / 2);
    if (dd > ver) continue;
    const v = cel(mx, my),
      t = KLEUR[e.t] ? e.t : 'gras',
      f = 0.86 + R() * 0.3,
      soort = STOF[t] ?? S.gras,
      T = driehoeken(e.r.map(r => dun(r.concat(r[0], r[1]), dd < 250 ? 0.4 : 1.5, true).slice(0, -2)).filter(r => r.length > 5)); // prettier-ignore
    let kl = KLEUR[t].map(c => c * (t === 'weg' || t === 'water' ? 1 : f));
    if (t === 'akker' && R() < 0.45) kl = [0.085 * f, 0.115 * f, 0.036 * f]; // al iets groens op
    let uv;
    if (t === 'akker') {
      const b = rechthoek(e.r[0]);
      if (b) uv = (x, y) => [x * b.v[0] + y * b.v[1], x * b.u[0] + y * b.u[1]];
    }
    v.kleur(kl, soort).plat(
      T,
      (t === 'water' ? -0.35 : 0) + (laagje[e.los] || 0) + (t === 'water' ? 0 : (uitNr = (uitNr + 1) % 4) * 0.012),
      uv
    ); /* vlakken die elkaar raken net niet even hoog, anders flikkeren ze */
    const A = Math.abs(opp(e.r[0]));
    if (t === 'bos' || t === 'boomgaard') {
      const st = t === 'bos' ? (licht ? 12 : 7.5) : 5;
      for (let x = x0 + R() * st; x < x1; x += st)
        for (let y = y0 + R() * st; y < y1; y += st) {
          const px = x + (t === 'bos' ? (R() - 0.5) * st : 0),
            py = y + (t === 'bos' ? (R() - 0.5) * st : 0),
            d = spoor.bij(px, py, 420).d;
          if (d < 9 || bomen.length > (licht ? 5e3 : 21e3)) continue;
          /* verder van het spoor zie je alleen de eerste bomen */ if (R() > (d < 70 ? 1 : d < 160 ? 0.4 : 0.12))
            continue;
          if (!binnen(e.r, px, py)) continue;
          if (t === 'bos') boom(px, py, 9 + R() * 9, R() < 0.12 ? 4 : isLoof());
          else boom(px, py, 3 + R() * 0.6, 1, 0.38);
        }
    } else if ((t === 'gras' || t === 'ruig') && A > 6e3 && dd < 170 && R() < 0.42) {
      const n = 4 + ((R() * 14) | 0),
        k = R() < 0.7 ? 0 : 1,
        hx = x0 + (0.25 + R() * 0.5) * (x1 - x0),
        hy = y0 + (0.25 + R() * 0.5) * (y1 - y0);
      for (let i = 0; i < n; i++) {
        const x = hx + (R() - 0.5) * 60,
          y = hy + (R() - 0.5) * 60;
        if (spoor.bij(x, y, 60).d > 15 && !bezet(x, y, 90) && binnen(e.r, x, y)) vee.push(x, -y, R() * 6.283, k);
      }
    }
  }
  // ---- sloten, met een donkere kant. Hoe verder weg, hoe iets hoger: anders flikkert het door het gras heen
  const til = (x, y) => 0.05 + Math.min(500, spoor.bij(x, y, 500).d) * 0.0008;
  for (const { p, b } of F.sloot) {
    const m = (p.length >> 2) * 2;
    if (spoor.bij(p[m], p[m + 1], 700).d > Math.min(ver, 600)) continue;
    const v = cel(p[m], p[m + 1]),
      q = fijn(p, 40);
    lint(v.kleur([0.036, 0.05, 0.02], S.gras), q, b + 1.7, (x, y) => til(x, y) - 0.02);
    lint(v.kleur(KLEUR.water, S.water), q, b, til);
  }
  // ---- wegen: strepen op de grote, en viaducten waar ze over het spoor gaan
  const hoog = F.weg.filter(w => w.laag > 0),
    einden = hoog.flatMap(w => [w.p.slice(0, 2), w.p.slice(-2)]);
  for (const w of F.weg) {
    let kruis = null;
    for (let i = 2; i < w.p.length && !kruis; i += 2) kruis = spoor.snij(w.p[i - 2], w.p[i - 1], w.p[i], w.p[i + 1]);
    const m = (w.p.length >> 2) * 2,
      v = cel(w.p[m], w.p[m + 1]),
      d = spoor.bij(w.p[m], w.p[m + 1], 700).d;
    if (w.laag > 0) {
      if (kruis) viaduct(v, w, kruis.z, einden);
      else if (d < 600) lint(v.kleur(KLEUR.weg, S.weg), fijn(w.p, 40), w.b, (x, y) => til(x, y) + 0.1);
      continue;
    }
    if (kruis && w.laag === 0) {
      const i = 2 * Math.max(1, w.p.findIndex((_, j) => !(j % 2) && j && Math.hypot(w.p[j] - kruis.x, w.p[j + 1] - kruis.y) < 60) / 2 || 1); // prettier-ignore
      overweg.push(kruis.x, kruis.y, Math.atan2(w.p[i + 1] - w.p[i - 1], w.p[i] - w.p[i - 2]), w.b);
    }
    if (w.laag < 0 || d > Math.min(ver, 500)) continue;
    if (w.teken) lint(v.kleur(KLEUR.weg, S.weg), fijn(w.p, 40), w.b, (x, y) => til(x, y) + 0.03);
    if (w.groot && d < 350) {
      v.kleur([0.62, 0.62, 0.6], S.effen);
      const q = fijn(w.p, 9);
      for (let i = 2; i < q.length; i += 4) lint(v, [(q[i - 2] * 2 + q[i]) / 3, (q[i - 1] * 2 + q[i + 1]) / 3, q[i], q[i + 1]], 0.16, (x, y) => til(x, y) + 0.05); // prettier-ignore
    }
    if (!w.fiets && d < 220 && R() < 0.35 && !licht) {
      const q = fijn(w.p, 14);
      for (let i = 2; i < q.length; i += 2) {
        const l = Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]) || 1,
          x = q[i] - ((q[i + 1] - q[i - 1]) / l) * (w.b / 2 + 2.5),
          y = q[i + 1] + ((q[i] - q[i - 2]) / l) * (w.b / 2 + 2.5);
        if (spoor.bij(x, y, 40).d > 12) boom(x, y, 9 + R() * 3, 1);
      }
    }
  }
  // ---- huizen
  for (const e of F.huis) {
    const [x, y] = zwaar(e.r[0]);
    if (x < 0 || y < 0 || x >= VAK || y >= VAK) continue;
    const d = spoor.bij(x, y, 900).d,
      A = Math.abs(opp(e.r[0])),
      B = doos(e.r.slice(0, 1)),
      half = Math.hypot(B[2] - B[0], B[3] - B[1]) / 2;
    if (d > ver || (d > 500 && A < 60) || (d > 700 && A < 130)) continue;
    /* een gebouw over het spoor heen kan niet: dan rijdt de trein door de gevel */ if (d - half < 7) {
      let m = 1e9;
      const r = fijn(e.r[0].concat(e.r[0][0], e.r[0][1]), 6);
      for (let i = 0; i < r.length; i += 2) m = Math.min(m, spoor.bij(r[i], r[i + 1], 30).d);
      if (m < 6.2 || d < 4) continue;
    }
    if (bezet(x, y, 4) || (vrij.length && fijn(e.r[0], 5).some((_, i, r) => i % 2 === 0 && bezet(r[i], r[i + 1]))))
      continue;
    if (e.t === 'turbine' || e.t === 'molen') {
      dingen.push([e.t, x, -y, R() * 6.283]);
      continue;
    }
    if (e.t === 'tank' || e.t === 'toren') {
      const r = Math.sqrt(A / Math.PI),
        h = e.t === 'tank' ? Math.min(14, r * 1.5) : 26 + R() * 14,
        v = cel(x, y).kleur(e.t === 'tank' ? [0.5, 0.52, 0.52] : [0.3, 0.14, 0.09], S.effen),
        P = (i, hh, q) => [x + Math.cos((i * Math.PI) / 6) * r * q, hh, -(y + Math.sin((i * Math.PI) / 6) * r * q)];
      for (let i = 0; i < 12; i++) {
        v.vier(P(i, -0.4, 1), P(i + 1, -0.4, 1), P(i + 1, h, 0.94), P(i, h, 0.94));
        v.drie(P(i, h, 0.94), P(i + 1, h, 0.94), [x, h + r * 0.25, -y]);
      }
      continue;
    }
    huis(cel(x, y), e, d, R());
  }
  // ---- bomen, heggen, geluidsschermen, hoogspanning
  for (let i = 0; i < F.boom.length; i += 2) {
    const d = spoor.bij(F.boom[i], F.boom[i + 1], 700).d;
    if (d > 9 && d < 650) boom(F.boom[i], F.boom[i + 1], 7 + R() * 7, isLoof());
  }
  for (const p of F.rij) {
    const st = 7.5 + R() * 2.5,
      h = 9 + R() * 9,
      k = [1, 3, 0, 1][(R() * 4) | 0],
      q = fijn(p, st);
    for (let i = 0; i < q.length; i += 2) {
      const d = spoor.bij(q[i], q[i + 1], 1000).d;
      if (d > 9 && (d < 500 || (i & 2 && d < 950))) boom(q[i], q[i + 1], h * (0.88 + R() * 0.24), k, 0.26);
    }
  }
  for (const p of F.haag) {
    const q = fijn(p, 12);
    for (let i = 2; i < q.length; i += 2) {
      const x = (q[i] + q[i - 2]) / 2,
        y = (q[i + 1] + q[i - 1]) / 2,
        d = spoor.bij(x, y, 400).d;
      if (d < 9 || d > 380) continue;
      cel(x, y).kleur([0.03, 0.055, 0.018], S.gras).doos(x, -0.1, -y, Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]) + 0.3, 1.7, 1, Math.atan2(q[i + 1] - q[i - 1], q[i] - q[i - 2])); // prettier-ignore
    }
  }
  for (const p of F.muur) {
    const q = fijn(p, 5),
      kl = R() < 0.5 ? [0.13, 0.19, 0.15] : [0.27, 0.25, 0.22];
    for (let i = 2; i < q.length; i += 2) {
      const x = (q[i] + q[i - 2]) / 2,
        y = (q[i + 1] + q[i - 1]) / 2,
        d = spoor.bij(x, y, 400).d;
      if (d < 4.6 || d > 380) continue;
      const h = Math.atan2(q[i + 1] - q[i - 1], q[i] - q[i - 2]);
      cel(x, y).kleur(kl, S.effen).doos(x, -0.3, -y, 4.9, 3.5, 0.16, h);
      cel(x, y)
        .kleur([0.2, 0.2, 0.2], S.effen)
        .doos(q[i], -0.3, -q[i + 1], 0.22, 3.8, 0.3, h);
    }
  }
  for (const p of F.draad) {
    const q = fijn(p, 330);
    for (let i = 0; i < q.length; i += 2) {
      const j = i ? i - 2 : i + 2,
        a = Math.atan2(q[i + 1] - q[j + 1], q[i] - q[j]);
      if (!F.ding.some(g => g.t === 'mast' && Math.hypot(g.x - q[i], g.y - q[i + 1]) < 120))
        dingen.push(['mast', q[i], -q[i + 1], a]);
      if (!i || licht) continue;
      const l = Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]) || 1,
        nx = -(q[i + 1] - q[i - 1]) / l,
        ny = (q[i] - q[i - 2]) / l,
        v = cel((q[i] + q[i - 2]) / 2, (q[i + 1] + q[i - 1]) / 2).kleur([0.05, 0.05, 0.055], S.effen);
      for (const [k, h] of [
        [-7, 24],
        [7, 24],
        [-5, 31],
        [5, 31],
      ])
        // prettier-ignore
        for (let s = 0; s < 6; s++) {
          const P = u => [q[i - 2] + (q[i] - q[i - 2]) * u + nx * k, h - 5.5 * 4 * u * (1 - u), -(q[i - 1] + (q[i + 1] - q[i - 1]) * u + ny * k)]; // prettier-ignore
          v.staaf(P(s / 6), P((s + 1) / 6), 0.05);
        }
    }
  }
  for (const g of F.ding) dingen.push([g.t, g.x, -g.y, R() * 6.283]);
  // ---- struikgewas langs de baan: bosjes met gaten ertussen
  if (!licht) {
    const l = lijn;
    let aan = 0;
    for (let i = 0; i + 3 < l.length; i += 3) {
      if (Number.isNaN(l[i]) || Number.isNaN(l[i + 3])) continue;
      if (--aan < -14 * R() - 6) aan = (R() * 26) | 0;
      if (aan < 0 || l[i + 2] > 3) continue;
      const dx = l[i + 3] - l[i],
        dy = l[i + 4] - l[i + 1],
        q = Math.hypot(dx, dy) || 1,
        kant = (Math.floor(i / 180) + zaad) & 1 ? 1 : -1;
      for (let n = 0; n < 2; n++) {
        const w = kant * (15 + R() * 6),
          x = l[i] + dx * R() - (dy / q) * w,
          y = l[i + 1] + dy * R() + (dx / q) * w;
        if (F.vlak.some(e => (e.t === 'weg' || e.t === 'water') && binnen(e.r, x, y))) continue;
        boom(x, y, 2.6 + R() * 4.2, isLoof(), 0.5);
      }
    }
  }
  return {
    vel: V.map(v => (v.i.length ? v.klaar() : null)),
    bomen: new Float32Array(bomen),
    vee: new Float32Array(vee),
    dingen,
    overweg: new Float64Array(overweg),
  };
}

// De spoorlijn zelf, in stukken van honderdtwintig meter: ballast, rails, dijk, bovenleiding, borden, overwegen en perrons.
// De maten staan dwars op het spoor: v is meters naar links van de as van het eigen spoor, z de hoogte van de railkop boven het land.
import { Vel, S } from './vel.js';
import { bakdeel, brugdeel, tunneldeel } from './kunstwerk.js';
import { perrondeel } from './perronbouw.js';
import { stationsgebouw } from './stationsbouw.js';

export const STUK = 120,
  /** afstand tussen twee sporen, en van het hart van het spoor tot de perronrand */
  NAAST = 4.2,
  RAND = 1.62,
  PERRON = 6;
const trap = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const BALLAST = [0.128, 0.112, 0.096],
  GRAS = [0.072, 0.098, 0.036],
  ROEST = [0.115, 0.06, 0.036],
  STAAL = [0.5, 0.5, 0.5],
  MAST = [0.24, 0.27, 0.26];

/** waar de sporen liggen langs een Baan: elk spoor buigt af en voegt weer in waar het begint en ophoudt, en maakt ruimte voor perrons */
export class Sporen {
  constructor(baan, stations) {
    this.baan = baan;
    /** stations met hun perrons: { s, naam, groot, half: halve lengte, kant: aan welke kant je uitstapt (1 links) } */
    this.st = stations;
    this.rij = { 1: [], '-1': [] };
    for (const [k, naam] of [
      [1, 'l'],
      [-1, 'r'],
    ])
      // prettier-ignore
      for (let j = 1; j <= 3; j++) {
        const R = [];
        for (const q of baan.naast)
          if (q[naam] >= j) {
            if (R.length && q.a - R.at(-1).b < 260) R.at(-1).b = q.b;
            else R.push({ a: q.a, b: q.b });
          }
        const M = R.filter(q => q.b - q.a > 230);
        for (const q of M) {
          if (q.a < 200) q.a = -1e4;
          if (q.b > baan.L - 200) q.b = 1e5;
        }
        this.rij[k].push(M);
      }
    for (const q of this.st) {
      const l = this.tel(q.s, 1),
        r = this.tel(q.s, -1);
      q.kant = r > 0 && !l ? 1 : -1;
      q.eiland = q.kant < 0 ? r > 0 : l > 0;
      q.over = q.kant < 0 && l > 0;
    }
  }
  tel(s, k) {
    return this.rij[k].filter(R => R.some(q => s > q.a && s < q.b)).length;
  }
  /** extra ruimte aan kant k door een eilandperron */
  ruimte(s, k) {
    let m = 0;
    for (const q of this.st)
      if (q.eiland && q.kant === k)
        m = Math.max(m, trap((q.half + 190 - Math.abs(s - q.s)) / 170) * (2 * RAND + PERRON - NAAST));
    return m;
  }
  /** plaats van elk spoor op s: [0, …], links positief */
  op(s) {
    const uit = [0];
    for (const k of [1, -1]) {
      const extra = this.ruimte(s, k);
      let vorig = 0;
      this.rij[k].forEach((R, j) => {
        const q = R.find(p => s > p.a && s < p.b);
        if (!q) return;
        const f = trap(Math.min(s - q.a, q.b - s) / 90),
          doel = NAAST * (j + 1) + extra;
        uit.push((vorig = k * (Math.abs(vorig) + (doel - Math.abs(vorig)) * f)));
      });
    }
    return uit;
  }
  /** links- en rechtsbuiten: de buitenste sporen */
  breed(s) {
    const o = this.op(s);
    return [Math.max(...o), Math.min(...o)];
  }
}

/** hoe breed een tunnel of open bak op s is: [links, rechts] van het eigen spoor; bij een station past het perron erin */
export function wanden(sporen, s, sp = sporen.op(s)) {
  let l = Math.max(...sp) + 3.4,
    r = Math.min(...sp) - 3.4;
  for (const q of sporen.st) {
    const f = trap((q.half + 34 - Math.abs(s - q.s)) / 26);
    if (!q.onder || f <= 0) continue;
    const tot = RAND + (q.eiland ? PERRON + 0.4 : 5.2);
    if (q.kant > 0) l = Math.max(l, l + (tot - l) * f);
    else r = Math.min(r, r + (-tot - r) * f);
    if (q.over) l = Math.max(l, Math.max(...sp) + 3.4 + (RAND + 4.8 - 3.4) * f);
  }
  return [l, r];
}
/** een ding langs het spoor zet zijn hoekpunten via deze helper: (v dwars, y hoogte) op plek p */
export const dwars = (p, x0, y0) => {
  const c = Math.cos(p.h),
    s = Math.sin(p.h);
  return (v, y, u = 0) => [p.x - x0 + c * u - s * v, y, -(p.y - y0 + s * u + c * v)];
};
/** strook tussen twee doorsnedes: per rij punten [v, y] een lint van vlakken */
export function trek(V, A, B, Pa, Pb, sa, sb, om = false) {
  for (let i = 1; i < A.length; i++) {
    const [a, b, c, d] = [Pa(...A[i - 1]), Pb(...B[i - 1]), Pb(...B[i]), Pa(...A[i])],
      uv = [[sa, A[i - 1][0]], [sb, B[i - 1][0]], [sb, B[i][0]], [sa, A[i][0]]]; // prettier-ignore
    if (om) V.vier(d, c, b, a, [uv[3], uv[2], uv[1], uv[0]]);
    else V.vier(a, b, c, d, uv);
  }
}
/** elke s0 + n·stap in [a, b) */
export const elke = (a, b, stap, f, van = 0) => {
  for (let s = van + Math.ceil((a - van) / stap) * stap; s < b; s += stap) f(s);
};

/** o: { baan, sporen, overweg: s → richting en breedte van de weg, bord: (soort, tekst) → uv-vak, licht } geeft { vel, borden: [...] } */
export function bouwStuk(n, o) {
  const { baan, sporen, licht } = o,
    a = n * STUK,
    b = a + STUK,
    m = baan.op(a + STUK / 2),
    x0 = Math.round(m.x),
    y0 = Math.round(m.y),
    V = new Vel(),
    borden = [],
    N = licht ? 6 : 12,
    P = [];
  for (let i = 0; i <= N; i++) {
    const s = a + (STUK * i) / N,
      p = baan.op(s);
    P.push({ s, p, D: dwars(p, x0, y0), sp: sporen.op(s), z: p.z, brug: baan.brug(s) });
  }
  const profiel = (q, k) => {
    /* van de buitenste rail naar buiten, aan kant k */ const w = (k > 0 ? Math.max : Math.min)(...q.sp),
      top = q.z - 0.2,
      voet = Math.max(0.3, q.z - 0.7 + 0.3) * 1.75;
    return [
      [w, top],
      [w + k * 1.85, top],
      [w + k * 2.7, q.z - 0.68],
      [w + k * 3.7, q.z - 0.72],
      [w + k * (3.7 + voet), -0.3],
    ];
  };
  for (let i = 0; i < N; i++) {
    const A = P[i],
      B = P[i + 1],
      mid = (A.s + B.s) / 2,
      brug = baan.brug(mid),
      hol = brug && !brug.tunnel,
      /* onder het maaiveld zit er geen talud naast maar een wand (kunstwerk.js) */ diep = brug?.diep || baan.bak(mid);
    // ---- bed: onder elk spoor bielzen, ertussen ballast
    for (let j = 0; j < A.sp.length; j++) {
      const va = A.sp[j],
        vb = B.sp[j] ?? va;
      V.kleur(BALLAST, S.bed);
      const h = 1.85;
      V.vier(A.D(va - h, A.z - 0.2), B.D(vb - h, B.z - 0.2), B.D(vb + h, B.z - 0.2), A.D(va + h, A.z - 0.2), [[A.s, -h], [B.s, -h], [B.s, h], [A.s, h]]); // prettier-ignore
      for (const k of [1, -1]) {
        const e = k * 0.7535;
        V.kleur(STAAL, S.metaal);
        V.vier(A.D(va + e - 0.036, A.z), B.D(vb + e - 0.036, B.z), B.D(vb + e + 0.036, B.z), A.D(va + e + 0.036, A.z));
        V.kleur(ROEST, S.effen);
        V.vier(A.D(va + e + 0.036, A.z), B.D(vb + e + 0.036, B.z), B.D(vb + e + 0.06, B.z - 0.19), A.D(va + e + 0.06, A.z - 0.19)); // prettier-ignore
        V.vier(B.D(vb + e - 0.036, B.z), A.D(va + e - 0.036, A.z), A.D(va + e - 0.06, A.z - 0.19), B.D(vb + e - 0.06, B.z - 0.19)); // prettier-ignore
      }
    }
    const La = Math.max(...A.sp),
      Ra = Math.min(...A.sp),
      Lb = Math.max(...B.sp),
      Rb = Math.min(...B.sp);
    if (La - Ra > 1 || Lb - Rb > 1) {
      V.kleur(BALLAST, S.grind);
      V.vier(A.D(Ra, A.z - 0.26), B.D(Rb, B.z - 0.26), B.D(Lb, B.z - 0.26), A.D(La, A.z - 0.26), [[A.s, Ra], [B.s, Rb], [B.s, Lb], [A.s, La]]); // prettier-ignore
    }
    if (hol || diep) continue;
    // ---- dijk: talud van gras aan weerskanten
    for (const k of [1, -1]) {
      const pa = profiel(A, k),
        pb = profiel(B, k);
      V.kleur(BALLAST, S.grind);
      trek(V, pa.slice(0, 4), pb.slice(0, 4), A.D, B.D, A.s, B.s, k < 0);
      V.kleur(GRAS, S.gras);
      trek(V, pa.slice(3), pb.slice(3), A.D, B.D, A.s, B.s, k < 0);
    }
  }
  const op = s => {
    const p = baan.op(s),
      sp = sporen.op(s),
      q = sporen.st.find(q => q.onder && Math.abs(s - q.s) < q.half + 6);
    return {
      p,
      D: dwars(p, x0, y0),
      sp,
      z: p.z,
      get w() {
        return wanden(sporen, s, sp);
      },
      /* middens van de perrons, voor de lampen aan het plafond */
      st: q && [q.kant * (RAND + (q.eiland ? 3 : 2.5)), ...(q.over ? [Math.max(...sp) + RAND + 2.3] : [])],
    };
  };
  for (const q of baan.bakken) if (q.b > a && q.a < b) bakdeel(V, Math.max(a, q.a), Math.min(b, q.b), op);
  // ---- bovenleiding: portalen om de zestig meter, met een draagkabel en een rijdraad per spoor
  const draad = s => !baan.kaal.some(q => s > q.a && s < q.b);
  elke(a, b, 60, s => {
    if (!draad(s)) return;
    const q = op(s),
      t = baan.brug(s)?.tunnel,
      L = Math.max(...q.sp) + 2.95,
      R = Math.min(...q.sp) - 2.95,
      z = q.z,
      h = q.p.h;
    if (!t) {
      V.kleur(MAST, S.metaal);
      for (const v of [L, R]) {
        /* op een perron staat de paal midden op het perron */ const w = perronplek(sporen, s, v),
          [x, , y] = q.D(w, 0);
        V.doos(x, z - 0.9, y, 0.2, 8, 0.24, h);
      }
      const [va, vb] = [L, R].map(v => perronplek(sporen, s, v));
      for (const y of [6.75, 7.05]) V.staaf(q.D(va, z + y), q.D(vb, z + y), 0.045);
      const nn = Math.max(2, Math.round((va - vb) / 1.5));
      if (!licht)
        for (let i = 0; i < nn; i++)
          V.staaf(q.D(vb + ((va - vb) * i) / nn, z + (i & 1 ? 6.75 : 7.05)), q.D(vb + ((va - vb) * (i + 1)) / nn, z + (i & 1 ? 7.05 : 6.75)), 0.022); // prettier-ignore
      for (const v of q.sp) {
        V.kleur(MAST, S.metaal).staaf(q.D(v + 0.9, z + 6.75), q.D(v + 0.9, z + 5.75), 0.03);
        V.staaf(q.D(v + 0.9, z + 5.8), q.D(v - 0.25, z + 5.55), 0.018);
        V.kleur([0.2, 0.09, 0.05], S.effen).staaf(q.D(v, z + 6.7), q.D(v, z + 6.45), 0.05);
      }
    }
    if (licht) return;
    const e = op(s + 60),
      T = [0, 1, 2, 3, 4, 5].map(i => (i ? (i === 5 ? e : op(s + 12 * i)) : q));
    V.kleur([0.05, 0.05, 0.05], S.effen);
    for (let j = 0; j < q.sp.length; j++)
      for (let i = 0; i < 5; i++) {
        const va = T[i].sp[j] ?? q.sp[j],
          vb = T[i + 1].sp[j] ?? va,
          dal = u => 6.45 - 1.05 * 4 * u * (1 - u) * 0.62,
          zig = u => ((Math.round(s / 60) & 1 ? 1 : -1) * (1 - 2 * u)) / 5;
        V.staaf(T[i].D(va, T[i].z + dal(i / 5)), T[i + 1].D(vb, T[i + 1].z + dal((i + 1) / 5)), 0.012);
        V.staaf(T[i].D(va + zig(i / 5), T[i].z + 5.5), T[i + 1].D(vb + zig((i + 1) / 5), T[i + 1].z + 5.5), 0.012);
        if (i) V.staaf(T[i].D(va, T[i].z + dal(i / 5)), T[i].D(va + zig(i / 5), T[i].z + 5.5), 0.007);
      }
  });
  // ---- kilometerpaaltjes, snelheidsborden
  elke(a, b, 200, s => {
    if (s < 40 || baan.brug(s)) return;
    const q = op(s),
      [x, , y] = q.D(Math.min(...q.sp) - 3.1, 0);
    V.kleur([0.7, 0.7, 0.68], S.effen).doos(x, q.z - 0.8, y, 0.12, 1.1, 0.3, q.p.h);
  });
  // ---- seinen: om de anderhalve kilometer een voor ons, en aan de overkant een van achteren voor de andere kant op
  elke(
    a,
    b,
    1400,
    s => {
      if (baan.brug(s) || sporen.st.some(q => Math.abs(q.s - s) < q.half + 160)) return;
      const q = op(s);
      seinpaal(V, q, Math.min(...q.sp) - 2.9, 1);
      if (q.sp.length > 1) seinpaal(V, q, Math.max(...q.sp) + 2.9, -1);
      /* de kast met de besturing staat ernaast */ const [x, , y] = q.D(Math.min(...q.sp) - 4.4, 0, 6);
      V.kleur([0.3, 0.32, 0.31], S.effen).doos(x, q.z - 1.4, y, 1.7, 2.1, 0.7, q.p.h);
      V.kleur([0.2, 0.21, 0.21], S.effen).doos(x, q.z + 0.7, y, 1.85, 0.08, 0.85, q.p.h);
    },
    700
  );
  for (const bd of baan.borden)
    if (bd.s >= a && bd.s < b && bd.s > 60) {
      const q = op(bd.s),
        v = Math.min(...q.sp) - 2.5,
        [x, , y] = q.D(v, 0);
      V.kleur([0.3, 0.3, 0.3], S.metaal).doos(x, q.z - 0.7, y, 0.08, 3, 0.08, q.p.h);
      borden.push({ soort: 'snel', tekst: String(bd.v / 10), p: q.D(v, q.z + 2.5, -0.06), h: q.p.h, b: 0.9, hg: 0.9 });
    }
  // ---- overwegen: een vloer van platen, bomen die dicht zijn en rode lichten
  for (const s of baan.overwegen) if (s >= a && s < b) overweg(V, op(s), o.overweg(s));
  for (const q of baan.bruggen)
    if (q.b > a && q.a < b) {
      /* geen vakwerk dwars door een perron */ q.perrons = sporen.st
        .filter(t => t.s + t.half > q.a && t.s - t.half < q.b)
        .map(t => [t.s - t.half - 8, t.s + t.half + 8]);
      (q.tunnel ? tunneldeel : brugdeel)(V, q, Math.max(a, q.a), Math.min(b, q.b), op, licht);
    }
  for (const q of sporen.st)
    if (!q.keerpunt && q.s + q.half + 12 > a && q.s - q.half - 12 < b) perrondeel(V, q, a, b, op, borden, licht);
  for (const q of sporen.st)
    if (!q.keerpunt && q.s >= a && q.s < b) stationsgebouw(V, q, op, borden, licht, baan.brug(q.s)?.tunnel);
  return { vel: V, borden, x0, y0 };
}
/** seinpaal met een zwart bord en drie lampen; k = 1 is te lezen als je met de lijn mee rijdt, en staat op groen */
function seinpaal(V, q, v, k) {
  const { D, z, p } = q,
    h = p.h;
  V.kleur([0.3, 0.3, 0.29], S.effen).doos(...D(v, z - 1, 0), 0.6, 0.75, 0.6, h);
  V.kleur([0.32, 0.34, 0.34], S.metaal).doos(...D(v, z - 0.3, 0), 0.14, 5.2, 0.14, h);
  for (const e of [-0.17, 0.17]) V.staaf(D(v + e, z - 0.3, k * 0.22), D(v + e, z + 3.6, k * 0.22), 0.018);
  for (let i = 0; i < 11; i++) V.staaf(D(v - 0.17, z + i * 0.34, k * 0.22), D(v + 0.17, z + i * 0.34, k * 0.22), 0.012);
  V.kleur([0.012, 0.012, 0.013], S.effen).doos(...D(v, z + 3.75, -k * 0.1), 0.05, 1.35, 0.62, h, true);
  V.doos(...D(v, z + 3.85, 0), 0.24, 1.15, 0.36, h, true);
  if (k < 0) return;
  for (let i = 0; i < 3; i++) {
    const n = V.aantal,
      y = z + 4 + i * 0.36;
    V.kleur(i ? [0.05, 0.05, 0.05] : [0.05, 1, 0.3], i ? S.effen : S.licht).doos(...D(v, y, -0.14), 0.03, 0.17, 0.17, h); // prettier-ignore
    if (!i) for (let j = n; j < V.aantal; j++) V.s[j * 3 + 1] = 2.4;
    V.kleur([0.012, 0.012, 0.013], S.effen).doos(...D(v, y + 0.19, -0.24), 0.24, 0.025, 0.24, h, true);
  }
}
/** een mast die op een perron zou staan schuift naar het midden ervan */
function perronplek(sporen, s, v) {
  for (const q of sporen.st) {
    if (Math.abs(s - q.s) > q.half + 3) continue;
    const w = v > 0 ? 1 : -1;
    if ((q.kant === w && !q.eiland) || (w > 0 && q.over)) return v + w * 1.8;
  }
  return v;
}
function overweg(V, q, weg) {
  const { D, z, p, sp } = q,
    L = Math.max(...sp) + 2,
    R = Math.min(...sp) - 2,
    /* scheve wegen gaan scheef over; te schuin wordt een beetje rechtgetrokken */ dh = Math.max(
      -0.7,
      Math.min(0.7, weg.dh)
    ),
    t = Math.tan(dh),
    b = weg.b / 2 + 0.6,
    K = (v, y, u) => D(v, y, u - v * t);
  V.kleur([0.13, 0.13, 0.135], S.weg);
  const O = [
    [R - 13, 0.06],
    [R - 1.5, z - 0.02],
    [R + 1, z - 0.015],
    [L - 1, z - 0.015],
    [L + 1.5, z - 0.02],
    [L + 13, 0.06],
  ];
  for (let i = 1; i < O.length; i++) {
    const [va, ya] = O[i - 1],
      [vb, yb] = O[i];
    V.vier(K(va, ya, -b), K(va, ya, b), K(vb, yb, b), K(vb, yb, -b));
    V.vier(K(va, -0.3, -b), K(va, ya, -b), K(vb, yb, -b), K(vb, -0.3, -b));
    V.vier(K(va, ya, b), K(va, -0.3, b), K(vb, -0.3, b), K(vb, yb, b));
  }
  for (const k of [1, -1]) {
    const v = k > 0 ? L + 2 : R - 2,
      /* de boom staat rechts van de weg, voor wie naar het spoor toe rijdt */ u = k * (b + 0.7),
      [x, , y] = K(v, 0, u),
      h = p.h;
    V.kleur([0.55, 0.55, 0.55], S.effen).doos(x, z - 1, y, 0.35, 1.9, 0.35, h);
    V.doos(x, z + 0.8, y, 0.1, 1.9, 0.1, h);
    const l = 2 * b + 0.8,
      n = Math.round(l / 0.8);
    for (let i = 0; i < n; i++) {
      V.kleur(i & 1 ? [0.75, 0.75, 0.73] : [0.62, 0.03, 0.02], S.effen);
      V.staaf(K(v, z + 0.75, u - (k * l * i) / n), K(v, z + 0.75, u - (k * l * (i + 1)) / n), 0.05);
    }
    V.kleur([0.04, 0.04, 0.04], S.effen);
    const [bx, , by] = K(v + k * 0.08, 0, u);
    V.doos(bx, z + 1.85, by, 0.7, 0.42, 0.14, h);
    for (const e of [-0.18, 0.18]) {
      const m = V.aantal;
      V.kleur([1, 0.04, 0.02], S.licht).doos(...K(v + k * 0.18, z + 1.97, u + e), 0.2, 0.2, 0.04, h);
      for (let i = m; i < V.aantal; i++) V.s[i * 3 + 1] = 2.2;
    }
    /* een auto die netjes wacht */ if (weg.b > 4.4 && (Math.floor(p.x) + k) % 3) {
      const [cx, , cy] = K(v + k * 6.4, 0, -k * (weg.b / 4)),
        a = h + Math.PI / 2 - dh,
        kl = [[0.34, 0.05, 0.04], [0.05, 0.1, 0.22], [0.4, 0.41, 0.42], [0.06, 0.06, 0.065]][Math.abs(Math.floor(p.y)) % 4]; // prettier-ignore
      const y0 = 0.06 + (z - 0.08) * 0.62;
      V.kleur(kl, S.metaal).doos(cx, y0 + 0.28, cy, 4.1, 0.62, 1.72, a);
      V.kleur([0.03, 0.035, 0.04], S.metaal).doos(cx, y0 + 0.9, cy, 2.2, 0.5, 1.5, a);
      V.kleur([0.03, 0.03, 0.03], S.effen);
      for (const [i, j] of [
        [1.3, 0.78],
        [-1.3, 0.78],
        [1.3, -0.78],
        [-1.3, -0.78],
      ])
        // prettier-ignore
        V.doos(cx + Math.cos(a) * i - Math.sin(a) * j, y0, cy - Math.sin(a) * i - Math.cos(a) * j, 0.62, 0.6, 0.2, a);
    }
  }
}

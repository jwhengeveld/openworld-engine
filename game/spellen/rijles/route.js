// Lesroutes uit het wegennet en de borden van de stad: welke weg op, waar je voorrang geeft, waar een licht of zebrapad is en hoe hard je mag.
import { json, ground, clamp, angDiff } from '../../engine/kern/core.js';
import { STAD, ZIJ, heeftLaag } from '../../engine/kern/stad.js';
import { net, nearest, lights, startWeg, beginPlek } from '../../engine/wereld/net.js';
import { spoorBij } from '../../engine/leven/actors.js';
import { t as tekst } from './taal/index.js';

const STAP = 2,
  RIJWEG = k => k <= 5,
  sleutel = (e, d) => e.i * 2 + (d > 0 ? 1 : 0),
  knoop = (e, d) => (d > 0 ? e.b : e.a);
/** de snelheid die bij de soort weg hoort als er geen bord staat (hoofdweg, verzamelweg, woonstraat, woonerf, erf) */ const STANDAARD =
  k => (k <= 3 ? 50 : k === 4 ? 30 : 15);
/** per weg en rijrichting de borden die daarvoor gelden: { m: meters vanaf het begin van die richting, k: RVV-code } */ let BORD =
  null;
export async function laadBorden() {
  if (BORD) return BORD;
  BORD = new Map();
  if (!heeftLaag('borden')) return BORD;
  let D;
  try {
    D = await json('borden');
  } catch {
    return BORD;
  }
  for (const q of D.borden) {
    const w = nearest(q[0], q[1], RIJWEG, 10);
    if (!w) continue;
    const e = w.e,
      A = e.p[w.k],
      B = e.p[w.k + 1],
      dx = B[0] - A[0],
      dz = B[2] - A[2],
      L = Math.hypot(dx, dz) || 1;
    let m = 0;
    for (let k = 0; k < w.k; k++) m += Math.hypot(e.p[k + 1][0] - e.p[k][0], e.p[k + 1][2] - e.p[k][2]);
    m += Math.hypot(w.x - A[0], w.z - A[2]);
    for (let i = 2; i < q.length; i += 2) {
      const b = (q[i] * Math.PI) / 180,
        c = (Math.sin(b) * dx - Math.cos(b) * dz) / L;
      if (Math.abs(c) < 0.5) continue;
      const d = c > 0 ? 1 : -1,
        s = sleutel(e, d),
        l = BORD.get(s) || BORD.set(s, []).get(s);
      l.push({ m: d > 0 ? m : e.L - m, k: D.soorten[q[i + 1]] });
    }
  }
  return BORD;
}

const punt = (e, d, i) => e.p[d > 0 ? i : e.p.length - 1 - i];
/** richting (dx, dz) waarmee je een weg vanaf zijn begin op rijdt, gemeten over een paar meter */
function uit(e, d, ver = 12) {
  const a = punt(e, d, 0);
  let b = a;
  for (let i = 1; i < e.p.length; i++) {
    b = punt(e, d, i);
    if (Math.hypot(b[0] - a[0], b[2] - a[2]) >= ver) break;
  }
  const x = b[0] - a[0],
    z = b[2] - a[2],
    L = Math.hypot(x, z) || 1;
  return [x / L, z / L];
}
/** de richting waarmee je aan het eind van (e, d) aankomt */ const aan = (e, d) => {
  const [x, z] = uit(e, -d);
  return [-x, -z];
};
/** hoek van richting a naar b: positief is rechtsaf */ const hoek = (a, b) =>
  angDiff(Math.atan2(a[1], a[0]), Math.atan2(b[1], b[0]));
/** alle andere wegen op een kruispunt, gezien vanaf wie er met (e, d) aankomt: { e, d (van het kruispunt af), h: hoek } */
export function takken(e, d, zonder) {
  const n = knoop(e, d),
    a = aan(e, d),
    L = [];
  for (const [f, g] of net.out[n])
    if (f !== e && f !== zonder && f.k <= 6) L.push({ e: f, d: g, h: hoek(a, uit(f, g)) });
  return L;
}

/** één willekeurige rit vanaf weg (e, d): nooit keren, geen weg twee keer, niet tegen het eenrichtingsverkeer in */
function rit(e, d, doel, recht) {
  const L = [[e, d]],
    gehad = new Set([e]);
  let m = e.L;
  while (m < doel) {
    const n = knoop(e, d),
      a = aan(e, d),
      K = [];
    let som = 0;
    for (const [f, g] of net.out[n]) {
      if (gehad.has(f) || !RIJWEG(f.k) || (f.o && g < 0) || f.L < 2) continue;
      const c = Math.abs(hoek(a, uit(f, g)));
      if (c > 2.3) continue;
      const w = c < 0.5 ? recht : 1;
      K.push([w, f, g]);
      som += w;
    }
    if (!K.length) break;
    let r = Math.random() * som,
      q = K[K.length - 1];
    for (const k of K)
      if ((r -= k[0]) <= 0) {
        q = k;
        break;
      }
    [, e, d] = q;
    L.push([e, d]);
    gehad.add(e);
    m += e.L;
  }
  return { L, m };
}
/** snel tellen wat er onderweg te oefenen valt */
function tel(L) {
  const T = { bocht: 0, voorrang: 0, licht: 0, zebra: 0, limiet: 0, woon: 0 };
  let vorigeV = 0;
  const lampen = new Set();
  for (let i = 0; i < L.length; i++) {
    const [e, d] = L[i];
    for (const b of BORD.get(sleutel(e, d)) || []) {
      if (b.k === 'L2') T.zebra++;
      if (b.k === 'B6' || b.k === 'B7') T.voorrang++;
      if (/^A1:\d/.test(b.k) || b.k === 'G5') T.limiet++;
    }
    const v = STANDAARD(e.k);
    if (vorigeV && v !== vorigeV) T.limiet++;
    vorigeV = v;
    if (e.k >= 3) T.woon++;
    if (i + 1 < L.length) {
      const t = takken(e, d, L[i + 1][0]).filter(q => q.e.k <= 5);
      if (t.length) {
        if (Math.abs(hoek(aan(e, d), uit(...L[i + 1]))) > 0.9) T.bocht++;
        if (e.k >= 3 && t.some(q => q.h > 0.6)) T.voorrang++;
      }
    }
    const n = knoop(e, d),
      p = net.pos[n];
    lights.hash.near(p[0], p[2], 30, c => {
      if (Math.hypot(c.x - p[0], c.z - p[2]) < c.r + 4) lampen.add(c);
    });
  }
  T.licht = lampen.size;
  return T;
}

/** zoekt uit veel willekeurige ritten de beste voor deze les. wens: { bocht, voorrang, licht, zebra, limiet, recht } als gewichten; meters: hoe lang */
export function zoekRoute(meters, wens = {}) {
  const groot = wens.licht || wens.zebra,
    sw = startWeg(),
    E = net.E.filter(e => RIJWEG(e.k) && e.L > 25 && e.k >= (groot ? 0 : 3));
  const ver = e => Math.hypot(e.p[0][0] - sw.x, e.p[0][2] - sw.z),
    bij = r => E.filter(e => ver(e) < r);
  let S = bij(1600);
  if (S.length <= 20) S = E.length ? E : net.E.filter(e => RIJWEG(e.k));
  if (!S.length) return null;
  /* wie lichten of zebrapaden wil oefenen, begint een stukje ervoor */ const doelen = [
    ...(wens.licht ? lights.cl.map(c => [c.x, c.z]) : []),
    ...(wens.zebra
      ? net.E.filter(e => [0, 1].some(d => (BORD.get(e.i * 2 + d) || []).some(b => b.k === 'L2'))).map(e => [
          e.p[0][0],
          e.p[0][2],
        ])
      : []),
  ];
  const bijDoel = L =>
    L.filter(e =>
      doelen.some(q => {
        const d = Math.hypot(q[0] - e.p[0][0], q[1] - e.p[0][2]);
        return d > 45 && d < 220;
      })
    );
  // een zelf gekozen buurt: zo dichtbij als kan, maar wel met de lichten of zebrapaden van deze les
  if (beginPlek())
    for (const r of [200, 400, 800]) {
      const L = bij(r);
      if ((doelen.length ? bijDoel(L) : L).length > 8) {
        S = L;
        break;
      }
    }
  const vanaf = doelen.length ? bijDoel(S) : S;
  let beste = null,
    bs = -1e9;
  for (let poging = 0; poging < 320; poging++) {
    const Q = vanaf.length > 8 ? vanaf : S,
      e = Q[(Math.random() * Q.length) | 0],
      d = e.o || Math.random() < 0.5 ? 1 : -1,
      q = rit(e, d, meters, wens.recht || 1.6);
    const T = tel(q.L);
    let s = -Math.max(0, meters - q.m) / 12 + Math.random() * 2;
    for (const k in T) {
      const w = wens[k] || 0;
      s += w * Math.min(T[k], k === 'bocht' ? 6 : 4);
    }
    if (wens.recht) s -= T.bocht * 2;
    if (!groot) s -= T.licht * 3;
    s += (T.woon / q.L.length) * 3;
    s -=
      (q.L.reduce((a, [f]) => a + (f.k === 5 ? f.L : 0), 0) / q.m) *
      6; /* liever niet over woonerven: smal en vol geparkeerde auto's */
    s -=
      (q.L.reduce((a, [f]) => a + (f.k >= 4 && f.p.some(p => p[3] < 2.3) ? f.L : 0), 0) / q.m) *
      10; /* en niet door smalle doorgangen of hofjes */
    /* niet eindigen tussen de tramrails: daar kun je niet parkeren */ if (
      q.L.slice(-2).some(([f]) => f.p.some(p => spoorBij(p[0], p[1], p[2], 6)))
    )
      s -= 9;
    if (s > bs) {
      bs = s;
      beste = q;
    }
  }
  return beste && maak(beste.L, meters);
}

/** een bewaarde route weer opbouwen uit [wegnummer, richting]; null als de wegen niet meer op elkaar aansluiten */
export function herRoute(rij, meters) {
  if (!Array.isArray(rij) || !rij.length || rij.length > 400) return null;
  const L = [];
  for (const q of rij) {
    const e = net.E[q?.[0]],
      d = q?.[1] === -1 ? -1 : 1,
      v = L[L.length - 1];
    if (!e || !RIJWEG(e.k) || (e.o && d < 0) || (v && !net.out[knoop(...v)].some(([f, g]) => f === e && g === d)))
      return null;
    L.push([e, d]);
  }
  return maak(L, meters);
}

/** van een rij wegen een route: punten om de twee meter (hart van de weg), de eigen rijstrook, en wat er per meter gebeurt */
function maak(L, meters) {
  const P = [];
  let s = 0,
    rest = 0;
  L.forEach(([e, d], j) => {
    for (let i = 0; i + 1 < e.p.length; i++) {
      const a = punt(e, d, i),
        b = punt(e, d, i + 1),
        dx = b[0] - a[0],
        dz = b[2] - a[2],
        l = Math.hypot(dx, dz);
      if (l < 0.01) continue;
      for (let t = rest; t < l; t += STAP) {
        const f = t / l;
        P.push({ x: a[0] + dx * f, z: a[2] + dz * f, y: a[1] + (b[1] - a[1]) * f, s: s + t, e, d, j, half: a[3] });
      }
      rest = (rest - l) % STAP;
      if (rest < 0) rest += STAP;
      s += l;
    }
  });
  if (P.length < 30) return null;
  const lengte = Math.min(P[P.length - 1].s, meters + 80);
  while (P[P.length - 1].s > lengte) P.pop();
  const R = { P, L, lengte: P[P.length - 1].s, kruis: [], lichten: [], zebras: [] };
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 3)],
      b = P[Math.min(P.length - 1, i + 3)];
    let dx = b.x - a.x,
      dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    p.dx = dx /= l;
    p.dz = dz /= l;
    const off = (p.e.o ? 0 : p.e.k <= 2 ? 1.75 : 1.4) * ZIJ;
    p.off = clamp(off, -Math.max(p.half, 0.8), Math.max(p.half, 0.8));
    p.lx = p.x - dz * p.off;
    p.lz = p.z + dx * p.off;
  });
  // snelheid: borden, zones en woonerven; zonder bord de soort weg
  let zone = 0,
    plaats = 0,
    erf = false,
    straat = '';
  let start = 0;
  const borden = [];
  L.forEach(([e, d]) => {
    for (const b of BORD.get(sleutel(e, d)) || []) borden.push({ s: start + b.m, k: b.k });
    start += e.L;
  });
  borden.sort((a, b) => a.s - b.s);
  let bi = 0;
  for (const p of P) {
    const naam = net.names[p.e.n] || '';
    if (naam && naam !== straat) {
      plaats = 0;
      straat = naam;
    }
    if (p.e.k <= 2) zone = 0;
    for (; bi < borden.length && borden[bi].s <= p.s; bi++) {
      const [c, v, z] = borden[bi].k.split(':');
      if (c === 'A1' && +v) {
        if (z === 'Z') {
          zone = +v;
          plaats = 0;
        } else plaats = +v;
      } else if (c === 'A2') {
        zone = 0;
        plaats = 0;
      } else if (c === 'G5') erf = true;
      else if (c === 'G6') erf = false;
      else if (c === 'H1') {
        zone = 0;
        plaats = 50;
      }
    }
    p.max = erf ? 15 : plaats || (p.e.k >= 3 && zone) || STANDAARD(p.e.k);
  }
  // kruispunten: bochten en voorrang
  let m = 0;
  for (let j = 0; j < L.length; j++) {
    const [e, d] = L[j];
    m += e.L;
    if (j + 1 >= L.length || m > R.lengte - 15 || m < 18) continue;
    const t = takken(e, d, L[j + 1][0]);
    if (!t.length) continue;
    const q = R.kruis[R.kruis.length - 1];
    if (q && m - q.s < 18) continue;
    const i0 = P[index(R, m - 14)],
      i1 = P[index(R, m + 14)],
      h = angDiff(Math.atan2(i0.dz, i0.dx), Math.atan2(i1.dz, i1.dx));
    const mijn = borden.filter(b => b.s > m - 32 && b.s < m + 2).map(b => b.k),
      groot = t.filter(k => k.e.k <= 5);
    let soort = null;
    const minK = Math.min(9, ...groot.map(k => k.e.k)),
      rechts = groot.find(k => k.h * ZIJ > 0.6 && k.h * ZIJ < 2.5 && !(k.e.o && k.d > 0));
    if (mijn.includes('B7')) soort = 'stop';
    else if (mijn.includes('B6')) soort = 'verleen';
    else if (mijn.some(k => /^B[1345]$/.test(k))) soort = 'voorrang';
    else if (groot.length)
      soort = e.k > minK + 1 ? 'verleen' : e.k < minK ? 'voorrang' : e.k >= 3 && rechts ? 'rechts' : null;
    const breed = Math.max(...t.map(k => Math.max(2.5, k.e.p[0][3])));
    R.kruis.push({
      s: m,
      soort,
      lijn: m - clamp(breed + 1.5, 4, 9),
      bocht: Math.abs(h) > 0.9 ? Math.sign(h) : 0,
      e,
      d,
      volgende: L[j + 1],
      takken: groot,
      x: net.pos[knoop(e, d)][0],
      z: net.pos[knoop(e, d)][2],
    });
  }
  // verkeerslichten
  for (const c of lights.cl) {
    let b = null,
      bd = c.r + 4;
    for (const p of P) {
      const x = Math.hypot(p.x - c.x, p.z - c.z);
      if (x < bd) {
        bd = x;
        b = p;
      }
    }
    if (!b) continue;
    const s = b.s - c.r - 1;
    if (s < 12 || R.lichten.some(l => Math.abs(l.s - s) < 28)) continue;
    const q = P[index(R, s)];
    R.lichten.push({ s, c, dx: q.dx, dz: q.dz });
  }
  R.lichten.sort((a, b) => a.s - b.s);
  for (const k of R.kruis) {
    /* rond een verkeerslicht regelt het licht de voorrang, en op een rotonde oordelen we niet over richting aangeven */ if (
      R.lichten.some(l => k.s > l.s - 15 && k.s < l.s + 2 * l.c.r + 25)
    )
      k.soort = null;
    if (borden.some(b => b.k === 'D1' && Math.abs(b.s - k.s) < 35)) k.bocht = 0;
  }
  for (const b of borden)
    if (b.k === 'L2' && b.s > 20 && b.s < R.lengte - 20 && !R.zebras.some(z => Math.abs(z.s - b.s) < 14))
      R.zebras.push({ s: b.s + 1 });
  return R;
}
export function index(R, s) {
  const P = R.P;
  let i = clamp(Math.round(s / STAP), 0, P.length - 1);
  while (i > 0 && P[i].s > s + 1) i--;
  while (i < P.length - 1 && P[i].s < s - 1) i++;
  return i;
}
export const op = (R, s) => R.P[index(R, s)];
/** waar langs de route je nu bent, gezocht rond de vorige plek; geeft ook de afstand tot het hart van de weg en hoeveel je rechts daarvan zit */
export function volg(R, s, x, z) {
  const P = R.P;
  let i0 = index(R, s - 14),
    i1 = index(R, s + 40),
    b = i0,
    bd = 1e9;
  for (let i = i0; i <= i1; i++) {
    const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2;
    if (d < bd) {
      bd = d;
      b = i;
    }
  }
  const p = P[b],
    ax = x - p.x,
    az = z - p.z;
  return {
    s: clamp(p.s + ax * p.dx + az * p.dz, 0, R.lengte),
    d: Math.sqrt(bd),
    rechts: (-ax * p.dz + az * p.dx) * ZIJ,
    p,
  };
}
export const hoogte = (x, z, y) => ground(x, z, y + 2.5).h;
export const stadNaam = () => STAD.naam || tekst('route.deStad');

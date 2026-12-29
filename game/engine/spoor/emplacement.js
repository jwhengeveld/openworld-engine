// De andere sporen en perrons van een station, zoals ze op de kaart staan. Het eigen spoor met zijn perron bouwt strook.js al; dit is alles ernaast.
// Eerst (meetEmplacement) wordt de kaart omgerekend naar meters langs en dwars op de rit, daarna (emplacement) wordt het gebouwd.
import { driehoeken, opp } from '../maak/meetkunde.js';
import { S } from './vel.js';

/** zo ver naar weerskanten van het midden, en de lengte van een vak in `breed` */
export const VER = 330,
  BAK = 20;
const HOOG = 0.76,
  RUIM = 2.1;
const BALLAST = [0.2, 0.185, 0.17],
  TEGEL = [0.27, 0.265, 0.255],
  RAND = [0.33, 0.33, 0.32],
  STAAL = [0.13, 0.17, 0.18],
  DAK = [0.34, 0.36, 0.36];

/** punt van de landkaart → [s, v] langs de lijn; `van` is een lijst punten van de lijn */
function langs(L, x, y) {
  let b = null,
    d = 1e9;
  for (const q of L) {
    const e = (q.x - x) ** 2 + (q.y - y) ** 2;
    if (e < d) {
      d = e;
      b = q;
    }
  }
  const dx = x - b.x,
    dy = y - b.y;
  return [b.s + dx * b.c + dy * b.sn, -dx * b.sn + dy * b.c];
}
/** hoeken van een veelhoek of lijn om de paar meter een punt, dan volgt hij de bocht */
function fijn(p, rond) {
  const uit = [],
    n = p.length;
  for (let i = 0; i < n; i += 2) {
    const x = p[i],
      y = p[i + 1];
    uit.push([x, y]);
    if (i + 2 >= n && !rond) break;
    const u = p[(i + 2) % n],
      v = p[(i + 3) % n],
      k = Math.floor(Math.hypot(u - x, v - y) / 15);
    for (let j = 1; j <= k; j++) uit.push([x + ((u - x) * j) / (k + 1), y + ((v - y) * j) / (k + 1)]);
  }
  return uit;
}
/** halveert een veelhoek in [s, v] langs een grens: alleen het deel voorbij v (kant k) blijft */
function knip(P, v, k) {
  const uit = [];
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length],
      ia = (a[1] - v) * k >= 0,
      ib = (b[1] - v) * k >= 0;
    if (ia) uit.push(a);
    if (ia !== ib) {
      const t = (v - a[1]) / (b[1] - a[1]);
      uit.push([a[0] + (b[0] - a[0]) * t, v]);
    }
  });
  return uit;
}
/** breedte van een perron op s: [van, tot] of null */
export function doorsnede(P, s) {
  let a = 1e9,
    b = -1e9;
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length];
    if (p[0] > s === q[0] > s) return;
    const v = p[1] + ((q[1] - p[1]) * (s - p[0])) / (q[0] - p[0]);
    a = Math.min(a, v);
    b = Math.max(b, v);
  });
  return b > a ? [a, b] : null;
}
/** geeft { sporen: [[s, v]…][], perrons: [[s, v]…][], breed: per bak van twintig meter [rechts, links] } voor station e op plek s0 van de lijn; `sporen` is de Sporen van strook.js */
export function meetEmplacement(e, baan, s0, sporen, q) {
  const L = [];
  for (let s = s0 - VER - 40; s <= s0 + VER + 40; s += 6) {
    const p = baan.op(s);
    L.push({ s, x: p.x, y: p.y, c: Math.cos(p.h), sn: Math.sin(p.h) });
  }
  /* wat het eigen spoor al in beslag neemt */ const eigen = s => {
      const o = sporen.op(s),
        bij = Math.abs(s - s0) < q.half + 8;
      let a = Math.min(...o) - RUIM,
        b = Math.max(...o) + RUIM;
      if (bij && q.kant < 0 && !q.eiland) a = Math.min(a, -6.9);
      if (bij && q.kant > 0 && !q.eiland) b = Math.max(b, 6.9);
      if (bij && q.over) b += 5;
      return [a, b];
    },
    uit = { s: s0, dek: !!baan.brug(s0), sporen: [], perrons: [], breed: [] };
  let va = 0,
    vb = 0;
  for (let s = s0 - q.half; s <= s0 + q.half; s += 10) {
    const [a, b] = eigen(s);
    va = Math.min(va, a);
    vb = Math.max(vb, b);
  }
  for (const t of e.sporen) {
    let R = [];
    const af = () => {
      if (R.length > 1 && Math.hypot(R[0][0] - R.at(-1)[0], R[0][1] - R.at(-1)[1]) > 12) uit.sporen.push(R);
      R = [];
    };
    for (const [x, y] of fijn(t)) {
      const p = langs(L, x, y),
        [a, b] = eigen(p[0]);
      if (Math.abs(p[0] - s0) > VER || (p[1] > a && p[1] < b) || Math.abs(p[1]) > 130) af();
      else {
        if (R.length && p[1] > 0 !== R.at(-1)[1] > 0) af();
        R.push(p.map(v => Math.round(v * 100) / 100));
      }
    }
    af();
  }
  for (const { p, vlak } of e.perrons) {
    let r = Array.from(p);
    if (!vlak) {
      /* alleen als lijn op de kaart: maak er een perron van vier meter breed van */ const li = [],
        re = [];
      for (let i = 0; i < r.length; i += 2) {
        const j = Math.min(i, r.length - 4),
          l = Math.hypot(r[j + 2] - r[j], r[j + 3] - r[j + 1]) || 1,
          nx = (-(r[j + 3] - r[j + 1]) / l) * 2,
          ny = ((r[j + 2] - r[j]) / l) * 2;
        li.push(r[i] + nx, r[i + 1] + ny);
        re.unshift(r[i] - nx, r[i + 1] - ny);
      }
      r = li.concat(re);
    }
    const P = fijn(r, true).map(([x, y]) => langs(L, x, y));
    if (P.every(q => Math.abs(q[0] - s0) > VER) || P.some(q => Math.abs(q[1]) > 130)) continue;
    for (const [grens, k] of [
      [va, -1],
      [vb, 1],
    ]) {
      // prettier-ignore
      const K = knip(P, grens, k);
      if (K.length < 3) continue;
      const A = Math.abs(opp(K.flat())),
        l = Math.max(...K.map(q => q[0])) - Math.min(...K.map(q => q[0]));
      /* een restje van het eigen perron is geen perron */ if (A > 60 && A / l > 2.2)
        uit.perrons.push(K.map(q => q.map(v => Math.round(v * 100) / 100)));
    }
  }
  const n = Math.ceil((2 * VER) / BAK);
  for (let i = 0; i <= n; i++) uit.breed.push([0, 0]);
  for (const [P, m] of [...uit.sporen.map(p => [p, 2.4]), ...uit.perrons.map(p => [p, 0.6])]) {
    for (const [s, v] of P) {
      const i = Math.round((s - s0 + VER) / BAK);
      for (const j of [i - 1, i, i + 1]) {
        const b = uit.breed[j];
        if (!b) continue;
        b[0] = Math.min(b[0], v - m);
        b[1] = Math.max(b[1], v + m);
      }
    }
  }
  return uit;
}
/** hoe breed is het station binnen `d` meter van het midden: [rechts, links] */
export function breedte(E, d) {
  let a = 0,
    b = 0;
  E?.breed.forEach(([p, q], i) => {
    if (Math.abs(i * BAK - VER) > d + BAK) return;
    a = Math.min(a, p);
    b = Math.max(b, q);
  });
  return [a, b];
}
/** alles bouwen: op(s) geeft { D, z, p, sp } */
export function emplacement(V, E, q, op, borden, licht) {
  const N = E.breed.length,
    sb = i => E.s - VER + i * BAK,
    M = new Map(),
    Q = s => {
      /* veel punten liggen op dezelfde plek */ const k = Math.round(s * 4);
      if (!M.has(k)) M.set(k, op(k / 4));
      return M.get(k);
    },
    D = (s, v, y) => {
      const P = Q(s);
      return P.D(v, P.z + y);
    };
  // ---- het bed: één plaat van ballast onder alles, met randen tot op de grond
  V.kleur(BALLAST, S.effen);
  for (let i = 0; i + 1 < N; i++)
    for (const k of [0, 1]) {
      const a = E.breed[i][k],
        b = E.breed[i + 1][k];
      if (Math.abs(a) < 3 && Math.abs(b) < 3) continue;
      const s = sb(i),
        e = sb(i + 1),
        A = Q(s),
        B = Q(e),
        y = -0.33,
        H = [D(s, 0, y), D(e, 0, y), D(e, b, y), D(s, a, y)];
      V.vier(...(k ? H : H.reverse()));
      /* op een viaduct een dek van een meter dik, anders tot in de grond */ const R = [
        D(s, a, y),
        D(e, b, y),
        B.D(b, E.dek ? B.z - 1.4 : -0.4),
        A.D(a, E.dek ? A.z - 1.4 : -0.4),
      ];
      V.vier(...(k ? R : R.reverse()));
      if (!E.dek) continue;
      const O = [D(s, 0, -1.4), D(s, a, -1.4), D(e, b, -1.4), D(e, 0, -1.4)];
      V.vier(...(k ? O : O.reverse()));
      if (i % 2 === 0 && Math.abs(a) > 7) V.doos(...A.D(a - Math.sign(a) * 2.5, -0.4), 1.4, A.z - 0.9, 1.4, A.p.h);
    }
  // ---- sporen: een strook met dwarsliggers en twee staven
  for (const P of E.sporen) {
    let l = 0;
    for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = -(b[1] - a[1]) / d,
        ny = (b[0] - a[0]) / d,
        F = (p, w, y) => D(p[0] + nx * w, p[1] + ny * w, y);
      V.kleur(BALLAST, S.bed).vier(F(a, -1.5, -0.2), F(b, -1.5, -0.2), F(b, 1.5, -0.2), F(a, 1.5, -0.2), [[l, -1.5], [l + d, -1.5], [l + d, 1.5], [l, 1.5]]); // prettier-ignore
      V.kleur([0.42, 0.4, 0.38], S.metaal);
      for (const w of [-0.75, 0.75]) {
        V.vier(F(a, w - 0.05, 0), F(b, w - 0.05, 0), F(b, w + 0.05, 0), F(a, w + 0.05, 0));
        if (!licht) {
          V.vier(F(a, w - 0.05, -0.19), F(b, w - 0.05, -0.19), F(b, w - 0.05, 0), F(a, w - 0.05, 0));
          V.vier(F(b, w + 0.05, -0.19), F(a, w + 0.05, -0.19), F(a, w + 0.05, 0), F(b, w + 0.05, 0));
        }
      }
      l += d;
    }
  }
  // ---- perrons
  for (const P of E.perrons) {
    const T = driehoeken([P.flat()]),
      o = V.aantal;
    V.kleur(TEGEL, S.perron);
    for (let i = 0; i < T.p.length; i += 2) {
      const [x, y, z] = D(T.p[i], T.p[i + 1], HOOG);
      /* van twee meter af tekent het tegelpatroon geen rand */ V.punt(x, y, z, 0, 1, 0, 200 + T.p[i + 1], T.p[i]);
    }
    for (const k of T.d) V.i.push(k + o);
    V.kleur(RAND, S.effen);
    const om = opp(P.flat()) < 0;
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length],
        H = [D(...a, -0.5), D(...b, -0.5), D(...b, HOOG), D(...a, HOOG)];
      V.vier(...(om ? H.reverse() : H));
      /* witte streep langs de lange kanten */ if (Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1])) return;
      const m = om === b[0] > a[0] ? 1 : -1,
        W = [D(a[0], a[1] - m * 0.5, HOOG + 0.012), D(b[0], b[1] - m * 0.5, HOOG + 0.012), D(b[0], b[1] - m * 0.38, HOOG + 0.012), D(a[0], a[1] - m * 0.38, HOOG + 0.012)]; // prettier-ignore
      V.kleur([0.62, 0.62, 0.6]).vier(...(m > 0 === b[0] > a[0] ? W : W.reverse()));
      V.kleur(RAND);
    });
    opperron(V, P, q, Q, borden, licht);
  }
}
/** kap, lampen, bankjes en naamborden op een perron van de kaart */
function opperron(V, P, q, Q, borden, licht) {
  const a = Math.min(...P.map(p => p[0])),
    b = Math.max(...P.map(p => p[0])),
    dak = q.soort.kap ? 0 : q.soort.dak,
    st = 9;
  for (let s = Math.max(a + 5, q.s - dak); s < Math.min(b - 5, q.s + dak); s += st) {
    const d = doorsnede(P, s + st / 2);
    if (!d || d[1] - d[0] < 2.4) continue;
    const A = Q(s + st / 2),
      v = (d[0] + d[1]) / 2,
      w = Math.min(9, (d[1] - d[0]) * 0.84),
      y = A.z + HOOG;
    V.kleur(STAAL, S.metaal).doos(...A.D(v, y), 0.18, 3.5, 0.18, A.p.h);
    V.kleur(DAK, S.metaal).doos(...A.D(v, y + 3.5), st + 0.05, 0.22, w, A.p.h, true);
    lamp(V, A.D(v, y + 3.4), 1.4, 0.2, A.p.h, 1.6);
  }
  for (let s = a + 14; s < b - 6; s += licht ? 56 : 28) {
    const d = doorsnede(P, s);
    if (!d || d[1] - d[0] < 2) continue;
    const A = Q(s),
      v = (d[0] + d[1]) / 2,
      y = A.z + HOOG;
    if (Math.abs(s - q.s) > dak + 4 && !(q.soort.kap && Math.abs(s - q.s) < q.half * 0.8)) {
      V.kleur(STAAL, S.metaal).doos(...A.D(v, y), 0.12, 4.4, 0.12, A.p.h);
      lamp(V, A.D(v, y + 4.4), 0.3, 1.5, A.p.h, 1.3);
    }
    if (licht || Math.round((s - a) / 28) & 1) continue;
    V.kleur([0.3, 0.17, 0.08], S.effen).doos(...A.D(v, y + 0.4, 5), 1.8, 0.08, 0.46, A.p.h);
    V.kleur(STAAL, S.metaal).doos(...A.D(v, y, 5), 1.4, 0.4, 0.3, A.p.h);
    for (const e of [-1, 1]) V.doos(...A.D(v, y, e * 1.35 + 9), 0.08, 2.75, 0.08, A.p.h);
    for (const e of [1, -1])
      borden.push({ soort: 'naam', tekst: q.naam, p: A.D(v - e * 0.05, y + 2.45, 9), h: A.p.h + (e * Math.PI) / 2, b: 2.7, hg: 0.55 }); // prettier-ignore
  }
}
function lamp(V, p, l, b, h, sterk) {
  const n = V.aantal;
  V.kleur([1, 0.9, 0.74], S.licht).doos(p[0], p[1], p[2], l, 0.08, b, h);
  for (let i = n; i < V.aantal; i++) V.s[i * 3 + 1] = sterk;
}

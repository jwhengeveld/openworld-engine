// Gebouwen: driehoeken (uit het 3D-bestand van het Kadaster, of zelf opgetrokken uit een plattegrond) worden gevel- en dakvlakken met maten in centimeters, zoals tools/buildings.py ze maakt.
import { vul, driehoeken, rechthoek, opp, dun, rang } from './meetkunde.js';
import { Net3 } from './pakker.js';
export const STIJL = {
  oud: 0,
  rij70: 1,
  rij90: 2,
  modern: 3,
  flat70: 4,
  flatnieuw: 5,
  kantoor: 6,
  winkel: 7,
  industrie: 8,
  schuur: 9,
  ziekenhuis: 11,
  kerk: 12,
};
const KL = {
  apartments: 'flat',
  church: 'kerk',
  chapel: 'kerk',
  cathedral: 'kerk',
  mosque: 'kerk',
  temple: 'kerk',
  hospital: 'ziekenhuis',
  industrial: 'industrie',
  warehouse: 'industrie',
  hangar: 'industrie',
  factory: 'industrie',
  office: 'kantoor',
  government: 'kantoor',
  civic: 'kantoor',
  public: 'kantoor',
  school: 'kantoor',
  college: 'kantoor',
  university: 'kantoor',
  kindergarten: 'kantoor',
  hotel: 'kantoor',
  train_station: 'kantoor',
  retail: 'winkel',
  supermarket: 'winkel',
  commercial: 'winkel',
  parking: 'winkel',
  kiosk: 'winkel',
  shed: 'schuur',
  garage: 'schuur',
  garages: 'schuur',
  carport: 'schuur',
  hut: 'schuur',
  greenhouse: 'schuur',
  farm_auxiliary: 'schuur',
  barn: 'schuur',
};
function stijl(jaar, m2, h, soort, nr) {
  const y = jaar > 1200 && jaar < 2100 ? jaar : 1980,
    s = KL[soort];
  if ((h < 3.6 && m2 < 60) || s === 'schuur') return 9;
  if (s === 'flat') return h > 8 ? (y < 1925 ? 0 : y < 1998 ? 4 : 5) : 3;
  if (s) return STIJL[s];
  if (h > 11.5) return y < 1925 ? 0 : y < 1998 ? 4 : 5;
  if (m2 > 700 && h < 9) return nr % 3 ? 8 : 7;
  if (m2 > 420) return y < 1925 ? 0 : 6;
  return y < 1946 ? 0 : y < 1990 ? 1 : y < 2008 ? 2 : 3;
}
/** zo veel van de omhullende rechthoek moet de plattegrond vullen voor een schuin dak */ export const VULLING = 0.55;
/** pakt een rood-groen-blauwkleur in tot één getal van 16 bits */
export const rgb565 = c => ((c[0] >> 3) << 11) | ((c[1] >> 2) << 5) | (c[2] >> 3);
/** Dakvormen als hellende vlakken over de kleinste omhullende rechthoek (L lang, B breed): [per meter langs, per meter dwars, begin], 0 = goot en 1 = nok. Het laagste vlak geldt.
    Het gedachtegoed, een doorsnede over de rechthoek waar elke plattegrond in past, komt van StrandedKitty/streets-gl (MIT). */
const HELLING = {
  zadel: (L, B) => [
    [0, 2 / B, 0],
    [0, -2 / B, 2],
  ],
  half: (L, B) => [[0, 1 / B, 0]],
  schild: (L, B) => [
    [0, 2 / B, 0],
    [0, -2 / B, 2],
    [2 / B, 0, 0],
    [-2 / B, 0, (2 * L) / B],
  ],
  tent: (L, B) => [
    [0, 2 / B, 0],
    [0, -2 / B, 2],
    [2 / L, 0, 0],
    [-2 / L, 0, 2],
  ],
  knik: (L, B) =>
    HELLING.schild(L, B).flatMap(([a, b, c]) => [
      [a * 2.4, b * 2.4, c * 2.4],
      [a * 0.4, b * 0.4, c * 0.4 + 0.6],
    ]),
};
/** het deel van een veelhoek [[x, y], …] waar f(punt) >= 0 */
function kant(V, f) {
  const u = [];
  V.forEach((p, i) => {
    const q = V[(i + 1) % V.length],
      a = f(p),
      b = f(q);
    if (a >= 0) u.push(p);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
      const s = a / (a - b);
      u.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]);
    }
  });
  return u;
}
/** plattegrond optrekken tot driehoeken. dak: 'plat' of een vorm uit HELLING; g = goothoogte, h = nokhoogte, allebei vanaf z. Een grillige plattegrond of een met een binnenplaats krijgt een plat dak. */
export function blok(R, z, g, h, dak = 'plat') {
  R = R.map((r, i) => {
    r = dun([...r, r[0], r[1]], 0.12, true).slice(0, -2);
    return opp(r) > 0 === (i === 0) ? r : om(r);
  });
  const t = [],
    muur = (a, b, za, zb) =>
      t.push(a[0], a[1], z, b[0], b[1], z, b[0], b[1], zb, a[0], a[1], z, b[0], b[1], zb, a[0], a[1], za);
  const q = HELLING[dak] && R.length === 1 && h - g > 0.6 ? rechthoek(R[0]) : null,
    schuin = q && q.B > 2 && Math.abs(opp(R[0])) / (q.L * q.B) > VULLING,
    { p, d } = driehoeken(R),
    rand = f => {
      for (const r of R)
        for (let i = 0; i < r.length; i += 2) {
          const j = (i + 2) % r.length;
          f([r[i], r[i + 1]], [r[j], r[j + 1]]);
        }
    };
  if (!schuin) {
    h = dak === 'plat' ? h : g + (h - g) * 0.5;
    for (const i of d) t.push(p[i * 2], p[i * 2 + 1], z + h);
    rand((a, b) => muur(a, b, z + h, z + h));
    return new Float32Array(t);
  }
  const F = HELLING[dak](q.L, q.B).map(([a, b, c]) => {
      const x = q.u[0] * a + q.v[0] * b,
        y = q.u[1] * a + q.v[1] * b;
      return v => (v[0] - q.c[0]) * x + (v[1] - q.c[1]) * y + c;
    }),
    hoog = (f, v) => z + g + (h - g) * Math.max(0, f(v));
  /* per hellend vlak het stuk plattegrond waar dat vlak het laagste is */
  F.forEach((f, k) => {
    const G = F.flatMap((o, i) =>
      i === k
        ? []
        : [
            v => {
              const m = o(v) - f(v);
              return Math.abs(m) < 1e-9 ? 0 : m;
            },
          ]
    );
    for (let i = 0; i < d.length; i += 3) {
      let V = [0, 1, 2].map(n => [p[d[i + n] * 2], p[d[i + n] * 2 + 1]]);
      for (const o of G) if ((V = kant(V, o)).length < 3) break;
      for (let n = 2; n < V.length; n++) for (const v of [V[0], V[n - 1], V[n]]) t.push(v[0], v[1], hoog(f, v));
    }
    rand((a, b) => {
      let s = 0,
        e = 1;
      for (const [n, o] of G.entries()) {
        const x = o(a),
          y = o(b);
        if (x <= 0 && y <= 0 && (x || y || n < k)) return;
        if (x < 0) s = Math.max(s, x / (x - y));
        else if (y < 0) e = Math.min(e, x / (x - y));
      }
      if (e - s < 1e-6) return;
      const m = r => (r === 0 ? a : r === 1 ? b : [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]),
        A = m(s),
        E = m(e);
      muur(A, E, hoog(f, A), hoog(f, E));
    });
  });
  return new Float32Array(t);
}
const om = r => {
  const u = [];
  for (let i = r.length - 2; i >= 0; i -= 2) u.push(r[i], r[i + 1]);
  return u;
};
/** driehoeken per plat vlak bij elkaar: [{ T: [begin van driehoek], n: normaal, a: m2 }] */
function vlakken(t) {
  const m = t.length / 9,
    N = [],
    O = [],
    ok = [],
    par = new Int32Array(m),
    V = new Map();
  for (let i = 0; i < m; i++) {
    const o = i * 9,
      ax = t[o + 3] - t[o],
      ay = t[o + 4] - t[o + 1],
      az = t[o + 5] - t[o + 2],
      bx = t[o + 6] - t[o],
      by = t[o + 7] - t[o + 1],
      bz = t[o + 8] - t[o + 2];
    const x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx,
      l = Math.hypot(x, y, z);
    par[i] = i;
    ok[i] = l > 1e-4;
    N[i] = [x / l, y / l, z / l];
    O[i] = l / 2;
    if (ok[i])
      for (let k = 0; k < 3; k++) {
        const h =
            Math.round(t[o + k * 3] * 40) +
            ',' +
            Math.round(t[o + k * 3 + 1] * 40) +
            ',' +
            Math.round(t[o + k * 3 + 2] * 40),
          q = V.get(h);
        if (q) q.push(i);
        else V.set(h, [i]);
      }
  }
  const f = i => {
    while (par[i] !== i) i = par[i] = par[par[i]];
    return i;
  };
  for (const l of V.values())
    for (let a = 1; a < l.length; a++)
      for (let b = 0; b < a; b++) {
        let i = l[a],
          j = l[b];
        const p = f(i),
          q = f(j);
        if (p === q) continue;
        const u = N[i],
          v = N[j];
        if (u[0] * v[0] + u[1] * v[1] + u[2] * v[2] < 0.996) continue;
        if (O[i] < O[j]) {
          const s = i;
          i = j;
          j = s;
        }
        const n = N[i],
          o = i * 9;
        let goed = true;
        for (let k = 0; k < 9 && goed; k += 3)
          goed =
            Math.abs(
              (t[j * 9 + k] - t[o]) * n[0] + (t[j * 9 + k + 1] - t[o + 1]) * n[1] + (t[j * 9 + k + 2] - t[o + 2]) * n[2]
            ) < 0.07;
        if (goed) par[q] = p;
      }
  const G = new Map();
  for (let i = 0; i < m; i++)
    if (ok[i]) {
      const r = f(i);
      let g = G.get(r);
      if (!g) G.set(r, (g = { T: [], n: [0, 0, 0], a: 0 }));
      g.T.push(i * 9);
      g.a += O[i];
      for (let k = 0; k < 3; k++) g.n[k] += N[i][k] * O[i];
    }
  for (const g of G.values()) {
    const l = Math.hypot(...g.n) || 1;
    g.n = g.n.map(v => v / l);
  }
  return G.values();
}
const STRAAT = new Set([1, 2, 3, 4, 5, 6, 7, 14]),
  stel = (v, a, b) => (v < a ? a : v > b ? b : v);
/** P = lijst panden { nr, jaar, t, gz, soort, dakkl, m2 } ; vult per tegel de vlakken (dichtbij en ver), botsingslijnen en tuinhekken */
export function panden(K, P) {
  const w = K.W2,
    h = K.H2,
    { V } = K,
    pid = (K.pid = new Uint16Array(w * h)),
    T = (K.pandT = new Map()),
    X0 = V.x,
    Y1 = -V.z;
  K.muur = [];
  K.tuin = [];
  let n = 0;
  P.forEach((p, i) => {
    const t = p.t,
      z = [];
    let a = 1e9,
      b = 1e9,
      c = -1e9,
      d = -1e9;
    for (let k = 0; k < t.length; k += 3) {
      z.push(t[k + 2]);
      if (t[k] < a) a = t[k];
      if (t[k] > c) c = t[k];
      if (t[k + 1] < b) b = t[k + 1];
      if (t[k + 1] > d) d = t[k + 1];
    }
    p.d = [a, b, c, d];
    p.lo = Math.min(...z.slice(0, 3e4));
    p.hi = rang(z, 0.9);
    let m2 = 0,
      mx = 0,
      my = 0;
    p.goot = p.hi;
    for (let k = 0; k < t.length; k += 9) {
      const o = ((t[k + 3] - t[k]) * (t[k + 7] - t[k + 1]) - (t[k + 6] - t[k]) * (t[k + 4] - t[k + 1])) / 2;
      if (o < 0.01) continue;
      const l = Math.min(t[k + 2], t[k + 5], t[k + 8]);
      if (l > p.lo + 1.5 && l < p.goot) p.goot = l;
      /* laagste dakrand */ m2 += o;
      mx += (o * (t[k] + t[k + 3] + t[k + 6])) / 3;
      my += (o * (t[k + 1] + t[k + 4] + t[k + 7])) / 3;
      if (!p.zweef) vul(pid, w, h, X0, Y1, 0.5, [[t[k], t[k + 1], t[k + 3], t[k + 4], t[k + 6], t[k + 7]]], i + 1); // prettier-ignore
      // onder een zwevend onderdeel (een poort) kun je door
    }
    p.m2 = m2;
    p.c = m2 ? [mx / m2, my / m2] : [(a + c) / 2, (b + d) / 2];
  });
  const wie = (x, y) => {
    const c = ((x - X0) * 2) | 0,
      r = ((Y1 - y) * 2) | 0;
    return x < X0 || y > Y1 || c >= w || r >= h ? 0 : pid[r * w + c];
  };
  K.wie = wie;
  P.forEach((p, i) => {
    const t = p.t,
      c = p.c,
      z0 = Math.min(p.gz ?? p.lo, p.lo + 0.3),
      H = p.hi - z0;
    if (
      H < 1.6 ||
      !p.m2 ||
      p.hi - K.land.op(...c) < 1.1 ||
      (p.m2 < 40 && H > 25) ||
      c[0] < V.x ||
      c[0] >= V.x + V.w ||
      -c[1] < V.z ||
      -c[1] >= V.z + V.h
    )
      return;
    n++;
    const nr = p.nr % 1e6,
      s = stijl(p.jaar, p.m2, H, typeof p.soort === 'function' ? p.soort(p.m2) : p.soort, nr),
      jaar = p.jaar,
      zaad = (nr * 7919) % 251,
      blk = (((jaar * 31 + Math.floor(c[0] / 90) * 17 + Math.floor(c[1] / 90) * 7) % 251) + 251) % 251,
      ix = Math.floor(c[0] / 250),
      iy = Math.floor(c[1] / 250),
      ox = (ix + 0.5) * 250,
      oy = (iy + 0.5) * 250,
      k = ix + '_' + iy;
    let G = T.get(k);
    if (!G) T.set(k, (G = { ix, iy, bij: new Net3(24), ver: new Net3(24) }));
    p.s = s;
    p.z0 = z0;
    let as = null;
    const zet = (M, x, y, z, ex, nn, srt, u, v, br, ho, vl) => {
      const a = M.s,
        e = M.us;
      a[0] = stel(Math.round((x - ox) * 100), -32767, 32767);
      a[1] = stel(Math.round((y - oy) * 100), -32767, 32767);
      a[2] = Math.round(z * 100);
      e[3] = ex;
      M.i8[8] = Math.round(nn[0] * 127);
      M.i8[9] = Math.round(nn[1] * 127);
      M.i8[10] = Math.round(nn[2] * 127);
      M.i8[11] = srt;
      e[6] = stel(Math.round(u), 0, 65535);
      e[7] = stel(Math.round(v), 0, 65535);
      e[8] = stel(Math.round(br), 0, 65535);
      e[9] = stel(Math.round(ho), 0, 65535);
      M.u8[20] = s;
      M.u8[21] = vl;
      M.u8[22] = zaad;
      M.u8[23] = blk;
      M.zet();
    };
    for (const f of vlakken(t)) {
      const nn = f.n,
        pt = [];
      for (const o of f.T) pt.push(o, o + 3, o + 6);
      if (Math.abs(nn[2]) < 0.35) {
        const l = Math.hypot(nn[0], nn[1]),
          hx = nn[0] / l,
          hy = nn[1] / l,
          ux = -hy,
          uy = hx,
          S = pt.map(o => t[o] * ux + t[o + 1] * uy);
        let u0 = 1e9,
          u1 = -1e9,
          lo = 1e9,
          hi = -1e9,
          d = 0;
        pt.forEach((o, i) => {
          if (S[i] < u0) u0 = S[i];
          if (S[i] > u1) u1 = S[i];
          const z = t[o + 2];
          if (z < lo) lo = z;
          if (z > hi) hi = z;
          d += t[o] * hx + t[o + 1] * hy;
        });
        d /= pt.length;
        const W = u1 - u0;
        if (W < 0.04 || f.a < 0.03) continue;
        const mx = (ux * (u0 + u1)) / 2 + hx * d,
          my = (uy * (u0 + u1)) / 2 + hy * d,
          b = wie(mx + hx * 0.4, my + hy * 0.4);
        let deel = false,
          zn = 0;
        if (b && b !== i + 1) {
          zn = P[b - 1].hi;
          deel = true;
          /* helemaal achter hogere buren: niet te zien en niet te raken */ if (
            [-0.44, -0.22, 0, 0.22, 0.44].every(s => {
              const q = wie(mx + hx * 0.4 + ux * W * s, my + hy * 0.4 + uy * W * s);
              return q && q !== i + 1 && P[q - 1].goot > hi - 0.1;
            })
          )
            continue;
        }
        let pub = 99;
        for (const o of [-W / 4, W / 4])
          for (let q = 1; q < 22; q += 0.5)
            if (STRAAT.has(K.op(mx + hx * q + ux * o, my + hy * q + uy * o))) {
              if (q < pub) pub = q;
              break;
            }
        let eL = -1e9,
          eR = -1e9;
        pt.forEach((o, i) => {
          const z = t[o + 2];
          if (S[i] < u0 + 0.25 && z > eL) eL = z;
          if (S[i] > u1 - 0.25 && z > eR) eR = z;
        });
        const g = Math.min(eL, eR),
          voet = lo < z0 + 0.8;
        let vl = deel ? 0 : pub < 8.5 ? 1 : 2;
        if (!voet) vl |= 8;
        if (Math.abs(eL - eR) < 0.3 && hi > Math.max(eL, eR) + 0.8 && W < 14) vl |= 16;
        const ver = s !== 9 && H > 3.4 && W > 1.9 && (deel && hi < zn + 0.4 ? 0 : hi - lo) > 1.9;
        pt.forEach((o, i) => {
          let z = t[o + 2];
          if (voet && z < lo + 0.05) z -= 0.6;
          for (const M of ver ? [G.bij, G.ver] : [G.bij])
            zet(
              M,
              t[o],
              t[o + 1],
              z,
              jaar,
              nn,
              0,
              (S[i] - u0) * 100,
              (z - z0) * 100 + 100,
              W * 100,
              Math.max(g - z0, 0.5) * 100,
              vl
            );
        });
        if (voet && W > 0.3)
          K.muur.push([ux * u0 + hx * d, uy * u0 + hy * d, ux * u1 + hx * d, uy * u1 + hy * d, z0, hi]);
        if (voet && vl === 2 && s < 4 && W > 4 && W < 9.5)
          for (const uu of [u0, u1]) {
            const x = ux * uu + hx * d,
              y = uy * uu + hy * d;
            let e = 1;
            while (e < 21 && K.op(x + hx * e, y + hy * e) === 13) e += 0.5;
            if (e > 3) K.tuin.push([x, y, x + hx * (e - 0.4), y + hy * (e - 0.4)]);
          }
      } else {
        let top = -1e9;
        for (const o of pt) if (t[o + 2] > top) top = t[o + 2];
        if (nn[2] < 0 || f.a < 0.02 || (nn[2] > 0.9 && top < z0 + 0.6)) continue;
        const plat = nn[2] > 0.985;
        let hx, hy;
        if (plat) {
          as ??= richting(t);
          hx = as[0];
          hy = as[1];
        } else {
          const l = Math.hypot(nn[0], nn[1]);
          hx = nn[0] / l;
          hy = nn[1] / l;
        }
        const A = pt.map(o => -t[o] * hy + t[o + 1] * hx),
          B = pt.map(o => -(t[o] * hx + t[o + 1] * hy) / Math.max(nn[2], 0.2)),
          a0 = Math.min(...A),
          b0 = Math.min(...B),
          a1 = Math.max(...A) - a0,
          b1 = Math.max(...B) - b0,
          vl = plat ? 0 : Math.min(255, (((Math.acos(Math.min(1, nn[2])) * 180) / Math.PI) * 3) | 0),
          kl = rgb565(p.dakkl || dakkleur(K, t, f) || (plat ? [112, 112, 110] : [112, 74, 58]));
        const ver = s !== 9 && H > 3.4 && f.a > 9;
        pt.forEach((o, i) => {
          for (const M of ver ? [G.bij, G.ver] : [G.bij])
            zet(
              M,
              t[o],
              t[o + 1],
              t[o + 2],
              kl,
              nn,
              plat ? 1 : 2,
              (A[i] - a0) * 100,
              (B[i] - b0) * 100,
              a1 * 100,
              b1 * 100,
              vl
            );
        });
      }
    }
  });
  return n;
}
/** langste muur geeft de richting van platte daken */ function richting(t) {
  let b = [1, 0],
    m = 0;
  for (let i = 0; i < t.length; i += 9)
    for (const [p, q] of [
      [0, 3],
      [3, 6],
      [6, 0],
    ]) {
      const x = t[i + q] - t[i + p],
        y = t[i + q + 1] - t[i + p + 1],
        l = Math.hypot(x, y);
      if (l > m && Math.abs(t[i + q + 2] - t[i + p + 2]) < 0.05) {
        m = l;
        b = [x / l, y / l];
      }
    }
  return b;
}
/** kleur van een dakvlak uit de luchtfoto, zonder schaduw en de lichtste punten */
function dakkleur(K, t, f) {
  if (!K.foto) return null;
  const L = [],
    S = [
      [0.33, 0.33],
      [0.6, 0.2],
      [0.2, 0.6],
      [0.2, 0.2],
      [0.1, 0.45],
      [0.45, 0.1],
      [0.45, 0.45],
    ],
    T = f.T.length > 12 ? f.T.filter((_, i) => i % Math.ceil(f.T.length / 12) === 0) : f.T;
  for (const o of T)
    for (const [a, b] of S) {
      const p = K.foto(
        t[o] + (t[o + 3] - t[o]) * a + (t[o + 6] - t[o]) * b,
        t[o + 1] + (t[o + 4] - t[o + 1]) * a + (t[o + 7] - t[o + 1]) * b
      );
      if (p) L.push(p);
    }
  if (L.length < 3) return null;
  L.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
  return L[(L.length * 0.62) | 0];
}

// De muren van een tegel: trapgevels, zijgevels en de verdeling in vakken.

/** Gevels met een trap of een schuine kant kregen de goothoogte van hun laagste eind, waardoor alles daarboven dicht bleef.
    Zo'n gevel wordt hier in panelen naast elkaar verdeeld, elk met zijn eigen breedte en hoogte. Vlag 32: de muur loopt boven H door (geen goot). */
export function trapgevels(g) {
  const { ix, v } = g,
    S = new Int16Array(v),
    B = new Int8Array(v),
    U = new Uint8Array(v),
    W4 = new Uint32Array(v),
    M = new Map(),
    hoog = new Set();
  const mag = a => {
      const q = a * 24,
        s = U[q + 20],
        fl = U[q + 21];
      return B[q + 11] === 0 && fl % 4 > 0 && !(fl & 24) && s !== 9 && s !== 10 && s !== 12 && Math.abs(B[q + 10]) < 5;
    },
    sl = a => (W4[a * 6 + 2] % 65536) * 7 + W4[a * 6 + 4] * 31 + W4[a * 6 + 5];
  for (let i = 0; i < ix.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = ix[i + k];
      if (S[a * 12 + 7] - 100 > S[a * 12 + 9] + 60 && mag(a)) {
        hoog.add(sl(a));
        break;
      }
    }
  if (!hoog.size) return g;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i],
      h = sl(a);
    if (!hoog.has(h) || !mag(a)) continue;
    const q = a * 24,
      nx = B[q + 8] / 127,
      ny = B[q + 9] / 127,
      l = Math.hypot(nx, ny),
      X = S[a * 12],
      Y = S[a * 12 + 1],
      d = (X * nx + Y * ny) / l,
      o = (Y * nx - X * ny) / l - S[a * 12 + 6];
    let L = M.get(h),
      w;
    if (!L) M.set(h, (L = []));
    w = L.find(e => Math.abs(e.d - d) < 40 && Math.abs(e.o - o) < 40);
    if (!w) L.push((w = { d, o, T: [] }));
    w.T.push(i);
  }
  const weg = new Set(),
    V = [],
    N = [];
  let nv = g.nv;
  for (const L of M.values())
    for (const w of L) {
      const P = [...new Set(w.T.flatMap(i => [ix[i], ix[i + 1], ix[i + 2]]))],
        a0 = P[0] * 12,
        H0 = S[a0 + 9],
        us = [...new Set(P.map(a => S[a * 12 + 6]))].sort((a, b) => a - b);
      if (us.length < 2 || us.length > 40 || !P.some(a => S[a * 12 + 7] - 100 > H0 + 60)) continue;
      const snij = u => {
        let lo = 1e9,
          hi = -1e9;
        for (const i of w.T)
          for (let k = 0; k < 3; k++) {
            const a = ix[i + k] * 12,
              b = ix[i + ((k + 1) % 3)] * 12,
              ua = S[a + 6],
              ub = S[b + 6];
            if (ua === ub || u < Math.min(ua, ub) || u > Math.max(ua, ub)) continue;
            const y = S[a + 7] + ((S[b + 7] - S[a + 7]) * (u - ua)) / (ub - ua);
            if (y < lo) lo = y;
            if (y > hi) hi = y;
          }
        return [lo, hi];
      };
      const K = [];
      let A = 0,
        C = 0,
        goed = true;
      for (const i of w.T) {
        const a = ix[i] * 12,
          b = ix[i + 1] * 12,
          c = ix[i + 2] * 12;
        A +=
          Math.abs((S[b + 6] - S[a + 6]) * (S[c + 7] - S[a + 7]) - (S[c + 6] - S[a + 6]) * (S[b + 7] - S[a + 7])) / 2;
      }
      for (let i = 0; i + 1 < us.length; i++) {
        const a = us[i],
          b = us[i + 1],
          d = b - a,
          [l1, h1] = snij(a + d * 0.25),
          [l2, h2] = snij(a + d * 0.75);
        if (h1 < l1 || h2 < l2) {
          goed = false;
          break;
        }
        const dl = (l2 - l1) / 2,
          dh = (h2 - h1) / 2,
          k = { a, b, la: l1 - dl, lb: l2 + dl, ha: h1 - dh, hb: h2 + dh };
        k.H = Math.min(k.ha, k.hb) - 100;
        C += (d * (k.ha + k.hb - k.la - k.lb)) / 2;
        K.push(k);
      }
      if (!goed || Math.abs(A - C) > A * 0.02 + 400) continue; // gat of uitsparing: zo laten
      // panelen: even hoge stukken samen, smalle strookjes bij de buur die het best past
      let R = K.map(k => ({ a: k.a, b: k.b, H: k.H, K: [k] }));
      const br = r => r.b - r.a,
        voeg = (i, j) => {
          const p = R[i],
            q = R[j],
            dun = Math.min(br(p), br(q)) < 135;
          p.H = dun ? (br(p) > br(q) ? p.H : q.H) : Math.min(p.H, q.H);
          p.a = Math.min(p.a, q.a);
          p.b = Math.max(p.b, q.b);
          p.K = i < j ? p.K.concat(q.K) : q.K.concat(p.K);
          R.splice(j, 1);
        };
      for (let i = 0; i + 1 < R.length;)
        if (Math.abs(R[i].H - R[i + 1].H) < 60 && br(R[i]) > 20 && br(R[i + 1]) > 20) voeg(i, i + 1);
        else i++;
      for (;;) {
        if (R.length < 2) break;
        let m = 0;
        for (let i = 1; i < R.length; i++) if (br(R[i]) < br(R[m])) m = i;
        if (br(R[m]) >= 220) break;
        const l = m > 0 ? Math.abs(R[m - 1].H - R[m].H) : 1e9,
          r = m + 1 < R.length ? Math.abs(R[m + 1].H - R[m].H) : 1e9,
          n = l <= r ? m - 1 : m + 1;
        R[n].H = br(R[n]) >= br(R[m]) ? R[n].H : R[m].H;
        const H = R[n].H;
        voeg(Math.min(m, n), Math.max(m, n));
        R[Math.min(m, n)].H = H;
      }
      const door = r => r.K.some(k => Math.max(k.ha, k.hb) - 100 > r.H + 35);
      if (R.length === 1 && R[0].H < H0 + 60) {
        if (door(R[0])) for (const a of P) U[a * 24 + 21] |= 32;
        continue;
      }
      let e = P[0],
        f = P[0];
      for (const a of P) {
        if (S[a * 12 + 6] < S[e * 12 + 6]) e = a;
        if (S[a * 12 + 6] > S[f * 12 + 6]) f = a;
      }
      e *= 12;
      f *= 12;
      // de herbouw rekent van textuurmaat naar plek: loopt die maat niet gelijk op met de muur, dan zou er een gat vallen
      const scheef = P.some(q => {
        const a = q * 12,
          t = (S[a + 6] - S[e + 6]) / (S[f + 6] - S[e + 6]);
        return Math.hypot(S[e] + (S[f] - S[e]) * t - S[a], S[e + 1] + (S[f + 1] - S[e + 1]) * t - S[a + 1]) > 30;
      });
      if (scheef) {
        /* ramen zouden er scheef in staan */ for (const a of P) U[a * 24 + 21] &= ~3;
        continue;
      }
      const du = S[f + 6] - S[e + 6],
        y0 = S[a0 + 2] - S[a0 + 7],
        pt = (u, y, r, fl) => {
          const t = (u - S[e + 6]) / du,
            o = V.length * 12;
          const c = new Uint8Array(24),
            z = new Int16Array(c.buffer);
          c.set(U.subarray(a0 * 2, a0 * 2 + 24));
          z[0] = Math.round(S[e] + (S[f] - S[e]) * t);
          z[1] = Math.round(S[e + 1] + (S[f + 1] - S[e + 1]) * t);
          z[2] = Math.round(y + y0);
          z[6] = Math.round(u - r.a);
          z[7] = Math.round(y);
          z[8] = r.b - r.a;
          z[9] = Math.max(50, Math.round(r.H));
          c[21] = fl;
          V.push(c);
          return nv++;
        };
      // de draairichting volgt de oude driehoeken
      let om = 0;
      for (const i of w.T) {
        const a = ix[i] * 12,
          b = ix[i + 1] * 12,
          c = ix[i + 2] * 12;
        om += (S[b + 6] - S[a + 6]) * (S[c + 7] - S[a + 7]) - (S[c + 6] - S[a + 6]) * (S[b + 7] - S[a + 7]);
      }
      for (const r of R) {
        const fl = U[a0 * 2 + 21] | (door(r) ? 32 : 0);
        for (const k of r.K) {
          const p = pt(k.a, k.la, r, fl),
            q = pt(k.b, k.lb, r, fl),
            s = pt(k.b, k.hb, r, fl),
            t = pt(k.a, k.ha, r, fl);
          if (om < 0) N.push(p, s, q, p, t, s);
          else N.push(p, q, s, p, s, t);
        }
      }
      for (const i of w.T) weg.add(i);
    }
  if (!N.length) return g;
  const u = new Uint8Array(nv * 24);
  u.set(U);
  V.forEach((c, i) => u.set(c, (g.nv + i) * 24));
  const n = ix.length - weg.size * 3 + N.length,
    J = nv > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  let o = 0;
  for (let i = 0; i < ix.length; i += 3)
    if (!weg.has(i)) {
      J[o++] = ix[i];
      J[o++] = ix[i + 1];
      J[o++] = ix[i + 2];
    }
  J.set(N, o);
  return { v: u.buffer, nv, ix: J };
}
/** De zijgevel naast Global Phone (Raadstede) heeft in de bron een open vak van 10 bij 5 meter boven de plint: dichtmaken met de hoekpunten die er al staan. */
export function zijgevel(t) {
  if (t.ix || t.iy) return;
  const { ix, v, nv } = t.pand,
    S = new Int16Array(v),
    B = new Int8Array(v),
    H = [
      [64.8, 3.4, -25.2],
      [66.2, 3.4, -35.3],
      [66.2, 8.7, -35.3],
      [64.8, 8.5, -25.2],
    ].map(([x, y, z]) => {
      for (let k = 0; k < nv; k++)
        if (
          B[k * 24 + 11] === 0 &&
          B[k * 24 + 8] > 120 &&
          Math.abs(S[k * 12] / 100 + t.ox - x) < 0.1 &&
          Math.abs(S[k * 12 + 2] / 100 - y) < 0.1 &&
          Math.abs(t.oz - S[k * 12 + 1] / 100 - z) < 0.15
        )
          return k;
      return -1;
    });
  if (H.includes(-1)) return;
  const J = new ix.constructor(ix.length + 6),
    [a, b, c, d] = H;
  J.set(ix);
  J.set([b, a, d, b, d, c], ix.length);
  t.pand.ix = J;
}
/** gevelvlakken (13 getallen) en dakdriehoeken (15 getallen) voor de aangebouwde details, zie detail.js. t.voet: per gevelvlak waar de onderrand begint en eindigt, voor deuren.js */
export function gevels(t) {
  const { ix, v } = t.pand,
    S = new Int16Array(v),
    B = new Int8Array(v),
    U = new Uint8Array(v),
    g = [],
    voet = [],
    d = [];
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i],
      b = ix[i + 1],
      c = ix[i + 2];
    if (B[a * 24 + 11] === 0) {
      let p, q;
      /* hoge bovenbouw met ramen (vlag 64) begint boven de plint: neem daar de onderste rand van het muurvlak, ook als die schuin loopt */ if (
        U[a * 24 + 21] & 64
      ) {
        const T = [a, b, c],
          v = k => S[k * 12 + 7],
          uu = k => S[k * 12 + 6];
        const o = T.find(k => T.every(m => m === k || Math.abs(uu(m) - uu(k)) > 50));
        if (o === undefined) continue;
        const [m, n] = T.filter(k => k !== o).sort((i, j) => v(i) - v(j));
        if (n === undefined || v(o) > (v(m) + v(n)) / 2) continue;
        p = o;
        q = m;
      } else {
        const w = [a, b, c].filter(k => S[k * 12 + 7] < 260);
        if (w.length !== 2) continue;
        [p, q] = w;
      }
      if (S[p * 12 + 6] > S[q * 12 + 6]) [p, q] = [q, p];
      const du = (S[q * 12 + 6] - S[p * 12 + 6]) / 100;
      if (du < 1) continue;
      const x0 = S[p * 12] / 100 + t.ox,
        z0 = t.oz - S[p * 12 + 1] / 100,
        tx = (S[q * 12] / 100 + t.ox - x0) / du,
        tz = (t.oz - S[q * 12 + 1] / 100 - z0) / du,
        u = S[p * 12 + 6] / 100,
        l = Math.hypot(tx, tz);
      if (l < 0.7 || l > 1.3) continue;
      voet.push(u, u + du);
      g.push(
        x0 - tx * u,
        S[p * 12 + 2] / 100 - (S[p * 12 + 7] / 100 - 1),
        z0 - tz * u,
        tx,
        tz,
        B[p * 24 + 8] / 127,
        -B[p * 24 + 9] / 127,
        S[p * 12 + 8] / 100,
        S[p * 12 + 9] / 100,
        U[p * 24 + 20],
        U[p * 24 + 21],
        U[p * 24 + 22],
        U[p * 24 + 23]
      );
    } else {
      for (const k of [a, b, c]) d.push(S[k * 12] / 100 + t.ox, S[k * 12 + 2] / 100, t.oz - S[k * 12 + 1] / 100);
      d.push(
        B[a * 24 + 8] / 127,
        B[a * 24 + 10] / 127,
        -B[a * 24 + 9] / 127,
        B[a * 24 + 11] > 1 && U[a * 24 + 21] > 27 ? S[a * 12 + 3] & 65535 : -1,
        U[a * 24 + 20],
        U[a * 24 + 23]
      );
    }
  }
  t.gevel = new Float32Array(g);
  t.dak = new Float32Array(d);
  t.voet = voet;
}

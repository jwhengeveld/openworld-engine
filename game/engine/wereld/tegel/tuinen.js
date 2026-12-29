// Tuinen: voortuin, achtertuin en hekken bij de woningen.
import { h11 } from '../gevel.js';
import { losseDeur } from '../gevelbouw.js';
import { HEKWEG, inGat } from '../../kern/stad.js';
import { DIK } from '../tegel.js';
import { opPerron } from './spoor.js';

/** Voortuinen: voor elke woning aan de straat een haag op de erfgrens met een opening bij de voordeur, soms een haag tussen de buren, en struiken onder het raam.
    Zelfde stramien en voordeur als in world.js en gevel.js. Vult t.hek (soort 3) en t.struik aan voordat die getekend worden. */
export function voortuinen(t) {
  const G = t.gevel,
    X0 = t.ix * 250,
    Z0 = -(t.iy + 1) * 250,
    H = [],
    S = [],
    F = t.hek || new Float32Array(0),
    gehad = new Set();
  const kl = (x, z) => {
    const c = Math.floor((x - X0) * 2),
      r = Math.floor((z - Z0) * 2);
    return c < 0 || r < 0 || c > 499 || r > 499 ? -1 : t.klas[r * 500 + c];
  };
  const hg = (x, z) => {
    const c = Math.min(125.99, Math.max(0, (x - X0) / 2 + 0.5)),
      r = Math.min(125.99, Math.max(0, (z - Z0) / 2 + 0.5)),
      i = c | 0,
      j = r | 0,
      u = c - i,
      v = r - j,
      k = j * 127 + i,
      h = t.hoogte;
    return ((h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + 127] * (1 - u) + h[k + 128] * u) * v) / 100;
  };
  const bezet = (x, z) => {
    for (let i = 0; i < F.length; i += 8) {
      const ax = F[i],
        az = F[i + 1],
        dx = F[i + 3] - ax,
        dz = F[i + 4] - az,
        q = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-6)));
      if (Math.hypot(ax + dx * q - x, az + dz * q - z) < 1.3) return true;
    }
    return false;
  };
  for (let g = 0; g < G.length; g += 13) {
    const x0 = G[g],
      z0 = G[g + 2],
      tx = G[g + 3],
      tz = G[g + 4],
      nx = G[g + 5],
      nz = G[g + 6],
      W = G[g + 7],
      s = G[g + 9],
      fl = G[g + 10],
      sd = G[g + 11],
      bk = G[g + 12];
    const kant = fl % 4;
    if (s > 3 || kant < 1 || fl & 8 || W < 3.4 || W > 60) continue;
    const id = Math.round(x0 * 4) + ',' + Math.round(z0 * 4) + ',' + Math.round(W * 4);
    if (gehad.has(id)) continue;
    gehad.add(id);
    const los = fl & 128 ? losseDeur(W, s, (fl >> 8) & 15) : null,
      nH = los ? 1 : W > 8.2 ? Math.max(1, Math.floor(W / 5.4 + 0.35)) : 1,
      hw = W / nH,
      hs = h11(sd * 2.31 + 0.7),
      P = (u, d) => [x0 + tx * u + nx * d, z0 + tz * u + nz * d],
      diep = u => {
        for (let d = 0.6; d < (kant > 1 ? 14 : 9.5); d += 0.5) {
          const [x, z] = P(u, d),
            c = kl(x, z);
          if (c !== 13 && !(c === 18 && d < 1.7)) return kant < 2 || (c > 0 && c < 8) ? d : 99;
        }
        return 99;
      }; // 18 = gebouw: het raster loopt soms net over de muur
    const lijn = (a, b, h) => {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.6) return;
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const p of [a, m, b]) if (kl(p[0], p[1]) !== 13 || bezet(p[0], p[1])) return;
      H.push(a[0], a[1], hg(...a), b[0], b[1], hg(...b), h, 3);
    };
    for (let hi = 0; hi < nH; hi++) {
      const b0 = hi * hw,
        doorL = (hi + (hs >= 0.5 ? 1 : 0)) % 2 === 0,
        dx = los ? los.c - 0.51 : b0 + (doorL ? 0.48 : hw - 1.5),
        q = sd * 3.7 + hi * 13.1 + bk,
        r = h11(q),
        e = Math.min(diep(b0 + hw * 0.22), diep(b0 + hw * 0.5), diep(b0 + hw * 0.78));
      if (e < 1.7 || e > (kant > 1 ? 13 : 9)) continue;
      const rand = e - 0.7,
        pad = [dx - 0.3, dx + 1.32],
        h = 0.55 + 0.55 * h11(q + 5); // haag langs de stoep, vrij pad naar de voordeur
      if (r < 0.8) {
        if (pad[0] - b0 > 0.7) lijn(P(b0 + 0.1, rand), P(pad[0], rand), h);
        if (b0 + hw - pad[1] > 0.7) lijn(P(pad[1], rand), P(b0 + hw - 0.1, rand), h);
      }
      if (hi < nH - 1 && e > 2.6 && h11(q + 9) < 0.45) lijn(P(b0 + hw, 1.2), P(b0 + hw, rand - 0.3), h * 0.95);
      const ra = doorL ? pad[1] + 0.2 : b0 + 0.4,
        rb = doorL ? b0 + hw - 0.4 : pad[0] - 0.2,
        n = r < 0.9 ? 1 + ((h11(q + 2) * 3.4) | 0) : 0;
      for (let k = 0; k < n; k++) {
        const [x, z] = P(
          ra + ((rb - ra) * (k + 0.2 + 0.6 * h11(q + k * 3.3))) / n,
          0.75 + (rand - 1.3) * Math.max(0, h11(q + 21 + k)) * 0.8
        );
        if (kl(x, z) === 13 && !bezet(x, z)) S.push(x, hg(x, z), z, 0.05 + 0.55 * h11(q + 31 + k), h11(q + 41 + k));
      }
    }
  }
  const bij = (a, L) => {
    if (!L.length) return a;
    const o = new Float32Array((a ? a.length : 0) + L.length);
    if (a) o.set(a);
    o.set(L, a ? a.length : 0);
    return o;
  };
  t.hek = bij(t.hek, H);
  t.struik = bij(t.struik, S);
}
/** bouwt de geometrie van tuinhekken uit een lijst van hekstukken F */
export function hekGeo(F) {
  let m = 0;
  for (let i = 0; i < F.length; i += 8) m += DIK[F[i + 7]] ? 3 : 1;
  const p = new Float32Array(m * 12),
    n = new Float32Array(m * 12),
    f = new Float32Array(m * 16),
    ix = new Uint32Array(m * 6);
  let v = 0,
    q = 0;
  const pt = (x, y, z, a, b, c, d, e, g, h) => {
      p[v * 3] = x;
      p[v * 3 + 1] = y;
      p[v * 3 + 2] = z;
      n[v * 3] = a;
      n[v * 3 + 1] = b;
      n[v * 3 + 2] = c;
      f[v * 4] = d;
      f[v * 4 + 1] = e;
      f[v * 4 + 2] = g;
      f[v * 4 + 3] = h;
      v++;
    },
    vlak = () => {
      const o = v - 4;
      ix[q++] = o;
      ix[q++] = o + 1;
      ix[q++] = o + 2;
      ix[q++] = o;
      ix[q++] = o + 2;
      ix[q++] = o + 3;
    };
  for (let i = 0; i < F.length; i += 8) {
    const x0 = F[i],
      z0 = F[i + 1],
      y0 = F[i + 2],
      x1 = F[i + 3],
      z1 = F[i + 4],
      y1 = F[i + 5],
      h = F[i + 6],
      k = F[i + 7],
      L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.05) continue;
    const a = -(z1 - z0) / L,
      c = (x1 - x0) / L,
      u = ((Math.round((x0 + z0) * 3) / 3) % 90) + 100,
      d = DIK[k];
    if (!d) {
      pt(x0, y0, z0, a, 0, c, u, 0, h, k);
      pt(x1, y1, z1, a, 0, c, u + L, 0, h, k);
      pt(x1, y1 + h, z1, a, 0, c, u + L, h, h, k);
      pt(x0, y0 + h, z0, a, 0, c, u, h, h, k);
      vlak();
      continue;
    }
    for (const s of [1, -1]) {
      const X = a * d * s,
        Z = c * d * s;
      pt(x0 + X, y0 - 0.1, z0 + Z, a * s, 0, c * s, u, -0.1, h, k);
      pt(x1 + X, y1 - 0.1, z1 + Z, a * s, 0, c * s, u + L, -0.1, h, k);
      pt(x1 + X, y1 + h, z1 + Z, a * s, 0, c * s, u + L, h, h, k);
      pt(x0 + X, y0 + h, z0 + Z, a * s, 0, c * s, u, h, h, k);
      vlak();
    }
    const X = a * d,
      Z = c * d,
      t = h - (k === 3 ? 0.1 : 0);
    pt(x0 + X, y0 + t, z0 + Z, 0, 1, 0, u, h * 0.8, h, k);
    pt(x1 + X, y1 + t, z1 + Z, 0, 1, 0, u + L, h * 0.8, h, k);
    pt(x1 - X, y1 + t, z1 - Z, 0, 1, 0, u + L, h * 0.85, h, k);
    pt(x0 - X, y0 + t, z0 - Z, 0, 1, 0, u, h * 0.85, h, k);
    vlak();
  }
  return { p: p.slice(0, v * 3), n: n.slice(0, v * 3), f: f.slice(0, v * 4), ix: ix.slice(0, q) };
}
/** Tuinschuttingen horen aan de achterkant. Ligt de straat aan de kant van de schutting dichterbij dan aan de andere kant van het huis, dan is dat de voortuin en vervalt hij. */
export function achtertuin(t) {
  const F = t.hek,
    X0 = t.ix * 250,
    Z0 = -(t.iy + 1) * 250,
    uit = [];
  const kl = (x, z) => {
    const c = Math.floor((x - X0) * 2),
      r = Math.floor((z - Z0) * 2);
    return c < 0 || r < 0 || c > 499 || r > 499 ? -1 : t.klas[r * 500 + c];
  };
  // meters tot de rijbaan of de parkeerplaats; huizen onderweg (meer dan n) nemen het zicht weg
  const straat = (x, z, dx, dz, n) => {
    let best = 34;
    for (const s of [0, -0.35, 0.35]) {
      let muur = 0,
        m = 0;
      for (let d = 1; d < best; d += 0.5) {
        const k = kl(x + (dx - dz * s) * d, z + (dz + dx * s) * d);
        if (k === 18) {
          if (++muur === 6 && ++m > n) break;
        } else {
          muur = 0;
          if (k === 1 || k === 2 || k === 14) best = d;
        }
      }
    }
    return best;
  };
  for (let i = 0; i < F.length; i += 8) {
    if (
      F[i + 7] === 1 &&
      t.perron.length &&
      opPerron(t.perron, (F[i] + F[i + 3]) / 2, (F[i + 1] + F[i + 4]) / 2, Math.max(F[i + 2], F[i + 5]) + F[i + 6])
    )
      continue;
    if (inGat(HEKWEG, F[i], F[i + 1]) && inGat(HEKWEG, F[i + 3], F[i + 4])) continue;
    if (F[i + 7] === 4) {
      const L = Math.hypot(F[i + 3] - F[i], F[i + 4] - F[i + 1]) || 1,
        dx = (F[i + 3] - F[i]) / L,
        dz = (F[i + 4] - F[i + 1]) / L,
        v = straat(F[i], F[i + 1], dx, dz, 0);
      if (v < 22 && v + 2 < straat(F[i], F[i + 1], -dx, -dz, 1)) continue;
    }
    for (let j = 0; j < 8; j++) uit.push(F[i + j]);
  }
  return new Float32Array(uit);
}

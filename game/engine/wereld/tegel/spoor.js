// Spoorbed en perrons: waar geen muur of hek mag komen.
import { PERRONS, EIGENPAND, HEKWEG, inGat } from '../../kern/stad.js';
import { eigen } from '../tegel.js';

/** steekt een muurtje met zijn bovenkant op hoogte `top` boven een perronvloer uit, of staat het in de ruimte van de tram? */
export const opPerron = (L, x, z, top) => {
  for (const [ax, az, bx, bz, y, w0, w1] of L) {
    const dx = bx - ax,
      dz = bz - az,
      l = Math.hypot(dx, dz),
      u = ((x - ax) * dx + (z - az) * dz) / l;
    if (u < 0 || u > l) continue;
    const w = ((z - az) * dx - (x - ax) * dz) / l;
    if (w > 0.2 && w < w1 && top < y + 1.7 && top > y + (w < w0 - 0.2 ? -0.6 : 0.3)) return true;
  }
  return false;
};
/** geeft de perrons in de buurt van de tegel op ox, oz */
export const bijPerron = (ox, oz) => PERRONS.filter(q => Math.abs(q[0] - ox) < 145 && Math.abs(q[1] - oz) < 145);
/** de muurtjes zitten bij de grond in; st = getallen per punt */
export function zonderPerronmuur(g, ox, oz, st) {
  const L = bijPerron(ox, oz);
  if (!L.length) return g;
  const S = new Int16Array(g.v),
    ix = g.ix,
    J = new ix.constructor(ix.length);
  let o = 0;
  for (let i = 0; i < ix.length; i += 3) {
    let x = 0,
      y = 0,
      h = -1e9;
    for (let k = 0; k < 3; k++) {
      const q = ix[i + k] * st;
      x += S[q] / 300;
      y += S[q + 1] / 300;
      h = Math.max(h, S[q + 2] / 100);
    }
    if (!opPerron(L, ox + x, oz - y, h)) {
      J[o++] = ix[i];
      J[o++] = ix[i + 1];
      J[o++] = ix[i + 2];
    }
  }
  g.ix = J.slice(0, o);
  return g;
}
/** driehoeken van panden waar een nagebouwd gebouw voor in de plaats komt, vallen weg */
export function zonderEigen(g, ox, oz) {
  if (!EIGENPAND.some(q => q[1] > ox - 126 && q[0] < ox + 126 && q[3] > oz - 126 && q[2] < oz + 126)) return g;
  const S = new Int16Array(g.v),
    ix = g.ix,
    J = new ix.constructor(ix.length);
  let o = 0;
  for (let i = 0; i < ix.length; i += 3) {
    let x = 0,
      y = 0;
    for (let k = 0; k < 3; k++) {
      x += S[ix[i + k] * 12] / 300;
      y += S[ix[i + k] * 12 + 1] / 300;
    }
    if (!eigen(ox + x, oz - y)) {
      J[o++] = ix[i];
      J[o++] = ix[i + 1];
      J[o++] = ix[i + 2];
    }
  }
  g.ix = J.slice(0, o);
  return g;
}
/** Het ballastbed (klasse 19) is in de bron hier en daar hoger getekend dan het spoor ligt: laten zakken tot onder de bovenkant van de rails. */
export function spoorbed(t) {
  if (!t.grond) return;
  const S = new Int16Array(t.grond.v),
    B = new Uint8Array(t.grond.v),
    H = t.hoogte,
    kl = (x, z) => (x < 0 || z < 0 || x >= 250 || z >= 250 ? 0 : t.klas[((z * 2) | 0) * 500 + ((x * 2) | 0)]);
  const hg = (x, z) => {
    const a = Math.min(125.99, x / 2 + 0.5),
      b = Math.min(125.99, z / 2 + 0.5),
      k = (b | 0) * 127 + (a | 0),
      u = a % 1,
      v = b % 1;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + 127] * (1 - u) + H[k + 128] * u) * v;
  };
  for (let i = 0; i < S.length; i += 8) {
    if (B[i * 2 + 15] !== 19) continue;
    const x = S[i] / 100 + 125,
      z = 125 - S[i + 1] / 100;
    let h = 1e9; // de hoekpunten liggen op de perronrand: kijk iets verder het bed in
    for (let a = 0; a < 25 && !(a % 8 === 1 && a > 1 && h < 1e8); a++) {
      const r = a ? (a < 9 ? 1.6 : a < 17 ? 3.5 : 6) : 0,
        X = x + Math.cos(a * 0.7854) * r,
        Z = z + Math.sin(a * 0.7854) * r;
      if (t.dek) {
        const d =
          t.dek[
            Math.min(251, Math.max(0, Math.round(Z + 0.5))) * 252 + Math.min(251, Math.max(0, Math.round(X + 0.5)))
          ];
        if (d > -32000 && Math.abs(d - S[i + 2]) < 60) {
          h = Math.min(h, d);
          continue;
        }
      }
      if (kl(X, Z) === 19) h = Math.min(h, hg(X, Z));
    }
    if (h < 1e8 && S[i + 2] > h - 9 && S[i + 2] < h + 600) S[i + 2] = h - 9;
  }
}
/** haalt muren en hekken weg bij perrons, eigen panden en hekvrije gaten */
export function zonderMuur(f, ox, oz) {
  const uit = [],
    L = bijPerron(ox, oz);
  for (let i = 0; i < f.length; i += 6) {
    const x = (f[i] + f[i + 2]) / 2,
      z = (f[i + 1] + f[i + 3]) / 2;
    if (!eigen(x, z) && !inGat(HEKWEG, x, z) && !(L.length && opPerron(L, x, z, f[i + 5])))
      for (let k = 0; k < 6; k++) uit.push(f[i + k]);
  }
  return new Float32Array(uit);
}

// Hoogte van het getekende grasvlak. De hoogtekaart van de tegel loopt glad door, maar het vlak dat je ziet bestaat uit grote driehoeken: op een helling scheelt dat tot twintig centimeter, en dan staat kort gras onder de grond.
import { tegelOp } from '../../kern/ondergrond.js';
import { terrain } from '../../kern/core.js';
import { G } from '../../kern/staat.js';

const N = 251,
  F = 1000 /* vakjes van 25 cm */,
  kaarten = new WeakMap(),
  GRAS = new Set([10, 23, 12, 11, 0]);

/** de driehoeken van een tegel in een raster van een meter (hoogte) en van 25 cm (staat hier gras?) zetten */
function teken(t) {
  const H = new Float32Array(N * N).fill(NaN),
    M = new Uint8Array(F * F),
    uit = { H, M },
    m = t.m?.find(q => q.material === G.groundMat),
    g = m?.geometry,
    at = g?.attributes.aP,
    an = g?.attributes.aN,
    I = g?.index?.array;
  if (!at?.array?.length && !at?.data?.array?.length) return null;
  const lees = a => {
      const A = a.isInterleavedBufferAttribute ? a.data.array : a.array,
        st = a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize,
        o = a.offset || 0;
      return (i, k) => A[i * st + o + k];
    },
    P = lees(at),
    Q = lees(an),
    x0 = m.position.x - t.ix * 250,
    z0 = m.position.z + (t.iy + 1) * 250,
    s = v => ((v << 16) >> 16) * 0.01;
  const X = [0, 0, 0],
    Y = [0, 0, 0],
    Z = [0, 0, 0];
  for (let i = 0; i < I.length; i += 3) {
    if (!GRAS.has((Q(I[i], 1) >>> 24) % 64)) continue;
    for (let k = 0; k < 3; k++) {
      const a = P(I[i + k], 0);
      X[k] = s(a & 65535) + x0;
      Z[k] = -s(a >>> 16) + z0;
      Y[k] = s(P(I[i + k], 1) & 65535);
    }
    const d = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2]);
    if (Math.abs(d) < 1e-4) continue;
    // per rij van 25 cm de strook binnen de driehoek
    const r0 = Math.max(0, Math.ceil(Math.min(Z[0], Z[1], Z[2]) * 4 - 0.5)),
      r1 = Math.min(F - 1, Math.floor(Math.max(Z[0], Z[1], Z[2]) * 4 - 0.5));
    for (let r = r0; r <= r1; r++) {
      const z = (r + 0.5) / 4;
      let l = 1e9,
        m1 = -1e9;
      for (let k = 0; k < 3; k++) {
        const j = (k + 1) % 3;
        if (Z[k] === Z[j] || (z - Z[k]) * (z - Z[j]) > 0) continue;
        const x = X[k] + ((X[j] - X[k]) * (z - Z[k])) / (Z[j] - Z[k]);
        if (x < l) l = x;
        if (x > m1) m1 = x;
      }
      const c0 = Math.max(0, Math.ceil(l * 4 - 0.5)),
        c1 = Math.min(F - 1, Math.floor(m1 * 4 - 0.5));
      if (c1 >= c0) M.fill(1, r * F + c0, r * F + c1 + 1);
    }
    const a0 = Math.max(0, Math.ceil(Math.min(...X) - 0.5)),
      a1 = Math.min(N - 1, Math.floor(Math.max(...X) + 0.5)),
      b0 = Math.max(0, Math.ceil(Math.min(...Z) - 0.5)),
      b1 = Math.min(N - 1, Math.floor(Math.max(...Z) + 0.5));
    for (let b = b0; b <= b1; b++)
      for (let a = a0; a <= a1; a++) {
        const u = ((Z[1] - Z[2]) * (a - X[2]) + (X[2] - X[1]) * (b - Z[2])) / d,
          v = ((Z[2] - Z[0]) * (a - X[2]) + (X[0] - X[2]) * (b - Z[2])) / d;
        /* een halve meter speling: het punt net buiten de rand hoort er voor het tussenrekenen ook bij */
        const buiten = Math.max(-u, -v, u + v - 1) * Math.sqrt(Math.abs(d));
        if (buiten > 0.5) continue;
        const h = u * Y[0] + v * Y[1] + (1 - u - v) * Y[2],
          k = b * N + a;
        if (buiten <= 0 || Number.isNaN(H[k])) H[k] = h;
      }
  }
  return uit;
}
const vak = v => Math.max(0, Math.min(F - 1, (v * 4) | 0)),
  gras = (M, a, b) => M[vak(b) * F + vak(a)];
/** hoogte van het getekende gras op x, z, of null als er iets anders ligt (weg, stoep, water); zonder getekend vlak die van de hoogtekaart */
export function grasHoogte(x, z) {
  const t = tegelOp(x, z);
  if (!t) return terrain(x, z);
  let K = kaarten.get(t);
  if (K === undefined) kaarten.set(t, (K = teken(t)));
  if (!K) return terrain(x, z);
  const a = x - t.ix * 250,
    b = z + (t.iy + 1) * 250;
  /* een pol is breder dan een punt: ook een handbreedte opzij moet het gras zijn, anders hangt hij over de stoeprand */
  if (!gras(K.M, a - 0.25, b) || !gras(K.M, a + 0.25, b) || !gras(K.M, a, b - 0.25) || !gras(K.M, a, b + 0.25))
    return null;
  const H = K.H,
    i = Math.min(N - 2, a | 0),
    j = Math.min(N - 2, b | 0),
    u = a - i,
    v = b - j,
    k = j * N + i,
    h = (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v;
  return Number.isNaN(h) ? terrain(x, z) + 0.02 : h;
}

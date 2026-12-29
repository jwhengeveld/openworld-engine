// Compacte modellen (NGM, gemaakt met tools/modellen) uitpakken tot geometrie en texturen.
import * as T from 'three';
import { G, bin, image, eenmalig } from '../kern/core.js';
function dec(u, o, n, k, bits, A, st = k) {
  // verschilcodering, zigzag en byte-vlakken
  const w = bits / 8;
  for (let c = 0; c < k; c++) {
    let a = 0;
    const p = o + c * n * w;
    if (w === 1)
      for (let i = 0; i < n; i++) {
        const z = u[p + i];
        a = (a + ((z >>> 1) ^ -(z & 1))) & 255;
        A[i * st + c] = a;
      }
    else
      for (let i = 0, q = p + n; i < n; i++) {
        const z = u[p + i] | (u[q + i] << 8);
        a = (a + ((z >>> 1) ^ -(z & 1))) & 65535;
        A[i * st + c] = a;
      }
  }
  return A;
}
/** één bestand: { h: kop, m: { naam: BufferGeometry } } */
export async function ngm(name) {
  return unpack(await bin(name));
}
/** pakt een compact modelbestand uit tot de kop h en geometrieën m op naam */
export function unpack(buf) {
  const u = new Uint8Array(buf),
    jl = new DataView(buf).getUint32(4, true),
    h = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + jl))),
    D = 8 + jl,
    m = {};
  for (const q of h.m) {
    const n = q.v,
      g = new T.BufferGeometry(),
      t = dec(u, D + q.p, n, 3, 16, new Uint16Array(n * 3)),
      P = new Float32Array(n * 3),
      s = q.s / 65535;
    for (let i = 0; i < n * 3; i++) P[i] = q.lo[i % 3] + t[i] * s;
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    const [o, b] = q.ix,
      I = n < 65536 ? new Uint16Array(q.i) : new Uint32Array(q.i),
      N = q.i;
    let hi = 0;
    for (let i = 0, a = D + o; i < N; i++) {
      const c = u[a + i] | (u[a + i + N] << 8) | (b > 2 ? u[a + i + 2 * N] << 16 : 0),
        v = hi - c;
      I[i] = v;
      if (c === 0) hi++;
    }
    g.setIndex(new T.BufferAttribute(I, 1));
    for (const [nm, [o2, k, bits]] of Object.entries(q.a)) {
      const f = nm === 'n',
        st = bits === 8 ? 4 : k;
      const A = dec(
        u,
        D + o2,
        n,
        k,
        bits,
        bits === 8 ? (f ? new Int8Array(n * st) : new Uint8Array(n * st)) : new Uint16Array(n * st),
        st
      );
      g.setAttribute(
        { n: 'normal', u: 'uv', c: 'aC', k: 'aK' }[nm] || nm,
        new T.BufferAttribute(A, st, nm !== 'k' && nm !== 'aB')
      );
    }
    g.boundingSphere = new T.Sphere(new T.Vector3(q.lo[0] + q.s / 2, q.lo[1] + q.s / 2, q.lo[2] + q.s / 2), q.s);
    m[q.n] = g;
  }
  return { h, m };
}
/** schaalt een afbeelding naar w bij h en geeft de pixelgegevens terug */
export const cv = (im, w, h) => {
  const c = new OffscreenCanvas(w, h),
    g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, w, h);
  im.close?.();
  return g.getImageData(0, 0, w, h).data;
};
/** maakt een textuur met mipmaps van ruwe pixels D, srgb kiest de kleurruimte */
export const dt = (D, w, h, srgb, aniso) => {
  const t = new T.DataTexture(D, w, h, T.RGBAFormat);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return eenmalig(t);
};
/** drie beelden (kleur, normaal+ruw, metaal+masker) worden twee texturen: C = kleur+masker, N = normaal.xy, ruw, metaal */
export async function maps(url, size) {
  const S = Math.min(size, G.q?.simpel ? 256 : G.qn === 'laag' ? 512 : 4096),
    an = G.aniso || 8;
  const [c, n, m] = await Promise.all(
    ['c', 'n', 'm'].map(k => image(`tex/${url}_${k}.webp`, G.q?.simpel && { resizeWidth: S, resizeHeight: S }))
  );
  const C = cv(c, S, S),
    N = cv(n, S, S),
    M = cv(m, S, S);
  for (let i = 0; i < C.length; i += 4) {
    C[i + 3] = M[i + 1];
    N[i + 3] = M[i];
  }
  return { C: dt(new Uint8Array(C.buffer), S, S, true, an), N: dt(new Uint8Array(N.buffer), S, S, false, an) };
}
/** maakt een textuur van één pixel met kleur r, g, b, a */
export const px = (r, g, b, a, s) => dt(new Uint8Array([r, g, b, a]), 1, 1, s, 1);

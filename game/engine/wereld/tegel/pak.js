// Het pakketformaat van een tegel lezen.
// Zie tools/tegels.py: getallen staan per kolom als verschil met het vorige punt, in losse bytevlakken.

/** i16-kolommen: levert Int16Array met `kol` waarden per punt, geschreven in out vanaf `op` met stap `stap` */
export function vlak16(b, o, n, kol, out, op = 0, stap = kol) {
  for (let c = 0; c < kol; c++) {
    let v = 0;
    const lo = o,
      hi = o + n;
    for (let i = 0, q = op + c; i < n; i++, q += stap) {
      const z = b[lo + i] | (b[hi + i] << 8);
      v = (v + ((z >>> 1) ^ -(z & 1))) | 0;
      out[q] = v;
    }
    o += 2 * n;
  }
  return o;
}
/** pakt 24-bits verschilwaarden uit bytes uit in out, geschaald met k */
export function vlak24(b, o, n, kol, out, op = 0, stap = kol, k = 1) {
  for (let c = 0; c < kol; c++) {
    let v = 0;
    for (let i = 0, q = op + c; i < n; i++, q += stap) {
      const z = b[o + i] | (b[o + n + i] << 8) | (b[o + 2 * n + i] << 16);
      v += (z >>> 1) ^ -(z & 1);
      out[q] = v * k;
    }
    o += 3 * n;
  }
  return o;
}
/** pakt 8-bits verschilwaarden uit bytes uit in out */
export function vlak8(b, o, n, kol, out, op = 0, stap = kol) {
  for (let c = 0; c < kol; c++) {
    let v = 0;
    for (let i = 0, q = op + c; i < n; i++, q += stap) {
      v = (v + b[o + i]) & 255;
      out[q] = v;
    }
    o += n;
  }
  return o;
}
/** driehoeken: afstand tot het hoogste al gebruikte punt */
export function rij(b, o, n, groot) {
  const ix = groot ? new Uint32Array(n) : new Uint16Array(n);
  let h = 0;
  for (let i = 0; i < n; i++) {
    const c = b[o + i] | (b[o + n + i] << 8) | (b[o + 2 * n + i] << 16),
      x = h - c;
    ix[i] = x;
    if (c === 0) h++;
  }
  return ix;
}
/** gzip-pakketje uitpakken (tenzij de server dat al deed) */
export async function uitpak(b) {
  if (b[0] === 31 && b[1] === 139)
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return b.byteOffset || b.byteLength !== b.buffer.byteLength ? b.slice().buffer : b.buffer;
}
// materiaallaag en maat (x20) per grondklasse
//            klasse:  0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 | bouwsels: 28 baksteen, 29 gelakt metaal, 30 hout, 31 dakleer
export const gLay = [2, 0, 1, 0, 1, 2, 0, 1, 1, 2, 7, 4, 4, 2, 3, 0, 5, 5, 8, 6, 2, 8, 0, 7, 8, 8, 0, 8, 9, 8, 11, 13],
  gSc = [
    1.8, 3, 1.6, 3, 1.6, 1.8, 3, 1.6, 1.6, 1.8, 2.6, 2, 2, 1.8, 2.4, 3, 2.2, 2, 2, 1.6, 1.8, 2, 3, 2.6, 2, 2, 3, 2.4,
    1.5, 2, 1.2, 2.2,
  ];
/** leest een tegelpakket en geeft de onderdelen als getallen, punten en netten */
export class Pak {
  constructor(buf) {
    const u = new Uint8Array(buf),
      n = new DataView(buf).getUint32(0, true);
    this.h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n)));
    this.b = u;
    this.o = 4 + n;
  }
  heeft(n) {
    return !!this.h.s[n];
  }
  /** [begin, bytes, ...rest] */ deel(n) {
    const s = this.h.s[n];
    return [this.o + s[0], ...s.slice(1)];
  }
  ruw(n) {
    const [o, k] = this.deel(n);
    return this.b.slice(o, o + k);
  }
  getallen(n, m) {
    const [o] = this.deel(n),
      a = new Int16Array(m);
    vlak16(this.b, o, m, 1, a);
    return a;
  }
  /** grond: 16 bytes per punt: x,y,z (cm) + klasse | normaal + hoek | kleur */
  grond(n) {
    const [o0, , nv, ni] = this.deel(n),
      u = new Uint8Array(nv * 16),
      s = new Int16Array(u.buffer);
    let o = vlak16(this.b, o0, nv, 3, s, 0, 8);
    const t = new Uint8Array(nv * 8);
    o = vlak8(this.b, o, nv, 8, t);
    for (let i = 0; i < nv; i++) {
      const a = i * 16 + 8,
        c = i * 8;
      for (let k = 0; k < 8; k++) u[a + k] = t[c + k];
      u[a - 2] = gLay[t[c + 7]];
      u[a - 1] = gSc[t[c + 7]] * 20;
    }
    return { v: u.buffer, nv, ix: rij(this.b, o, ni, nv > 65535) };
  }
  /** panden: 24 bytes per punt: x,y,z,extra | normaal + soort | u,v,breedte,hoogte | stijl, vlaggen, zaad, blok */
  pand(n) {
    const [o0, , nv, ni] = this.deel(n),
      u = new Uint8Array(nv * 24),
      s = new Int16Array(u.buffer);
    let o = vlak16(this.b, o0, nv, 4, s, 0, 12);
    o = vlak16(this.b, o, nv, 4, s, 6, 12);
    o = vlak8(this.b, o, nv, 4, u, 8, 24);
    o = vlak8(this.b, o, nv, 4, u, 20, 24);
    return { v: u.buffer, nv, ix: rij(this.b, o, ni, nv > 65535) };
  }
  /** punten met hoogte en richting: Float32Array [x, z, y, h] (spelassen) */
  punten(n) {
    const [o0, , m] = this.deel(n),
      a = new Float32Array(m * 4),
      t = new Int16Array(m * 2);
    let o = vlak24(this.b, o0, m, 2, a, 0, 4, 0.01);
    o = vlak16(this.b, o, m, 2, t);
    for (let i = 0; i < m; i++) {
      const q = i * 4;
      a[q + 1] = -a[q + 1];
      a[q + 2] = t[i * 2] / 100;
      a[q + 3] = (t[i * 2 + 1] / 32767) * Math.PI;
    }
    this.na = o;
    return a;
  }
}

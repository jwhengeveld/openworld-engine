// Schrijft de spelbestanden in dezelfde vorm als tools/tegels.py; uitpakken doet wereld/tegel.js.
const zz16 = d => ((d << 1) ^ (d & 0x8000 ? 0xffff : 0)) & 0xffff;
/** i16-kolommen -> verschil met het vorige punt, eerst alle lage en dan alle hoge bytes */
export function vlak16(a, kol = 1, stap = kol, op = 0, n = (a.length / stap) | 0) {
  const u = new Uint8Array(n * kol * 2);
  let o = 0;
  for (let c = 0; c < kol; c++, o += 2 * n) {
    let v = 0;
    for (let i = 0, q = op + c; i < n; i++, q += stap) {
      const w = a[q] & 0xffff,
        z = zz16((w - v) & 0xffff);
      v = w;
      u[o + i] = z;
      u[o + n + i] = z >> 8;
    }
  }
  return u;
}
/** codeert hele getallen als verschillen in drie losse bytevlakken per kolom */
export function vlak24(a, kol = 1) {
  const n = (a.length / kol) | 0,
    u = new Uint8Array(n * kol * 3);
  let o = 0;
  for (let c = 0; c < kol; c++, o += 3 * n) {
    let v = 0;
    for (let i = 0, q = c; i < n; i++, q += kol) {
      const d = Math.round(a[q]) - v,
        z = (d << 1) ^ (d >> 31);
      v += d;
      u[o + i] = z;
      u[o + n + i] = z >> 8;
      u[o + 2 * n + i] = z >> 16;
    }
  }
  return u;
}
/** codeert kolommen bytes als verschil met de vorige, kolom na kolom */
export function vlak8(a, kol = 1, stap = kol, op = 0, n = (a.length / stap) | 0) {
  const u = new Uint8Array(n * kol);
  let o = 0;
  for (let c = 0; c < kol; c++, o += n) {
    let v = 0;
    for (let i = 0, q = op + c; i < n; i++, q += stap) {
      u[o + i] = a[q] - v;
      v = a[q];
    }
  }
  return u;
}
/** nummers als afstand tot het hoogste al gebruikte punt */
export function rij(ix) {
  const n = ix.length,
    u = new Uint8Array(n * 3);
  let h = 0;
  for (let i = 0; i < n; i++) {
    const c = h - ix[i];
    u[i] = c;
    u[n + i] = c >> 8;
    u[2 * n + i] = c >> 16;
    if (!c) h++;
  }
  return u;
}
/** plakt een lijst bytereeksen achter elkaar tot één reeks */
export function samen(L) {
  let n = 0;
  for (const b of L) n += b.length;
  const u = new Uint8Array(n);
  n = 0;
  for (const b of L) {
    u.set(b, n);
    n += b.length;
  }
  return u;
}
/** bouwt een spelbestand van benoemde delen met een kop in JSON */
export class PakUit {
  constructor(h = {}) {
    this.h = { ...h, s: {} };
    this.b = [];
    this.n = 0;
  }
  bij(naam, b, ...meta) {
    if (Array.isArray(b)) b = samen(b);
    this.h.s[naam] = [this.n, b.length, ...meta];
    this.b.push(b);
    this.n += b.length;
    return this;
  }
  bytes() {
    const j = new TextEncoder().encode(JSON.stringify(this.h)),
      k = new Uint8Array(4);
    new DataView(k.buffer).setUint32(0, j.length, true);
    return samen([k, j, ...this.b]);
  }
}
/** punten van `stap` bytes, gelijke punten één keer; nummers in volgorde van eerste gebruik (dat eist de lezer) */
export class Net3 {
  constructor(stap) {
    this.st = stap / 4;
    this.v = new Uint32Array(this.st * 1024);
    this.nv = 0;
    this.ix = [];
    this.tab = new Int32Array(4096).fill(-1);
    this.k = new Uint32Array(this.st);
    const b = this.k.buffer;
    this.s = new Int16Array(b);
    this.us = new Uint16Array(b);
    this.i8 = new Int8Array(b);
    this.u8 = new Uint8Array(b);
  }
  /** het punt dat nu in s/us/i8/u8 klaarstaat toevoegen */
  zet() {
    const { st, k } = this;
    let h = 2166136261;
    for (let i = 0; i < st; i++) h = Math.imul(h ^ k[i], 16777619) ^ (h >>> 13);
    const m = this.tab.length - 1;
    let p = h & m;
    zoek: for (;;) {
      const i = this.tab[p];
      if (i < 0) break;
      const o = i * st;
      for (let q = 0; q < st; q++)
        if (this.v[o + q] !== k[q]) {
          p = (p + 1) & m;
          continue zoek;
        }
      this.ix.push(i);
      return;
    }
    if ((this.nv + 1) * st > this.v.length) {
      const v = new Uint32Array(this.v.length * 2);
      v.set(this.v);
      this.v = v;
    }
    this.v.set(k, this.nv * st);
    this.tab[p] = this.nv;
    this.ix.push(this.nv++);
    if (this.nv * 2 > this.tab.length) {
      const T = new Int32Array(this.tab.length * 2).fill(-1),
        M = T.length - 1;
      for (let i = 0; i < this.nv; i++) {
        let h = 2166136261;
        for (let q = 0; q < st; q++) h = Math.imul(h ^ this.v[i * st + q], 16777619) ^ (h >>> 13);
        let p = h & M;
        while (T[p] >= 0) p = (p + 1) & M;
        T[p] = i;
      }
      this.tab = T;
    }
  }
  grond() {
    const b = this.v.buffer,
      n = this.nv;
    return [vlak16(new Int16Array(b), 3, 8, 0, n), vlak8(new Uint8Array(b), 8, 16, 8, n), rij(this.ix)];
  }
  pand() {
    const b = this.v.buffer,
      n = this.nv,
      s = new Int16Array(b),
      u = new Uint8Array(b);
    return [
      vlak16(s, 4, 12, 0, n),
      vlak16(s, 4, 12, 6, n),
      vlak8(u, 4, 24, 8, n),
      vlak8(u, 4, 24, 20, n),
      rij(this.ix),
    ];
  }
  water() {
    return [vlak16(new Int16Array(this.v.buffer), 3, 4, 0, this.nv), rij(this.ix)];
  }
}
/** plaatje zonder verlies (BMP): de browser leest het als elk ander plaatje. f(i) -> [r, g, b] uit R met 3 bytes per punt, rij 0 = boven */
export function bmp(R, w, h) {
  const st = (w * 3 + 3) & ~3,
    u = new Uint8Array(54 + st * h),
    d = new DataView(u.buffer);
  u[0] = 66;
  u[1] = 77;
  d.setUint32(2, u.length, true);
  d.setUint32(10, 54, true);
  d.setUint32(14, 40, true);
  d.setInt32(18, w, true);
  d.setInt32(22, h, true);
  d.setUint16(26, 1, true);
  d.setUint16(28, 24, true);
  d.setUint32(34, st * h, true);
  for (let y = 0; y < h; y++) {
    let o = 54 + (h - 1 - y) * st,
      q = y * w * 3;
    for (let x = 0; x < w; x++, o += 3, q += 3) {
      u[o] = R[q + 2];
      u[o + 1] = R[q + 1];
      u[o + 2] = R[q];
    }
  }
  return u;
}

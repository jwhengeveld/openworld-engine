// Uitpakken van de spelbestanden (zie tools/tegels.py). Getallen staan per kolom als verschil met het vorige punt, in losse bytevlakken.
/** i16-kolommen: levert Int16Array met `kol` waarden per punt, geschreven in out vanaf `op` met stap `stap` */
export function vlak16(b, o, n, kol, out, op = 0, stap = kol) { for (let c = 0; c < kol; c++) { let v = 0; const lo = o, hi = o + n; for (let i = 0, q = op + c; i < n; i++, q += stap) { const z = b[lo + i] | b[hi + i] << 8; v = v + (z >>> 1 ^ -(z & 1)) | 0; out[q] = v; } o += 2 * n; } return o; }
export function vlak24(b, o, n, kol, out, op = 0, stap = kol, k = 1) { for (let c = 0; c < kol; c++) { let v = 0; for (let i = 0, q = op + c; i < n; i++, q += stap) { const z = b[o + i] | b[o + n + i] << 8 | b[o + 2 * n + i] << 16; v += z >>> 1 ^ -(z & 1); out[q] = v * k; } o += 3 * n; } return o; }
export function vlak8(b, o, n, kol, out, op = 0, stap = kol) { for (let c = 0; c < kol; c++) { let v = 0; for (let i = 0, q = op + c; i < n; i++, q += stap) { v = v + b[o + i] & 255; out[q] = v; } o += n; } return o; }
/** driehoeken: afstand tot het hoogste al gebruikte punt */
export function rij(b, o, n, groot) { const ix = groot ? new Uint32Array(n) : new Uint16Array(n); let h = 0; for (let i = 0; i < n; i++) { const c = b[o + i] | b[o + n + i] << 8 | b[o + 2 * n + i] << 16, x = h - c; ix[i] = x; if (c === 0) h++; } return ix; }
/** gzip-pakketje uitpakken (tenzij de server dat al deed) */
export async function uitpak(b) { if (b[0] === 31 && b[1] === 139) return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return b.byteOffset || b.byteLength !== b.buffer.byteLength ? b.slice().buffer : b.buffer; }
// materiaallaag en maat (x20) per grondklasse
//            klasse:  0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 | bouwsels: 28 baksteen, 29 gelakt metaal, 30 hout, 31 dakleer
const gLay = [2, 0, 1, 0, 1, 2, 0, 1, 1, 2, 7, 4, 4, 2, 3, 0, 5, 5, 8, 6, 2, 8, 0, 7, 8, 8, 0, 8, 9, 8, 11, 13], gSc = [1.8, 3, 1.6, 3, 1.6, 1.8, 3, 1.6, 1.6, 1.8, 2.6, 2, 2, 1.8, 2.4, 3, 2.2, 2, 2, 1.6, 1.8, 2, 3, 2.6, 2, 2, 3, 2.4, 1.5, 2, 1.2, 2.2];
export class Pak {
  constructor(buf) { const u = new Uint8Array(buf), n = new DataView(buf).getUint32(0, true); this.h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))); this.b = u; this.o = 4 + n; }
  heeft(n) { return !!this.h.s[n]; }
  /** [begin, bytes, ...rest] */ deel(n) { const s = this.h.s[n]; return [this.o + s[0], ...s.slice(1)]; }
  ruw(n) { const [o, k] = this.deel(n); return this.b.slice(o, o + k); }
  getallen(n, m) { const [o] = this.deel(n), a = new Int16Array(m); vlak16(this.b, o, m, 1, a); return a; }
  /** grond: 16 bytes per punt: x,y,z (cm) + klasse | normaal + hoek | kleur */
  grond(n) { const [o0, , nv, ni] = this.deel(n), u = new Uint8Array(nv * 16), s = new Int16Array(u.buffer); let o = vlak16(this.b, o0, nv, 3, s, 0, 8); const t = new Uint8Array(nv * 8); o = vlak8(this.b, o, nv, 8, t); for (let i = 0; i < nv; i++) { const a = i * 16 + 8, c = i * 8; for (let k = 0; k < 8; k++) u[a + k] = t[c + k]; u[a - 2] = gLay[t[c + 7]]; u[a - 1] = gSc[t[c + 7]] * 20; } return { v: u.buffer, nv, ix: rij(this.b, o, ni, nv > 65535) }; }
  /** panden: 24 bytes per punt: x,y,z,extra | normaal + soort | u,v,breedte,hoogte | stijl, vlaggen, zaad, blok */
  pand(n) { const [o0, , nv, ni] = this.deel(n), u = new Uint8Array(nv * 24), s = new Int16Array(u.buffer); let o = vlak16(this.b, o0, nv, 4, s, 0, 12); o = vlak16(this.b, o, nv, 4, s, 6, 12); o = vlak8(this.b, o, nv, 4, u, 8, 24); o = vlak8(this.b, o, nv, 4, u, 20, 24); return { v: u.buffer, nv, ix: rij(this.b, o, ni, nv > 65535) }; }
  /** punten met hoogte en richting: Float32Array [x, z, y, h] (spelassen) */
  punten(n) { const [o0, , m] = this.deel(n), a = new Float32Array(m * 4), t = new Int16Array(m * 2); let o = vlak24(this.b, o0, m, 2, a, 0, 4, .01); o = vlak16(this.b, o, m, 2, t); for (let i = 0; i < m; i++) { const q = i * 4; a[q + 1] = -a[q + 1]; a[q + 2] = t[i * 2] / 100; a[q + 3] = t[i * 2 + 1] / 32767 * Math.PI; } this.na = o; return a; }
}
/** een tegelbestand helemaal uitpakken: tekenklare buffers, muren, hekken, struiken en rasters. ox/oy = midden van de tegel */
export function tegelUit(buf) {
  const p = new Pak(buf), { ix, iy } = p.h, ox = (ix + .5) * 250, oy = (iy + .5) * 250, t = { ix, iy, ox, oz: -oy }, hoogte = (g, st) => { const s = new Int16Array(g.v), n = s.length, q = st / 2; let a = 32767, b = -32768, m = 0; for (let i = 0; i < n; i += q) { const z = s[i + 2]; if (z < a) a = z; if (z > b) b = z; const x = Math.abs(s[i]), y = Math.abs(s[i + 1]); if (x > m) m = x; if (y > m) m = y; } g.y0 = a / 100; g.y1 = b / 100; g.r = m / 100; return g; };
  if (p.heeft('grond')) t.grond = hoogte(p.grond('grond'), 16); if (p.heeft('pand')) t.pand = hoogte(p.pand('pand'), 24);
  if (p.heeft('muur')) { const [o, , n] = p.deel('muur'), a = new Int16Array(n * 6), f = t.muur = new Float32Array(n * 6); vlak16(p.b, o, n, 6, a); for (let i = 0; i < n; i++) { const k = i * 6; f[k] = ox + a[k] / 100; f[k + 1] = -oy - a[k + 1] / 100; f[k + 2] = ox + a[k + 2] / 100; f[k + 3] = -oy - a[k + 3] / 100; f[k + 4] = a[k + 4] / 100; f[k + 5] = a[k + 5] / 100; } }
  if (p.heeft('hek')) { const [o, , n] = p.deel('hek'), a = new Int16Array(n * 8), f = t.hek = new Float32Array(n * 8); vlak16(p.b, o, n, 8, a); for (let i = 0; i < n; i++) { const k = i * 8; f[k] = ox + a[k] / 100; f[k + 1] = -oy - a[k + 1] / 100; f[k + 2] = a[k + 2] / 100; f[k + 3] = ox + a[k + 3] / 100; f[k + 4] = -oy - a[k + 4] / 100; f[k + 5] = a[k + 5] / 100; f[k + 6] = a[k + 6] / 100; f[k + 7] = a[k + 7]; } }
  if (p.heeft('struik')) { const [o, , n] = p.deel('struik'), a = new Int16Array(n * 3), b = new Uint8Array(n * 2), f = t.struik = new Float32Array(n * 5); vlak8(p.b, vlak16(p.b, o, n, 3, a), n, 2, b); for (let i = 0; i < n; i++) f.set([ox + a[i * 3] / 50, a[i * 3 + 2] / 100, -oy - a[i * 3 + 1] / 50, b[i * 2] / 80, b[i * 2 + 1] / 255], i * 5); }
  if (t.hek) t.hekG = hekGeo(t.hek); if (t.pand) gevels(t); t.klas = p.ruw('klas'); if (p.heeft('top')) t.top = p.ruw('top'); t.hoogte = p.getallen('hoogte', 127 * 127); if (p.heeft('dek')) t.dek = p.getallen('dek', 252 * 252); return t;
}
// hekken, muren en hagen: 0 hek, 1 muur, 2 geluidsscherm, 3 haag, 4 schutting, 5 leuning -> punten, normalen, aF = (langs, omhoog, hoogte, soort)
const DIK = [0, .11, .08, .32, .03, 0];
function hekGeo(F) {
  let m = 0; for (let i = 0; i < F.length; i += 8) m += DIK[F[i + 7]] ? 3 : 1; const p = new Float32Array(m * 12), n = new Float32Array(m * 12), f = new Float32Array(m * 16), ix = new Uint32Array(m * 6); let v = 0, q = 0;
  const pt = (x, y, z, a, b, c, d, e, g, h) => { p[v * 3] = x; p[v * 3 + 1] = y; p[v * 3 + 2] = z; n[v * 3] = a; n[v * 3 + 1] = b; n[v * 3 + 2] = c; f[v * 4] = d; f[v * 4 + 1] = e; f[v * 4 + 2] = g; f[v * 4 + 3] = h; v++; }, vlak = () => { const o = v - 4; ix[q++] = o; ix[q++] = o + 1; ix[q++] = o + 2; ix[q++] = o; ix[q++] = o + 2; ix[q++] = o + 3; };
  for (let i = 0; i < F.length; i += 8) { const x0 = F[i], z0 = F[i + 1], y0 = F[i + 2], x1 = F[i + 3], z1 = F[i + 4], y1 = F[i + 5], h = F[i + 6], k = F[i + 7], L = Math.hypot(x1 - x0, z1 - z0); if (L < .05) continue; const a = -(z1 - z0) / L, c = (x1 - x0) / L, u = Math.round((x0 + z0) * 3) / 3 % 90 + 100, d = DIK[k];
    if (!d) { pt(x0, y0, z0, a, 0, c, u, 0, h, k); pt(x1, y1, z1, a, 0, c, u + L, 0, h, k); pt(x1, y1 + h, z1, a, 0, c, u + L, h, h, k); pt(x0, y0 + h, z0, a, 0, c, u, h, h, k); vlak(); continue; }
    for (const s of [1, -1]) { const X = a * d * s, Z = c * d * s; pt(x0 + X, y0 - .1, z0 + Z, a * s, 0, c * s, u, -.1, h, k); pt(x1 + X, y1 - .1, z1 + Z, a * s, 0, c * s, u + L, -.1, h, k); pt(x1 + X, y1 + h, z1 + Z, a * s, 0, c * s, u + L, h, h, k); pt(x0 + X, y0 + h, z0 + Z, a * s, 0, c * s, u, h, h, k); vlak(); }
    const X = a * d, Z = c * d, t = h - (k === 3 ? .1 : 0); pt(x0 + X, y0 + t, z0 + Z, 0, 1, 0, u, h * .8, h, k); pt(x1 + X, y1 + t, z1 + Z, 0, 1, 0, u + L, h * .8, h, k); pt(x1 - X, y1 + t, z1 - Z, 0, 1, 0, u + L, h * .85, h, k); pt(x0 - X, y0 + t, z0 - Z, 0, 1, 0, u, h * .85, h, k); vlak(); }
  return { p: p.slice(0, v * 3), n: n.slice(0, v * 3), f: f.slice(0, v * 4), ix: ix.slice(0, q) };
}
/** gevelvlakken (13 getallen) en dakdriehoeken (15 getallen) voor de aangebouwde details, zie detail.js */
function gevels(t) {
  const { ix, v } = t.pand, S = new Int16Array(v), B = new Int8Array(v), U = new Uint8Array(v), g = [], d = [];
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2];
    if (B[a * 24 + 11] === 0) { const w = [a, b, c].filter(k => S[k * 12 + 7] < 260); if (w.length !== 2) continue; let [p, q] = w; if (S[p * 12 + 6] > S[q * 12 + 6]) [p, q] = [q, p]; const du = (S[q * 12 + 6] - S[p * 12 + 6]) / 100; if (du < 1) continue; const x0 = S[p * 12] / 100 + t.ox, z0 = t.oz - S[p * 12 + 1] / 100, tx = (S[q * 12] / 100 + t.ox - x0) / du, tz = (t.oz - S[q * 12 + 1] / 100 - z0) / du, u = S[p * 12 + 6] / 100, l = Math.hypot(tx, tz); if (l < .7 || l > 1.3) continue; g.push(x0 - tx * u, S[p * 12 + 2] / 100 - (S[p * 12 + 7] / 100 - 1), z0 - tz * u, tx, tz, B[p * 24 + 8] / 127, -B[p * 24 + 9] / 127, S[p * 12 + 8] / 100, S[p * 12 + 9] / 100, U[p * 24 + 20], U[p * 24 + 21], U[p * 24 + 22], U[p * 24 + 23]); }
    else { for (const k of [a, b, c]) d.push(S[k * 12] / 100 + t.ox, S[k * 12 + 2] / 100, t.oz - S[k * 12 + 1] / 100); d.push(B[a * 24 + 8] / 127, B[a * 24 + 10] / 127, -B[a * 24 + 9] / 127, B[a * 24 + 11], U[a * 24 + 20], U[a * 24 + 23]); } }
  t.gevel = new Float32Array(g); t.dak = new Float32Array(d);
}
/** alle buffers van een uitgepakte tegel, om zonder kopie door te geven */
export const buffers = t => [t.grond?.v, t.grond?.ix.buffer, t.pand?.v, t.pand?.ix.buffer, t.muur?.buffer, t.hek?.buffer, t.struik?.buffer, t.gevel?.buffer, t.dak?.buffer, t.hekG?.p.buffer, t.hekG?.n.buffer, t.hekG?.f.buffer, t.hekG?.ix.buffer, t.klas.buffer, t.top?.buffer, t.hoogte.buffer, t.dek?.buffer].filter(Boolean);
/** blok verre panden: alle tegels in een keer, met het tegelnummer per punt */
export function verUit(buf) { const p = new Pak(buf), L = p.h.b.map(([ix, iy]) => [ix, iy, p.pand(ix + '_' + iy)]); let nv = 0, ni = 0; for (const l of L) { nv += l[2].nv; ni += l[2].ix.length; } const v = new Uint32Array(nv * 7), ix = new Uint32Array(ni); let o = 0, q = 0, a = 32767, b = -32768; for (const [x, y, g] of L) { const s = new Uint32Array(g.v), k = x + 128 | y + 128 << 8, h = new Int16Array(g.v); for (let i = 0; i < g.nv; i++) { const d = (o + i) * 7, e = i * 6; for (let j = 0; j < 6; j++) v[d + j] = s[e + j]; v[d + 6] = k; const z = h[i * 12 + 2]; if (z < a) a = z; if (z > b) b = z; } for (let i = 0; i < g.ix.length; i++) ix[q + i] = g.ix[i] + o; o += g.nv; q += g.ix.length; } return { v, ix, nv, y0: a / 100, y1: b / 100, tegels: p.h.b }; }

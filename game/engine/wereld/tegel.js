// Uitpakken van de spelbestanden (zie tools/tegels.py). Getallen staan per kolom als verschil met het vorige punt, in losse bytevlakken.
import { h11 } from './gevel.js'; import { HEKWEG, EIGENPAND, PERRONS, inGat } from '../kern/stad.js';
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
export const gLay = [2, 0, 1, 0, 1, 2, 0, 1, 1, 2, 7, 4, 4, 2, 3, 0, 5, 5, 8, 6, 2, 8, 0, 7, 8, 8, 0, 8, 9, 8, 11, 13], gSc = [1.8, 3, 1.6, 3, 1.6, 1.8, 3, 1.6, 1.6, 1.8, 2.6, 2, 2, 1.8, 2.4, 3, 2.2, 2, 2, 1.6, 1.8, 2, 3, 2.6, 2, 2, 3, 2.4, 1.5, 2, 1.2, 2.2];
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
/** Gevels met een trap of een schuine kant kregen de goothoogte van hun laagste eind, waardoor alles daarboven dicht bleef.
    Zo'n gevel wordt hier in panelen naast elkaar verdeeld, elk met zijn eigen breedte en hoogte. Vlag 32: de muur loopt boven H door (geen goot). */
export function trapgevels(g) {
  const { ix, v } = g, S = new Int16Array(v), B = new Int8Array(v), U = new Uint8Array(v), W4 = new Uint32Array(v), M = new Map(), hoog = new Set();
  const mag = a => { const q = a * 24, s = U[q + 20], fl = U[q + 21]; return B[q + 11] === 0 && fl % 4 > 0 && !(fl & 24) && s !== 9 && s !== 10 && s !== 12 && Math.abs(B[q + 10]) < 5; }, sl = a => W4[a * 6 + 2] % 65536 * 7 + W4[a * 6 + 4] * 31 + W4[a * 6 + 5];
  for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) { const a = ix[i + k]; if (S[a * 12 + 7] - 100 > S[a * 12 + 9] + 60 && mag(a)) { hoog.add(sl(a)); break; } }
  if (!hoog.size) return g;
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i], h = sl(a); if (!hoog.has(h) || !mag(a)) continue; const q = a * 24, nx = B[q + 8] / 127, ny = B[q + 9] / 127, l = Math.hypot(nx, ny), X = S[a * 12], Y = S[a * 12 + 1], d = (X * nx + Y * ny) / l, o = (Y * nx - X * ny) / l - S[a * 12 + 6]; let L = M.get(h), w; if (!L) M.set(h, L = []); w = L.find(e => Math.abs(e.d - d) < 40 && Math.abs(e.o - o) < 40); if (!w) L.push(w = { d, o, T: [] }); w.T.push(i); }
  const weg = new Set(), V = [], N = []; let nv = g.nv;
  for (const L of M.values()) for (const w of L) {
    const P = [...new Set(w.T.flatMap(i => [ix[i], ix[i + 1], ix[i + 2]]))], a0 = P[0] * 12, H0 = S[a0 + 9], us = [...new Set(P.map(a => S[a * 12 + 6]))].sort((a, b) => a - b); if (us.length < 2 || us.length > 40 || !P.some(a => S[a * 12 + 7] - 100 > H0 + 60)) continue;
    const snij = u => { let lo = 1e9, hi = -1e9; for (const i of w.T) for (let k = 0; k < 3; k++) { const a = ix[i + k] * 12, b = ix[i + (k + 1) % 3] * 12, ua = S[a + 6], ub = S[b + 6]; if (ua === ub || u < Math.min(ua, ub) || u > Math.max(ua, ub)) continue; const y = S[a + 7] + (S[b + 7] - S[a + 7]) * (u - ua) / (ub - ua); if (y < lo) lo = y; if (y > hi) hi = y; } return [lo, hi]; };
    const K = []; let A = 0, C = 0, goed = true; for (const i of w.T) { const a = ix[i] * 12, b = ix[i + 1] * 12, c = ix[i + 2] * 12; A += Math.abs((S[b + 6] - S[a + 6]) * (S[c + 7] - S[a + 7]) - (S[c + 6] - S[a + 6]) * (S[b + 7] - S[a + 7])) / 2; }
    for (let i = 0; i + 1 < us.length; i++) { const a = us[i], b = us[i + 1], d = b - a, [l1, h1] = snij(a + d * .25), [l2, h2] = snij(a + d * .75); if (h1 < l1 || h2 < l2) { goed = false; break; } const dl = (l2 - l1) / 2, dh = (h2 - h1) / 2, k = { a, b, la: l1 - dl, lb: l2 + dl, ha: h1 - dh, hb: h2 + dh }; k.H = Math.min(k.ha, k.hb) - 100; C += d * (k.ha + k.hb - k.la - k.lb) / 2; K.push(k); }
    if (!goed || Math.abs(A - C) > A * .02 + 400) continue; // gat of uitsparing: zo laten
    // panelen: even hoge stukken samen, smalle strookjes bij de buur die het best past
    let R = K.map(k => ({ a: k.a, b: k.b, H: k.H, K: [k] })); const br = r => r.b - r.a, voeg = (i, j) => { const p = R[i], q = R[j], dun = Math.min(br(p), br(q)) < 135; p.H = dun ? (br(p) > br(q) ? p.H : q.H) : Math.min(p.H, q.H); p.a = Math.min(p.a, q.a); p.b = Math.max(p.b, q.b); p.K = i < j ? p.K.concat(q.K) : q.K.concat(p.K); R.splice(j, 1); };
    for (let i = 0; i + 1 < R.length;) if (Math.abs(R[i].H - R[i + 1].H) < 60 && br(R[i]) > 20 && br(R[i + 1]) > 20) voeg(i, i + 1); else i++;
    for (;;) { if (R.length < 2) break; let m = 0; for (let i = 1; i < R.length; i++) if (br(R[i]) < br(R[m])) m = i; if (br(R[m]) >= 220) break; const l = m > 0 ? Math.abs(R[m - 1].H - R[m].H) : 1e9, r = m + 1 < R.length ? Math.abs(R[m + 1].H - R[m].H) : 1e9, n = l <= r ? m - 1 : m + 1; R[n].H = br(R[n]) >= br(R[m]) ? R[n].H : R[m].H; const H = R[n].H; voeg(Math.min(m, n), Math.max(m, n)); R[Math.min(m, n)].H = H; }
    const door = r => r.K.some(k => Math.max(k.ha, k.hb) - 100 > r.H + 35);
    if (R.length === 1 && R[0].H < H0 + 60) { if (door(R[0])) for (const a of P) U[a * 24 + 21] |= 32; continue; }
    let e = P[0], f = P[0]; for (const a of P) { if (S[a * 12 + 6] < S[e * 12 + 6]) e = a; if (S[a * 12 + 6] > S[f * 12 + 6]) f = a; } e *= 12; f *= 12; const du = S[f + 6] - S[e + 6], y0 = S[a0 + 2] - S[a0 + 7], pt = (u, y, r, fl) => { const t = (u - S[e + 6]) / du, o = V.length * 12; const c = new Uint8Array(24), z = new Int16Array(c.buffer); c.set(U.subarray(a0 * 2, a0 * 2 + 24)); z[0] = Math.round(S[e] + (S[f] - S[e]) * t); z[1] = Math.round(S[e + 1] + (S[f + 1] - S[e + 1]) * t); z[2] = Math.round(y + y0); z[6] = Math.round(u - r.a); z[7] = Math.round(y); z[8] = r.b - r.a; z[9] = Math.max(50, Math.round(r.H)); c[21] = fl; V.push(c); return nv++; };
    // de draairichting volgt de oude driehoeken
    let om = 0; for (const i of w.T) { const a = ix[i] * 12, b = ix[i + 1] * 12, c = ix[i + 2] * 12; om += (S[b + 6] - S[a + 6]) * (S[c + 7] - S[a + 7]) - (S[c + 6] - S[a + 6]) * (S[b + 7] - S[a + 7]); }
    for (const r of R) { const fl = U[a0 * 2 + 21] | (door(r) ? 32 : 0); for (const k of r.K) { const p = pt(k.a, k.la, r, fl), q = pt(k.b, k.lb, r, fl), s = pt(k.b, k.hb, r, fl), t = pt(k.a, k.ha, r, fl); if (om < 0) N.push(p, s, q, p, t, s); else N.push(p, q, s, p, s, t); } }
    for (const i of w.T) weg.add(i);
  }
  if (!N.length) return g; const u = new Uint8Array(nv * 24); u.set(U); V.forEach((c, i) => u.set(c, (g.nv + i) * 24)); const n = ix.length - weg.size * 3 + N.length, J = nv > 65535 ? new Uint32Array(n) : new Uint16Array(n); let o = 0; for (let i = 0; i < ix.length; i += 3) if (!weg.has(i)) { J[o++] = ix[i]; J[o++] = ix[i + 1]; J[o++] = ix[i + 2]; } J.set(N, o); return { v: u.buffer, nv, ix: J };
}
const eigen = (x, z) => inGat(EIGENPAND, x, z);
/** driehoeken van panden waar een nagebouwd gebouw voor in de plaats komt, vallen weg */
/** steekt een muurtje met zijn bovenkant op hoogte `top` boven een perronvloer uit, of staat het in de ruimte van de tram? */
const opPerron = (L, x, z, top) => { for (const [ax, az, bx, bz, y, w0, w1] of L) { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), u = ((x - ax) * dx + (z - az) * dz) / l; if (u < 0 || u > l) continue; const w = ((z - az) * dx - (x - ax) * dz) / l; if (w > .2 && w < w1 && top < y + 1.7 && top > y + (w < w0 - .2 ? -.6 : .3)) return true; } return false; };
const bijPerron = (ox, oz) => PERRONS.filter(q => Math.abs(q[0] - ox) < 145 && Math.abs(q[1] - oz) < 145);
/** de muurtjes zitten bij de grond in; st = getallen per punt */
function zonderPerronmuur(g, ox, oz, st) {
  const L = bijPerron(ox, oz); if (!L.length) return g; const S = new Int16Array(g.v), ix = g.ix, J = new ix.constructor(ix.length); let o = 0;
  for (let i = 0; i < ix.length; i += 3) { let x = 0, y = 0, h = -1e9; for (let k = 0; k < 3; k++) { const q = ix[i + k] * st; x += S[q] / 300; y += S[q + 1] / 300; h = Math.max(h, S[q + 2] / 100); } if (!opPerron(L, ox + x, oz - y, h)) { J[o++] = ix[i]; J[o++] = ix[i + 1]; J[o++] = ix[i + 2]; } }
  g.ix = J.slice(0, o); return g;
}
function zonderEigen(g, ox, oz) {
  if (!EIGENPAND.some(q => q[1] > ox - 126 && q[0] < ox + 126 && q[3] > oz - 126 && q[2] < oz + 126)) return g;
  const S = new Int16Array(g.v), ix = g.ix, J = new ix.constructor(ix.length); let o = 0;
  for (let i = 0; i < ix.length; i += 3) { let x = 0, y = 0; for (let k = 0; k < 3; k++) { x += S[ix[i + k] * 12] / 300; y += S[ix[i + k] * 12 + 1] / 300; } if (!eigen(ox + x, oz - y)) { J[o++] = ix[i]; J[o++] = ix[i + 1]; J[o++] = ix[i + 2]; } }
  g.ix = J.slice(0, o); return g;
}
/** Het ballastbed (klasse 19) is in de bron hier en daar hoger getekend dan het spoor ligt: laten zakken tot onder de bovenkant van de rails. */
function spoorbed(t) {
  if (!t.grond) return; const S = new Int16Array(t.grond.v), B = new Uint8Array(t.grond.v), H = t.hoogte, kl = (x, z) => x < 0 || z < 0 || x >= 250 || z >= 250 ? 0 : t.klas[(z * 2 | 0) * 500 + (x * 2 | 0)];
  const hg = (x, z) => { const a = Math.min(125.99, x / 2 + .5), b = Math.min(125.99, z / 2 + .5), k = (b | 0) * 127 + (a | 0), u = a % 1, v = b % 1; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + 127] * (1 - u) + H[k + 128] * u) * v; };
  for (let i = 0; i < S.length; i += 8) { if (B[i * 2 + 15] !== 19) continue; const x = S[i] / 100 + 125, z = 125 - S[i + 1] / 100; let h = 1e9; // de hoekpunten liggen op de perronrand: kijk iets verder het bed in
    for (let a = 0; a < 25 && !(a % 8 === 1 && a > 1 && h < 1e8); a++) { const r = a ? a < 9 ? 1.6 : a < 17 ? 3.5 : 6 : 0, X = x + Math.cos(a * .7854) * r, Z = z + Math.sin(a * .7854) * r; if (t.dek) { const d = t.dek[Math.min(251, Math.max(0, Math.round(Z + .5))) * 252 + Math.min(251, Math.max(0, Math.round(X + .5)))]; if (d > -32000 && Math.abs(d - S[i + 2]) < 60) { h = Math.min(h, d); continue; } } if (kl(X, Z) === 19) h = Math.min(h, hg(X, Z)); } if (h < 1e8 && S[i + 2] > h - 9 && S[i + 2] < h + 600) S[i + 2] = h - 9; }
}
function zonderMuur(f, ox, oz) { const uit = [], L = bijPerron(ox, oz); for (let i = 0; i < f.length; i += 6) { const x = (f[i] + f[i + 2]) / 2, z = (f[i + 1] + f[i + 3]) / 2; if (!eigen(x, z) && !inGat(HEKWEG, x, z) && !(L.length && opPerron(L, x, z, f[i + 5]))) for (let k = 0; k < 6; k++) uit.push(f[i + k]); } return new Float32Array(uit); }
/** Voortuinen: voor elke woning aan de straat een haag op de erfgrens met een opening bij de voordeur, soms een haag tussen de buren, en struiken onder het raam.
    Zelfde stramien en voordeur als in world.js en gevel.js. Vult t.hek (soort 3) en t.struik aan voordat die getekend worden. */
function voortuinen(t) {
  const G = t.gevel, X0 = t.ix * 250, Z0 = -(t.iy + 1) * 250, H = [], S = [], F = t.hek || new Float32Array(0), gehad = new Set();
  const kl = (x, z) => { const c = Math.floor((x - X0) * 2), r = Math.floor((z - Z0) * 2); return c < 0 || r < 0 || c > 499 || r > 499 ? -1 : t.klas[r * 500 + c]; };
  const hg = (x, z) => { const c = Math.min(125.99, Math.max(0, (x - X0) / 2 + .5)), r = Math.min(125.99, Math.max(0, (z - Z0) / 2 + .5)), i = c | 0, j = r | 0, u = c - i, v = r - j, k = j * 127 + i, h = t.hoogte; return ((h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + 127] * (1 - u) + h[k + 128] * u) * v) / 100; };
  const bezet = (x, z) => { for (let i = 0; i < F.length; i += 8) { const ax = F[i], az = F[i + 1], dx = F[i + 3] - ax, dz = F[i + 4] - az, q = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-6))); if (Math.hypot(ax + dx * q - x, az + dz * q - z) < 1.3) return true; } return false; };
  for (let g = 0; g < G.length; g += 13) {
    const x0 = G[g], z0 = G[g + 2], tx = G[g + 3], tz = G[g + 4], nx = G[g + 5], nz = G[g + 6], W = G[g + 7], s = G[g + 9], fl = G[g + 10], sd = G[g + 11], bk = G[g + 12]; const kant = fl % 4; if (s > 3 || kant < 1 || fl & 8 || W < 3.4 || W > 60) continue; const id = Math.round(x0 * 4) + ',' + Math.round(z0 * 4) + ',' + Math.round(W * 4); if (gehad.has(id)) continue; gehad.add(id);
    const nH = W > 8.2 ? Math.max(1, Math.floor(W / 5.4 + .35)) : 1, hw = W / nH, hs = h11(sd * 2.31 + .7), P = (u, d) => [x0 + tx * u + nx * d, z0 + tz * u + nz * d], diep = u => { for (let d = .6; d < (kant > 1 ? 14 : 9.5); d += .5) { const [x, z] = P(u, d), c = kl(x, z); if (c !== 13 && !(c === 18 && d < 1.7)) return kant < 2 || c > 0 && c < 8 ? d : 99; } return 99; }; // 18 = gebouw: het raster loopt soms net over de muur
    const lijn = (a, b, h) => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .6) return; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; for (const p of [a, m, b]) if (kl(p[0], p[1]) !== 13 || bezet(p[0], p[1])) return; H.push(a[0], a[1], hg(...a), b[0], b[1], hg(...b), h, 3); };
    for (let hi = 0; hi < nH; hi++) {
      const b0 = hi * hw, doorL = (hi + (hs >= .5 ? 1 : 0)) % 2 === 0, dx = b0 + (doorL ? .48 : hw - 1.5), q = sd * 3.7 + hi * 13.1 + bk, r = h11(q), e = Math.min(diep(b0 + hw * .22), diep(b0 + hw * .5), diep(b0 + hw * .78)); if (e < 1.7 || e > (kant > 1 ? 13 : 9)) continue;
      const rand = e - .7, pad = [dx - .3, dx + 1.32], h = .55 + .55 * h11(q + 5); // haag langs de stoep, vrij pad naar de voordeur
      if (r < .8) { if (pad[0] - b0 > .7) lijn(P(b0 + .1, rand), P(pad[0], rand), h); if (b0 + hw - pad[1] > .7) lijn(P(pad[1], rand), P(b0 + hw - .1, rand), h); }
      if (hi < nH - 1 && e > 2.6 && h11(q + 9) < .45) lijn(P(b0 + hw, 1.2), P(b0 + hw, rand - .3), h * .95);
      const ra = doorL ? pad[1] + .2 : b0 + .4, rb = doorL ? b0 + hw - .4 : pad[0] - .2, n = r < .9 ? 1 + (h11(q + 2) * 3.4 | 0) : 0;
      for (let k = 0; k < n; k++) { const [x, z] = P(ra + (rb - ra) * (k + .2 + .6 * h11(q + k * 3.3)) / n, .75 + (rand - 1.3) * Math.max(0, h11(q + 21 + k)) * .8); if (kl(x, z) === 13 && !bezet(x, z)) S.push(x, hg(x, z), z, .05 + .55 * h11(q + 31 + k), h11(q + 41 + k)); }
    }
  }
  const bij = (a, L) => { if (!L.length) return a; const o = new Float32Array((a ? a.length : 0) + L.length); if (a) o.set(a); o.set(L, a ? a.length : 0); return o; }; t.hek = bij(t.hek, H); t.struik = bij(t.struik, S);
}
/** een tegelbestand helemaal uitpakken: tekenklare buffers, muren, hekken, struiken en rasters. ox/oy = midden van de tegel */
export function tegelUit(buf) {
  const p = new Pak(buf), { ix, iy } = p.h, ox = (ix + .5) * 250, oy = (iy + .5) * 250, t = { ix, iy, ox, oz: -oy, perron: bijPerron(ox, -oy) }, hoogte = (g, st) => { const s = new Int16Array(g.v), n = s.length, q = st / 2; let a = 32767, b = -32768, m = 0; for (let i = 0; i < n; i += q) { const z = s[i + 2]; if (z < a) a = z; if (z > b) b = z; const x = Math.abs(s[i]), y = Math.abs(s[i + 1]); if (x > m) m = x; if (y > m) m = y; } g.y0 = a / 100; g.y1 = b / 100; g.r = m / 100; return g; };
  if (p.heeft('grond')) t.grond = hoogte(zonderPerronmuur(p.grond('grond'), ox, -oy, 8), 16); if (p.heeft('pand')) t.pand = hoogte(zonderEigen(trapgevels(p.pand('pand')), ox, -oy), 24);
  if (p.heeft('muur')) { const [o, , n] = p.deel('muur'), a = new Int16Array(n * 6), f = t.muur = new Float32Array(n * 6); vlak16(p.b, o, n, 6, a); for (let i = 0; i < n; i++) { const k = i * 6; f[k] = ox + a[k] / 100; f[k + 1] = -oy - a[k + 1] / 100; f[k + 2] = ox + a[k + 2] / 100; f[k + 3] = -oy - a[k + 3] / 100; f[k + 4] = a[k + 4] / 100; f[k + 5] = a[k + 5] / 100; } t.muur = zonderMuur(f, ox, -oy); }
  if (p.heeft('hek')) { const [o, , n] = p.deel('hek'), a = new Int16Array(n * 8), f = t.hek = new Float32Array(n * 8); vlak16(p.b, o, n, 8, a); for (let i = 0; i < n; i++) { const k = i * 8; f[k] = ox + a[k] / 100; f[k + 1] = -oy - a[k + 1] / 100; f[k + 2] = a[k + 2] / 100; f[k + 3] = ox + a[k + 3] / 100; f[k + 4] = -oy - a[k + 4] / 100; f[k + 5] = a[k + 5] / 100; f[k + 6] = a[k + 6] / 100; f[k + 7] = a[k + 7]; } }
  if (p.heeft('struik')) { const [o, , n] = p.deel('struik'), a = new Int16Array(n * 3), b = new Uint8Array(n * 2), f = t.struik = new Float32Array(n * 5); vlak8(p.b, vlak16(p.b, o, n, 3, a), n, 2, b); for (let i = 0; i < n; i++) f.set([ox + a[i * 3] / 50, a[i * 3 + 2] / 100, -oy - a[i * 3 + 1] / 50, b[i * 2] / 80, b[i * 2 + 1] / 255], i * 5); }
  if (t.pand) { zijgevel(t); gevels(t); } t.klas = p.ruw('klas'); if (t.hek) t.hek = achtertuin(t); if (p.heeft('top')) t.top = p.ruw('top'); t.hoogte = p.getallen('hoogte', 127 * 127); if (p.heeft('dek')) t.dek = p.getallen('dek', 252 * 252); spoorbed(t); if (t.gevel) voortuinen(t); if (t.hek) t.hekG = hekGeo(t.hek); return t;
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
/** Tuinschuttingen horen aan de achterkant. Ligt de straat aan de kant van de schutting dichterbij dan aan de andere kant van het huis, dan is dat de voortuin en vervalt hij. */
function achtertuin(t) {
  const F = t.hek, X0 = t.ix * 250, Z0 = -(t.iy + 1) * 250, uit = []; const kl = (x, z) => { const c = Math.floor((x - X0) * 2), r = Math.floor((z - Z0) * 2); return c < 0 || r < 0 || c > 499 || r > 499 ? -1 : t.klas[r * 500 + c]; };
  // meters tot de rijbaan of de parkeerplaats; huizen onderweg (meer dan n) nemen het zicht weg
  const straat = (x, z, dx, dz, n) => { let best = 34; for (const s of [0, -.35, .35]) { let muur = 0, m = 0; for (let d = 1; d < best; d += .5) { const k = kl(x + (dx - dz * s) * d, z + (dz + dx * s) * d); if (k === 18) { if (++muur === 6 && ++m > n) break; } else { muur = 0; if (k === 1 || k === 2 || k === 14) best = d; } } } return best; };
  for (let i = 0; i < F.length; i += 8) { if (F[i + 7] === 1 && t.perron.length && opPerron(t.perron, (F[i] + F[i + 3]) / 2, (F[i + 1] + F[i + 4]) / 2, Math.max(F[i + 2], F[i + 5]) + F[i + 6])) continue; if (inGat(HEKWEG, F[i], F[i + 1]) && inGat(HEKWEG, F[i + 3], F[i + 4])) continue; if (F[i + 7] === 4) { const L = Math.hypot(F[i + 3] - F[i], F[i + 4] - F[i + 1]) || 1, dx = (F[i + 3] - F[i]) / L, dz = (F[i + 4] - F[i + 1]) / L, v = straat(F[i], F[i + 1], dx, dz, 0); if (v < 22 && v + 2 < straat(F[i], F[i + 1], -dx, -dz, 1)) continue; } for (let j = 0; j < 8; j++) uit.push(F[i + j]); }
  return new Float32Array(uit);
}
/** De zijgevel naast Global Phone (Raadstede) heeft in de bron een open vak van 10 bij 5 meter boven de plint: dichtmaken met de hoekpunten die er al staan. */
function zijgevel(t) {
  if (t.ix || t.iy) return; const { ix, v, nv } = t.pand, S = new Int16Array(v), B = new Int8Array(v), H = [[64.8, 3.4, -25.2], [66.2, 3.4, -35.3], [66.2, 8.7, -35.3], [64.8, 8.5, -25.2]].map(([x, y, z]) => { for (let k = 0; k < nv; k++) if (B[k * 24 + 11] === 0 && B[k * 24 + 8] > 120 && Math.abs(S[k * 12] / 100 + t.ox - x) < .1 && Math.abs(S[k * 12 + 2] / 100 - y) < .1 && Math.abs(t.oz - S[k * 12 + 1] / 100 - z) < .15) return k; return -1; });
  if (H.includes(-1)) return; const J = new ix.constructor(ix.length + 6), [a, b, c, d] = H; J.set(ix); J.set([b, a, d, b, d, c], ix.length); t.pand.ix = J;
}
/** gevelvlakken (13 getallen) en dakdriehoeken (15 getallen) voor de aangebouwde details, zie detail.js */
function gevels(t) {
  const { ix, v } = t.pand, S = new Int16Array(v), B = new Int8Array(v), U = new Uint8Array(v), g = [], d = [];
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2];
    if (B[a * 24 + 11] === 0) { let p, q; /* hoge bovenbouw met ramen (vlag 64) begint boven de plint: neem daar de onderste rand van het muurvlak, ook als die schuin loopt */ if (U[a * 24 + 21] & 64) { const T = [a, b, c], v = k => S[k * 12 + 7], uu = k => S[k * 12 + 6]; const o = T.find(k => T.every(m => m === k || Math.abs(uu(m) - uu(k)) > 50)); if (o === undefined) continue; const [m, n] = T.filter(k => k !== o).sort((i, j) => v(i) - v(j)); if (n === undefined || v(o) > (v(m) + v(n)) / 2) continue; p = o; q = m; } else { const w = [a, b, c].filter(k => S[k * 12 + 7] < 260); if (w.length !== 2) continue; [p, q] = w; } if (S[p * 12 + 6] > S[q * 12 + 6]) [p, q] = [q, p]; const du = (S[q * 12 + 6] - S[p * 12 + 6]) / 100; if (du < 1) continue; const x0 = S[p * 12] / 100 + t.ox, z0 = t.oz - S[p * 12 + 1] / 100, tx = (S[q * 12] / 100 + t.ox - x0) / du, tz = (t.oz - S[q * 12 + 1] / 100 - z0) / du, u = S[p * 12 + 6] / 100, l = Math.hypot(tx, tz); if (l < .7 || l > 1.3) continue; g.push(x0 - tx * u, S[p * 12 + 2] / 100 - (S[p * 12 + 7] / 100 - 1), z0 - tz * u, tx, tz, B[p * 24 + 8] / 127, -B[p * 24 + 9] / 127, S[p * 12 + 8] / 100, S[p * 12 + 9] / 100, U[p * 24 + 20], U[p * 24 + 21], U[p * 24 + 22], U[p * 24 + 23]); }
    else { for (const k of [a, b, c]) d.push(S[k * 12] / 100 + t.ox, S[k * 12 + 2] / 100, t.oz - S[k * 12 + 1] / 100); d.push(B[a * 24 + 8] / 127, B[a * 24 + 10] / 127, -B[a * 24 + 9] / 127, B[a * 24 + 11] > 1 && U[a * 24 + 21] > 27 ? S[a * 12 + 3] & 65535 : -1, U[a * 24 + 20], U[a * 24 + 23]); } }
  t.gevel = new Float32Array(g); t.dak = new Float32Array(d);
}
/** alle buffers van een uitgepakte tegel, om zonder kopie door te geven */
export const buffers = t => [t.grond?.v, t.grond?.ix.buffer, t.pand?.v, t.pand?.ix.buffer, t.muur?.buffer, t.hek?.buffer, t.struik?.buffer, t.gevel?.buffer, t.dak?.buffer, t.hekG?.p.buffer, t.hekG?.n.buffer, t.hekG?.f.buffer, t.hekG?.ix.buffer, t.klas.buffer, t.top?.buffer, t.hoogte.buffer, t.dek?.buffer].filter(Boolean);
/** blok verre panden: alle tegels in een keer, met het tegelnummer per punt */
export function verUit(buf) { const p = new Pak(buf), L = p.h.b.map(([ix, iy]) => [ix, iy, zonderEigen(trapgevels(p.pand(ix + '_' + iy)), (ix + .5) * 250, -(iy + .5) * 250)]); let nv = 0, ni = 0; for (const l of L) { nv += l[2].nv; ni += l[2].ix.length; } const v = new Uint32Array(nv * 7), ix = new Uint32Array(ni); let o = 0, q = 0, a = 32767, b = -32768; for (const [x, y, g] of L) { const s = new Uint32Array(g.v), k = x + 128 | y + 128 << 8, h = new Int16Array(g.v); for (let i = 0; i < g.nv; i++) { const d = (o + i) * 7, e = i * 6; for (let j = 0; j < 6; j++) v[d + j] = s[e + j]; v[d + 6] = k; const z = h[i * 12 + 2]; if (z < a) a = z; if (z > b) b = z; } for (let i = 0; i < g.ix.length; i++) ix[q + i] = g.ix[i] + o; o += g.nv; q += g.ix.length; } return { v, ix, nv, y0: a / 100, y1: b / 100, tegels: p.h.b }; }

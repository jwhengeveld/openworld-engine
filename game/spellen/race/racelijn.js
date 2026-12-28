// Denkwerk van de raceauto's: een vloeiende rijlijn over de echte weg, vooruit remmen, inhalen en in de slipstroom hangen.
import { ground, cls, clamp, lerp, angDiff, CLS } from '../../engine/kern/core.js';
const STAP = 2, RIJ = new Set([CLS.asphalt, CLS.brick, CLS.parking, CLS.paved, CLS.track]), G9 = 9.81;
/** rijlijn uit de hartlijn P [[x, z]…]: elke 2 m een punt met ruimte links en rechts, daarna strakgetrokken binnen die ruimte.
    Geeft x, z, richting h en de snelheid v waarmee je dat punt nog op tijd haalt; rond = het eind sluit aan op het begin */
export function maakLijn(P, rond) {
  const S = [0]; for (let i = 1; i < P.length; i++) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const len = S[S.length - 1], n = Math.max(8, Math.round(len / STAP)), X = new Float64Array(n), Z = new Float64Array(n), HX = new Float64Array(n), HZ = new Float64Array(n), L = new Float32Array(n), R = new Float32Array(n), o = new Float64Array(n), h = new Float64Array(n), v = new Float32Array(n), wr = i => rond ? (i + n) % n : clamp(i, 0, n - 1);
  for (let i = 0, j = 1; i < n; i++) { const s = i * len / (rond ? n : n - 1); while (j < P.length - 1 && S[j] < s) j++; const t = clamp((s - S[j - 1]) / (S[j] - S[j - 1] || 1), 0, 1); X[i] = lerp(P[j - 1][0], P[j][0], t); Z[i] = lerp(P[j - 1][1], P[j][1], t); }
  // haakse knikken in de hartlijn eerst wat ronder, anders kloppen de zijkanten daar niet
  for (let k = 0; k < 6; k++) { const a = X.slice(), b = Z.slice(); for (let i = 0; i < n; i++) { X[i] = (a[wr(i - 1)] + a[i] * 2 + a[wr(i + 1)]) / 4; Z[i] = (b[wr(i - 1)] + b[i] * 2 + b[wr(i + 1)]) / 4; } }
  const richt = i => { const a = wr(i - 2), b = wr(i + 2), l = Math.hypot(X[b] - X[a], Z[b] - Z[a]) || 1; HX[i] = (X[b] - X[a]) / l; HZ[i] = (Z[b] - Z[a]) / l; };
  // ligt de hartlijn op een middenberm (gescheiden rijbanen), schuif dan door naar de rechterbaan
  { const S2 = new Float64Array(n), rij = (i, d) => RIJ.has(cls(X[i] - HZ[i] * d, Z[i] + HX[i] * d)); for (let i = 0; i < n; i++) { richt(i); if (!rij(i, 0)) for (let d = 1; d <= 4; d += .5) if (rij(i, d) && rij(i, d + 1.5)) { S2[i] = d + 1.25; break; } } for (let k = 0; k < 12; k++) { const a = S2.slice(); for (let i = 0; i < n; i++) S2[i] = (a[wr(i - 1)] + a[i] * 2 + a[wr(i + 1)]) / 4; } for (let i = 0; i < n; i++) { X[i] -= HZ[i] * S2[i]; Z[i] += HX[i] * S2[i]; } }
  for (let i = 0; i < n; i++) { richt(i); const ruim = k => { let d = 0; while (d < 5.5 && RIJ.has(cls(X[i] - HZ[i] * (d + .5) * k, Z[i] + HX[i] * (d + .5) * k))) d += .5; return Math.max(0, d - 1.25); }; R[i] = ruim(1); L[i] = ruim(-1); }
  const px = i => X[i] - HZ[i] * o[i], pz = i => Z[i] + HX[i] * o[i];
  for (const [d, keer] of [[12, 60], [5, 80], [2, 60]]) for (let k = 0; k < keer; k++) for (let i = 0; i < n; i++) { const a = wr(i - d), b = wr(i + d), mx = (px(a) + px(b)) / 2 - X[i], mz = (pz(a) + pz(b)) / 2 - Z[i]; o[i] = clamp(lerp(o[i], -mx * HZ[i] + mz * HX[i], .5), -L[i], R[i]); }
  const x = new Float64Array(n), z = new Float64Array(n); for (let i = 0; i < n; i++) { x[i] = px(i); z[i] = pz(i); }
  const D = i => Math.hypot(x[wr(i + 1)] - x[i], z[wr(i + 1)] - z[i]) || STAP; for (let i = 0; i < n; i++) { const a = wr(i - 1), b = wr(i + 1); h[i] = Math.atan2(-(z[b] - z[a]), x[b] - x[a]); }
  for (let i = 0; i < n; i++) { let k = 0; for (const d of [2, 4]) { const a = wr(i - d), b = wr(i + d); k += Math.abs(angDiff(h[a], h[b])) / (d * 2 * STAP) / 2; } v[i] = clamp(Math.sqrt(1.02 * G9 / Math.max(k, .0025)), 6.5, 47); }
  for (let r = rond ? 2 : 1; r--;) for (let i = n - 1; i >= 0; i--) if (rond || i < n - 1) v[i] = Math.min(v[i], Math.sqrt(v[wr(i + 1)] ** 2 + 2 * 8.4 * D(i)));
  return { n, x, z, h, v, L, R, o, HX, HZ, X, Z, len, rond, stap: len / n };
}
/** waar op de lijn is (x, z)? zoekt vooruit vanaf punt i; geeft het punt */
export function volgPunt(l, x, z, i, ver = 30) { let b = i, bd = 1e9; for (let k = -6; k <= ver; k++) { const j = l.rond ? (i + k + l.n) % l.n : clamp(i + k, 0, l.n - 1), d = (l.x[j] - x) ** 2 + (l.z[j] - z) ** 2; if (d < bd) { bd = d; b = j; } } return b; }
/** hoe ver opzij van de hartlijn ligt (x, z) bij punt i */
const opzij = (l, i, x, z) => -(x - l.X[i]) * l.HZ[i] + (z - l.Z[i]) * l.HX[i];
/** één stap denken voor racer c. ander(f): roept f(o) aan voor iedereen in de buurt; voor: meters dat de speler voorligt */
export function denk(c, l, dt, ander, voor) {
  const was = c.li; c.li = volgPunt(l, c.x, c.z, c.li); if (l.rond && was > l.n * .8 && c.li < l.n * .2) c.lap++; else if (l.rond && was < l.n * .2 && c.li > l.n * .8) c.lap--;
  const i = c.li, co = Math.cos(c.h), si = -Math.sin(c.h), v = c.v; let volg = 99, zuig = false, eng = null, ed = 1e9;
  ander(o => { const dx = o.x - c.x, dz = o.z - c.z, f = dx * co + dz * si, w = -dx * si + dz * co; if (Math.abs(w) > 6 || f < -3) return; const ov = (o.vx || 0) * co + (o.vz || 0) * si; if (f > 3 && f < 15 && Math.abs(w) < 1.4 && ov > 14) zuig = true; if (f > 0 && f < 8 + v * .75 && Math.abs(w) < 2.3 && ov < v + 1 && f < ed) { ed = f; eng = { o, f, ov, w }; } });
  // inhalen: kies de kant met de meeste ruimte en blijf daar anderhalve seconde bij
  c.keusT = (c.keusT || 0) - dt; if (eng) { const j = (i + Math.round(eng.f / l.stap)) % l.n, z = opzij(l, Math.min(j, l.n - 1), eng.o.x, eng.o.z), rechts = l.R[j] - z, links = l.L[j] + z; if (c.keusT <= 0) { if (Math.max(rechts, links) < 1.7) c.kant = 0; else c.kant = rechts > links ? 1 : -1; c.keusT = 1.5; } if (c.kant) c.wijk = z + c.kant * 2.5; else if (eng.f < 6 + v * .45) volg = Math.max(0, eng.ov * .97 + (eng.f - 6) * .5); } else if (c.keusT <= 0) c.wijk = null;
  const kijk = Math.max(2, Math.round((5 + v * .42) / l.stap)), j = l.rond ? (i + kijk) % l.n : Math.min(l.n - 1, i + kijk), eigen = l.o[j] + (c.laneOff || 0) * clamp((v - 8) / 14, 0, 1) * .5, wil = clamp(c.wijk ?? eigen, -l.L[j], l.R[j]); c.naast = lerp(c.naast ?? opzij(l, i, c.x, c.z), wil, 1 - Math.exp(-dt * 2.2));
  const tx = l.X[j] - l.HZ[j] * c.naast, tz = l.Z[j] + l.HX[j] * c.naast, dh = angDiff(c.h, Math.atan2(-(tz - c.z), tx - c.x)), draai = Math.min(3, 12.5 / Math.max(3.5, v)); const w = clamp(dh * 3.4, -draai, draai); c.h += w * dt; c.steer = lerp(c.steer || 0, clamp(w * 3 / Math.max(4, v), -.5, .5), Math.min(1, dt * 9));
  // tempo: eigen karakter, een elastiek op meters en extra vaart in de slipstroom. Ligt de speler ver achter, dan wacht de langzaamste het meest: zo is er altijd iemand om in te halen
  const elastiek = clamp(voor / (voor < 0 ? 800 : 260), -.30 + (c.pace - .94) * 2, .10), k = c.pace * (1 + elastiek), vt = Math.min(l.v[i] * k, volg, 47 * k) * clamp(1.25 - Math.abs(dh) * .9, .35, 1), trek = 7.2 * k * (1 - (v / (50 * k)) ** 2) + (zuig ? 2.2 : 0); c.v += clamp(vt - v, -11 * dt, Math.max(0, trek) * dt); c.brake = vt < v - 1.5;
  // vast? na twee tellen terug op de lijn
  c.stil = c.v < 2.5 || Math.hypot(c.x - (c.ox ?? c.x), c.z - (c.oz ?? c.z)) < c.v * dt * .3 ? (c.stil || 0) + dt : 0; c.ox = c.x; c.oz = c.z; if (c.stil > 2 && !zuig) { const q = l.rond ? (i + 3) % l.n : Math.min(l.n - 1, i + 3); c.x = l.x[q]; c.z = l.z[q]; c.h = l.h[q]; c.y = ground(c.x, c.z, c.y + 3).h; c.v = 8; c.stil = 0; }
}

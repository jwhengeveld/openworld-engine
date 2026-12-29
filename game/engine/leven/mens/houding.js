// Houdingen: armen en benen buigen, zitten, fietsen, zwemmen en iets vasthouden.
// Voeten op de grond, veren in het bekken en meedraaien van de romp: geïnspireerd door PabloMesquida/three-procedural-locomotion (MIT).
import { clamp, G } from '../../kern/core.js';
import { CQ, CY } from './figuren.js';
import { PA, AF, VOOR, PI } from '../mensen.js';

export const NB = 28;
// ---- rekenen
/** haalt de i-de vector van drie getallen uit een platte lijst */
export const v = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], 
  /** trekt vector b van vector a af */
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], 
  /** telt twee vectoren op */
  add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], 
  /** vermenigvuldigt vector a met getal s */
  mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], 
  /** inproduct van twee vectoren */
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], 
  /** uitproduct van twee vectoren */
  crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], 
  /** maakt vector a lengte één */
  nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** vermenigvuldigt twee quaternionen a en b tot één draaiing */
export const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], 
  /** quaternion voor een draaiing over hoek w om as x, y, z */
  qa = (x, y, z, w) => { const s = Math.sin(w / 2); return [x * s, y * s, z * s, Math.cos(w / 2)]; }, 
  /** draait punt p met quaternion q */
  qr = (q, p) => { const [x, y, z, w] = q, a = 2 * (y * p[2] - z * p[1]), b = 2 * (z * p[0] - x * p[2]), c = 2 * (x * p[1] - y * p[0]); return [p[0] + w * a + y * c - z * b, p[1] + w * b + z * a - x * c, p[2] + w * c + x * b - y * a]; };
const m3 = (a, b, c) => { const t = a[0] + b[1] + c[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(b[2] - c[1]) / s, (c[0] - a[2]) / s, (a[1] - b[0]) / s, s / 4]; } else if (a[0] > b[1] && a[0] > c[2]) { const s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; q = [s / 4, (b[0] + a[1]) / s, (c[0] + a[2]) / s, (b[2] - c[1]) / s]; } else if (b[1] > c[2]) { const s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; q = [(b[0] + a[1]) / s, s / 4, (c[1] + b[2]) / s, (c[0] - a[2]) / s]; } else { const s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; q = [(c[0] + a[2]) / s, (c[1] + b[2]) / s, s / 4, (a[1] - b[0]) / s]; } return q; }; // kolommen a, b, c
const basis = (A, B) => qm(m3(...B), (q => [-q[0], -q[1], -q[2], q[3]])(m3(...A))), as = (d, n0) => { const n = nrm(sub(n0, mul(d, dot(n0, d)))); return [d, n, crs(d, n)]; };
// ---- houding van één persoon in deze werkruimte
export const Q = new Float32Array(NB * 4), Q2 = new Float32Array(NB * 4), S = new Float32Array(NB * 4), PO = new Float32Array(NB * 3), RT = [0, 0, 0], RT2 = [0, 0, 0];
/** leest uit bewegingsclip c op tijdstip t de botdraaiingen en de heuppositie */
export function monster(c, t, Q, R) { const [o, n, dur, , lus] = c; let f = (lus ? (t % dur + dur) % dur : Math.min(t, dur)) / dur * (n - 1); const i = Math.min(n - 2, f | 0), a = f - i, A = (o + i) * NB * 4, B = A + NB * 4; for (let k = 0; k < NB * 4; k++) Q[k] = CQ[A + k] * (1 - a) + CQ[B + k] * a; const y = (o + i) * 3; for (let k = 0; k < 3; k++) R[k] = CY[y + k] * (1 - a) + CY[y + 3 + k] * a; }
/** mengt houding B met gewicht w in houding A, voor de botten van-tot */
export function meng(A, B, w, van = 0, tot = NB) { for (let b = van; b < tot; b++) { const k = b * 4, s = A[k] * B[k] + A[k + 1] * B[k + 1] + A[k + 2] * B[k + 2] + A[k + 3] * B[k + 3] < 0 ? -w : w; for (let j = 0; j < 4; j++) A[k + j] = A[k + j] * (1 - w) + B[k + j] * s; } }
/** geeft de draaiing van bot b als quaternion */
export const gS = b => [S[b * 4], S[b * 4 + 1], S[b * 4 + 2], S[b * 4 + 3]], 
  /** stelt de draaiing van bot b in op quaternion q */
  zS = (b, q) => { S[b * 4] = q[0]; S[b * 4 + 1] = q[1]; S[b * 4 + 2] = q[2]; S[b * 4 + 3] = q[3]; };
/** berekent per bot de draaiing ten opzichte van de rusthouding van figuur a */
export function huid(a) { for (let b = 0; b < NB; b++) { const k = b * 4; let x = Q[k], y = Q[k + 1], z = Q[k + 2], w = Q[k + 3]; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); x *= l; y *= l; z *= l; w *= l; const X = a.BB[k], Y = a.BB[k + 1], Z = a.BB[k + 2], W = a.BB[k + 3]; S[k] = w * X + x * W + y * Z - z * Y; S[k + 1] = w * Y - x * Z + y * W + z * X; S[k + 2] = w * Z + x * Y - y * X + z * W; S[k + 3] = w * W - x * X - y * Y - z * Z; } }
/** rekent vanaf bot van de plek van elk bot uit via zijn ouderbot */
export function keten(a, van = 1) { const H = a.HB; for (let b = van; b < NB; b++) { const p = PA[b], k = p * 4, x = S[k], y = S[k + 1], z = S[k + 2], w = S[k + 3], dx = H[b * 3] - H[p * 3], dy = H[b * 3 + 1] - H[p * 3 + 1], dz = H[b * 3 + 2] - H[p * 3 + 2], A = 2 * (y * dz - z * dy), B = 2 * (z * dx - x * dz), C = 2 * (x * dy - y * dx); PO[b * 3] = PO[p * 3] + dx + w * A + y * C - z * B; PO[b * 3 + 1] = PO[p * 3 + 1] + dy + w * B + z * A - x * C; PO[b * 3 + 2] = PO[p * 3 + 2] + dz + w * C + x * B - y * A; } }
/** twee botten naar een doel buigen; pool = kant waar knie of elleboog heen wijst */
export function buig(a, b1, doel, pool, rustPool) { const b2 = b1 + 1, b3 = b1 + 2, H = a.HB, p = v(PO, b1), l1 = Math.hypot(...sub(v(H, b2), v(H, b1))), l2 = Math.hypot(...sub(v(H, b3), v(H, b2))); let d = sub(doel, p), L = Math.hypot(...d); const mx = (l1 + l2) * .9985; if (L > mx) { d = mul(d, mx / L); L = mx; } const e = nrm(d), n = nrm(sub(pool, mul(e, dot(pool, e)))), c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), s = Math.sqrt(1 - c * c), k = add(p, add(mul(e, l1 * c), mul(n, l1 * s))), d1 = nrm(sub(k, p)), d2 = nrm(sub(add(p, d), k)), r1 = nrm(sub(v(H, b2), v(H, b1))), r2 = nrm(sub(v(H, b3), v(H, b2)));
  zS(b1, basis(as(r1, rustPool), as(d1, n))); zS(b2, basis(as(r2, rustPool), as(d2, n))); for (let i = 0; i < 3; i++) { PO[b2 * 3 + i] = k[i]; PO[b3 * 3 + i] = p[i] + d[i]; } }
/** hand richten: f = vingers, d = duim (wereldrichtingen), greep = hoe ver de vingers dicht zijn */
export function grijp(a, k, f, d, greep) { const w = k ? 16 : 9, B = a.hand[k], D = nrm(sub(d, mul(f, dot(d, f)))), q = basis(B, [f, D, crs(f, D)]); zS(w, q); const as_ = crs(f, D), krul = (h) => qa(...D, (dot(as_, qr(q, B[2])) > 0 ? 1 : -1) * h * (k ? 1 : -1)); zS(w + 2, qm(krul(greep * 1.05), q)); zS(w + 3, qm(krul(greep * 2.3), q)); zS(w + 1, qm(krul(greep * .35), q)); }
/** beide armen naar het wapen, romp en hoofd mee met de richting (doelen uit wapens.js, voor een schouderhoogte van 1,42 m) */
export function wapenArmen(A, w) { const m = w.mik, l = (.10 + (w.zwaar ? .06 : 0)) * m - w.pitch * m * .55; for (const b of [1, 2, 3]) zS(b, qm(qa(0, 0, 1, -l / 3 * b), gS(b))); if (m > .02) { const d = [4, 5]; for (const b of d) zS(b, qm(qa(0, 0, 1, w.pitch * m * (b === 5 ? .85 : .6)), gS(b))); } for (const b of [6, 13]) zS(b, qm(qa(0, 0, 1, -l), gS(b))); keten(A); const k = A.HB[14 * 3 + 1] / 1.42; for (const [s, q] of [[1, w.R], [0, w.L]]) if (q) { const zt = s ? 1 : -1; buig(A, s ? 14 : 7, [q.p[0], q.p[1] * k, q.p[2]], [-.35, -1, zt * (w.zwaar ? .55 : .35)], AF); grijp(A, s, nrm(q.f), q.d, q.g); } keten(A, 6); }
function voeten(a, k, doel, hel, pool) { const b = k ? 24 : 20; buig(a, b, doel, pool || [1, .25, k ? .12 : -.12], VOOR); const q = qa(0, 0, 1, hel); zS(b + 2, q); zS(b + 3, q); }
/** ondode: rug krom, hoofd scheef, armen naar je toe; h.reik 0..1, h.sla 1→0 tijdens een uithaal */
export function zombHouding(A, h, v) { const t = G.time, n = h.nrz * 6.28, l = h.lig ? 0 : .34 + (h.kind === 'renner' ? .22 : 0) + (h.wankel || 0) * -1.5 - (h.tik || 0) * 1.4, sch = h.nrz < .5 ? -1 : 1, s0 = h.sla || 0, u = s0 > 0 ? 1 - s0 : 0, op = s0 > 0 ? Math.sin(Math.min(1, u / .5) * PI / 2) * (u < .5 ? 1 : 0) : 0, neer = s0 > 0 && u >= .5 ? Math.sin((u - .5) * 2 * PI) : 0;
  for (const b of [1, 2, 3]) zS(b, qm(qm(qa(1, 0, 0, Math.sin(t * 1.6 + n) * .05 * sch), qa(0, 0, 1, -(l + neer * .5 - op * .25) / 3 * (b * .6 + .4))), gS(b))); zS(4, qm(qa(0, 0, 1, l * .15), gS(4))); zS(5, qm(qm(qa(1, 0, 0, sch * (.30 + Math.sin(t * 1.1 + n) * .12)), qa(0, 0, 1, l * .55 + Math.sin(t * 2.3 + n) * .06)), gS(5))); keten(A, 1); if (h.lig && !h.dead) return;
  for (const s of [0, 1]) { const zt = s ? 1 : -1, r = h.dead ? 0 : (h.reik || 0) * (s === (h.nrz * 7 & 1) ? 1 : .55), w = Math.sin(t * 2.1 + n + s * 2) * .05, d = h.dead ? [.02, .95 + (s ? .25 : -.05), zt * .52] : [.20 + .36 * r - op * .22 + neer * .16, .92 + .38 * r + w + op * .42 - neer * .30, zt * (.30 - .10 * r - neer * .10)]; buig(A, s ? 14 : 7, d, [-.35, -.8, zt * .6], AF); grijp(A, s, nrm([1, h.dead ? 0 : -.55 + r * .4, zt * -.1]), [0, .1, -zt], .22); } }
const romp = (l, kop = .3) => { zS(0, qa(0, 0, 1, -l * .55)); zS(1, qa(0, 0, 1, -l * .75)); zS(2, qa(0, 0, 1, -l * .95)); zS(3, qa(0, 0, 1, -l * 1.08)); zS(4, qa(0, 0, 1, -l * .7)); zS(5, qa(0, 0, 1, -l * kop)); for (const b of [6, 13]) zS(b, qa(0, 0, 1, -l)); };
// ---- vaste houdingen op en in voertuigen: zadel, stuur, voeten (in voertuigassen)
const RIJ = { oma: { z: [-.33, 1.005], l: .06, g: [.07, 1.035, .20], t: [-.0905, .3165, .115, .165], pols: .25 }, cross: { z: [-.235, .965], l: .52, g: [.335, .985, .345], t: [-.067, .293, .10, .15], pols: .1 }, race: { z: [-.215, 1.0], l: .80, g: [.47, .955, .175], t: [-.0865, .303, .11, .17], pols: -.1 }, vespa: { z: [-.27, .80], l: .05, g: [.29, 1.02, .30], voet: [.17, .30, .13], pols: .1 } };
/** zet figuur a in fietshouding op fietssoort k, met trappende benen en handen aan het stuur */
export function opFiets(a, st, k, dist, stuur) { const r = RIJ[k], sc = a.h.kind ? .82 : 1, zh = r.z[1] + .085; romp(r.l + Math.sin(dist * .6) * .01, k === 'race' ? .12 : .2); PO[0] = r.z[0] + .02; PO[1] = a.h.kind ? zh - .12 : zh; PO[2] = Math.sin(dist * 1.26) * .008; keten(a); const cs = Math.cos(stuur), sn = Math.sin(stuur);
  for (const s of [0, 1]) { const zt = s ? 1 : -1; if (r.t) { const hk = -dist / .7935 + (s ? 0 : PI), px = r.t[0] + Math.cos(hk) * r.t[3], py = r.t[1] + Math.sin(hk) * r.t[3], hel = -.18 + Math.sin(hk) * .16, H = a.HB, b = s ? 26 : 22, tn = qr(qa(0, 0, 1, hel), sub(v(H, b + 1), v(H, b))); voeten(a, s, [px - tn[0] + .01, py - tn[1] + .062, zt * r.t[2]], hel, [1, .35, zt * .06]); } else voeten(a, s, [r.voet[0], r.voet[1] + .085, zt * r.voet[2]], 0, [1, .6, zt * .5]);
    const gx = r.g[0], gz = zt * r.g[2], px = .28, X = px + (gx - px) * cs + gz * sn, Z = gz * cs - (gx - px) * sn, f = nrm([1, -.35 - r.pols, -zt * .12]), po = [X - .085 * f[0], r.g[1] + .035 - .085 * f[1], Z - .02 * zt]; buig(a, s ? 14 : 7, po, [-.45, -1, zt * (k === 'cross' ? 1.1 : .55)], AF); grijp(a, s, f, [0, .15, -zt], .85); } }
/** zet figuur a zittend op een stoel, als passagier of met de handen aan het stuur */
export function opStoel(a, st, stuur, o) { const l = o.l ?? -.18, hx = o.oog ? .07 : 0, hy = o.oog ? (a.h.vrouw ? -.61 : -.70) : 0; romp(l, -.08); PO[0] = hx; PO[1] = hy; PO[2] = 0; keten(a); for (const s of [0, 1]) { const zt = s ? 1 : -1; voeten(a, s, [hx + (o.vx ?? .64), hy + (o.vy ?? -.16), zt * .12], .42, [.3, 1, zt * .25]); if (o.pass) { buig(a, s ? 14 : 7, [hx + .24, hy + .04, zt * .17], [-.25, -1, zt * .5], AF); grijp(a, s, nrm([.8, -.2, -zt * .2]), [0, 1, 0], .35); } else { const hk = stuur * 2.2 + (s ? .35 : PI - .35), R = o.r ?? .17, X = hx + (o.sx ?? .44) - Math.sin(hk) * R * .32, Y = hy + (o.sy ?? .34) + Math.sin(hk) * R, Z = Math.cos(hk) * R; buig(a, s ? 14 : 7, [X - .06, Y - .02, Z], [-.2, -1, zt * .6], AF); grijp(a, s, nrm([.75, .45, -zt * .35]), [-.2, .8, -zt * .3], .8); } } }
/** zet figuur a in zwemhouding, met slagen als de snelheid v groot genoeg is */
export function opZwem(a, st, v) {
  const moving = v > .25, t = G.time * (v > 3.0 ? 7.2 : 4.8);
  if (moving) {
    romp(1.18, -.45);
    PO[0] = 0; PO[1] = .88 + Math.sin(t * 2) * .03; PO[2] = 0;
    keten(a);
    for (const s of [0, 1]) {
      const zt = s ? 1 : -1, ph = t + (s ? PI : 0);
      const ax = .32 + Math.cos(ph) * .38, ay = .98 + Math.sin(ph) * .16, az = zt * (.36 + Math.max(0, -Math.sin(ph)) * .16);
      buig(a, s ? 14 : 7, [ax, ay, az], [-.35, -.3, zt * .9], AF);
      grijp(a, s, nrm([1, -.1, -zt * .15]), [0, 1, 0], .15);
      const kp = t * 2 + (s ? PI : 0);
      voeten(a, s, [-.72, .84 + Math.sin(kp) * .16, zt * .14], -.9, [0, -1, zt * .1]);
    }
  } else {
    romp(.18, 0);
    PO[0] = 0; PO[1] = .96 + Math.sin(G.time * 2.4) * .03; PO[2] = 0;
    keten(a);
    for (const s of [0, 1]) {
      const zt = s ? 1 : -1, ph = G.time * 2.8 + (s ? PI : 0);
      buig(a, s ? 14 : 7, [.24 + Math.cos(ph) * .16, 1.02 + Math.sin(ph) * .06, zt * (.38 + Math.sin(ph) * .08)], [-.2, -1, zt * .7], AF);
      grijp(a, s, nrm([.6, -.3, -zt * .6]), [0, 1, 0], .1);
      voeten(a, s, [.08 + Math.sin(ph) * .12, .22 + Math.cos(ph) * .08, zt * .16], .2, [1, .3, zt * .2]);
    }
  }
}

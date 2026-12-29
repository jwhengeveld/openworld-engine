// Nederlandse verkeersborden (RVV), ANWB-richtingborden, haltenamen. Heeft de stad data/borden.json (tools/bronnen/borden_ndw.py), dan staan
// de echte borden van het NDW op hun plek en in hun richting; anders worden er borden gekozen die bij de plek passen.
import { STAD, heeftLaag } from '../kern/stad.js'; import * as T from 'three'; import { G, rand, patch, plekken, ground, cls, kaartKlas, hash2, collide, tegelOp, json } from '../kern/core.js'; import { opTegel, afTegel } from './world.js'; import { GB, Scatter } from '../bouw/geo.js'; import { net, nearest } from './net.js'; import { poles as paalHash } from './props.js';
const Q = 256, COL = 6, BL = '#0a4fa3', RD = '#c8102e', KIND = ['b1', 'b6', 'b7', 'c2', 'c3', 'd1', 'e1', 'e4', 'a30', 'a50', 'g7', 'g11', 'g12', 'l2', 'zone30', 'ob54', 'c1', 'j8', 'fiets', 'z30e', 'leeg'];
const BORDEN = heeftLaag('borden') ? json('borden').catch(() => null) : Promise.resolve(null); // al tijdens het laden ophalen; zonder bestand kiest de engine zelf
function draw(g, k) { const o = 128, circ = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(o, o, r, 0, 7); g.fill(); }, rr = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, tri = (s, up, c) => { g.fillStyle = c; g.beginPath(); const y0 = up ? o + s * .5 : o - s * .5, y1 = up ? o - s : o + s; g.moveTo(o - s * .87, y0); g.lineTo(o + s * .87, y0); g.lineTo(o, y1); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = c; g.stroke(); g.fill(); }, tx = (t, y, s, c, w = 800) => { g.fillStyle = c; g.font = `${w} ${s}px Overpass, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, o, y); };
  // fiets zoals op de echte borden: twee grote wielen, frame, zadel en stuur
  const pen = (g, w, L) => { g.lineWidth = w; for (const l of L) { g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } };
  const bike = (cx, cy, s, c = '#fff') => { g.save(); g.translate(cx, cy); g.scale(s, s); g.strokeStyle = g.fillStyle = c; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 6.5; for (const x of [-33, 33]) { g.beginPath(); g.arc(x, 14, 21, 0, 7); g.stroke(); } pen(g, 6, [[[-33, 14], [-15, -14], [20, -14], [-3, 14], [-33, 14]], [[-3, 14], [-18, -23]], [[33, 14], [18, -26], [30, -28]]]); pen(g, 7.5, [[[-27, -24], [-11, -24]]]); g.restore(); };
  const brommer = (cx, cy, s, c = '#fff') => { g.save(); g.translate(cx, cy); g.scale(s, s); g.strokeStyle = g.fillStyle = c; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 9; for (const x of [-33, 33]) { g.beginPath(); g.arc(x, 16, 15.5, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-46, -12); g.lineTo(-8, -14); g.lineTo(-2, 4); g.lineTo(13, 4); g.lineTo(17, -6); g.lineTo(24, 0); g.lineTo(16, 18); g.lineTo(-14, 18); g.lineTo(-24, -2); g.lineTo(-44, -3); g.closePath(); g.fill(); pen(g, 6.5, [[[33, 16], [19, -26], [31, -30]]]); g.beginPath(); g.arc(27, -17, 5.5, 0, 7); g.fill(); g.restore(); };
  const man = (cx, cy, s, c = '#fff') => { g.save(); g.translate(cx, cy); g.scale(s, s); g.fillStyle = g.strokeStyle = c; g.beginPath(); g.arc(4, -58, 13, 0, 7); g.fill(); g.lineWidth = 15; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -34); g.lineTo(-2, 6); g.lineTo(24, 52); g.moveTo(-2, 6); g.lineTo(-24, 52); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(0, -30); g.lineTo(26, -4); g.moveTo(0, -30); g.lineTo(-24, 0); g.stroke(); g.restore(); };
  if (k[0] >= 'A' && k[0] <= 'Z') { rvv(g, k, { o, circ, rr, tri, tx, pen, bike, brommer, man }); return; }
  switch (k) { case 'b1': g.save(); g.translate(o, o); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-82, -82, 164, 164); g.fillStyle = '#f7a800'; g.fillRect(-58, -58, 116, 116); g.restore(); break; case 'b6': tri(112, false, RD); tri(66, false, '#fff'); break; case 'b7': { g.fillStyle = '#fff'; const p = r => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; g.lineTo(o + Math.cos(a) * r, o + Math.sin(a) * r); } g.closePath(); g.fill(); }; p(122); g.fillStyle = RD; p(113); tx('STOP', 134, 78, '#fff'); break; }
    case 'c2': circ(120, '#fff'); circ(115, RD); rr(42, 106, 172, 44, 4, '#fff'); break; case 'c1': circ(120, RD); circ(86, '#fff'); break; case 'c3': rr(14, 14, 228, 228, 14, '#fff'); rr(20, 20, 216, 216, 10, BL); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(128, 40); g.lineTo(188, 108); g.lineTo(150, 108); g.lineTo(150, 214); g.lineTo(106, 214); g.lineTo(106, 108); g.lineTo(68, 108); g.fill(); break;
    case 'd1': circ(120, '#fff'); circ(115, BL); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 19; for (let i = 0; i < 3; i++) { const a = i * 2.094; g.beginPath(); g.arc(o, o, 58, a + .5, a + 1.85); g.stroke(); g.save(); g.translate(o + Math.cos(a + .42) * 58, o + Math.sin(a + .42) * 58); g.rotate(a + .42 - Math.PI / 2 - .1); g.beginPath(); g.moveTo(30, 0); g.lineTo(-4, -28); g.lineTo(-4, 28); g.fill(); g.restore(); } break;
    case 'e1': circ(120, RD); circ(92, BL); g.save(); g.translate(o, o); g.rotate(-Math.PI / 4); g.fillStyle = RD; g.fillRect(-14, -98, 28, 196); g.restore(); break; case 'e4': rr(14, 14, 228, 228, 14, '#fff'); rr(20, 20, 216, 216, 10, BL); tx('P', 142, 190, '#fff'); break;
    case 'a30': case 'a50': case 'zone30': case 'z30e': if (k !== 'a30' && k !== 'a50') { rr(30, 4, 196, 248, 10, '#fff'); g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(36, 10, 184, 236); tx('ZONE', 218, 46, '#111'); g.save(); g.translate(28, -10); g.scale(.78, .78); } circ(120, k === 'z30e' ? '#999' : RD); circ(92, '#fff'); tx(k === 'a50' ? '50' : '30', 140, 122, '#111'); if (k !== 'a30' && k !== 'a50') g.restore(); break;
    case 'g7': rr(14, 14, 228, 228, 14, '#fff'); rr(20, 20, 216, 216, 10, BL); man(128, 142, 1.35); break; case 'g11': circ(120, '#fff'); circ(115, BL); bike(128, 134, 1.72); break; case 'g12': circ(120, '#fff'); circ(115, BL); bike(128, 88, 1.22); brommer(128, 170, 1.22); break;
    case 'l2': rr(14, 14, 228, 228, 14, '#fff'); rr(20, 20, 216, 216, 10, BL); tri(98, true, '#fff'); man(128, 126, .82, '#111'); g.fillStyle = '#111'; for (let i = 0; i < 5; i++) g.fillRect(76 + i * 23, 162, 13, 12); break; case 'ob54': rr(6, 74, 244, 108, 10, '#fff'); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(12, 80, 232, 96); tx('uitgezonderd', 104, 34, '#111', 600); bike(128, 144, .8, '#111'); break; case 'j8': tri(118, true, RD); tri(74, true, '#fff'); g.strokeStyle = '#111'; g.lineWidth = 15; g.beginPath(); g.moveTo(96, 92); g.lineTo(160, 162); g.moveTo(160, 92); g.lineTo(96, 162); g.stroke(); break;
    case 'fiets': rr(2, 70, 252, 116, 8, '#fff'); g.strokeStyle = RD; g.lineWidth = 5; g.strokeRect(9, 77, 238, 102); break; default: rr(14, 14, 228, 228, 14, '#777'); } }
// ---- de borden uit het NDW-bestand: soort = 'code[:opdruk][:Z (begin zone) | :E (einde)]', onderbord = 'OB:…'
const ONDER = /^OB:/, DRIEHOEK = /^(J\d|B[3-7]$)/, ZONEBORD = /^(A1|E\d+)(:.*)?:[ZE]$/;
/** plaatmaat: halve zijde van het vierkant in de wereld, en hoe hoog het bord daarvan echt is (voor het stapelen) */
const maat = k => ONDER.test(k) ? [.3, .24] : /^J1[23]$/.test(k) ? [.46, .66] : /^H[12]/.test(k) ? [.6, .46] : ZONEBORD.test(k) ? [.38, .75] : /^J|^B[67]$|^B[345]$/.test(k) ? [.36, .66] : /^B[12]$/.test(k) ? [.3, .66] : /^(C[345]|E([4-9]|1[23])[a-z]?|G[567]|G8|L)/.test(k) ? [.3, .56] : [.31, .62];
const RVV = { A1: 2, A2: 2, A3: 2, A4: 2, C11: 1, E8c: 1, E13: 1, F1: 1, F2: 1, F3: 1, F4: 1, F5: 1, F6: 1, F7: 1, F8: 1, F13: 1, G9: 1, J10: 1, J12: 1, J13: 1, J33: 1, J36: 1, J39: 1, K14: 1, L4: 1, L5: 1, L7: 1, L9: 1, L17: 1, B1: 1, B2: 1, B3: 1, B4: 1, B5: 1, B6: 1, B7: 1, C1: 1, C2: 1, C3: 1, C4: 1, C6: 1, C7: 1, C8: 1, C9: 1, C12: 1, C13: 1, C14: 1, C15: 1, C16: 1, C17: 2, C18: 2, C19: 2, C20: 2, C21: 2, D1: 1, D2: 1, D3: 1, D4: 1, D5: 1, D6: 1, D7: 1, E1: 1, E2: 1, E3: 1, E4: 1, E5: 1, E6: 1, E7: 1, E8: 1, E9: 1, E10: 1, E11: 1, G1: 1, G2: 1, G3: 1, G4: 1, G5: 1, G6: 1, G7: 1, G11: 1, G12: 1, G12a: 1, G12b: 1, G13: 1, G14: 1, H1: 2, H2: 2, J1: 1, J2: 1, J3: 1, J4: 1, J5: 1, J8: 1, J9: 1, J14: 1, J15: 1, J16: 1, J17: 1, J18: 1, J19: 1, J20: 1, J21: 1, J22: 1, J23: 1, J24: 1, J29: 1, J32: 1, J37: 1, J38: 1, L2: 1, L8: 1, OB: 2 };
/** kunnen we dit bord eerlijk tekenen? Onbekende codes blijven weg, liever geen bord dan een verkeerd bord */
const kanBord = k => { const [c, v] = k.split(':'); return !!RVV[c] && (RVV[c] < 2 || (v !== undefined && v !== '')); };
function rvv(g, key, { o, circ, rr, tri, tx, pen, bike, brommer, man }) {
  const [c, ...rest] = key.split(':'), einde = rest[rest.length - 1] === 'E', zone = rest[rest.length - 1] === 'Z', v = rest.length && !(rest.length === 1 && (zone || einde)) ? rest[0] : '';
  const lijn = (w, k, ...L) => { g.strokeStyle = k; g.lineCap = 'round'; g.lineJoin = 'round'; pen(g, w, L); }, vlak = (k, ...P) => { g.fillStyle = k; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const pijl = (x0, y0, x1, y1, w, k = '#fff') => { const a = Math.atan2(y1 - y0, x1 - x0), ux = Math.cos(a), uy = Math.sin(a), bx = x1 - ux * w * 1.9, by = y1 - uy * w * 1.9; g.lineCap = 'butt'; g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(bx + ux * 2, by + uy * 2); g.stroke(); vlak(k, [x1, y1], [bx - uy * w * 1.25, by + ux * w * 1.25], [bx + uy * w * 1.25, by - ux * w * 1.25]); };
  const vierkant = (k = BL) => { rr(14, 14, 228, 228, 14, '#fff'); rr(20, 20, 216, 216, 10, k); }, rond = () => { circ(120, '#fff'); circ(115, BL); }, verbod = () => { circ(120, '#fff'); circ(116, RD); circ(90, '#fff'); };
  const streep = (k = RD, w = 24) => { g.save(); g.translate(o, o); g.rotate(-Math.PI / 4); g.fillStyle = k; g.fillRect(-w / 2, -116, w, 232); g.restore(); }, schuin = () => { g.save(); g.beginPath(); g.arc(o, o, 112, 0, 7); g.clip(); for (const d of [-20, 0, 20]) lijn(7, '#222', [[52 + d, 204 + d], [204 + d, 52 + d]]); g.restore(); };
  const wiel = (x, y, r, k) => { g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const auto = (cx, cy, s, k = '#111') => { g.save(); g.translate(cx, cy); g.scale(s, s); vlak(k, [-58, 14], [-58, -6], [-40, -10], [-26, -34], [24, -34], [40, -10], [58, -6], [58, 14]); wiel(-34, 18, 13, k); wiel(34, 18, 13, k); vlak('#fff', [-22, -28], [-3, -28], [-3, -11], [-34, -11]); vlak('#fff', [3, -28], [21, -28], [33, -11], [3, -11]); g.restore(); };
  const vracht = (cx, cy, s, k = '#111') => { g.save(); g.translate(cx, cy); g.scale(s, s); vlak(k, [-64, -34], [22, -34], [22, 14], [-64, 14]); vlak(k, [28, -20], [48, -20], [64, -2], [64, 14], [28, 14]); for (const x of [-44, -12, 46]) wiel(x, 18, 12, k); g.restore(); };
  const trekker = (cx, cy, s, k = '#111') => { g.save(); g.translate(cx, cy); g.scale(s, s); vlak(k, [-44, -6], [-44, -46], [0, -46], [6, -12], [48, -10], [48, 12], [-44, 12]); wiel(-28, 14, 26, k); wiel(38, 20, 15, k); wiel(-28, 14, 9, '#fff'); g.restore(); };
  const tram = (cx, cy, s, k = '#111') => { g.save(); g.translate(cx, cy); g.scale(s, s); rr(-42, -44, 84, 84, 12, k); rr(-32, -32, 28, 30, 4, '#fff'); rr(4, -32, 28, 30, 4, '#fff'); wiel(-24, 22, 7, '#fff'); wiel(24, 22, 7, '#fff'); lijn(6, k, [[0, -44], [-16, -62], [16, -62], [0, -44]], [[-26, 44], [-38, 60]], [[26, 44], [38, 60]]); g.restore(); };
  const rolstoel = (cx, cy, s, k = '#fff') => { g.save(); g.translate(cx, cy); g.scale(s, s); wiel(-6, -44, 11, k); lijn(11, k, [[-8, -28], [-5, 8], [24, 8], [36, 38], [46, 34]], [[-6, -10], [18, -10]]); g.strokeStyle = k; g.lineWidth = 9; g.beginPath(); g.arc(-8, 16, 30, .5, 5.2); g.stroke(); g.restore(); };
  const tekstin = (t, y, s, k = '#111', w = 170) => { g.fillStyle = k; g.font = `800 ${s}px Overpass, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, o, y, w); };
  // ---- zonebord: wit vlak met het bord en 'ZONE'; einde zone in grijs met strepen
  if ((zone || einde) && /^(A1|E\d+)$/.test(c)) {
    rr(30, 4, 196, 248, 10, '#fff'); g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(36, 10, 184, 236); tx('ZONE', 218, 46, einde ? '#777' : '#111'); g.save(); g.translate(28, -10); g.scale(.78, .78);
    if (c === 'A1') { circ(120, einde ? '#999' : RD); circ(92, '#fff'); tekstin(v, 138, 122, einde ? '#777' : '#111'); }
    else if (c === 'E10') { circ(120, RD); circ(92, BL); streep(); }
    else { circ(120, RD); circ(92, BL); streep(); if (c === 'E2') { g.save(); g.translate(2 * o, 0); g.scale(-1, 1); streep(); g.restore(); } }
    g.restore(); if (einde) { g.save(); g.beginPath(); g.rect(36, 10, 184, 236); g.clip(); for (const d of [-18, 0, 18]) lijn(6, '#222', [[40 + d, 236 + d], [216 + d, 20 + d]]); g.restore(); } return;
  }
  const grens = i => { verbod(); tekstin(v.replace('.', ','), i ? 132 : 136, v.length > 3 ? 70 : 88, '#111', 150); if (i === 'h') { vlak('#111', [o - 14, 46], [o + 14, 46], [o, 64]); vlak('#111', [o - 14, 212], [o + 14, 212], [o, 194]); } else if (i === 'l') { vlak('#111', [44, o - 12], [44, o + 12], [62, o]); vlak('#111', [212, o - 12], [212, o + 12], [194, o]); } };
  const J = f => { tri(118, true, RD); tri(78, true, '#fff'); g.save(); g.translate(o, 140); f(); g.restore(); };
  switch (c) {
    case 'A1': circ(120, '#fff'); circ(116, RD); circ(90, '#fff'); tekstin(v || '', 136, v.length > 2 ? 90 : 112); break;
    case 'A2': circ(120, '#222'); circ(114, '#fff'); tekstin(v || '', 136, v.length > 2 ? 90 : 112, '#888'); schuin(); break;
    case 'A4': vierkant(); tekstin(v || '', 136, 112, '#fff'); break;
    case 'B1': case 'B2': g.save(); g.translate(o, o); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-82, -82, 164, 164); g.fillStyle = '#f7a800'; g.fillRect(-58, -58, 116, 116); g.restore(); if (c === 'B2') for (const d of [-22, 0, 22]) lijn(8, '#222', [[66 + d, 190 + d], [190 + d, 66 + d]]); break;
    case 'B3': case 'B4': case 'B5': J(() => { pijl(0, 52, 0, -52, 26, '#111'); if (c !== 'B5') lijn(16, '#111', [[-48, 16], [0, 16]]); if (c !== 'B4') lijn(16, '#111', [[0, 16], [48, 16]]); }); break;
    case 'B6': tri(112, false, RD); tri(66, false, '#fff'); break;
    case 'B7': { const p = (r, k) => vlak(k, ...[...Array(8)].map((_, i) => { const a = i * Math.PI / 4 + Math.PI / 8; return [o + Math.cos(a) * r, o + Math.sin(a) * r]; })); p(122, '#fff'); p(113, RD); tx('STOP', 134, 78, '#fff'); break; }
    case 'C1': verbod(); break;
    case 'C2': circ(120, '#fff'); circ(115, RD); rr(42, 106, 172, 44, 4, '#fff'); break;
    case 'C3': vierkant(); pijl(128, 214, 128, 40, 44); break;
    case 'C4': vierkant(); if (v === 'L') pijl(214, 128, 40, 128, 44); else pijl(42, 128, 216, 128, 44); break;
    case 'C6': verbod(); auto(128, 130, 1.2); break;
    case 'C7': verbod(); vracht(128, 132, 1.05); break;
    case 'C8': verbod(); trekker(128, 138, 1.15); break;
    case 'C9': verbod(); trekker(104, 106, .7); brommer(150, 168, .85, '#111'); break;
    case 'C12': verbod(); auto(128, 100, .95); brommer(128, 170, .95, '#111'); break;
    case 'C13': verbod(); brommer(128, 132, 1.3, '#111'); break;
    case 'C14': verbod(); bike(128, 132, 1.35, '#111'); break;
    case 'C15': verbod(); bike(128, 100, .95, '#111'); brommer(128, 168, .95, '#111'); break;
    case 'C16': verbod(); man(128, 134, 1.05, '#111'); break;
    case 'C17': grens(''); tekstin('lengte', 186, 30); break;
    case 'C18': grens('l'); break;
    case 'C19': grens('h'); break;
    case 'C20': grens(''); tekstin('as', 186, 34); break;
    case 'C21': grens(''); tekstin('t', 188, 44); break;
    case 'D1': rond(); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 19; for (let i = 0; i < 3; i++) { const a = i * 2.094; g.beginPath(); g.arc(o, o, 58, a + .5, a + 1.85); g.stroke(); g.save(); g.translate(o + Math.cos(a + .42) * 58, o + Math.sin(a + .42) * 58); g.rotate(a + .42 - Math.PI / 2 - .1); vlak('#fff', [30, 0], [-4, -28], [-4, 28]); g.restore(); } break;
    case 'D2': rond(); if (v === 'LO') pijl(186, 70, 66, 190, 34); else pijl(70, 70, 190, 190, 34); break;
    case 'D3': rond(); pijl(128, 52, 56, 184, 26); pijl(128, 52, 200, 184, 26); break;
    case 'D4': rond(); pijl(128, 212, 128, 40, 36); break;
    case 'D5': rond(); if (v === 'L') pijl(210, 128, 40, 128, 36); else pijl(46, 128, 216, 128, 36); break;
    case 'D6': rond(); pijl(128, 214, 128, 40, 30); if (v === 'L') pijl(142, 148, 44, 148, 30); else pijl(114, 148, 212, 148, 30); break;
    case 'D7': rond(); pijl(128, 148, 36, 148, 30); pijl(128, 148, 220, 148, 30); lijn(30, '#fff', [[128, 148], [128, 212]]); break;
    case 'E1': case 'E2': case 'E3': circ(120, RD); circ(92, BL); if (c === 'E3') { circ(92, '#fff'); bike(128, 132, 1.3, '#111'); streep(RD, 18); break; } streep(); if (c === 'E2') { g.save(); g.translate(2 * o, 0); g.scale(-1, 1); streep(); g.restore(); } break;
    case 'E4': vierkant(); tx('P', 142, 190, '#fff'); break;
    case 'E5': vierkant(); tx('P', 108, 130, '#fff'); tekstin('TAXI', 204, 52, '#fff'); break;
    case 'E6': vierkant(); tx('P', 96, 104, '#fff'); rolstoel(150, 176, .95); break;
    case 'E7': vierkant(); tx('P', 96, 104, '#fff'); tekstin('laden en', 176, 36, '#fff', 200); tekstin('lossen', 212, 36, '#fff', 200); break;
    case 'E8': vierkant(); tx('P', 100, 140, '#fff'); auto(128, 196, .8, '#fff'); break;
    case 'E9': vierkant(); tx('P', 100, 134, '#fff'); tekstin('vergunning-', 180, 32, '#fff', 200); tekstin('houders', 214, 32, '#fff', 200); break;
    case 'E10': case 'E11': vierkant(); rr(68, 44, 120, 120, 8, '#fff'); g.save(); g.translate(128, 104); g.strokeStyle = '#0a4fa3'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.stroke(); lijn(9, '#0a4fa3', [[0, -30], [0, 0], [22, 10]]); g.restore(); tx('P', 204, 70, '#fff'); if (c === 'E11') streep(RD, 20); break;
    case 'G1': case 'G2': case 'G3': case 'G4': vierkant(); if (c < 'G3') { lijn(20, '#fff', [[84, 214], [108, 92]], [[172, 214], [148, 92]]); rr(40, 74, 176, 22, 4, '#fff'); } else auto(128, 140, 1.45, '#fff'); if (c === 'G2' || c === 'G4') streep(RD, 22); break;
    case 'G5': case 'G6': vierkant(); man(76, 112, .72); man(116, 140, .5); vlak('#fff', [146, 90], [146, 62], [178, 36], [212, 62], [212, 90]); auto(172, 196, .7, '#fff'); if (c === 'G6') streep(RD, 22); break;
    case 'G7': vierkant(); man(128, 142, 1.35); break;
    case 'G11': case 'G12': rond(); bike(128, 134, 1.72); if (c === 'G12') streep(RD, 22); break;
    case 'G12a': case 'G12b': rond(); bike(128, 88, 1.22); brommer(128, 170, 1.22); if (c === 'G12b') streep(RD, 22); break;
    case 'G13': case 'G14': rr(8, 78, 240, 100, 10, '#fff'); rr(14, 84, 228, 88, 8, BL); tekstin('fietspad', 130, 52, '#fff', 200); if (c === 'G14') lijn(14, RD, [[30, 164], [226, 92]]); break;
    case 'H1': case 'H2': rr(2, 70, 252, 116, 8, '#fff'); rr(9, 77, 238, 102, 5, BL); tekstin(v, 130, 48, '#fff', 220); if (c === 'H2') lijn(14, RD, [[22, 170], [234, 86]]); break;
    case 'J1': J(() => { lijn(10, '#111', [[-50, 32], [50, 32]]); vlak('#111', [-34, 32], [-18, 10], [-2, 32]); vlak('#111', [6, 32], [22, 6], [38, 32]); }); break;
    case 'J2': J(() => { lijn(16, '#111', [[-16, 44], [-16, 4]]); pijl(-18, 10, 26, -30, 16, '#111'); }); break;
    case 'J3': J(() => { lijn(16, '#111', [[16, 44], [16, 4]]); pijl(18, 10, -26, -30, 16, '#111'); }); break;
    case 'J4': J(() => { lijn(16, '#111', [[-14, 44], [-14, 22], [14, 0]]); pijl(14, 2, 14, -44, 16, '#111'); }); break;
    case 'J5': J(() => { lijn(16, '#111', [[14, 44], [14, 22], [-14, 0]]); pijl(-14, 2, -14, -44, 16, '#111'); }); break;
    case 'J8': J(() => lijn(15, '#111', [[-30, -20], [30, 40]], [[30, -20], [-30, 40]])); break;
    case 'J9': J(() => { for (let i = 0; i < 3; i++) { const a = i * 2.094; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 8, 28, a + .5, a + 1.8); g.stroke(); pijl(Math.cos(a + .9) * 28, 8 + Math.sin(a + .9) * 28, Math.cos(a + .2) * 30, 8 + Math.sin(a + .2) * 30, 9, '#111'); } }); break;
    case 'J14': J(() => tram(0, 6, .72)); break;
    case 'J15': J(() => { lijn(10, '#111', [[-54, 30], [-16, 30]], [[16, 30], [54, 30]], [[-16, 30], [8, -12]], [[16, 30], [32, -2]]); lijn(5, '#111', [[-40, 44], [-24, 38], [-8, 44], [8, 38], [24, 44], [40, 38]]); }); break;
    case 'J16': J(() => { man(-8, 12, .66, '#111'); vlak('#111', [8, 40], [32, 14], [56, 40]); lijn(6, '#111', [[10, -10], [34, 30]]); }); break;
    case 'J17': case 'J18': case 'J19': J(() => { lijn(13, '#111', c === 'J19' ? [[-24, 44], [-24, -40]] : [[-30, 44], [-30, 14], [-13, -6], [-13, -40]], c === 'J18' ? [[24, 44], [24, -40]] : [[30, 44], [30, 14], [13, -6], [13, -40]]); }); break;
    case 'J20': J(() => { auto(6, -6, .72); lijn(6, '#111', [[-34, 16], [-18, 24], [-36, 36], [-22, 46]], [[10, 16], [26, 24], [8, 36], [22, 46]]); }); break;
    case 'J21': J(() => { man(-18, 8, .62, '#111'); man(24, 18, .46, '#111'); }); break;
    case 'J22': J(() => { man(0, -4, .56, '#111'); g.fillStyle = '#111'; for (let i = -2; i < 3; i++) g.fillRect(i * 22 - 7, 34, 13, 10); }); break;
    case 'J23': J(() => man(0, 6, .72, '#111')); break;
    case 'J24': J(() => bike(0, 8, .88, '#111')); break;
    case 'J29': J(() => { pijl(-18, -34, -18, 44, 16, '#111'); pijl(18, 44, 18, -34, 16, RD); }); break;
    case 'J32': J(() => { rr(-18, -36, 36, 84, 9, '#111'); wiel(0, -18, 10, RD); wiel(0, 6, 10, '#f7a800'); wiel(0, 30, 10, '#1d9e4b'); }); break;
    case 'J37': J(() => { rr(-9, -34, 18, 52, 7, '#111'); wiel(0, 36, 11, '#111'); }); break;
    case 'J38': J(() => { g.fillStyle = '#111'; g.beginPath(); g.moveTo(-54, 34); g.lineTo(-34, 34); g.quadraticCurveTo(0, -8, 34, 34); g.lineTo(54, 34); g.lineTo(54, 44); g.lineTo(-54, 44); g.fill(); }); break;
    case 'L2': vierkant(); tri(98, true, '#fff'); man(128, 126, .82, '#111'); g.fillStyle = '#111'; for (let i = 0; i < 5; i++) g.fillRect(76 + i * 23, 162, 13, 12); break;
    case 'A3': rr(8, 40, 240, 176, 14, '#222'); tekstin(v, 134, v.length > 2 ? 96 : 124, '#fff'); break; // elektronisch bord boven de rijbaan
    case 'C11': verbod(); wiel(94, 164, 20, '#111'); wiel(166, 164, 20, '#111'); wiel(94, 164, 9, '#fff'); wiel(166, 164, 9, '#fff'); lijn(16, '#111', [[96, 160], [126, 132], [160, 160]], [[126, 132], [118, 100], [152, 116]]); wiel(132, 74, 17, '#111'); break;
    case 'E8c': vierkant(); tx('P', 96, 104, '#fff'); auto(140, 190, .82, '#fff'); lijn(8, '#fff', [[200, 186], [222, 186], [222, 112]]); rr(208, 80, 28, 36, 7, '#fff'); lijn(5, '#fff', [[215, 80], [215, 64]], [[229, 80], [229, 64]]); break;
    case 'E13': vierkant(); tx('P', 108, 144, '#fff'); tekstin('carpool', 196, 50, '#fff', 200); break;
    case 'F1': case 'F3': verbod(); if (c === 'F3') vracht(96, 138, .62, RD); else auto(86, 140, .66, RD); auto(170, 140, .66); break;
    case 'F2': case 'F4': circ(120, '#999'); circ(116, '#fff'); if (c === 'F4') vracht(96, 138, .72, '#999'); else auto(84, 140, .72, '#999'); auto(172, 140, .72, '#999'); schuin(); break;
    case 'F5': verbod(); pijl(104, 68, 104, 192, 20, '#111'); pijl(154, 192, 154, 68, 20, RD); break;
    case 'F6': vierkant(); pijl(92, 48, 92, 212, 24, RD); pijl(160, 212, 160, 48, 34); break;
    case 'F7': verbod(); g.strokeStyle = '#111'; g.lineWidth = 22; g.lineCap = 'butt'; g.beginPath(); g.moveTo(156, 190); g.lineTo(156, 108); g.arc(128, 108, 28, 0, Math.PI, true); g.lineTo(100, 140); g.stroke(); vlak('#111', [70, 136], [130, 136], [100, 182]); break;
    case 'F8': circ(120, '#999'); circ(116, '#fff'); schuin(); break;
    case 'F13': rond(); rr(46, 88, 164, 72, 12, '#fff'); for (let i = 0; i < 4; i++) rr(58 + i * 37, 100, 29, 26, 3, BL); wiel(80, 164, 15, '#fff'); wiel(176, 164, 15, '#fff'); break;
    case 'G9': rond(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(134, 138, 46, 23, 0, 0, 7); g.fill(); vlak('#fff', [92, 138], [70, 84], [88, 74], [122, 124]); vlak('#fff', [72, 80], [46, 108], [52, 120], [86, 100]); vlak('#fff', [74, 84], [76, 62], [88, 78]); lijn(11, '#fff', [[104, 150], [90, 178], [96, 206]], [[118, 154], [122, 208]], [[160, 152], [178, 180], [170, 206]], [[172, 142], [190, 176], [192, 206]]); lijn(13, '#fff', [[176, 130], [198, 142], [202, 170]]); wiel(138, 58, 13, '#fff'); lijn(14, '#fff', [[138, 76], [136, 112], [120, 134], [122, 160]]); lijn(8, '#fff', [[136, 90], [104, 104]]); break;
    case 'J10': J(() => { for (const x of [-36, -18, 0, 18, 36]) vlak('#111', [x - 6, 42], [x - 6, -2], [x, -14], [x + 6, -2], [x + 6, 42]); lijn(8, '#111', [[-44, 10], [44, 10]], [[-44, 30], [44, 30]]); }); break;
    case 'J12': case 'J13': { // andreaskruis op een rood-witte paal; bij twee of meer sporen met een tweede kruisbeen eronder
      rr(118, 60, 20, 192, 3, '#fff'); for (let y = 92; y < 240; y += 44) rr(118, y, 20, 22, 0, RD); const arm = (y, d) => { g.lineCap = 'butt'; for (const [w, k, l] of [[34, RD, 1], [22, '#fff', .9]]) lijn(w, k, [[128 - 108 * l, y - d * 46 * l], [128 + 108 * l, y + d * 46 * l]]); g.lineCap = 'butt'; for (const e of [-1, 1]) lijn(22, RD, [[128 + e * 72, y + e * d * 30.7], [128 + e * 98, y + e * d * 41.7]]); };
      if (c === 'J13') { arm(112, 1); arm(112, -1); } arm(60, 1); arm(60, -1); break; }
    case 'J33': J(() => { auto(-18, -22, .34); auto(-2, 4, .44); auto(14, 34, .56); }); break;
    case 'J36': J(() => { for (let i = 0; i < 3; i++) { const a = i * 1.047 + Math.PI / 2, x = Math.cos(a), y = Math.sin(a); lijn(8, '#111', [[-x * 40, 8 - y * 40], [x * 40, 8 + y * 40]]); for (const e of [-1, 1]) lijn(6, '#111', [[x * e * 38 - y * 11, 8 + y * e * 38 + x * 11], [x * e * 26, 8 + y * e * 26], [x * e * 38 + y * 11, 8 + y * e * 38 - x * 11]]); } }); break;
    case 'J39': J(() => { lijn(5, '#111', [[-56, 42], [56, 42]]); rr(-10, 20, 15, 22, 2, '#111'); g.translate(2, -2); g.rotate(-.2); auto(0, 0, .72); }); break;
    case 'K14': rr(40, 6, 176, 244, 8, '#e85d04'); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(50, 16, 156, 224); pijl(128, 148, 128, 34, 34, '#111'); wiel(128, 196, 30, '#111'); break; // omleiding
    case 'L4': vierkant(); pijl(196, 214, 196, 48, 16); lijn(16, '#fff', [[196, 150], [224, 122]]); vlak('#fff', [236, 108], [208, 118], [226, 138]); pijl(128, 214, 128, 48, 16); lijn(16, '#fff', [[60, 214], [60, 140]]); pijl(62, 142, 34, 82, 16); break;
    case 'L5': vierkant(); pijl(124, 214, 124, 44, 18); pijl(190, 214, 190, 44, 18); lijn(18, '#fff', [[58, 214], [58, 164]]); pijl(58, 166, 98, 120, 18); break;
    case 'L7': vierkant(); for (const x of [62, 128, 194]) pijl(x, 214, x, 44, 18); break;
    case 'L9': vierkant(); pijl(100, 218, 100, 36, 22); lijn(18, '#fff', [[100, 132], [176, 132]]); rr(172, 94, 38, 76, 2, RD); break;
    case 'L17': vierkant(); rr(48, 48, 160, 160, 4, '#fff'); rr(104, 92, 48, 100, 12, RD); rr(116, 70, 24, 26, 3, RD); lijn(10, RD, [[118, 76], [94, 80], [90, 102]]); break;
    case 'L8': vierkant(); rr(106, 92, 44, 130, 3, '#fff'); rr(62, 50, 132, 44, 3, '#fff'); rr(68, 56, 120, 32, 2, RD); break;
    case 'OB': { rr(6, 62, 244, 132, 10, '#fff'); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(12, 68, 232, 120);
      if (v === 'uitz-fiets') { tekstin('uitgezonderd', 96, 34, '#111', 220); bike(128, 144, .8, '#111'); } else if (v === 'uitz') tekstin('uitgezonderd', 130, 36, '#111', 220); else if (v === 'laden') { tekstin('alleen opladen', 110, 32, '#111', 220); tekstin('elektrisch', 150, 32, '#111', 220); } else tekstin(v, 132, 64, '#111', 220); break; }
  }
}
const DEST = STAD.wijzers || [];
/** zonder bordenbestand: op elke bordpaal van de kaart een bord dat bij de plek past */
function kiesBorden() {
  // knooppunten per wegkant
  const ends = (e, k, tt) => { let a = 0, b = 0; for (let i = 0; i < e.p.length - 1; i++) { const L = Math.hypot(e.p[i + 1][0] - e.p[i][0], e.p[i + 1][2] - e.p[i][2]); if (i < k) a += L; else if (i === k) { a += L * tt; b += L * (1 - tt); } else b += L; } return [a, b]; };
  const L = [], B_ = plekken('bord'), rij = []; for (let i = 0; i < B_.length; i += 5) rij.push(B_.subarray(i, i + 5)); rij.forEach((q, i) => { const x = q[0], z = q[2], y = q[1], h = hash2(i, 4), h2 = hash2(i, 9); const r = nearest(x, z, k => k <= 6, 22), f = nearest(x, z, k => k === 7, 6); let a = q[3], S = null; const face = m => { const A = m.e.p[m.k], B = m.e.p[m.k + 1], dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, right = (x - m.x) * -fz + (z - m.z) * fx > 0; const s = right ? 1 : -1; return { a: Math.atan2(fz * s, -fx * s), s }; };
    let park = false; for (const [ox, oz] of [[5, 0], [-5, 0], [0, 5], [0, -5], [3, 3], [-3, -3]]) if (kaartKlas(x + ox, z + oz) === 7) park = true;
    if (f && (!r || f.d < r.d * .7)) { a = face(f).a; S = h < .55 ? ['g12'] : h < .9 ? ['g11'] : ['c1', 'ob54']; }
    else if (r && r.d > 8.5 && [5, 6, 14].includes(kaartKlas(x, z))) S = h < .6 ? ['g7'] : ['c1', 'ob54'];
    else if (r) { const F = face(r); a = F.a; const [da, db] = ends(r.e, r.k, r.t), ahead = F.s > 0 ? db : da, behind = F.s > 0 ? da : db, big = r.e.k <= 3; if (r.e.o && F.s < 0) S = h < .7 ? ['c2', 'ob54'] : ['c2']; else if (r.e.o && behind < 20) S = ['c3']; else if (!big && ahead < 14) S = h < .72 ? ['b6'] : h < .78 ? ['b7'] : ['e1']; else if (!big && behind < 26) S = h < .55 ? ['zone30'] : ['a30']; else if (big && ahead < 22) S = h < .4 ? ['d1', 'b6'] : h < .7 ? ['b1'] : ['l2']; else if (big) S = h < .4 ? ['b1'] : h < .6 ? ['a50'] : h < .85 ? ['l2'] : ['j8']; else S = park ? ['e4'] : h < .45 ? ['e1'] : h < .7 ? ['l2'] : ['e4']; }
    else S = park ? ['e4'] : h < .5 ? ['g7'] : ['e1']; let yy = y + 2.42; const platen = []; for (const k of S) { const s = k === 'ob54' ? .25 : k === 'zone30' ? .38 : .31; platen.push({ a, k, s, dy: yy - y }); yy -= k === 'ob54' ? .3 : S.length > 1 ? .52 : 0; } L.push({ x, y, z, a, platen }); });
  return L;
}
/** de echte borden: per paal de plek, en per bord de rijrichting waarvoor het geldt (graden rechtsom vanaf noord) en de soort */
function echteBorden(D) {
  const B_ = plekken('bord'), vak = new Map(), sleutel = (i, j) => i * 8192 + j; for (let p = 0; p < B_.length; p += 5) { const k = sleutel(Math.floor(B_[p] / 8), Math.floor(B_[p + 2] / 8)); (vak.get(k) || vak.set(k, []).get(k)).push(p); }
  // de kaart weet de paal op een decimeter, het bordenbestand op een paar meter: elk bord naar de dichtstbijzijnde vrije paal
  const paren = []; D.borden.forEach((q, n) => { const I = Math.floor(q[0] / 8), J = Math.floor(q[1] / 8); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of vak.get(sleutel(I + i, J + j)) || []) { const d = Math.hypot(B_[p] - q[0], B_[p + 2] - q[1]); if (d < 4.5) paren.push([d, n, p]); } });
  const paalVan = new Map(), bezet = new Set(); paren.sort((a, b) => a[0] - b[0]); for (const [, n, p] of paren) if (!paalVan.has(n) && !bezet.has(p)) { paalVan.set(n, p); bezet.add(p); }
  const L = [], gemist = {}; let verschoven = 0;
  D.borden.forEach((q, n) => {
    const p = paalVan.get(n); let x = q[0], z = q[1], y; if (p !== undefined) { x = B_[p]; y = B_[p + 1]; z = B_[p + 2]; }
    else if (!D.soorten[q[3]].startsWith('D2')) { // geen paal op de kaart en in de rijbaan beland: dwars op de weg naar de kant (D2 staat echt op een vluchtheuvel)
      const m = nearest(x, z, k => k <= 7, 15), half = m && m.e.p[m.k][3]; if (m && m.d < half + .3) { const b = q[2] * Math.PI / 180; let ux = x - m.x, uz = z - m.z, l = Math.hypot(ux, uz); if (l < .5) { ux = Math.cos(b); uz = Math.sin(b); l = 1; } /* midden op de weg: naar rechts */ x = m.x + ux / l * (half + .6); z = m.z + uz / l * (half + .6); verschoven++; } }
    const r = nearest(x, z, () => true, 40); if (p === undefined) y = r ? r.y : ground(x, z).h;
    const rijen = [];
    for (let i = 2; i < q.length; i += 2) {
      const k = D.soorten[q[i + 1]]; if (!kanBord(k)) { const c = k.split(':')[0]; gemist[c] = (gemist[c] || 0) + 1; continue; }
      let R = rijen.find(R => Math.abs(((R.b - q[i] + 540) % 360) - 180) < 45); if (!R) { // de richting in het bestand is grof (meestal een kwartslag): loopt de weg ongeveer zo, dan telt de weg
        const b = q[i] * Math.PI / 180; let tx = Math.sin(b), tz = -Math.cos(b); if (r && r.d < 18) { const A = r.e.p[r.k], B = r.e.p[r.k + 1], dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, c = (dx * tx + dz * tz) / l; if (Math.abs(c) > .64) { tx = dx / l * Math.sign(c); tz = dz / l * Math.sign(c); } }
        rijen.push(R = { b: q[i], a: Math.atan2(tz, -tx), k: [] }); }
      R.k.push(k);
    }
    const platen = []; for (const R of rijen) { // onder elkaar; een onderbord zonder bord erboven blijft weg
      if (R.k.every(k => ONDER.test(k))) continue; let yy = 2.45, vorige = 0; for (const k of R.k.slice(0, 4)) { const [s, h] = maat(k); if (vorige) yy -= (vorige + h) / 2 + .015; if (yy - h / 2 < .7) break; vorige = h; platen.push({ a: R.a, k, s, dy: yy }); }
    }
    if (platen.length) L.push({ x, y, z, a: platen[0].a, platen });
  });
  G.borden = { bestand: D.borden.length, opKaartpaal: paalVan.size, getoond: L.length, verschoven, gemist };
  return L;
}
/** borden en palen neerzetten; L = [{ x, y, z, a, platen: [{ a, k, s, dy }] }], KIND = alle soorten op het vel */
function zetBorden(L, KIND, mat, net_, paal) {
  const COL = Math.max(6, Math.ceil(Math.sqrt(KIND.length))), rows = Math.ceil(KIND.length / COL), c = document.createElement('canvas'), m_ = Math.min(Q, Math.floor(4096 / COL)); c.width = COL * m_; c.height = rows * m_; const g = c.getContext('2d'); KIND.forEach((k, i) => { g.save(); g.translate(i % COL * m_, (i / COL | 0) * m_); g.scale(m_ / Q, m_ / Q); draw(g, k); g.restore(); }); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  const nr = new Map(KIND.map((k, i) => [k, i])), vak = new Map(), poles = [], info = [];
  const quad = (x, y, z, a, s, k) => { const q_ = Math.floor(x / 500) * 100 + Math.floor(z / 500); let V = vak.get(q_); if (!V) vak.set(q_, V = { p: [], n: [], u: [], ix: [] }); const { p, n, u, ix } = V; const ix0 = ix.length, i = nr.get(k), u0 = (i % COL) / COL, v0 = (i / COL | 0) / rows, u1 = u0 + 1 / COL, v1 = v0 + 1 / rows, nx = Math.cos(a), nz = -Math.sin(a), rx = -nz * s, rz = nx * s, o = p.length / 3; x += nx * .035; z += nz * .035; for (const [d, e] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) { p.push(x + rx * d, y + s * e, z + rz * d); n.push(nx, 0, nz); } u.push(u0, v1, u1, v1, u1, v0, u0, v0); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); return [q_, ix0]; };
  for (const r of L) { let vk = null, ix0 = 0, ixN = 0; const platen = []; for (const p of r.platen) { const [q_, j0] = quad(r.x, r.y + p.dy, r.z, p.a, p.s, p.k); if (vk === null) { vk = q_; ix0 = j0; } ixN += 6; if (p.a === r.a) platen.push([p.dy, p.s, p.k]); } const item = [r.x, r.y, r.z, r.a]; poles.push(item); info.push({ x: r.x, y: r.y, z: r.z, a: r.a, item, vk, ix0, ixN, platen }); }
  const mr = mat(t, 'rvv'), vakMesh = new Map(); for (const [k, V] of vak.entries()) vakMesh.set(k, net_(V, mr, true));
  const rvvSc = paal(.026, 2.7, { R: 150, cap: 220 }, poles);
  for (const r of info) { const m = vakMesh.get(r.vk); if (!m) continue; paalHash.add({ x: r.x, z: r.z, y: r.y, r: .09, breek: { soort: 'bord', sc: rvvSc, item: r.item, h: r.a, geo: m.geometry, ix0: r.ix0, ixN: r.ixN, platen: r.platen, paalGeo: rvvSc.geo, mat: mr, atlasRows: rows, atlasCol: COL, kinds: KIND } }); }
}
export function buildSigns(scene, W) {
  // rood-witte fietswegwijzers en blauwe richtingborden als eigen textuur
  const R = [], used = []; for (const e of net.E) { if (e.k > 3 || e.L < 45) continue; for (const s of [1, -1]) { if (e.o && s < 0) continue; const k = s > 0 ? Math.max(0, e.p.length - 3) : Math.min(e.p.length - 2, 1), A = e.p[k], B = e.p[k + 1]; const dx = (B[0] - A[0]) * s, dz = (B[2] - A[2]) * s, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, off = 6.2, x = (A[0] + B[0]) / 2 - fz * off, z = (A[2] + B[2]) / 2 + fx * off; if (rand(x, z) < 0 || used.some(q => Math.hypot(q[0] - x, q[1] - z) < 190)) continue; const cl = kaartKlas(x, z); if (![10, 5, 11, 23, 6, 9, 14].includes(cl) || [0, 5, 10, 16].some(d => [0, 2.2, -2.2].some(o => kaartKlas(x - fx * d - fz * o, z - fz * d + fx * o) === 18))) continue; used.push([x, z]); const cand = [null, null, null]; for (const [nm, X, Y] of DEST) { const vx = X - x, vz = -Y - z, D = Math.hypot(vx, vz); if (D < 160) continue; const co = (vx * fx + vz * fz) / D, si = (vx * -fz + vz * fx) / D, w = co > .72 ? 0 : si < 0 ? 1 : 2, sc = (w === 0 ? co : Math.abs(si)) - Math.abs(D - 2600) / 14000 + hash2(R.length, nm.length) * .25; if (co < -.75) continue; if (!cand[w] || sc > cand[w][1]) cand[w] = [nm, sc]; } const li = [['↑', cand[0]], ['←', cand[1]], ['→', cand[2]]].filter(q => q[1]).map(q => [q[0], q[1][0]]); if (li.length) R.push({ x, z, a: Math.atan2(fz, -fx), li }); } if (R.length >= 60) break; }
  const bw = 640, bh = 336, bc = document.createElement('canvas'), nc = 4, nr = Math.max(1, Math.ceil(R.length / nc)), kl = .72; bc.width = Math.round(bw * nc * kl); bc.height = Math.round(bh * nr * kl); const b2 = bc.getContext('2d'); b2.scale(kl, kl);
  const bord = (V, x, y, z, a, w, h, uv) => { const nx = Math.cos(a), nz = -Math.sin(a), o = V.p.length / 3; for (const [d, e] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) { V.p.push(x - nz * w * d + nx * .05, y + h * e, z + nx * w * d + nz * .05); V.n.push(nx, 0, nz); } V.u.push(uv[0], uv[3], uv[2], uv[3], uv[2], uv[1], uv[0], uv[1]); V.ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  R.forEach((r, i) => { const X = i % nc * bw, Y = (i / nc | 0) * bh; b2.fillStyle = '#fff'; b2.fillRect(X, Y, bw, bh); b2.fillStyle = BL; b2.beginPath(); b2.roundRect(X + 6, Y + 6, bw - 12, bh - 12, 16); b2.fill(); b2.fillStyle = '#fff'; b2.textBaseline = 'middle'; const rowh = (bh - 30) / Math.max(2, r.li.length); r.li.forEach(([ar, nm], k) => { const y = Y + 18 + rowh * (k + .5), left = ar !== '→'; b2.font = '700 84px Arial'; b2.textAlign = 'center'; b2.fillText(ar, left ? X + 66 : X + bw - 66, y); if (/^A\d/.test(nm)) { b2.fillStyle = '#c8102e'; b2.beginPath(); b2.roundRect(left ? X + 130 : X + bw - 280, y - 36, 150, 72, 10); b2.fill(); b2.strokeStyle = '#fff'; b2.lineWidth = 4; b2.stroke(); b2.fillStyle = '#fff'; b2.font = '700 56px Overpass, Arial'; b2.textAlign = 'center'; b2.fillText(nm, left ? X + 205 : X + bw - 205, y + 5); } else { b2.font = '700 62px Overpass, Arial'; b2.textAlign = left ? 'left' : 'right'; b2.fillText(nm, left ? X + 130 : X + bw - 130, y + 5, bw - 170); } }); r.uv = [i % nc / nc, (i / nc | 0) / nr, (i % nc + 1) / nc, ((i / nc | 0) + 1) / nr]; }); G.routeSigns = R;
  const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.flipY = false; bt.anisotropy = 8;
  const mat = (tex, key) => patch(new T.MeshStandardMaterial({ map: tex, roughness: .38, side: T.DoubleSide, alphaTest: .5 }), { key, envK: '.5', snow: '0.', fColor: 'if(!gl_FrontFacing)diffuseColor.rgb=vec3(.34,.35,.36);', fEmis: 'totalEmissiveRadiance+=gl_FrontFacing?diffuseColor.rgb*(uNight*.16+lampLight(vW,1.)):vec3(0.);', uniforms: { tRand: { value: tex } }, fHead: 'uniform sampler2D tRand;', schaduw: 'texture2D(tRand,vUv).a>.5' }), mb = mat(bt, 'anwb');
  const net_ = (V, m, klein) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(V.p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(V.n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(V.u, 2)); q.setIndex(V.ix); const o = new T.Mesh(q, m); if (klein) o.detail = .62; o.castShadow = true; o.matrixAutoUpdate = false; scene.add(o); return o; };
  const paal = (r, h, opt, it = []) => { const b = new GB().col([.42, .43, .44]).mat(.4, .6); b.at(0, h / 2, 0).cyl(r, r, h, 10); const geo = b.build(); const sc = new Scatter(scene, geo, it, opt); sc.geo = geo; return sc; }; const pp = paal(.05, 3.8, { R: 260, cap: 80 }), staat = new Map();
  BORDEN.then(D => { const echt = D?.borden?.length ? echteBorden(D) : null; zetBorden(echt || kiesBorden(), echt ? [...new Set(echt.flatMap(r => r.platen.map(p => p.k)))] : KIND, mat, net_, paal); });
  opTegel.push(t => { const V = { p: [], n: [], u: [], ix: [] }; for (const r of R) { if (tegelOp(r.x, r.z) !== t || collide({ x: r.x, z: r.z }, 1.2, ground(r.x, r.z).h)) continue; const y = ground(r.x, r.z).h; bord(V, r.x, y + 3.05, r.z, r.a, 1.45, .76, r.uv); for (const s of [-1, 1]) pp.add([r.x + Math.sin(r.a) * s, y, r.z + Math.cos(r.a) * s, 0]); } if (V.ix.length) staat.set(t.k, net_(V, mb)); });
  afTegel.push(t => { const m = staat.get(t.k); if (m) { scene.remove(m); m.geometry.dispose(); staat.delete(t.k); pp.wis(t); } });
}

// Het kaartje in de hoek: de ondergrond eenmaal tekenen, daarna elk beeld de stukken eromheen, met wegen, spoor en punten.
import { STAD } from '../../engine/kern/stad.js';
import { getal } from '../../engine/kern/taal/taal.js';
import { KLUS } from '../klus.js';
import { GEB, KN, KM, kaart, tegelOp, taak, cls, G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { net, nearSegs } from '../../engine/wereld/net.js';
import { MAAT, inVakken, nogMaken, opGemaakt, opVak } from '../../engine/wereld/vakken.js';
import { S } from '../../engine/kern/voortgang.js';
import { PLACES, game } from '../game.js';
import { trams, NR } from '../../engine/ov/tram.js';
import { treinPlekken } from '../../engine/ov/trein.js';
import { live } from '../../engine/kern/live.js';
import { WK } from '../../engine/bouw/logo.js';
import { politieAutos, wegblokkades, heli, zoek as gezocht, zoektNog } from '../actie/politie.js';
import { streetRaces, activeRace } from '../race/race.js';
import { spuitPlek, activeTaxi } from '../stadextra.js';
import { tekenRoute } from '../kaart/route.js';

let map;
export const dist = d => (d < 1000 ? `${Math.round(d / 5) * 5} m` : `${getal(d / 1000, 1)} km`);
const COL = {
  1: 'f7f6f2',
  2: 'f1ece2',
  3: 'd9938a',
  4: 'd9938a',
  5: 'dedad0',
  6: 'dedad0',
  7: 'e4dfd2',
  8: 'cfdcb4',
  9: 'e2dccd',
  10: 'bcd99c',
  11: 'a4ca88',
  12: '8fbb7c',
  13: 'ddd9c6',
  14: 'ece6d6',
  15: 'dedad0',
  16: 'e6d9b4',
  17: '83bde3',
  18: 'bba999',
  19: 'a9a59d',
  20: 'cfcac0',
  21: 'cfcac0',
  22: 'd89e80',
  23: 'a9d08e',
};
const KP = new Uint32Array(32).fill(0xffd6e2dd);
for (const k in COL) {
  const v = parseInt(COL[k], 16);
  KP[k] = 0xff000000 | ((v & 255) << 16) | (((v >> 8) & 255) << 8) | (v >> 16);
}
const WEGK = [
  [4, 5, '#fff'],
  [3, 6, '#fff'],
  [2, 7, '#fff6cf'],
  [1, 9, '#ffe08a'],
  [0, 10, '#ffc766'],
];
/** een uitsnede van de overzichtskaart op een canvas, met een baan en punten erop; zonder die twee de buurt van de speler (startscherm) */
export function tekenKaartje(c, { lijn, punten = [] } = {}) {
  if (!map) return false;
  const P = [...(lijn || []), ...punten],
    g = c.getContext('2d'),
    X = P.map(p => p[0]),
    Z = P.map(p => p[1]),
    x = P.length ? (Math.min(...X) + Math.max(...X)) / 2 : pl.x,
    z = P.length ? (Math.min(...Z) + Math.max(...Z)) / 2 : pl.z;
  const k = P.length
    ? Math.min(
        c.width / Math.max(Math.max(...X) - Math.min(...X) + 160, 320),
        c.height / Math.max(Math.max(...Z) - Math.min(...Z) + 160, 180)
      )
    : c.width / 900;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#dde2d6';
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, k, c.width / 2 - x * k, c.height / 2 - z * k);
  g.drawImage(map, GEB.x, GEB.z, GEB.w, GEB.h);
  nogNiet(g);
  if (lijn?.length > 1) {
    g.lineJoin = g.lineCap = 'round';
    for (const [w, kl] of [
      [11, '#0d1216'],
      [6, '#ff9800'],
    ]) {
      g.strokeStyle = kl;
      g.lineWidth = w / k;
      g.beginPath();
      lijn.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
      g.stroke();
    }
  }
  for (const [px, pz] of lijn ? [lijn[0], ...punten] : punten.length ? punten : [[pl.x, pl.z]]) {
    g.beginPath();
    g.arc(px, pz, 9 / k, 0, 7);
    g.fillStyle = '#ff5722';
    g.fill();
    g.lineWidth = 3 / k;
    g.strokeStyle = '#fff';
    g.stroke();
  }
  return true;
}
const pad = (g, P) => {
  g.beginPath();
  P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[2]));
  g.stroke();
};
export let rails = [],
  KL = [],
  GR = null;
/** een rechthoek van de overzichtskaart kleuren naar de grondsoort, in stroken zodat er nooit een heel groot plaatje nodig is */
function grondOp(g, x, z, w, h) {
  const A = kaart(),
    m = GEB.w / KN,
    c0 = Math.max(0, Math.round((x - GEB.x) / m)),
    r0 = Math.max(0, Math.round((z - GEB.z) / m)),
    c1 = Math.min(KN, Math.round((x + w - GEB.x) / m)),
    r1 = Math.min(KM, Math.round((z + h - GEB.z) / m)),
    n = c1 - c0;
  if (n < 1) return;
  const s = document.createElement('canvas');
  s.width = n;
  for (let r = r0; r < r1; r += 512) {
    const k = (s.height = Math.min(512, r1 - r)),
      q = s.getContext('2d'),
      im = q.createImageData(n, k),
      d = new Uint32Array(im.data.buffer);
    for (let j = 0, i = 0; j < k; j++) for (let c = c0, o = (r + j) * KN; c < c1; c++) d[i++] = KP[A[o + c]];
    q.putImageData(im, 0, 0);
    g.drawImage(s, GEB.x + c0 * m, GEB.z + r * m, n * m, k * m);
  }
}
function wegenOp(g, E) {
  for (const [k, w, col] of WEGK) {
    g.strokeStyle = col;
    g.lineWidth = w;
    for (const e of E) if (e.k === k) pad(g, e.p);
  }
}
/** wat nog gemaakt wordt ligt er lichter bij, met een dun lijntje eromheen */
function nogNiet(g) {
  const L = inVakken ? nogMaken() : [];
  if (!L.length) return;
  g.fillStyle = 'rgba(247,246,242,.5)';
  g.strokeStyle = 'rgba(51,64,76,.28)';
  g.lineWidth = 6;
  g.beginPath();
  for (const [a, b] of L) g.rect(a * MAAT, -(b + 1) * MAAT, MAAT, MAAT);
  g.fill();
  g.stroke();
}
/** overzichtskaart: 2 m per beeldpunt; vlakbij de speler ligt er een scherp stuk van een halve meter overheen */
export function buildMap(W, B) {
  const c = document.createElement('canvas'),
    f = Math.min(1, (G.q.simpel ? 2048 : 4096) / Math.max(KN, KM)); // de kaart van een grote stad past anders niet in het geheugen van een telefoon
  c.width = Math.round(KN * f);
  c.height = Math.round(KM * f);
  const g = c.getContext('2d'),
    s = c.width / GEB.w;
  g.lineCap = g.lineJoin = 'round';
  g.setTransform(s, 0, 0, s, -GEB.x * s, -GEB.z * s);
  grondOp(g, GEB.x, GEB.z, GEB.w, GEB.h);
  wegenOp(g, net.E);
  rails = W.rails.map(r => {
    const q = [];
    for (let i = 0; i < r.length; i += 3) q.push([r[i], 0, -r[i + 1]]);
    return q;
  });
  g.strokeStyle = '#5b5f69';
  g.lineWidth = 3;
  for (const r of rails) pad(g, r);
  g.strokeStyle = 'rgba(11,63,158,.55)';
  g.lineWidth = 5;
  g.setLineDash([26, 18]);
  g.beginPath();
  GR = B.h.grens;
  if (GR) {
    GR.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.closePath();
  } else g.arc(0, 0, 2400, 0, 7);
  g.stroke();
  map = c;
  if (inVakken)
    opVak.push(function* (v) {
      // een nieuw vak: de grond was tot nu toe in grote lijnen getekend
      const x = v.a * MAAT,
        z = -(v.b + 1) * MAAT,
        E = [];
      let n = 0;
      for (const e of net.E) {
        if (++n % 4000 === 0) yield;
        const p = e.p[0],
          q = e.p[e.p.length - 1],
          r = e.L + 20;
        if ((p[0] > x - r && p[0] < x + MAAT + r && p[2] > z - r && p[2] < z + MAAT + r) || (q[0] > x && q[0] < x + MAAT && q[2] > z && q[2] < z + MAAT)) E.push(e); // prettier-ignore
      }
      yield;
      g.save();
      g.beginPath();
      g.rect(x, z, MAAT, MAAT);
      g.clip();
      g.setLineDash([]);
      grondOp(g, x, z, MAAT, MAAT);
      wegenOp(g, E);
      g.strokeStyle = '#5b5f69';
      g.lineWidth = 3;
      for (const r of rails) pad(g, r);
      g.restore();
      vlx = 1e9; // ook het scherpe stuk opnieuw
    });
  KL = [...net.E].filter(e => net.names[e.n] && e.k <= 6 && e.L > 12).sort((p, q) => q.L - p.L);
}
const DN = 960,
  DM = DN / 2;
let vlak = null,
  vlak2 = null,
  vlx = 1e9,
  vlz = 1e9,
  vlb = false;
/** scherp kaartje rond de speler, in stukjes getekend */
export function scherp(x, z) {
  if (vlb || Math.hypot(x - vlx, z - vlz) < 70 || !tegelOp(x, z)) return;
  vlb = true;
  const c = vlak2 || document.createElement('canvas');
  if (!vlak2) c.width = c.height = DN;
  vlak2 = null;
  const X = Math.round(x),
    Z = Math.round(z),
    g = c.getContext('2d');
  taak(
    (function* () {
      const im = g.createImageData(DN, 16),
        d = new Uint32Array(im.data.buffer);
      for (let j = 0; j < DN; j += 16) {
        for (let b = 0, q = 0; b < 16; b++)
          for (let i = 0; i < DN; i++) d[q++] = KP[cls(X - DM / 2 + (i + 0.5) / 2, Z - DM / 2 + (j + b + 0.5) / 2)];
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.putImageData(im, 0, j);
        yield;
      }
      g.setTransform(2, 0, 0, 2, DN / 2 - X * 2, DN / 2 - Z * 2);
      g.lineCap = g.lineJoin = 'round';
      const E = new Set();
      nearSegs(X, Z, DM * 0.72, e => {
        if (e.k <= 4) E.add(e);
      });
      for (const [k, w, col] of WEGK) {
        g.strokeStyle = col;
        g.lineWidth = w;
        for (const e of E) if (e.k === k) pad(g, e.p);
      }
      g.strokeStyle = '#5b5f69';
      g.lineWidth = 1.6;
      for (const r of rails) pad(g, r);
      vlak2 = vlak?.c || null;
      vlak = { c, x: X, z: Z };
      vlx = X;
      vlz = Z;
      vlb = false;
    })()
  );
}
/** kaart in wereldmaten tekenen, met de overdekte gangen van Cityplaza erin */
export const onder = g => {
  g.drawImage(map, GEB.x, GEB.z, GEB.w, GEB.h);
  if (vlak) g.drawImage(vlak.c, vlak.x - DM / 2, vlak.z - DM / 2, DM, DM);
  nogNiet(g);
  g.fillStyle = '#fbf3e2';
  for (const n of ['passage', 'noord', 'link', 'kop', 'ah']) {
    const P = WK?.gangen?.[n]?.[0];
    if (!P) continue;
    g.beginPath();
    P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.closePath();
    g.fill();
  }
};
export function overlay(g, k, rot, L) {
  // in kaartcoördinaten; L: welke lagen de grote kaart toont (zonder L alles)
  tekenRoute(g, k);
  if (game.route) {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(20,14,0,.78)';
    g.lineWidth = 8 / k;
    g.beginPath();
    game.route.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.stroke();
    g.strokeStyle = '#ffd24a';
    g.lineWidth = 4.6 / k;
    g.beginPath();
    game.route.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.stroke();
  }
  const ar = activeRace();
  if (ar) {
    g.strokeStyle = '#ff9800';
    g.lineWidth = 6 / k;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    ar.r.P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.stroke();
  }
  if (G.kartTrackPts?.length > 1) {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(10,18,36,.82)';
    g.lineWidth = 9 / k;
    g.beginPath();
    G.kartTrackPts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.closePath();
    g.stroke();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 5 / k;
    g.beginPath();
    G.kartTrackPts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.closePath();
    g.stroke();
  }
  const dot = (x, z, r, c, s = '#fff', tx) => {
    g.save();
    g.translate(x, z);
    g.scale(1 / k, 1 / k);
    g.rotate(-rot);
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fillStyle = c;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = s;
    g.stroke();
    if (tx) {
      g.fillStyle = s;
      g.font = `700 ${r * (tx.length > 2 ? 0.92 : tx.length > 1 ? 1.12 : 1.35)}px Overpass,Arial`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(tx, 0, 1);
    }
    g.restore();
  };
  if (L?.plekken !== false) {
    game.art.forEach((a, i) => dot(a.x, a.z, 3.5, S.art.includes(i) ? '#7a8793' : '#8e24aa'));
    for (const p of PLACES)
      dot(
        p[2],
        p[3],
        8,
        S.found.includes(p[0]) ? '#0b3f9e' : '#fff',
        S.found.includes(p[0]) ? '#fff' : '#0b3f9e',
        S.found.includes(p[0]) ? '' : '?'
      );
  }
  for (const t of trams)
    if (!t.uit && t.m[3].on)
      dot(t.m[3].x, t.m[3].z, live.aan ? 9 : 7, '#e2a100', '#fff', live.aan && !t.leeg ? NR[t.k] : 'T');
  if (live.aan)
    for (const r of live.ritten)
      if (!r.tram && !r.op && r.p.L[2] !== 'trein' && r.p.L[2] !== 'metro' && r.d >= r.p.d[0]) {
        const c = r.car || r;
        dot(c.x, c.z, 9, r.p.L[2] === 'tram' ? '#e2a100' : '#0b7a4b', '#fff', r.p.L[1]);
      }
  for (const t of treinPlekken()) {
    g.save();
    g.translate(t.x, t.z);
    g.scale(1 / k, 1 / k);
    g.rotate(-rot);
    g.fillStyle = '#243b6b';
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(-8, -10, 16, 18, 4);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.fillRect(-5, -6.5, 10, 5);
    g.fillRect(-5, 2.5, 3, 3);
    g.fillRect(2, 2.5, 3, 3);
    g.fillRect(-6, 10, 3, 3);
    g.fillRect(3, 10, 3, 3);
    g.restore();
  } // trein: een vierkant kopje, geen stip
  // politieauto's & wegblokkades
  if (zoektNog()) {
    g.beginPath();
    g.arc(gezocht.x, gezocht.z, gezocht.r, 0, 7);
    g.fillStyle = 'rgba(30,115,255,.20)';
    g.fill();
    g.strokeStyle = 'rgba(30,115,255,.85)';
    g.lineWidth = 2.5 / k;
    g.stroke();
  }
  const pb = ((G.time * 6) | 0) & 1;
  for (const c of politieAutos) {
    if (!c.driven)
      dot(
        c.x,
        c.z,
        c.chase ? 8.5 : 6.5,
        c.chase ? (pb ? '#1e73ff' : '#ff2a3c') : '#1246a8',
        '#fff',
        c.chase ? 'P' : ''
      );
  }
  for (const b of wegblokkades) dot(b.x, b.z, 8, '#ff2a3c', '#fff', '✕');
  if (heli.active) dot(heli.x, heli.z, 9.5, pb ? '#1e73ff' : '#ff2a3c', '#fff', 'H');
  if (spuitPlek) dot(spuitPlek.x, spuitPlek.z, 8, '#0284c7', '#fff', 'S');
  if (L?.winkels !== false)
    for (const [x, z, t] of STAD.stallingen || [])
      dot(x, z, t === 'F' ? 7.5 : 8.5, t === 'F' ? '#0b7a4b' : '#0b3f9e', '#fff', t);
  {
    const tx = activeTaxi();
    if (tx)
      dot(
        tx.aboard ? tx.dx : tx.fx,
        tx.aboard ? tx.dz : tx.fz,
        9.5,
        tx.aboard ? '#34d399' : '#ffd24a',
        '#111',
        tx.aboard ? '✓' : 'T'
      );
  }
  // straatraces & actieve racers
  if (ar) {
    const cp = ar.r.C[ar.cp];
    if (cp) dot(cp.x, cp.z, 10, '#ffd24a', '#111', '▸');
    for (const r of ar.rivals) dot(r.x, r.z, 7, '#ff6a00', '#fff');
  } else if (L?.spel !== false) for (const r of streetRaces) dot(r.x, r.z, 9, '#111', '#ffd24a', 'R');
  if (L?.spel !== false && !game.job && !ar && (!G.gameMode || G.gameMode === 'vrij')) {
    for (const d of game.depots) dot(d.x, d.z, 9, '#ff5722', '#fff', 'P');
    for (const r of game.races) dot(r.x, r.z, 9, '#1b87e5', '#fff', 'F');
    for (const k of KLUS) dot(k.x, k.z, 9, '#23994a', '#fff', '!');
  }
  if (game.way) dot(game.way.x, game.way.z, 9, '#ff5722');
  const mps = G.mpMarkers?.();
  if (mps?.length)
    for (const mp of mps) dot(mp.x, mp.z, 8.5, mp.color || '#38bdf8', '#fff', (mp.name || 'S')[0].toUpperCase());
  const mms = G.modeMarkers?.();
  if (mms?.length)
    for (const mm of mms)
      if (L?.[mm.tx === '★' ? 'sterren' : 'spel'] !== false)
        dot(mm.x, mm.z, mm.r || 6, mm.c || '#ff2e4c', mm.s || '#fff', mm.tx);
}
export const arrow = (g, s) => {
  g.beginPath();
  g.moveTo(s, 0);
  g.lineTo(-s * 0.75, s * 0.7);
  g.lineTo(-s * 0.35, 0);
  g.lineTo(-s * 0.75, -s * 0.7);
  g.closePath();
  g.fillStyle = '#0b3f9e';
  g.fill();
  g.lineWidth = s * 0.22;
  g.strokeStyle = '#fff';
  g.stroke();
};

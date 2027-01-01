// Verkeer op de ingemeten snelweg: houdt afstand, haalt links in, gaat weer naar rechts en rijdt op de snelheid die er nu gemeten wordt.
// De rijbanen en rijstroken komen uit data/snelweg.json (wereld/weg/gemeten.js); zonder dat bestand doet dit niets.
import { G, clamp, lerp, ground, tegelOp, cls, clsTop, angDiff } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { live, wegTempo, wegDruk } from '../kern/live.js';
import { snelwegKlaar } from '../wereld/weg/snelweg.js';
import { rijbanen, Baanrit, strookPunt } from '../wereld/weg/gemeten.js';
import { net, nearest, lights, Route, CARS } from '../wereld/net.js';
import { cars, moving, cx, cz, fx, fz } from './actors.js';
import { makeCar } from './autos.js';
import { carOff } from './aanvoer.js';
import { carKit } from './life.js';

const MEEST = { laag: 20, middel: 44, hoog: 80, ultra: 110 },
  VER = 330,
  TRC = [[0.55, 0.04, 0.03], [0.03, 0.12, 0.4], [0.05, 0.3, 0.14], [0.72, 0.72, 0.7], [0.75, 0.3, 0.02]], // prettier-ignore
  O = {},
  O2 = {},
  asfalt = c => c === 1 || c === 26;
/** alle auto's op de snelweg */
export const snel = [];
let uit = null,
  punten = [],
  dichtbij = [],
  zoekT = 0,
  maakT = 0,
  eerst = true,
  strokenKlaar = false;
snelwegKlaar.then(d => {
  if (!d?.banen) return;
  uit = new Map();
  for (const b of rijbanen(d.banen)) {
    if (!uit.has(b.a)) uit.set(b.a, []);
    uit.get(b.a).push(b);
    b.p.forEach((q, k) => k < b.p.length - 1 && punten.push([b, k, q.x, q.z]));
  }
});
const vloer = (q, n) => ground(q.x, q.z, n || (clsTop(q.x, q.z) && !asfalt(cls(q.x, q.z))) ? 60 : -50).h;
/** het gewone verkeer op dezelfde wegen: zet per punt van het wegennet neer hoe ver rechts de rechterrijstrook ligt */
function strokenInNet() {
  const V = new Map(),
    vk = (x, z) => Math.floor(x / 25) * 100003 + Math.floor(z / 25);
  for (const [b, k, x, z] of punten) {
    const q = vk(x, z);
    V.has(q) ? V.get(q).push(b.p[k]) : V.set(q, [b.p[k]]);
  }
  for (const e of net.E) {
    if (!e.o || e.k > 2) continue;
    let raak = 0;
    const S = e.p.map((q, i) => {
      const a = e.p[Math.max(0, i - 1)],
        c = e.p[Math.min(e.p.length - 1, i + 1)],
        l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1,
        dx = (c[0] - a[0]) / l,
        dz = (c[2] - a[2]) / l;
      let bd = 10,
        best = null;
      for (let u = -1; u <= 1; u++)
        for (let w = -1; w <= 1; w++)
          for (const p of V.get(vk(q[0] + u * 25, q[2] + w * 25)) || []) {
            if (p.dx * dx + p.dz * dz < 0.94) continue;
            const s = strookPunt(p, p.L.length - 1),
              langs = (s.x - q[0]) * dx + (s.z - q[2]) * dz,
              zij = (s.x - q[0]) * -dz + (s.z - q[2]) * dx,
              d = Math.abs(zij) + Math.abs(langs) * 0.2;
            if (Math.abs(langs) < 16 && d < bd) {
              bd = d;
              best = zij;
            }
          }
      if (best !== null) raak++;
      return best;
    });
    if (raak < e.p.length * 0.7) continue;
    let v = S.find(q => q !== null);
    e.strook = S.map(q => (v = q ?? v));
  }
}
/** haalt de auto's van de snelweg, bijvoorbeeld voor een race */
export function ruimSnelweg() {
  for (const c of snel) if (c.state === 'ai') cars.del(c);
  snel.length = 0;
  eerst = true;
}
/** ligt er op een op- of afrit binnen tachtig meter een kruispunt met verkeerslichten? Daar gelden de regels van de stad (verkeer.js) */
function bijLichten(soort, x, z) {
  let ja = false;
  if (soort > 0) lights.hash.near(x, z, 80, c => Math.hypot(c.x - x, c.z - z) < 80 && (ja = true));
  return ja;
}
function maak() {
  const [b, k, x, z] = dichtbij[(Math.random() * dichtbij.length) | 0],
    d = Math.hypot(x - cx, z - cz),
    zicht = d > 0 && ((x - cx) * fx + (z - cz) * fz) / d > 0.3;
  if (d < (eerst ? 25 : 60) || (!eerst && zicht && d < 250) || !tegelOp(x, z) || bijLichten(b.soort, x, z)) return;
  const L = b.p[k].L,
    vracht = Math.random() < (b.soort < 2 ? 0.14 : 0.08),
    i = L.length - 1 - (vracht ? 0 : Math.floor(Math.random() ** 1.4 * L.length)),
    R = new Baanrit(uit, b, k, i),
    q = R.at(0, O);
  let vrij = true;
  cars.near(q.x, q.z, 44, o => {
    if (Math.hypot(o.x - q.x, o.z - q.z) < (vracht ? 42 : 32) && Math.abs(o.x - q.x) * Math.abs(q.dz) + Math.abs(o.z - q.z) * Math.abs(q.dx) < 12) vrij = false; // prettier-ignore
  });
  if (!vrij) return;
  const nacht = G.hour < 6 || G.hour >= 19,
    c = makeCar({
      ...(vracht ? { type: 'hgv', col: TRC[(Math.random() * TRC.length) | 0] } : {}),
      state: 'ai',
      R,
      x: q.x,
      y: vloer(q, b.p[k].n),
      z: q.z,
      h: Math.atan2(-q.dz, q.dx),
      look: Math.random() * 0.2,
      wens: vracht ? 23 + Math.random() * 1.5 : (nacht ? 31 : 27) * (0.9 + Math.random() * 0.18),
      volg: vracht ? 1.8 + Math.random() * 0.6 : 1.05 + Math.random() * 0.9,
      wisselT: 1 + Math.random() * 4,
      gap: 99,
      lv: 0,
      tempo: 1,
    });
  carKit(c);
  c.wb = TYPES[c.type].big ? 2.8 : 1.3;
  c.v = Math.min(c.wens, b.soort > 1 ? 20 : 40) * 0.9;
  cars.add(c);
  snel.push(c);
}
/** is de strook naast auto c vrij? k = -1 links, 1 rechts */
function naastVrij(c, q, k, voor, achter) {
  const L = TYPES[c.type].L / 2;
  let ja = true;
  cars.near(q.x, q.z, voor + 20, o => {
    if (o === c || Math.abs(o.y - c.y) > 3) return;
    const dx = o.x - q.x,
      dz = o.z - q.z,
      f = dx * q.dx + dz * q.dz,
      z = (dx * -q.dz + dz * q.dx) * k,
      l = L + TYPES[o.type].L / 2;
    if (z > 1.6 && z < 5.4 && f < voor + l && f > -(achter + l + Math.max(0, (o.v || 0) - c.v) * 3)) ja = false;
  });
  return ja;
}
function kijk(c, q, pl) {
  const R = c.R,
    Lh = TYPES[c.type].L / 2,
    ver = 14 + c.v * 2.3;
  c.gap = 99;
  c.lv = 0;
  const zie = (o, v, Lo) => {
    if (Math.abs(o.y - c.y) > 3) return;
    const f = (o.x - q.x) * q.dx + (o.z - q.z) * q.dz;
    if (f < 0.5 || f > ver + Lo) return;
    const p = R.at(R.s + f, O2);
    if (Math.abs((o.x - p.x) * -p.dz + (o.z - p.z) * p.dx) > 2.35) return;
    const g = Math.max(0, f - Lh - Lo);
    if (g < c.gap) {
      c.gap = g;
      c.lv = v;
    }
  };
  /** ritsen: komt auto o verderop op dezelfde strook uit en ligt hij voor, dan nu al iets inhouden */
  const rits = o => {
    const f = (o.x - q.x) * q.dx + (o.z - q.z) * q.dz;
    if (f <= 0 || f > 26 || Math.abs(o.y - c.y) > 3) return;
    for (const u of [18, 40, 65]) {
      const p = o.R.at(o.R.s + u, O2),
        x = p.x,
        z = p.z,
        m = R.at(R.s + f + u, O2);
      if (Math.hypot(x - m.x, z - m.z) < 1.9)
        return void (c.rits = Math.min(c.rits, Math.max(4, o.v * (f < 14 ? 0.82 : 0.94))));
    }
  };
  c.rits = 99;
  cars.near(q.x, q.z, ver + 8, o => {
    if (o === c || (o.state === 'park' && o.home)) return;
    if (o.R instanceof Baanrit) rits(o);
    zie(o, Math.max(0, (o.v || 0) * Math.cos(o.h - c.h)), TYPES[o.type].L / 2);
  });
  if (pl && pl.mode !== 'car' && pl.mode !== 'tram') zie(pl, 0, 1);
  // een bocht: niet harder dan prettig zit
  const a = R.at(R.s + c.v * 1.6 + 8, O2),
    bocht = Math.abs(angDiff(Math.atan2(-q.dz, q.dx), Math.atan2(-a.dz, a.dx))) / (c.v * 1.6 + 8);
  c.max = bocht > 0.0005 ? Math.sqrt(3.2 / bocht) : 99;
  if (q.q.b.soort > 1) c.max = Math.min(c.max, 23);
}
function strook(c, q) {
  const sneller = Math.min(c.wens, c.max) - c.lv;
  if (c.gap < c.v * 1.7 + 14 && sneller > 1.5 && c.type !== 'hgv' && c.v > 8) {
    if (naastVrij(c, q, -1, 24, 10) && c.R.wissel(-1)) c.wisselT = 5;
    else c.wisselT = 0.6;
  } else {
    c.wisselT = 2.5 + Math.random() * 3;
    if (Math.random() < 0.6 && naastVrij(c, q, 1, c.v * 2.2 + 12, 8)) c.R.wissel(1);
  }
}
/** aan het eind van de rijksweg verder als gewoon stadsverkeer; false als daar geen weg ligt */
function deStadIn(c) {
  const n = nearest(c.x, c.z, CARS, 14);
  if (!n || Math.abs(Math.cos(n.h - c.h)) < 0.7) return false;
  const d = Math.cos(n.h - c.h) > 0 ? 1 : -1,
    R = new Route(CARS, carOff, 7),
    m = n.e.p.length - 1,
    f = (n.k + n.t) / m;
  if (n.e.o && d < 0) return false;
  R.turn = false;
  R.start(n.e, d, d > 0 ? f : 1 - f);
  R.s = R.s0;
  Object.assign(c, { R, wait: 0, stuck: 0, wacht: 0, headway: 1.2, pace: 1, uit: 0, uitK: 0, lt: 0 });
  moving.push(c);
  return true;
}
/** rijdt auto c één stap; false als hij van de lijst af moet */
function rij(c, dt, pl) {
  const R = c.R,
    d = Math.hypot(c.x - cx, c.z - cz);
  if (c.state !== 'ai' || !(R instanceof Baanrit)) return false; // gestolen of aangereden: die is van een ander
  R.extend();
  R.trim();
  if (d > VER + 40 || !tegelOp(c.x, c.z)) {
    cars.del(c);
    return false;
  }
  if (R.end && R.s > R.p.at(-1).s - 12) {
    if (!deStadIn(c)) cars.del(c);
    return false;
  }
  const q = R.at(R.s, O);
  if ((c.look -= dt) < 0) {
    c.look = 0.12;
    kijk(c, q, pl);
    if (bijLichten(q.q.b.soort, c.x, c.z) && deStadIn(c)) return false;
  }
  if ((c.wisselT -= dt) < 0) Math.abs(R.zij) < 0.3 ? strook(c, q) : (c.wisselT = 0.5);
  let vt = Math.min(c.wens, c.max ?? 99, c.rits ?? 99) * (c.tempo ?? 1);
  if (live.aan) {
    if (!(c.wtT > G.time)) {
      c.wtT = G.time + 4;
      c.wt = wegTempo(c.x, c.z);
    }
    if (c.wt) vt = Math.min(vt, Math.max(2, c.wt * (c.wens / 26.5)));
  }
  c.gap = Math.max(0, c.gap - (c.v - c.lv) * dt);
  // afstand houden: vaste ruimte plus volgtijd, en extra als je op de ander inloopt
  const s = 2.2 + Math.max(0, c.v * c.volg + (c.v * (c.v - c.lv)) / 5.2),
    rem = c.gap < 90 ? 2.2 * (s / Math.max(0.5, c.gap)) ** 2 : 0,
    a = clamp(clamp((vt - c.v) * 0.7, -2.5, c.type === 'hgv' ? 0.7 : 1.7) - rem, -8, 2);
  c.v = Math.max(0, c.v + a * dt);
  c.brake = a < -1.2 || c.v < 0.2;
  R.s += c.v * dt;
  c.dist += c.v * dt;
  c.lt = Math.abs(R.zij) > 0.6 ? (R.zij > 0 ? 1 : 2) : 0;
  const st = Math.min(1.15, c.v * 0.12) * dt;
  R.zij = Math.abs(R.zij) <= st ? 0 : R.zij - Math.sign(R.zij) * st;
  const f = R.at(R.s + c.wb, O),
    fX = f.x,
    fZ = f.z,
    r = R.at(R.s - c.wb, O2),
    dh = angDiff(c.h, Math.atan2(-(fZ - r.z), fX - r.x));
  c.h += dh * Math.min(1, dt * 10);
  c.steer = lerp(c.steer, clamp(dh * 3, -0.2, 0.2), 0.1);
  c.x = (fX + r.x) / 2;
  c.z = (fZ + r.z) / 2;
  const g1 = ground(fX, fZ, c.y + 1).h,
    g2 = ground(r.x, r.z, c.y + 1).h,
    y = (g1 + g2) / 2;
  c.y = Math.abs(y - c.y) > 1.5 ? y : lerp(c.y, y, Math.min(1, dt * 14));
  c.pitch = Math.atan2(g1 - g2, c.wb * 2) - a * 0.005;
  c.vx = Math.cos(c.h) * c.v;
  c.vz = -Math.sin(c.h) * c.v;
  cars.move(c);
  return true;
}
/** elk beeld: auto's laten komen, rijden en verdwijnen */
export function updateSnelweg(dt, pl) {
  if (!uit) return;
  if (net.E.length && !strokenKlaar) {
    strokenKlaar = true;
    strokenInNet();
  }
  if ((zoekT -= dt) < 0) {
    zoekT = 1;
    dichtbij = punten.filter(q => Math.abs(q[2] - cx) < VER && Math.abs(q[3] - cz) < VER && Math.hypot(q[2] - cx, q[3] - cz) < VER); // prettier-ignore
    if (!dichtbij.length) eerst = true;
  }
  const druk = (G.crowd ?? 1) * (live.aan ? clamp(wegDruk(), 0.15, 1.3) : G.night > 0.6 ? 0.55 : 1),
    wil = Math.min(MEEST[G.qn] ?? 34, dichtbij.length * 0.95) * druk;
  if (dichtbij.length && snel.length < wil) {
    if (eerst) for (let i = 0; i < 60 && snel.length < wil; i++) maak();
    else if ((maakT -= dt) < 0) {
      maakT = 0.12;
      maak();
    }
    if (snel.length) eerst = false;
  }
  for (let i = snel.length - 1; i >= 0; i--) if (!rij(snel[i], dt, pl)) snel.splice(i, 1);
}

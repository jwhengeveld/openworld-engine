// Straatraces in Nieuwegein (Need for Speed stijl): 4 routes op het echte wegennet, 3 AI-racers, 3D checkpoint-poorten en records.
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { STAD } from '../../engine/kern/stad.js'; import * as T from 'three';
import { G, ground, cls, collide, clamp, lerp, angDiff, Veel } from '../../engine/kern/core.js';
import { propMat } from '../../engine/bouw/geo.js';
import { bochtBord } from '../kart/kartbaan.js';
import { poles } from '../../engine/wereld/props.js';
import { slaOm } from '../../engine/effect/sloop.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { nearest, navigate, CARS } from '../../engine/wereld/net.js';
import { pl, enterCar } from '../../engine/speler/player.js';
import { S, save, addMoney, fmt } from '../../engine/kern/voortgang.js'; import { game } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks } from '../../engine/effect/fx.js';
import { heatUp } from '../politie/politie.js';
import { stapRakelings } from './rakelings.js'; import { maakLijn, volgPunt, denk } from './racelijn.js';
import { saveRaceGhost, loadRaceGhost } from '../../engine/samen/records.js';

export const streetRaces = [];
let scene = null, active = null;
let gateCur = null, gateNext = null, ghostMesh = null;

function maakGhost() {
  const g = new T.Group();
  const mat = new T.MeshBasicMaterial({ color: 0x44f0ff, transparent: true, opacity: .38, depthWrite: false });
  const body = new T.Mesh(new T.BoxGeometry(4.35, .66, 1.88), mat);
  body.position.y = .68;
  const cab = new T.Mesh(new T.BoxGeometry(2.15, .52, 1.6), mat);
  cab.position.set(-.18, 1.24, 0);
  const edgeMat = new T.LineBasicMaterial({ color: 0xffd24a, transparent: true, opacity: .82 });
  const bodyE = new T.LineSegments(new T.EdgesGeometry(body.geometry), edgeMat);
  bodyE.position.copy(body.position);
  const cabE = new T.LineSegments(new T.EdgesGeometry(cab.geometry), edgeMat);
  cabE.position.copy(cab.position);
  g.add(body, cab, bodyE, cabE);
  g.renderOrder = 6;
  g.visible = false;
  return g;
}

const DEFS = STAD.races || [];

const NAAM = { mustang: 'Mustang', tt: 'Audi TT', merc: 'Mercedes', tesla: 'Tesla', mini21: 'Mini', etron: 'Audi e-tron' };
const RIVALS = [
  { type: 'mustang', col: [.68, .03, .03] },
  { type: 'tt', col: [.88, .58, .03] },
  { type: 'merc', col: [.03, .08, .28] },
  { type: 'tesla', col: [.78, .80, .82] },
  { type: 'mini21', col: [.04, .42, .16] },
  { type: 'etron', col: [.36, .39, .42] }
];

function maakPoort(kleur, lichtKleur, op) {
  const g = new T.Group();
  const pylonGeo = new T.CylinderGeometry(.28, .38, 8.5, 10);
  const pylonMat = new T.MeshStandardMaterial({ color: kleur, emissive: kleur, emissiveIntensity: .65 * op, roughness: .3 });
  const barGeo = new T.BoxGeometry(.4, .75, 12.6);
  const barMat = new T.MeshStandardMaterial({ color: lichtKleur, emissive: lichtKleur, emissiveIntensity: .9 * op, roughness: .25 });
  const ringGeo = new T.PlaneGeometry(11.4, 7.6);
  const ringMat = new T.MeshBasicMaterial({ color: lichtKleur, transparent: true, opacity: .16 * op, side: T.DoubleSide, depthWrite: false });

  for (const s of [-6, 6]) {
    const p = new T.Mesh(pylonGeo, pylonMat);
    p.position.set(0, 4.25, s);
    g.add(p);
  }
  const bar = new T.Mesh(barGeo, barMat);
  bar.position.set(0, 8.3, 0);
  g.add(bar);
  const ring = new T.Mesh(ringGeo, ringMat);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(0, 3.8, 0);
  g.add(ring);

  g.visible = false;
  return g;
}

function bouwRoute(def) {
  const P = [];
  for (let i = 0; i < def.wp.length - 1; i++) {
    const r = navigate(...def.wp[i], ...def.wp[i + 1], k => k <= 3) || navigate(...def.wp[i], ...def.wp[i + 1], CARS); // liefst over doorgaande wegen
    if (r) {
      for (const q of r) {
        const l = P[P.length - 1];
        if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) P.push(q);
      }
    }
  }
  if (P.length < 10) return null;

  // eerst totale lengte bepalen, daarna 10–14 overzichtelijke checkpoints kiezen
  let total = 0;
  for (let i = 1; i < P.length; i++) total += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const step = Math.max(145, total / 12);
  const C = [];
  let acc = 0, run = 0;
  for (let i = 1; i < P.length; i++) {
    const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    acc += d; run += d;
    if (acc >= step || i === P.length - 1) {
      const prev = P[Math.max(0, i - 1)], next = P[Math.min(P.length - 1, i + 1)];
      C.push({ x: P[i][0], z: P[i][1], h: Math.atan2(-(next[1] - prev[1]), next[0] - prev[0]), s: run });
      acc = 0;
    }
  }
  const h0 = Math.atan2(-(P[1][1] - P[0][1]), P[1][0] - P[0][0]);
  return { id: def.id, naam: def.naam, rondes: def.rondes, prijs: def.prijs, P, C, len: total * def.rondes, x: P[0][0], z: P[0][1], h0 };
}

// ---- bochtborden: in de berm recht voor wie de bocht nadert, met de pijlen de goede kant op
const BERM = new Set([5, 6, 10, 11, 12, 13, 14, 15]);
let bordGeo = null, borden = [];
function zoekBorden(P) {
  const S = [0], uit = []; for (let i = 1; i < P.length; i++) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  let j = 1; const op = s => { while (j > 1 && S[j - 1] > s) j--; while (j < P.length - 1 && S[j] < s) j++; const t = clamp((s - S[j - 1]) / (S[j] - S[j - 1] || 1), 0, 1); return [lerp(P[j - 1][0], P[j][0], t), lerp(P[j - 1][1], P[j][1], t)]; };
  const hoek = (a, b) => { const p = op(a), q = op(b); return Math.atan2(-(q[1] - p[1]), q[0] - p[0]); };
  let beste = null; const zet = () => { if (!beste) return; const { s, h, d } = beste, [x, z] = op(s), co = Math.cos(h), si = -Math.sin(h); let kies = null;
    const vrij = (v, l) => { for (const w of [-2, 0, 2]) { const X = x + co * v - si * (l + w), Z = z + si * v + co * (l + w); if (!BERM.has(cls(X, Z))) return false; } return true; };
    for (let v = 6; v <= 30; v++) for (let l = -9; l <= 9; l += 1.5) { const k = v + Math.abs(l) * 1.6; if ((!kies || k < kies.k) && vrij(v, l)) kies = { k, v, l }; }
    if (kies) for (const e of [0, 4.6, -4.6]) if (!e || vrij(kies.v, kies.l + e)) uit.push([x + co * kies.v - si * (kies.l + e), z + si * kies.v + co * (kies.l + e), h, d < 0 ? 1 : -1]); beste = null; };
  for (let s = 16; s < S[S.length - 1] - 16; s += 2) { const h = hoek(s - 16, s - 3), d = angDiff(h, hoek(s + 3, s + 16)); if (Math.abs(d) > .6) { if (!beste || Math.abs(d) > Math.abs(beste.d)) beste = { s, h, d }; } else zet(); } zet(); return uit;
}
function toonBorden(race) {
  for (const b of borden) { scene.remove(b); b.geometry.dispose(); } borden = []; if (!race) return; bordGeo ||= { 1: bochtBord(1), [-1]: bochtBord(-1) }; race.B ||= zoekBorden(race.P);
  for (const kant of [1, -1]) { const L = race.B.filter(q => q[3] === kant); if (!L.length) continue; const v = new Veel(bordGeo[kant], propMat(), L.length); L.forEach((q, i) => v.zet(i, q[0], ground(q[0], q[1], 99).h, q[1], q[2], 1.7)); v.klaar(L.length); scene.add(v); borden.push(v); }
}

export function buildRaces(sc) {
  scene = sc;
  gateCur = maakPoort(0xff7700, 0xffd24a, 1);
  gateNext = maakPoort(0x00aaff, 0x44e0ff, .45);
  ghostMesh = maakGhost();
  scene.add(gateCur, gateNext, ghostMesh);

  streetRaces.length = 0;
  for (const d of DEFS) {
    const r = bouwRoute(d);
    if (r) streetRaces.push(r);
  }
}

export const activeRace = () => active;

export function nearStreetRace(rMax = 10) {
  if (active) return null;
  let best = null, bd = rMax;
  for (const r of streetRaces) {
    const d = Math.hypot(r.x - pl.x, r.z - pl.z);
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}

function ruimRacers(a) {
  for (const c of a.rivals) cars.del(c);
  a.rivals.length = 0;
}

export function stopStreetRace(msg) {
  sluitUitslag();
  if (!active) return;
  ruimRacers(active); toonBorden(null);
  active = null; game.route = null;
  gateCur.visible = false;
  gateNext.visible = false;
  if (ghostMesh) ghostMesh.visible = false;
  ui.job(null);
  if (msg) ui.toast(msg);
}

export function switchRaceCar(type = 'mustang') {
  const x = pl.x, z = pl.z, h = pl.h;
  const cols = { mustang: [.78, .03, .03], tt: [.92, .56, .02], merc: [.04, .18, .55], tesla: [.82, .84, .88], mini21: [.04, .48, .18] };
  if (pl.car) { pl.car.driven = false; cars.del(pl.car); pl.car = null; }
  const c = makeCar({ type, col: cols[type] || cols.mustang, x, z, y: ground(x, z, 2.5).h, h, state: 'park', raceSpeler: 1, gestolen: true });
  cars.add(c);
  enterCar(c);
  pl.fp = false;
  pl.nitro = 1;
}

/** start één van de 4 straatraces */
export function startStreetRace(id) {
  const race = (typeof id === 'string' ? streetRaces.find(r => r.id === id) : id) || streetRaces[0];
  if (!race || !scene) return false;
  if (active) stopStreetRace();

  const sx = race.x, sz = race.z, h0 = race.h0;
  const fx = Math.cos(h0), fz = -Math.sin(h0), rx = -Math.sin(h0), rz = -Math.cos(h0);

  // houd de startgrid vrij van geparkeerde of passerende voertuigen
  const weg = [];
  cars.near(sx, sz, 11, o => {
    if (o !== pl.car && o.state === 'park' && Math.hypot(o.x - sx, o.z - sz) < 9.5) weg.push(o);
  });
  for (const o of weg) cars.del(o);

  // zorg dat de speler in een vlotte sportwagen zit
  if (pl.mode !== 'car') {
    const car = makeCar({
      type: Math.random() < .5 ? 'mustang' : 'tt',
      col: [.04, .32, .85],
      x: sx + rx * -1.8,
      z: sz + rz * -1.8,
      y: ground(sx, sz, 2.5).h,
      h: h0,
      state: 'park',
      raceSpeler: 1
    });
    cars.add(car);
    enterCar(car);
  }
  pl.x = sx - rx * 1.8 - fx * 3;
  pl.z = sz - rz * 1.8 - fz * 3;
  pl.y = ground(pl.x, pl.z, 2.5).h;
  pl.h = h0;
  pl.yaw = h0 - Math.PI / 2;
  pl.vx = pl.vz = pl.v = 0;
  pl.nitro = 1;
  pl.camWeg = 1;
  if (pl.car) {
    pl.car.x = pl.x; pl.car.y = pl.y; pl.car.z = pl.z; pl.car.h = h0;
    cars.move(pl.car);
  }

  // 3 AI-tegenstanders in 2x2 startgrid
  const rivals = [];
  const pool = [...RIVALS].sort(() => Math.random() - .5).slice(0, 3);
  const offsets = [[1.8, -3], [-1.8, 3.5], [1.8, 3.5]];
  pool.forEach((sp, i) => {
    const [lat, lon] = offsets[i];
    const x = sx + rx * lat + fx * lon, z = sz + rz * lat + fz * lon;
    const c = makeCar({
      type: sp.type,
      col: sp.col,
      x, z,
      y: ground(x, z, 99).h,
      h: h0,
      v: 0, vx: 0, vz: 0,
      state: 'racer',
      lap: 0,
      li: 0,
      laneOff: (i - 1) * 1.8,
      pace: [.94, .98, 1.02][i],
      steer: 0,
      bvx: 0, bvz: 0, bspin: 0, stun: 0,
      dist: 0
    });
    cars.add(c);
    rivals.push(c);
  });

  active = {
    r: race,
    rivals,
    cp: 0,
    lap: 0,
    t: 0,
    cd: 3.4,
    lastCd: 4,
    l: race.l ||= maakLijn(race.P, race.rondes > 1), pli: 0,
    hudT: 0,
    copT: 2,
    rec: [],
    recT: 0,
    ghost: null
  };
  loadRaceGhost(race.id).then(g => {
    if (active?.r.id === race.id && g?.samples?.length > 2) active.ghost = g.samples;
  });
  toonBorden(race); updateGates();
  return true;
}

function updateGates() {
  if (!active) return;
  const C = active.r.C;
  const cur = C[active.cp];
  const nxt = C[(active.cp + 1) % C.length];
  if (cur) {
    gateCur.visible = true;
    gateCur.position.set(cur.x, ground(cur.x, cur.z, 99).h, cur.z);
    gateCur.rotation.y = cur.h;
  }
  const hasNext = active.cp + 1 < C.length || active.lap + 1 < active.r.rondes;
  if (nxt && hasNext) {
    gateNext.visible = true;
    gateNext.position.set(nxt.x, ground(nxt.x, nxt.z, 99).h, nxt.z);
    gateNext.rotation.y = nxt.h;
  } else gateNext.visible = false;
}

/** afgelegde meters van racer c, en van de speler */
const meters = (a, c) => (c.lap + c.li / a.l.n) * a.l.len, voorOp = a => { let q = a.pli / a.l.n; if (a.l.rond) { if (!a.cp && q > .8) q--; else if (a.cp >= a.r.C.length - 1 && q < .2) q++; } return (a.lap + q) * a.l.len; };
/** hangt de speler vlak achter een tegenstander, dan trekt die hem mee */
function slipstroom(a, dt) { if (pl.mode !== 'car' || pl.v < 16) { a.zuig = 0; return; } const co = Math.cos(pl.h), si = -Math.sin(pl.h); let in_ = false; for (const c of a.rivals) { const dx = c.x - pl.x, dz = c.z - pl.z, f = dx * co + dz * si; if (f > 4 && f < 16 && Math.abs(-dx * si + dz * co) < 1.5 && c.v > 14) in_ = true; } a.zuig = clamp((a.zuig || 0) + (in_ ? dt * 1.6 : -dt * 2), 0, 1); if (!a.zuig) return; pl.vx += co * 2.8 * a.zuig * dt; pl.vz += si * 2.8 * a.zuig * dt; pl.nitro = Math.min(1, (pl.nitro || 0) + .14 * a.zuig * dt); if (a.zuig > .6 && !a.zuigTip) { a.zuigTip = 1; ui.toast('Slipstroom: vlak achter een ander rijd je harder', 'race'); } }
function updateRival(c, dt, a) {
  if (c.stun > 0) {
    c.stun -= dt;
    c.vx += c.bvx; c.vz += c.bvz; c.bvx = c.bvz = 0;
    c.h += (c.bspin || 0) * dt; c.bspin *= Math.exp(-dt * 4);
    const d = Math.exp(-dt * 2.5);
    c.vx *= d; c.vz *= d;
    c.v = Math.hypot(c.vx, c.vz);
    c.x += c.vx * dt; c.z += c.vz * dt;
    cars.move(c);
    return;
  }
  c.bvx = c.bvz = c.bspin = 0;

  if (c.lap >= a.r.rondes || !a.l.rond && c.li > a.l.n - 4) { c.klaar ??= a.t; c.v = Math.max(0, c.v - 7 * dt); }
  else denk(c, a.l, dt, f => { if (pl.mode === 'car') f(pl); cars.near(c.x, c.z, 34, o => { if (o !== c && !o.driven && !o.hide && Math.abs(o.y - c.y) < 2) f(o); }); }, voorOp(a) - meters(a, c));
  c.vx = Math.cos(c.h) * c.v;
  c.vz = -Math.sin(c.h) * c.v;
  c.x += c.vx * dt;
  c.z += c.vz * dt;

  collide(c, .95, c.y + .1, 1.3);
  poles.near(c.x, c.z, 2, o => {
    if (!o.kapot && o.breek && Math.abs(c.v) > 5 && Math.hypot(c.x - o.x, c.z - o.z) < 1.1) {
      slaOm(o, c.vx, c.vz, c.x, c.z, false);
    }
  });

  // contact met speler
  const dx = pl.x - c.x, dz = pl.z - c.z, d = Math.hypot(dx, dz);
  if (pl.mode === 'car' && d < 3.0 && d > .05) {
    const nx = dx / d, nz = dz / d, push = 3.0 - d;
    pl.x += nx * push * .5; pl.z += nz * push * .5;
    c.x -= nx * push * .5; c.z -= nz * push * .5;
    const rn = (c.vx - pl.vx) * nx + (c.vz - pl.vz) * nz;
    if (rn > 1) {
      pl.vx += nx * rn * .45; pl.vz += nz * rn * .45;
      c.v *= .82;
      sparks((pl.x + c.x) * .5, c.y + .7, (pl.z + c.z) * .5, 8);
      sfx.hit?.(.3);
    }
  }

  const g = ground(c.x, c.z, c.y + 1);
  c.y = lerp(c.y, g.h, Math.min(1, dt * 14));
  c.dist += c.v * dt;
  cars.move(c);
}

function spelerPositie(a) {
  const m = voorOp(a); let pos = 1;
  for (const c of a.rivals) if (c.klaar !== undefined || meters(a, c) > m) pos++;
  return pos;
}

/** waar je bent op de racelijn: het dichtstbijzijnde punt, gezocht rond de poort die nu aan de beurt is */
function opLijn(a) { const P = a.r.P, s1 = a.r.C[a.cp]?.s ?? 0, s0 = a.cp ? a.r.C[a.cp - 1].s : 0; let run = 0, b = 0, bd = 1e9; for (let i = 0; i < P.length; i++) { if (i) run += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (run < s0 - 60 || run > s1 + 5) continue; const d = Math.hypot(P[i][0] - pl.x, P[i][1] - pl.z); if (d < bd) { bd = d; b = i; } } return b; }
/** K zet je terug op de racelijn, met de neus de goede kant op */ G.terugOpLijn = () => { if (!active) return null; const P = active.r.P, i = Math.min(opLijn(active), P.length - 2), dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1]; return { x: P[i][0], z: P[i][1], y: ground(P[i][0], P[i][1], pl.y + 3).h, h: Math.atan2(-dz, dx) }; };
let lijnT = 0;
export function updateRaces(dt) {
  if (!active) return;
  const a = active;
  if ((lijnT -= dt) < 0) { lijnT = .4; const P = a.r.P, i = opLijn(a), R = [[pl.x, pl.z]]; for (let k = i + 1; k < P.length && k < i + 70; k++) R.push(P[k]); if (a.lap + 1 < a.r.rondes) for (let k = 0; k < 70 - (P.length - i); k++) R.push(P[k]); game.route = R; }

  // aftellen 3-2-1-GO!
  if (a.cd > 0) {
    a.cd -= dt;
    const n = Math.ceil(a.cd);
    if (n !== a.lastCd && n >= 0) {
      a.lastCd = n;
      if (n > 0) { G.big?.(String(n), a.r.naam, 'win'); sfx.countdown?.(false); }
      else { G.big?.('Start!', 'Shift geeft nitro', 'win'); sfx.countdown?.(true); }
    }
    if (a.cd > 0) {
      pl.vx *= .5; pl.vz *= .5; pl.v = 0;
      ui.job(raceHud());
      return;
    }
  }

  a.t += dt;
  // eigen ghost-rit opnemen (elke 0.15s, max 2400 punten)
  a.recT -= dt;
  if (a.recT <= 0 && a.rec.length < 2400) {
    a.recT = .15;
    a.rec.push([+a.t.toFixed(2), +pl.x.toFixed(2), +pl.y.toFixed(2), +pl.z.toFixed(2), +pl.h.toFixed(3)]);
  }
  // opgeslagen ghost-car vloeiend afspelen
  if (ghostMesh && a.ghost?.length > 2) {
    const gs = a.ghost;
    if (a.t <= gs[gs.length - 1][0]) {
      let idx = 0;
      while (idx < gs.length - 2 && gs[idx + 1][0] < a.t) idx++;
      const s0 = gs[idx], s1 = gs[idx + 1], f = clamp((a.t - s0[0]) / Math.max(.001, s1[0] - s0[0]), 0, 1);
      ghostMesh.position.set(lerp(s0[1], s1[1], f), lerp(s0[2], s1[2], f), lerp(s0[3], s1[3], f));
      ghostMesh.rotation.y = s0[4] + angDiff(s0[4], s1[4]) * f;
      ghostMesh.visible = true;
    } else ghostMesh.visible = false;
  } else if (ghostMesh) ghostMesh.visible = false;
  const C = a.r.C;
  const cur = C[a.cp];
  { const q = volgPunt(a.l, pl.x, pl.z, a.pli, 40); if (Math.hypot(a.l.x[q] - pl.x, a.l.z[q] - pl.z) < 45) a.pli = q; else { const s = C[a.cp ? a.cp - 1 : 0]; if (a.cp) a.pli = Math.round(s.s / a.l.len * a.l.n) % a.l.n; } }

  for (const r of a.rivals) updateRival(r, dt, a);
  slipstroom(a, dt); stapRakelings(dt);

  // Hot Pursuit: keihard straatracen kan politie wekken
  a.copT -= dt;
  if (a.copT <= 0 && Math.abs(pl.v) > 26) {
    a.copT = 9;
    heatUp(.45, 'Illegale straatrace gesignaleerd!');
  }

  // checkpoint gehaald?
  if (cur && Math.hypot(cur.x - pl.x, cur.z - pl.z) < 16) {
    a.cp++;
    sfx.checkpoint?.();
    pl.nitro = Math.min(1, (pl.nitro || 0) + .18);
    if (a.cp >= C.length) {
      if (a.lap + 1 < a.r.rondes) {
        a.lap++;
        a.cp = 0;
        ui.toast('Laatste ronde');
      } else {
        // FINISH!
        const pos = spelerPositie(a);
        const prijs = a.r.prijs[pos - 1] || 10;
        S.sr ||= {};
        const rec = !S.sr[a.r.id] || a.t < S.sr[a.r.id];
        if (rec) { S.sr[a.r.id] = Math.round(a.t * 10) / 10; saveRaceGhost(a.r.id, a.t, a.rec); }
        save();
        addMoney(prijs);
        sfx.win();
        if (pos === 1) G.egg?.('straatkoning');
        // wie nog rijdt, krijgt de tijd die hij met zijn eigen tempo zou halen
        const rijen = a.rivals.map(c => ({ naam: NAAM[c.type] || 'Tegenstander', kleur: c.col, t: c.klaar ?? a.t + Math.max(.1, (a.r.len - meters(a, c)) / 24) })).sort((p, q) => p.t - q.t);
        rijen.splice(pos - 1, 0, { naam: 'Jij', kleur: pl.car?.col || [1, 1, 1], t: a.t, ik: 1 }); for (const q of rijen) q.tijd = fmt(q.t);
        const nr = streetRaces.indexOf(a.r), volgende = streetRaces[(nr + 1) % streetRaces.length]; stopStreetRace();
        setTimeout(() => { if (!active && G.gameMode === 'race') toonUitslag({ baan: a.r.naam, rijen, tekst: `€ ${prijs} verdiend. ${rec ? 'Dit is je beste tijd, je schim rijdt de volgende keer mee.' : `Je beste tijd is ${fmt(S.sr[a.r.id])}.`}`, knoppen: [['Nog een keer', () => startStreetRace(a.r.id)], [`Door naar ${volgende.naam}`, () => startStreetRace(volgende.id)], ['Vrij rondrijden']] }); }, 900);
        if (G.gameMode !== 'race') G.big?.(`${pos}e plaats`, `${fmt(a.t)}, € ${prijs} erbij`, 'win');
        return;
      }
    }
    updateGates();
  }

  a.hudT -= dt;
  if (a.hudT <= 0) {
    a.hudT = .15;
    ui.job(raceHud());
  }
}

export function raceHud() {
  if (!active) return null;
  const C = active.r.C;
  const cur = C[active.cp];
  const pos = spelerPositie(active);
  return {
    plek: pos, t: `${active.r.naam}, ${pos}e van 4`,
    d: active.cd > 0 ? 'Klaar voor de start' : `${active.r.rondes > 1 ? `Ronde ${active.lap + 1} van ${active.r.rondes}, punt` : 'Punt'} ${active.cp + 1} van ${C.length}`,
    time: active.t,
    up: true,
    dist: cur ? Math.hypot(cur.x - pl.x, cur.z - pl.z) : null
  };
}

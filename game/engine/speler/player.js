// De speler: lopen, rennen, zwemmen, autorijden, fietsen, meerijden met de tram en de fotodrone. Plus de camera.
import { roep, eerste } from '../kern/haken.js'; import { vloerObstakels as obstakels } from '../kern/core.js'; import { spotLamp } from '../beeld/licht.js';
import * as T from 'three';
import { G, rand, terug, CLS, ground, collide, haag, rayWalls, plafond, overdekt, tegelOp, gatOp, clamp, lerp, smooth, angDiff } from '../kern/core.js'; import { stroomKlaar } from '../wereld/world.js';
import { TYPES } from '../bouw/geo.js'; import { treeHash, velBoom, boomHoogte } from '../wereld/nature.js'; import { poles } from '../wereld/props.js'; 
import { deuk, massa, stoot, draai } from './botsen.js'; import { stapRijden, stapRealistisch, veerCarrosserie, landKlop, stapSlipstream } from './rijden.js'; import { cars, bump, outfit, ontvoerAuto } from '../leven/actors.js'; import { trams, tramThing, tramAct, tramStep, tramCam, tramNaloop, exitTram } from '../ov/tram.js'; import { nearest, CARS } from '../wereld/net.js'; import { input } from '../kern/input.js'; import { sfx } from '../geluid/audio.js'; import { ui } from '../kern/melding.js'; import { inside, nearShop, enterShop, exitShop, inCollide, toL, toW } from '../wereld/shops.js'; import { things } from '../leven/life.js'; import { sparks, splash, puff } from '../effect/fx.js'; import { glasliftThing, glasliftStap } from '../wereld/glaslift.js'; import { STAD, wijkvak, HOLTE, inGat, sleutel, leesOud } from '../kern/stad.js'; import { slaOm } from '../effect/sloop.js'; import { saveJumpRecord } from '../samen/records.js'; import { bootThing, bootStep, bootCam, leaveBoot } from './boot.js';
export const HANDLING_PRESETS = {
  standaard: { naam: 'Standaard', power: 1.0, topSpeed: 1.0, grip: 1.0, drift: 1.0, suspension: 1.0, drive: 'awd' },
  drift: { naam: 'Drift King', power: 1.22, topSpeed: 1.08, grip: .72, drift: 1.55, suspension: .85, drive: 'rwd' },
  supercar: { naam: 'Supercar', power: 1.48, topSpeed: 1.38, grip: 1.28, drift: .92, suspension: .72, drive: 'awd' },
  rally: { naam: 'Rally / Park', power: 1.18, topSpeed: 1.05, grip: 1.12, drift: 1.25, suspension: 1.45, drive: 'awd' },
  realistisch: { naam: 'Realistisch', model: 'realistisch', power: .82, topSpeed: .88, grip: .96, drift: .78, suspension: 1.15, drive: 'fwd' },
};
export const handling = { ...HANDLING_PRESETS.standaard };
try { Object.assign(handling, JSON.parse(localStorage.getItem('opencity-handling') || localStorage.getItem('nieuwegein-handling') || '{}')); } catch {}
G.handling = handling;
export function setHandling(patch = {}) {
  Object.assign(handling, patch);
  handling.power = clamp(+handling.power || 1, .4, 2.2);
  handling.topSpeed = clamp(+handling.topSpeed || 1, .5, 1.8);
  handling.grip = clamp(+handling.grip || 1, .4, 1.8);
  handling.drift = clamp(+handling.drift || 1, .4, 2.0);
  handling.suspension = clamp(+handling.suspension || 1, .4, 2.0);
  if (!['awd', 'rwd', 'fwd'].includes(handling.drive)) handling.drive = 'awd';
  try { localStorage.setItem('opencity-handling', JSON.stringify(handling)); } catch {}
  return handling;
}
export function applyHandlingPreset(name) {
  const p = HANDLING_PRESETS[name]; if (!p) return null;
  return setHandling({ ...p });
}
/** waar je te voet begint, uit stad.json */ export const START = STAD.start || STAD.startWeg || [0, 0];
export const pl = { mode: 'walk', x: START[0], z: START[1], y: 0, h: 3.1, yaw: 1.53, pitch: -.06, vx: 0, vz: 0, vy: 0, ph: 0, vis: 0, pose: 0, show: true, fp: false, swim: false, air: 0, fig: 'ma06', eigen: true, c1: [.42, .09, .03], c2: [.03, .045, .09], c3: [.08, .045, .022], s: 1, car: null, bc: [.05, .06, .08], dist: 0, lean: 0, steer: 0, v: 0, dash: 0, nitro: 1, nitroOn: false, nitroTik: 0, gear: 1, rpm: .2, suspY: 0, suspV: 0, slipStream: 0, lekBand: 0 };
/** tot waar kan de camera onder het plafond blijven (fractie van de arm) */ function onderPlafond(ty, px, py, pz, f) { const vrij = t => { const c = plafond(lerp(pl.x, px, t), lerp(pl.z, pz, t), pl.y + .3); return c === null || lerp(ty, py, t) < c - .32; }; for (let i = 1; i < 11; i++) if (!vrij(f * i / 10)) { let a = f * (i - 1) / 10, b = f * i / 10; for (let q = 0; q < 5; q++) { const m = (a + b) / 2; if (vrij(m)) a = m; else b = m; } return a; } return f; }
const cp = new T.Vector3(), ct = new T.Vector3(); let onder = 0, camD = 4.2, shake = 0, spot, camInit = false, idle = 0, camLead = 0;
/** globale camera-shake puls (aangepast van SimonSaysGiveMeSmile/gtasf.lol cameraShake.ts) */
G.shake = v => { shake = Math.max(shake, clamp(v, 0, 1)); };
const isWater = g => !g.deck && g.c === CLS.water;
export function buildPlayer(scene) { spot = spotLamp(0xfff0d8, 60, .62, .7, 1.5);  scene.add(spot, spot.target); }
export function place(x, z, h) { if (inside.on) out(); pl.lift = 0; if (pl.mode !== 'walk') leave(true); Object.assign(pl, { x, z, vx: 0, vz: 0, vy: 0, v: 0 }); if (h !== undefined) { pl.h = h; pl.yaw = h - Math.PI / 2; } pl.y = ground(x, z).h; camInit = false; pl.fly = null; pl.y0 = undefined;
  if (tegelOp(x, z) || G.debug) return; pl.reis = true; const f = document.getElementById('fade'); f.classList.add('on'); G.eye.set(x, pl.y + 2, z); stroomKlaar(x, z).then(() => { pl.y = ground(x, z).h; camInit = false; pl.reis = false; setTimeout(() => f.classList.remove('on'), 250); }); }
function solids(p, r, y, h, out, carVel, door = !!carVel) { // muren, bomen, palen, plantenbakken (snel rijdend slaat de auto palen en borden om!)
  let hit = collide(p, r, y, h, out, door); const c = o => { if (o.kapot) return; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), R = r + o.r; if (d < R && d > 1e-4) { if (carVel && o.breek) { const sp = Math.hypot(carVel.vx, carVel.vz); if (sp > 4.2) { slaOm(o, carVel.vx, carVel.vz, p.x, p.z, true); const k = o.breek.soort === 'lamp' || o.breek.soort === 'verkeerslicht' ? .91 : .96; pl.vx *= k; pl.vz *= k; shake = Math.max(shake, .22); G.rumble?.(.45, .35, 110); return; } } p.x = o.x + dx / d * R; p.z = o.z + dz / d * R; if (out) { out.x = dx / d; out.z = dz / d; } hit = true; } }; { treeHash.near(p.x, p.z, 2, t => { if ((pl.deckNow || inGat(HOLTE, p.x, p.z)) && t.i !== undefined && Math.abs(boomHoogte(t.i) - y) > 1.5) return; if (carVel && !t.kapot) { const sp = Math.hypot(carVel.vx, carVel.vz), d = Math.hypot(p.x - t.x, p.z - t.z); /* een jong boompje gaat om, een dikke boom pas met een flinke klap; anders sta je stil tegen de stam */ if (d < r + t.r && sp > 4 + (t.h || 8) * .9 * (pl.car && TYPES[pl.car.type].big ? .55 : 1)) { velBoom(t, carVel.vx, carVel.vz); const k = 1 - clamp(.12 + (t.h || 8) * .05, .2, .8) * (pl.car && TYPES[pl.car.type].big ? .6 : 1); if (k < .6) crash(sp * .8); pl.vx *= k; pl.vz *= k; carVel.vx = pl.vx; carVel.vz = pl.vz; shake = Math.max(shake, .5); sfx.hit?.(.8); G.rumble?.(.8, .6, 220); return; } } c(t); }); } poles.near(p.x, p.z, 3.5, o => { if (Math.abs((o.y ?? y) - y) < 2.5) c(o); }); if (Math.abs(y - (obstakels.y ?? 1e9)) < 1.6) { for (const q of obstakels) { const dx = p.x - q[0], dz = p.z - q[1], d = Math.hypot(dx, dz), R = r + q[2]; if (d < R && d > 1e-4) { p.x = q[0] + dx / d * R; p.z = q[1] + dz / d * R; if (out) { out.x = dx / d; out.z = dz / d; } hit = true; } } } return hit; }
/** muren, bomen en palen voor de medespelers op hetzelfde scherm */ export const raakVast = (p, r, y, h) => solids(p, r, y, h, undefined, undefined, true);
const carCircles = (c, f) => { const L = TYPES[c.type].L, co = Math.cos(c.h), si = -Math.sin(c.h); for (const k of L > 8 ? [-.44, -.33, -.22, -.11, 0, .11, .22, .33, .44] : [-.33, 0, .33]) f(c.x + co * L * k, c.z + si * L * k); };
function edge() { const n = rand(pl.x, pl.z) < 0 && terug(pl); if (n) { const vn = pl.vx * n.x + pl.vz * n.z; if (vn > 0) { pl.vx -= vn * n.x; pl.vz -= vn * n.z; pl.v *= .9; } ui.toast(wijkvak(STAD.rand, pl.x, pl.z) || `Hier houdt ${STAD.naam} op. Daarachter is het vast ook gezellig`, 'rand'); } }
export function nearThing() { // wat kan ik hier doen?
  if (inside.on) { const [a, b] = toL(pl.x, pl.z), S = inside.S; if (b < 1.5 && Math.abs(a) < 1.6) return { t: 'buiten', txt: 'Naar buiten' }; if (inside.till && Math.hypot(a - inside.till[0], b - inside.till[1]) < 1.7) return { t: 'koop', txt: G.koop.label(S) }; return null; }
  if (pl.mode === 'tram') return tramThing(); if (pl.mode === 'drone' || pl.mode === 'plane') return null; if (pl.mode === 'boat') return Math.abs(pl.v) < 8 ? { t: 'uit', txt: 'Van boord', soft: true } : null; if (pl.mode === 'car' && ['race', 'kart', 'sloop', 'split'].includes(G.gameMode)) return null; if (pl.mode !== 'walk') return Math.abs(pl.v) < 6 ? { t: 'uit', txt: pl.mode === 'car' ? 'Uitstappen' : 'Afstappen', soft: true } : null;
  { const q = tramThing() || eerste('ding', pl) || glasliftThing(pl) || bootThing(pl); if (q) return q; }
  for (const o of things) if (Math.hypot(o.x - pl.x, o.z - pl.z) < o.r && (o.y === undefined || Math.abs(o.y - pl.y) < 1.8) && (!o.on || o.on())) return { t: 'ding', o, txt: o.txt() };
  { const S = nearShop(pl.x, pl.z, pl.y); if (S) return { t: 'winkel', o: S, txt: `${S.name} binnengaan` }; }
  let b = null, bd = 3.8; const safe = G.gameMode === 'vrij', dienst = ['politie', 'brandweer', 'ambulance'].includes(G.gameMode); cars.near(pl.x, pl.z, 5.5, c => { if (!['park', 'ai', 'cop', 'wreck'].includes(c.state)) return; if (safe && c.state !== 'park') return; if (Math.abs(c.v || 0) >= 11) return; const d = Math.hypot(c.x - pl.x, c.z - pl.z), lim = (c.state === 'ai' || c.state === 'cop' || TYPES[c.type].big) ? 3.8 : 3.3; if (d < Math.min(bd, lim) && Math.abs(c.y - pl.y) < 2.2) { bd = d; const isCop = c.state === 'cop' || c.bel === 9 || c.kit === 'balk'; const txt = safe || dienst && isCop ? 'Instappen' : dienst ? 'Auto vorderen' : c.state === 'ai' ? (isCop ? 'Politieauto kapen!' : 'Auto stelen (bestuurder eruit)') : c.state === 'cop' ? 'Politieauto kapen!' : (c.state === 'park' && !c.gestolen) ? (isCop ? 'Politieauto stelen!' : 'Auto openbreken & stelen') : 'Instappen'; b = { t: 'car', o: c, txt }; } }); if (!b) G.bikeScatter?.near(pl.x, pl.z, 1.8, (q, d) => { if (q.uit || d > bd || Math.abs(q[1] - pl.y) > 2) return; bd = d; b = { t: 'bike', o: q, txt: 'Fiets pakken' }; }); return b; }
export function act() { const n = nearThing(); if (!n) return false; if (pl.mode === 'tram' || n.t === 'tram' || n.t === 'cab') { pl.show = false; return tramAct(n); } if (n.t === 'uit') { leave(); return true; } if (n.t === 'ding') { n.o.go(); return true; } if (n.t === 'car') enterCar(n.o); else if (n.t === 'bike') { const q = n.o; q.uit = 1; G.bikeScatter.x = 1e9; pl.bi = q; pl.bc = q[5] || pl.bc; Object.assign(pl, { mode: 'bike', x: q[0], z: q[2], h: q[3], v: 0, vx: 0, vz: 0, steer: 0, show: false }); sfx.bell(); } else if (n.t === 'winkel') { sfx.door(); naarBinnen(n.o); ui.toast(`${n.o.name}. ${n.o.soort}`); } else if (n.t === 'buiten') { sfx.door(); out(); } else if (n.t === 'koop') G.koop.go(inside.S); else return false; return true; }
/** een zaak binnenlopen */ export function naarBinnen(S) { pl.y = enterShop(S, G.R, outfit); [pl.x, pl.z] = toW(0, 1.7); pl.vx = pl.vz = pl.vy = 0; pl.h = Math.atan2(S.nz, -S.nx); pl.yaw = pl.h - Math.PI / 2; camInit = false; }
export function out() { const S = exitShop(G.R); Object.assign(pl, { x: S.x + S.nx * 1.3, z: S.z + S.nz * 1.3, vx: 0, vz: 0, vy: 0, h: Math.atan2(-S.nz, S.nx) }); pl.yaw = pl.h - Math.PI / 2; pl.y = ground(pl.x, pl.z, S.y + 1).h; camInit = false; }
export function enterCar(c) {
  const wasAi = c.state === 'ai', wasCop = c.state === 'cop', isCop = wasCop || c.bel === 9 || c.kit === 'balk', wasParked = c.state === 'park' && !c.gestolen;
  let rollV = 0;
  const safe = G.gameMode === 'vrij';
  if (!safe && wasAi) {
    rollV = clamp((c.v || 0) * .3, 0, 3);
    ontvoerAuto(c);
    sfx.alarm?.();
    G.heatUp?.(isCop ? 1.5 : .85, isCop ? 'Politieauto gekaapt op straat!' : `Autodiefstal gemeld in ${STAD.naam}!`);
    G.nieuws?.(isCop ? `BREKEND: Politieauto gekaapt midden in ${STAD.naam}!` : 'Melding van carjacking: bestuurder op straat achtergelaten.');
    G.egg?.('dief');
  } else if (!safe && wasCop) {
    rollV = clamp((c.v || 0) * .3, 0, 3);
    G.neemPolitieAuto?.(c);
    ontvoerAuto(c, true);
    sfx.alarm?.();
    G.heatUp?.(1.6, 'Politieauto gekaapt! Alle eenheden uitgerukt!');
    G.nieuws?.('BREKEND: Dienstauto van de politie gestolen!');
    G.egg?.('dief');
  } else if (!safe && wasParked) {
    if (isCop) {
      sfx.alarm?.();
      G.heatUp?.(1.2, 'Politieauto gestolen!');
    } else {
      if (Math.random() < .35) sfx.alarm?.();
      if (G.getuige?.(c.x, c.z, 35)) G.heatUp?.(.35, 'Geparkeerde auto opengebroken!');
      else if (G.dienstWagen?.()) ui.toast('Auto gevorderd', 'dief'); else ui.toast('Auto gestolen. Trap het gas in', 'dief');
    }
  }
  c.gestolen = true; pl.mode = 'car'; pl.car = c; c.driven = true; c.home = false; c.state = 'park';
  Object.assign(pl, { x: c.x, z: c.z, h: c.h, v: rollV, vx: Math.cos(c.h) * rollV, vz: -Math.sin(c.h) * rollV, steer: 0, show: false });
  sfx.door();
}
export function leave(quiet) {
  const try_ = (x, z) => { const p = { x, z }; solids(p, .35, pl.y, 1.7); let ok = Math.hypot(p.x - x, p.z - z) < .6; cars.near(p.x, p.z, 4, c => carCircles(c, (a, b) => { if (Math.hypot(a - p.x, b - p.z) < 1.05) ok = false; })); return ok ? p : null; };
  if (pl.mode === 'car') { const c = pl.car, w = 1.45, sx = Math.sin(c.h), sz = Math.cos(c.h); const p = try_(pl.x - sx * w, pl.z - sz * w) || try_(pl.x + sx * w, pl.z + sz * w) || { x: pl.x - sx * w, z: pl.z - sz * w }; c.driven = false; c.brake = false; c.vx = pl.vx; c.vz = pl.vz; c.v = 0; if (Math.hypot(pl.vx, pl.vz) > .5) bump(c, 0, 0, 0); pl.car = null; pl.x = p.x; pl.z = p.z; if (!quiet) sfx.door(); }
  else if (pl.mode === 'bike') { G.bikeScatter.verzet(pl.bi, pl.x, ground(pl.x, pl.z, pl.y + 1).h, pl.z, pl.h); const p = try_(pl.x - Math.sin(pl.h) * .7, pl.z - Math.cos(pl.h) * .7) || pl; pl.x = p.x; pl.z = p.z; }
  else if (pl.mode === 'tram') exitTram();
  else if (pl.mode === 'boat') leaveBoot(pl);
  else if (pl.mode === 'drone') { pl.x = pl.px; pl.z = pl.pz; G.droneWeg?.(); }
  Object.assign(pl, { mode: 'walk', show: true, pose: 0, vx: 0, vz: 0, vy: 0, v: 0, lean: 0 }); pl.y = ground(pl.x, pl.z, pl.y + 1.2).h; pl.steer = 0; }
export function toggleDrone() { if (inside.on || pl.lift || G.gameMode === 'drone') return; if (pl.mode === 'drone') { leave(true); return; } if (pl.mode === 'tram' || pl.mode === 'plane' || pl.mode === 'boat') return; if (pl.mode !== 'walk') leave(true); G.drone(cp.x, cp.y + 1, cp.z); ui.toast('Fotodrone. F maakt een foto, P haalt hem terug'); }

/** wie een hele roltrap tegen de richting in loopt, heeft iets verdiend */ function roltrap(r, a, dt) { if (a > -.3) return; pl.tegen = (pl.tegen || 0) + Math.max(0, -a * .45 - Math.hypot(r[0], r[1])) * dt; if (pl.tegen > 6 && !pl.tegenD) { pl.tegenD = 1; G.ev?.('roltrap'); } }
function walkStep(dt) { G.droog = inside.on || overdekt(pl.x, pl.z, pl.y + .5); if (pl.lift === 'g') { glasliftStap(dt, pl); return; } if (pl.lift) { roep('meerijden', dt, pl); return; }
  if (inside.on) { const m = Math.hypot(input.x, input.y), sp = (input.run ? 4.3 : 2.3) * Math.min(1, m), s = Math.sin(G.viewYaw ?? pl.yaw), c = Math.cos(G.viewYaw ?? pl.yaw), k = 1 - Math.exp(-dt * 9), L = m || 1; pl.vx += ((-s * input.y + c * input.x) / L * sp - pl.vx) * k; pl.vz += ((-c * input.y - s * input.x) / L * sp - pl.vz) * k; pl.x += pl.vx * dt; pl.z += pl.vz * dt; inCollide(pl); for (const n of inside.npc) { const dx = pl.x - n.x, dz = pl.z - n.z, d = Math.hypot(dx, dz); if (d < .55 && d > .01) { pl.x = n.x + dx / d * .55; pl.z = n.z + dz / d * .55; } } const v = Math.hypot(pl.vx, pl.vz); pl.v = v; pl.vis = lerp(pl.vis, v, k); if (v > .2) pl.h += angDiff(pl.h, Math.atan2(-pl.vz, pl.vx)) * k; const op = pl.ph; pl.ph += pl.vis * dt * 4; if (Math.floor(op / Math.PI) !== Math.floor(pl.ph / Math.PI) && v > .3) sfx.step(5, v); return; }
  const mx = input.x, my = input.y, m = Math.min(1, Math.hypot(mx, my)), run = input.run && !(G.mikM?.() > .3); const g0 = ground(pl.x, pl.z, pl.y + .6), water = isWater(g0), wasSwim = !!pl.swim;
  if (water) pl.wSurf = g0.h;
  const wSurf = water ? g0.h : (pl.wSurf ?? pl.y + 1.0);
  pl.swim = water && pl.y < g0.h - .35;
  if (pl.swim && !wasSwim) { sfx.splash(); splash(pl.x, g0.h + .05, pl.z, 26); }
  const sp = (pl.swim ? (run ? 4.8 : 2.9) : run ? (pl.boost > 0 ? 8.4 : 6.8) : 2.6) * m;
  const s = Math.sin(G.viewYaw ?? pl.yaw), c = Math.cos(G.viewYaw ?? pl.yaw); const L = Math.hypot(mx, my) || 1, wx = (-s * my + c * mx) / L * sp, wz = (-c * my - s * mx) / L * sp, k = 1 - Math.exp(-dt * (pl.air > .1 ? 1.5 : pl.swim ? 6.5 : 9)); pl.vx += (wx - pl.vx) * k; pl.vz += (wz - pl.vz) * k; let ux = pl.vx, uz = pl.vz; const rl = pl.air < .1 && Array.isArray(g0.rol) && g0.rol; if (rl) { const R = Math.hypot(rl[0], rl[1]), a = (ux * rl[0] + uz * rl[1]) / R, m = a < 0 ? .55 : .3; ux += rl[0] * (1 - m * a / R); uz += rl[1] * (1 - m * a / R); roltrap(rl, a, dt); } else pl.tegen = 0; // op een roltrap: meeschuiven, en tegen de richting in gaat het traag
  const n = Math.ceil(Math.hypot(ux, uz) * dt / .2) || 1;
  let climbed = false;
  for (let i = 0; i < n; i++) {
    const ox = pl.x, oz = pl.z, p = { x: pl.x + ux * dt / n, z: pl.z + uz * dt / n };
    const g = ground(p.x, p.z, pl.y + .6);
    const maxStep = (pl.swim || water) && !isWater(g) ? Math.max(pl.y + .62, wSurf + 1.65) : pl.y + .62;
    if (g.h > maxStep && !isWater(g)) {
      const a = ground(p.x, oz, pl.y + .6), b = ground(ox, p.z, pl.y + .6);
      if (a.h <= maxStep) p.z = oz; else if (b.h <= maxStep) p.x = ox; else { p.x = ox; p.z = oz; }
    } else if (pl.swim && !isWater(g) && g.h <= wSurf + 1.65) {
      pl.y = Math.max(pl.y, g.h + .02); pl.vy = 1.8; pl.swim = false; climbed = true;
    }
    pl.deckNow = g.deck && pl.y > g.h - .8; solids(p, .32, pl.y, 1.7); cars.near(p.x, p.z, 4, c => { if (Math.abs(c.y - pl.y) > 1.6) return; carCircles(c, (a, b) => { const dx = p.x - a, dz = p.z - b, d = Math.hypot(dx, dz); if (d < 1.2 && d > .01) { p.x = a + dx / d * 1.2; p.z = b + dz / d * 1.2; } }); }); pl.x = p.x; pl.z = p.z;
  }
  if (climbed) sfx.splash();
  edge(); const g = ground(pl.x, pl.z, pl.y + .6); let gh = g.h; if (isWater(g)) gh = g.h - 1.08 + Math.sin(G.time * 3.0) * .035;
  if (input.jump && pl.swim) {
    input.jump = false;
    const fx = Math.hypot(ux, uz) > .2 ? ux / Math.hypot(ux, uz) : Math.cos(pl.h);
    const fz = Math.hypot(ux, uz) > .2 ? uz / Math.hypot(ux, uz) : -Math.sin(pl.h);
    const ax = pl.x + fx * 1.2, az = pl.z + fz * 1.2, ah = ground(ax, az, wSurf + 2.4);
    if (!isWater(ah) && ah.h <= wSurf + 2.1) {
      pl.x = ax; pl.z = az; pl.y = ah.h + .05; pl.vy = 2.4; pl.swim = false; sfx.splash(); splash(pl.x, wSurf + .05, pl.z, 18);
    } else {
      pl.vy = 2.6; sfx.swim(); splash(pl.x, wSurf + .04, pl.z, 10);
    }
  } else if (input.jump && pl.air < .1 && !pl.swim) { pl.vy = 4.3; pl.air = .2; input.jump = false; }
  pl.vy -= 11 * (G.grav || 1) * dt; pl.y += pl.vy * dt; if (pl.y <= gh) { if (pl.vy < -1.5) pl.land = clamp(-pl.vy / 8, .15, 1); if (pl.vy < -9) { shake = .5; sfx.hit(.4); } else if (pl.vy < -4 && !isWater(g)) sfx.landing?.(clamp(-pl.vy / 9, .3, .9)); if (isWater(g) && pl.vy < -1.0) { sfx.splash(); splash(pl.x, g.h + .05, pl.z, 22); } pl.y = gh; pl.vy = 0; pl.air = 0; } else if (pl.vy <= 0 && pl.y - gh < .45 && pl.air < .15) { pl.y = gh; pl.vy = 0; } else pl.air += dt; if (isWater(g)) pl.y = Math.max(pl.y, gh);
  const v = Math.hypot(pl.vx, pl.vz); pl.v = v; pl.vis = lerp(pl.vis, pl.air > .15 ? .2 : v, 1 - Math.exp(-dt * 12)); if (G.mikRicht?.()) pl.h += angDiff(pl.h, pl.yaw + Math.PI / 2) * (1 - Math.exp(-dt * 16)); else if (v > .2) pl.h += angDiff(pl.h, Math.atan2(-pl.vz, pl.vx)) * (1 - Math.exp(-dt * 10)); const op = pl.ph; pl.ph += pl.vis * dt * (v > 2.6 ? 2.35 : 4.0); if (Math.floor(op / Math.PI) !== Math.floor(pl.ph / Math.PI) && pl.air < .1 && v > .3) pl.swim ? sfx.swim() : sfx.step(g.c, v);
  if (pl.swim && v > .35) { pl.swimFxT = (pl.swimFxT || 0) - dt; if (pl.swimFxT <= 0) { pl.swimFxT = .20; splash(pl.x, g.h + .04, pl.z, 5); } }
  pl.gc = g.c; }

function carStep(dt) { // fietsmodel + 6-bak, AWD/RWD/FWD, veer-demper ophanging & live handling-tuner (Sketchbook/Fable_GTA-stijl)
  const c = pl.car, t = TYPES[c.type], van = t.k === 'van' || t.big, sport = ['mustang', 'tt', 'merc', 'tesla', 'mini21', 'etron'].includes(c.type), co = Math.cos(pl.h), si = -Math.sin(pl.h); let vf = pl.vx * co + pl.vz * si, vs = -pl.vx * si + pl.vz * co; const g = ground(pl.x, pl.z, pl.y + .8), off = [10, 11, 12, 13, 23, 16].includes(g.c), wet = G.wet; const th = G.ovDoorsLocked ? 0 : input.y, hb = G.ovDoorsLocked ? true : input.hb;
  const hd = handling, drv = hd.drive || 'awd', vast = G.ovDoorsLocked && Math.abs(vf) < .5 ? [pl.x, pl.z, pl.h] : null; // deuren open: de bus staat op de rem en schuift niet weg als er iemand tegenaan rijdt
  const bus = G.busDienst && c.type === 'bus'; pl.remB = th < 0 && vf > .6 ? Math.min(1, (pl.remB || 0) + dt * 1.1) : 0; const wantsNitro = !bus && input.run && th > 0 && pl.nitro > .04 && !off;
  if (wantsNitro && !pl.nitroOn) pl.nitroTik = 1;
  else pl.nitroTik = Math.max(0, (pl.nitroTik || 0) - dt * 3.5);
  pl.nitroOn = wantsNitro;
  if (pl.lekBand > 0) pl.lekBand = Math.max(0, pl.lekBand - dt);
  if (wantsNitro) { pl.nitro = G.gameMode === 'sloop' ? 1 : Math.max(0, pl.nitro - dt * .32); shake = Math.max(shake, .08); G.rumble?.(.15, .35, 90); }
  else pl.nitro = Math.min(1, pl.nitro + dt * (G.gameMode === 'sloop' ? 1 : (G.gameMode === 'race' ? .12 : .05) + (pl.fly ? .35 : 0) + ((pl.skid || 0) > .35 && Math.abs(vf) > 8 ? .26 : 0)));
  // Slipstream achter andere voertuigen
  stapSlipstream(pl, G.rijdend, dt);
  // 6-traps automatische versnellingsbak + RPM
  const prevG = pl.gear, spAbs = Math.abs(vf);
  if (vf < -.4) { pl.gear = 'R'; pl.rpm = clamp(.24 + spAbs / 12, .2, 1); }
  else {
    const tops = [8, 15, 23, 32, 41, 56].map(x => x * hd.topSpeed * (sport ? 1.08 : 1));
    let gi = 0; while (gi < 5 && spAbs > tops[gi] * .92) gi++;
    const gNum = gi + 1, lo = gi ? tops[gi - 1] * .55 : 0, hi = tops[gi];
    pl.gear = gNum;
    pl.rpm = clamp(.18 + (spAbs - lo) / Math.max(2, hi - lo) * .78 + (th > 0 ? .08 : -.04), .16, 1);
    if (typeof prevG === 'number' && gNum > prevG && th > .3 && spAbs > 10) {
      pl.shiftPop = 1;
      if (wantsNitro || sport) { sfx.shift?.(); sfx.knetter?.(); }
    } else if (th < .05 && (pl.prevThr || 0) > .45 && spAbs > 16 && sport) {
      sfx.knetter?.();
    }
  }
  pl.prevThr = th;
  const sl = ground(pl.x + co, pl.z + si, pl.y + 1).h - ground(pl.x - co, pl.z - si, pl.y + 1).h;
  const gebruikReal = hd.model === 'realistisch' || hd.naam === 'Realistisch';
  const dyn = (gebruikReal ? stapRealistisch : stapRijden)(pl, t, hd, { th, x: input.x, hb }, dt, { vf, vs, off, wet, snow: G.snow || 0, slope: sl, bus, van, sport, wantsNitro });
  vf = dyn.vf; vs = dyn.vs; pl.steer = dyn.steer; pl.yr = dyn.yr; const a = dyn.accel; pl.h += pl.yr * dt;
  const c2 = Math.cos(pl.h), s2 = -Math.sin(pl.h); pl.vx = c2 * vf - s2 * vs; pl.vz = s2 * vf + c2 * vs; pl.skid = dyn.skid;
  if (Math.abs(vf) > 9 && !tegelOp(pl.x + pl.vx * 1.6, pl.z + pl.vz * 1.6) && !gatOp(pl.x + pl.vx * 1.6, pl.z + pl.vz * 1.6) && rand(pl.x, pl.z) > 60) { const k = Math.exp(-dt * 1.6); pl.vx *= k; pl.vz *= k; }
  if (pl.dash > 0) pl.dash -= dt; /* zitten we vast in een ander voertuig en geeft de speler gas: na twee tellen mag je erdoorheen loskomen */ if (pl.tegen && input.y && Math.abs(pl.v) < 1.3) { if ((pl.klem = (pl.klem || 0) + dt) > 2) { pl.tegen.los = G.time + 5; pl.klem = 1.7; } } else pl.klem = Math.max(0, (pl.klem || 0) - dt); pl.tegen = null; const n = Math.ceil(Math.hypot(pl.vx, pl.vz) * dt / .4) || 1, out = {}, bx = pl.x, bz = pl.z; for (let i = 0; i < n; i++) { pl.x += pl.vx * dt / n; pl.z += pl.vz * dt / n; const L = t.L * .34, cc = Math.cos(pl.h), ss = -Math.sin(pl.h); pl.deckNow = ground(pl.x, pl.z, pl.y + .8).deck; for (const k of t.L > 8 ? [t.L / 2 - .95, .95 - t.L / 2, t.L * .21, t.L * -.21, 0] : [L, -L, 0]) { const p = { x: pl.x + cc * k, z: pl.z + ss * k }, ox = p.x, oz = p.z; if (solids(p, .9, pl.y + .1, 1.2, out, { vx: pl.vx, vz: pl.vz })) { const dx = p.x - ox, dz = p.z - oz; pl.x += dx; pl.z += dz; const vn = pl.vx * out.x + pl.vz * out.z; if (vn < 0) { pl.vx -= 1.25 * vn * out.x; pl.vz -= 1.25 * vn * out.z; pl.vx *= .96; pl.vz *= .96; pl.yr += (cc * out.z - ss * out.x) * Math.sign(k) * vn * -.05 * -1; if (vn < -3 && !(c.klapT > G.time)) { c.klapT = G.time + .3; deuk(c, p.x - out.x * .9, p.z - out.z * .9, -vn); if (vn < -7) G.raakAuto?.(c, (-vn - 6) * 7); } crash(-vn, true); } } cars.near(p.x, p.z, 8, o => { if (o === c || o.los > G.time || Math.abs(o.y - pl.y) > 1.8) return; carCircles(o, (a, b) => { const dx = pl.x + cc * k - a, dz = pl.z + ss * k - b, d = Math.hypot(dx, dz); if (d < 1.78 && d > .01) { if (d < 1.6 || t.big || TYPES[o.type].big) pl.tegen = o; const nx = dx / d, nz = dz / d; pl.x += nx * (1.78 - d) * .7; pl.z += nz * (1.78 - d) * .7; const ovx = o.state === 'ai' ? Math.cos(o.h) * o.v : o.vx, ovz = o.state === 'ai' ? -Math.sin(o.h) * o.v : o.vz, rn = (pl.vx - ovx) * nx + (pl.vz - ovz) * nz; if (rn < -.4) { const j = stoot(c.type, o.type, rn), px = a + nx * d * .5, pz = b + nz * d * .5, ma = massa(c.type), mo = massa(o.type); pl.vx += nx * j / ma; pl.vz += nz * j / ma; if (rn < -2) pl.yr += draai(c.type, pl.x, pl.z, px, pz, nx, nz, j) * .45; bump(o, -nx * j / mo, -nz * j / mo, draai(o.type, o.x, o.z, px, pz, -nx, -nz, j)); if (rn < -3 && !(o.klapT > G.time)) { o.klapT = G.time + .35; deuk(o, px, pz, -rn); deuk(c, px, pz, -rn * Math.min(1, mo / ma)); if (rn < -5) { G.raakAuto?.(o, (-rn - 4) * 13); G.raakAuto?.(c, (-rn - 5) * 6); } } crash(-rn, true); } } }); }); for (const tr of trams) for (const m of tr.m) if (Math.hypot(m.x - p.x, m.z - p.z) < 7) { const lx = (p.x - m.x) * Math.cos(m.h) - (p.z - m.z) * Math.sin(m.h), lz = (p.x - m.x) * Math.sin(m.h) + (p.z - m.z) * Math.cos(m.h); if (Math.abs(lx) < 3.6 && Math.abs(lz) < 2.2) { const d = (2.2 - Math.abs(lz)) * Math.sign(lz || 1); pl.x += Math.sin(m.h) * d; pl.z += Math.cos(m.h) * d; pl.vx = pl.vx * .6 + Math.sin(m.h) * Math.sign(lz) * 1; pl.vz = pl.vz * .6 + Math.cos(m.h) * Math.sign(lz) * 1; crash(5); } } } }
  { /* tegen een muur duwen is geen rijden: de snelheid is wat je echt aflegt */ const echt = Math.hypot(pl.x - bx, pl.z - bz) / Math.max(dt, .001), w = Math.hypot(pl.vx, pl.vz); if (echt < w * .6 - .3) { const f = (echt + .3) / w; pl.vx *= f; pl.vz *= f; vf *= f; } pl.muur = Math.abs(input.y) > .3 && echt < .8 && !pl.fly ? (pl.muur || 0) + dt : 0; }
  if (vast) { pl.x = vast[0]; pl.z = vast[1]; pl.h = vast[2]; pl.vx = pl.vz = pl.yr = 0; }
  edge(); const cc = Math.cos(pl.h), ss = -Math.sin(pl.h), A = t.ax[0], gf = ground(pl.x + cc * A, pl.z + ss * A, pl.y + .9), gr = ground(pl.x - cc * A, pl.z - ss * A, pl.y + .9), gl = ground(pl.x - ss * .75, pl.z + cc * .75, pl.y + .9), gt = ground(pl.x + ss * .75, pl.z - cc * .75, pl.y + .9); const y = Math.max((gf.h + gr.h) / 2, -99), bmp = off ? Math.sin(pl.x * 2.3) * Math.sin(pl.z * 2.9) * .025 * Math.min(1, Math.abs(vf) / 5) : 0; if (pl.y - y > .35 || pl.fly) { if (!pl.fly) { pl.fly = [pl.x, pl.z]; pl.vy = Math.max(0, pl.vg || 0) * 1.25; if (pl.vy > 3.5) G.slowMo?.(.46, .7); } pl.vy -= 12 * (G.grav || 1) * dt; pl.y = Math.max(y, pl.y + pl.vy * dt); if (pl.y <= y) { const jumpD = Math.hypot(pl.x - pl.fly[0], pl.z - pl.fly[1]); G.ev?.('sprong', jumpD); if (jumpD > 8 && saveJumpRecord(jumpD)) ui.toast(`Nieuw sprong-record: ${jumpD.toFixed(1).replace('.', ',')} m!`, 'jrec'); if (jumpD > 14) G.slowMo?.(.48, .55); pl.fly = null; landKlop(pl, pl.vy); if (pl.vy < -3) { shake = Math.max(shake, .35); sfx.hit(.3); G.rumble?.(.55, .4, 150); } } } else { pl.vg = lerp(pl.vg || 0, clamp((y - (pl.y0 ?? y)) / Math.max(dt, .004), -9, 9), .45); pl.vy = 0; pl.y = lerp(pl.y, y + bmp, 1 - Math.exp(-dt * 18)); }
  // veer-demper ophanging (verticale stuiter + duik/rol naar handling.suspension)
  const sk = hd.suspension;
  const veer = veerCarrosserie(pl, a, pl.yr * vf, bmp, dt, sk);
  pl.y0 = pl.fly ? undefined : y; if (G.spin > 0) pl.h += dt * 5; const kk = 1 - Math.exp(-dt * 9); c.pitch = lerp(c.pitch, clamp(Math.atan2(gf.h - gr.h, 2 * A), -.4, .4) + veer.pitch, kk); c.roll = lerp(c.roll, clamp(Math.atan2(gl.h - gt.h, 1.5), -.35, .35) + veer.roll, kk); if (isWater(gf) && isWater(gr) && !gf.deck) { sfx.splash(); splash(pl.x, pl.y, pl.z, 60); G.ev?.('nat'); ui.toast('De auto staat weer op de weg. Hij druipt nog wat'); const q = nearest(pl.lx ?? pl.x, pl.lz ?? pl.z, CARS, 200) || { x: 60, z: 20, h: 0 }; pl.x = q.x; pl.z = q.z; pl.h = q.h; { const r = G.routeNu?.(), n = r?.find(p => Math.hypot(p[0] - q.x, p[1] - q.z) > 9); if (n && (n[0] - q.x) * Math.cos(q.h) - (n[1] - q.z) * Math.sin(q.h) < 0) pl.h += Math.PI; } pl.vx = pl.vz = 0; pl.y = ground(q.x, q.z, 1e9).h; camInit = false; } else if ([1, 2, 7].includes(g.c) && Math.random() < .05) { pl.lx = pl.x; pl.lz = pl.z; }
  pl.v = vf; pl.off = off; pl.gc = g.c; pl.thr = th > 0 ? th : 0; c.x = pl.x; c.y = pl.y + veer.heave; c.z = pl.z; c.h = pl.h; c.steer = pl.steer; c.dist += vf * dt; c.brake = (th < 0 && vf > .5) || hb; c.v = Math.abs(vf); cars.move(c); G.stats.km += Math.abs(vf) * dt / 1000; }
function crash(v, vonk) { if (v < 1.2 || pl.dash > 0) return; pl.dash = .25; sfx.hit(clamp(v / 14, .1, 1)); shake = Math.max(shake, clamp(v / 18, .05, .9)); G.rumble?.(clamp(v / 14, .2, 1), clamp(v / 10, .15, .9), 180); if (v > 3 && !vonk) sparks(pl.x + Math.cos(pl.h) * 1.8, pl.y + .6, pl.z - Math.sin(pl.h) * 1.8, Math.min(26, v * 2 | 0)); G.onCrash?.(v); }

function bikeStep(dt) { const co = Math.cos(pl.h), si = -Math.sin(pl.h), g = ground(pl.x, pl.z, pl.y + .7), off = [10, 11, 12, 16, 23].includes(g.c), top = (input.run ? 10.5 : 6.6) * (off ? .55 : 1); let v = pl.v; if (input.y > 0) v += clamp(top - v, -3, 2.6) * dt * 1.1; else if (input.y < 0) v -= (v > .2 ? 7 : 1.2) * dt; else v -= clamp(v, -1, 1) * .7 * dt; const sl = ground(pl.x + co, pl.z + si, pl.y + .8).h - ground(pl.x - co, pl.z - si, pl.y + .8).h; v -= clamp(sl / 2, -.2, .2) * 6 * dt; v = clamp(v, -1.2, 14); const ms = lerp(.75, .14, smooth(1, 9, Math.abs(v))); pl.steer = lerp(pl.steer, -input.x * ms, 1 - Math.exp(-dt * 6)); pl.h += v / 1.1 * Math.tan(pl.steer) * dt; pl.lean = lerp(pl.lean, clamp(v * v / 1.1 * Math.tan(pl.steer) / 9.8, -.5, .5) * -.9, 1 - Math.exp(-dt * 6)); pl.vx = Math.cos(pl.h) * v; pl.vz = -Math.sin(pl.h) * v; const n = Math.ceil(Math.abs(v) * dt / .25) || 1; for (let i = 0; i < n; i++) { const p = { x: pl.x + pl.vx * dt / n, z: pl.z + pl.vz * dt / n }, out = {}, ox = p.x, oz = p.z; const gg = ground(p.x, p.z, pl.y + .7); pl.deckNow = gg.deck; if (gg.h > pl.y + .55) { v *= .2; break; } let hit = solids(p, .42, pl.y, 1.5, out, undefined, true); cars.near(p.x, p.z, 4, c => { if (Math.abs(c.y - pl.y) > 1.6) return; carCircles(c, (a, b) => { const dx = p.x - a, dz = p.z - b, d = Math.hypot(dx, dz); if (d < 1.3 && d > .01) { p.x = a + dx / d * 1.3; p.z = b + dz / d * 1.3; hit = true; } }); }); if (hit) { const mv = Math.hypot(p.x - pl.x, p.z - pl.z) * n / dt; if (Math.abs(v) - mv > 1.5) crash(Math.abs(v) - mv); v = Math.sign(v) * Math.min(Math.abs(v), mv + .3); } pl.x = p.x; pl.z = p.z; } edge(); const g2 = ground(pl.x, pl.z, pl.y + .7); if (isWater(g2)) { leave(true); sfx.splash(); ui.toast('Plons! Dat was geen stoep'); return; } pl.y = pl.y - g2.h > .4 ? Math.max(g2.h, pl.y - 6 * dt) : lerp(pl.y, g2.h, 1 - Math.exp(-dt * 16)); pl.v = v; pl.dist += v * dt; pl.gc = g2.c; G.stats.fiets += Math.abs(v) * dt / 1000; }

/** door een haag rijden: blaadjes, geritsel en een beetje vaart eraf, geen klap */
function doorHaag(dt) { const fiets = pl.mode === 'bike', sp = fiets ? Math.abs(pl.v) : Math.hypot(pl.vx, pl.vz); if (sp < .6) return; const k = Math.exp(-dt * (fiets ? 2.4 : .9)), R = () => Math.random() - .5; if (fiets) pl.v *= k; else { pl.vx *= k; pl.vz *= k; }
  if (!(pl.haagT > G.time)) { pl.haagT = G.time + .17; sfx.ritsel?.(clamp(sp / 12, .3, 1)); G.rumble?.(.12, .1, 60); }
  const co = Math.cos(pl.h), si = -Math.sin(pl.h), m = Math.min(sp, 14) * .3; for (let i = 0; i < 2; i++) puff(4, haag.x + R() * 1.3, pl.y + .25 + Math.random() * .9, haag.z + R() * 1.3, co * m + R() * 2.4, 1 + Math.random() * 1.8, si * m + R() * 2.4, .07, 1.1 + Math.random() * .7, [.10, .21, .05], .95); }

export function updatePlayer(dt, cam) {
  if (pl.reis) { pl.vx = pl.vz = pl.v = 0; camera(dt, cam); return; }
  if (pl.boost > 0) pl.boost -= dt;
  const drag = G.viewDrag(input.look()); if (G.cabGrijp?.()) drag.x = drag.y = 0; { const z = G.mikM?.() || 0; if (z > .05) { const f = lerp(1, clamp(cam.fov / 62, .16, 1), z); drag.x *= f; drag.y *= f; } } if (drag.x || drag.y) idle = 0; else idle += dt; pl.yaw -= drag.x; pl.pitch = clamp(pl.pitch - drag.y, -1.35, 1.2);
  if (G.kartActive && pl.mode === 'car') { pl.fp = false; pl.show = false; G.kartStap(dt); G.kartCam(dt, cam, setFov); camInit = false; spot.intensity = 0; return; }
  if (pl.mode === 'plane') { G.planeStep?.(dt); G.planeCam?.(dt, cam, setFov); spot.intensity = 0; return; }
  if (pl.mode === 'boat') { pl.show = false; bootStep(dt, pl); bootCam(dt, cam, setFov, pl); camInit = false; spot.intensity = 0; return; }
  if (pl.mode === 'walk') walkStep(dt); else if (pl.mode === 'car') carStep(dt); else { pl.nitroOn = false; if (pl.mode === 'bike') bikeStep(dt); else if (pl.mode === 'tram') tramStep(dt); }
  if (haag.t === G.time && (pl.mode === 'car' || pl.mode === 'bike')) doorHaag(dt);
  if (pl.mode === 'drone') { G.droneStap(dt, cam); return; }
  camera(dt, cam); const night = smooth(.25, .7, G.night); if (pl.mode === 'car' || pl.mode === 'bike') { const co = Math.cos(pl.h), si = -Math.sin(pl.h), f = pl.mode === 'car' ? 2 : .6; spot.position.set(pl.x + co * f, pl.y + .75, pl.z + si * f); spot.target.position.set(pl.x + co * 16, pl.y - .4, pl.z + si * 16); spot.intensity = night * (pl.mode === 'car' ? 150 : 26); } else spot.intensity = 0; }
function camera(dt, cam) {
  if (G.w3 < .5 && pl.mode === 'walk') { pl.yaw += angDiff(pl.yaw, pl.h - Math.PI / 2) * (1 - Math.exp(-dt * 3)); pl.pitch = lerp(pl.pitch, -.12, 1 - Math.exp(-dt * 3)); }
  const veh = pl.mode === 'car' || pl.mode === 'bike'; const co = Math.cos(pl.h), si = -Math.sin(pl.h); if (veh && (idle > 1.1 || !camInit) && !input.mouseHeld) { /* in een slip kijkt de camera voor 65% mee naar de snelheidsvector (palermo-drive) */ const glij = pl.mode === 'car' && pl.v > 6 ? clamp(Math.atan2(pl.vz * co - pl.vx * si, pl.v), -.65, .65) * .65 : 0, want = pl.h - glij - Math.PI / 2 + (pl.v < -1.5 ? Math.PI : 0); pl.yaw += angDiff(pl.yaw, want) * (camInit ? 1 - Math.exp(-dt * (1.2 + Math.min(3, Math.abs(pl.v) * .25))) : 1); pl.pitch = lerp(pl.pitch, pl.fp ? -.04 : -.13, 1 - Math.exp(-dt * 1.5)); }
  if (pl.mode === 'tram') { tramCam(dt, cam, setFov); camInit = true; return; } tramNaloop(dt); pl.tr0 = 0;
  const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), cps = Math.cos(pl.pitch), snp = Math.sin(pl.pitch); shake = G.set?.rust ? 0 : Math.max(0, shake - dt * 1.8); const rust = G.set?.rust ? 0 : 1, sh = shake * shake * .5, T_ = G.time, wv = pl.mode === 'car' ? Math.abs(pl.v) : 0, weg_ = rust * (smooth(24, 50, wv) * (pl.off ? 2 : 1) * .009 + (pl.lekBand > 0 ? Math.abs(Math.sin(T_ * 14)) * .012 * Math.min(1, wv / 12) : 0)), jx = (Math.sin(T_ * 61) + Math.sin(T_ * 97 + 1)) * .25 * sh, jy = (Math.sin(T_ * 71 + 2) + Math.sin(T_ * 113)) * (.25 * sh + weg_ * .5) + Math.sin(T_ * 23) * weg_ * .35, jr = Math.sin(T_ * 53 + .7) * shake * .02 - (rust && pl.mode === 'car' && !pl.fp ? clamp((pl.yr || 0) * pl.v, -9, 9) * .0022 : 0); /* schudden met golven in plaats van losse sprongen, en een beetje meehellen in de bocht */
  if (pl.camWeg) { pl.camWeg = 0; camInit = false; } if (G.busCam?.(dt, cam, setFov)) { camInit = true; return; } if (pl.fp || eerste('binnenin', pl) || pl.lift === 'g' || G.mikKijker?.() || G.kijkerAan?.()) { pl.show = false; let hx = pl.x, hz = pl.z, hy = pl.y + 1.64 + Math.sin(pl.ph * 2) * .018 * Math.min(1, pl.vis); if (pl.mode === 'car') { const o = TYPES[pl.car.type].oog; hx = pl.x + co * o[0] - si * o[2]; hz = pl.z + si * o[0] + co * o[2]; hy = pl.y + o[1]; } else if (pl.mode === 'bike') { hx = pl.x - co * .05; hz = pl.z - si * .05; hy = pl.y + 1.62; pl.show2 = false; } if (pl.swim) hy = Math.max(pl.y + 1.48, (pl.wSurf ?? pl.y + 1.1) + .34); cam.position.set(hx + jx, hy + jy, hz); cam.rotation.set(pl.pitch, pl.yaw, (pl.mode === 'bike' ? -pl.lean * .5 : 0) + jr, 'YXZ'); { if (G.kijkerAan?.()) { setFov(cam, 62 / (G.kijkerZoom?.() || 6), dt * 6); } else { const z = pl.mode === 'walk' ? G.mikM?.() || 0 : 0; setFov(cam, z > .02 ? lerp(72, G.mikZoom(), z) : 74 + Math.min(4, Math.abs(pl.v) * .1), z > .02 ? dt * 5 : dt * .6) /* achter het stuur verandert de kijkhoek nauwelijks met de snelheid: anders zoomt het beeld bij elk gas geven en remmen */; } } camInit = true; return; }
  pl.show = pl.mode === 'walk'; pl.show2 = true; const mz = pl.mode === 'walk' ? G.mikM?.() || 0 : 0; const pb = !inside.on && plafond(pl.x, pl.z, pl.y + .3) !== null; onder = lerp(onder, pb ? 1 : 0, 1 - Math.exp(-dt * 2.5)); const v = Math.abs(pl.v), D = pl.mode === 'car' ? 5.6 + v * .055 + (pl.nitroTik || 0) * .35 + (TYPES[pl.car.type].k === 'van' ? 1.3 : TYPES[pl.car.type].big ? 6.5 : 0) : pl.mode === 'bike' ? 4.1 : lerp(lerp(3.3, 2.75, onder), 1.85, mz), hy = pl.mode === 'car' ? (TYPES[pl.car.type].big ? 3 : 1.35) : pl.mode === 'bike' ? 1.55 : 1.55, side = pl.mode === 'walk' ? lerp(.42, .66, mz) : 0; camLead = lerp(camLead, pl.mode === 'car' && !pl.fp ? clamp(-(pl.yr || 0) * .28, -.28, .28) : 0, 1 - Math.exp(-dt * 4.5)); const tx = pl.x + c * (side + camLead * 1.4), tz = pl.z - s * (side + camLead * 1.4), ty = pl.y + hy; const px = tx + s * cps * D, pz = tz + c * cps * D, py = ty - snp * D; let f = 1; if (inside.on) { for (let t = 1; t > .1; t -= .05) { const [a, b] = toL(lerp(pl.x, px, t), lerp(pl.z, pz, t)), yy = lerp(ty, py, t) - pl.y; f = t; if (Math.abs(a) < inside.W / 2 - .25 && b > .25 && b < inside.D - .25 && yy < 2.95 && yy > .3) break; } } else { f = rayWalls(pl.x, ty, pl.z, px, py, pz); if (pb) f = onderPlafond(ty, px, py, pz, f); } f = Math.max(.12, f * .92 - .02 + (f >= 1 ? .1 : 0)); f = Math.min(1, f); camD = f < camD ? f : lerp(camD, f, 1 - Math.exp(-dt * 4)); if (!camInit) camD = f; if (pl.mode === 'walk' && camD * D < .9) pl.show = false; /* rug tegen de muur: liever geen achterhoofd vol in beeld */ const y0 = lerp(ty, py, camD), x0 = lerp(pl.x, px, camD), z0 = lerp(pl.z, pz, camD), g = inside.on ? pl.y + .28 : ground(x0, z0, pb ? pl.y + 1 : Math.max(pl.y + 1, y0 + .3)).h + .28; cp.set(x0 + jx, Math.max(y0, g) + jy, z0); cam.position.copy(cp); cam.rotation.set(pl.pitch, pl.yaw + camLead * .16, jr, 'YXZ'); if (y0 < g) cam.rotation.x = Math.max(pl.pitch - Math.atan2(g - y0, Math.max(.6, camD * D)) * (1 - mz), -1.35); /* tegen een helling op: over het hoofd heen omlaag kijken, zodat je jezelf blijft zien */ setFov(cam, lerp(62 + Math.min(9, v * .22) + (pl.nitroOn ? 5 : 0), 48, mz), mz > .02 ? dt * 4 : dt * .7); camInit = true; }
const setFov = (cam, f, dt) => { const n = lerp(cam.fov, f, 1 - Math.exp(-dt * 3)); if (Math.abs(n - cam.fov) > .02) { cam.fov = n; cam.updateProjectionMatrix(); G.fovDirty = true; } };

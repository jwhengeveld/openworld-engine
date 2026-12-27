// Politie Dienst (echte 112 boevenjacht in 2 fases: auto-achtervolging + te voet aanhouden) & Sloop-Derby (120s chaos).
import * as T from 'three';
import { G, ground, collide, clamp, angDiff } from './core.js';
import { cars, makeCar, say } from './actors.js';
import { Route, nearest, CARS, nearSegs, streetAt } from './net.js';
import { pl, enterCar } from './player.js';
import { sloopStats } from './sloop.js';
import { addMoney, goTo } from './game.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';
import { sparks, puff } from './fx.js';
import { spawnDerbyVaten, clearDerbyVaten } from './stadextra.js';

export const POLICE_RANKS = ['Aspirant', 'Agent', 'Hoofdagent', 'Inspecteur', 'Commissaris'];
const CASES = [
  { title: 'Bankoverval Cityplaza', suspect: 'Rico "De Kluis" V.', car: 'mustang', col: [.78, .04, .03] },
  { title: 'Autodiefstal Batau-Noord', suspect: 'Karel B.', car: 'tt', col: [.92, .56, .02] },
  { title: 'Straatrace A.C. Verhoefweg', suspect: 'Jordy "Turbo" K.', car: 'merc', col: [.06, .14, .48] },
  { title: 'Inbraak Vreeswijk', suspect: 'Mo de Inbreker', car: 'tesla', col: [.08, .09, .11] },
  { title: 'Doorrijden na aanrijding Galecop', suspect: 'Sjaak P.', car: 'mini21', col: [.42, .06, .58] },
];

export const dienstState = {
  active: false,
  arrests: 0,
  rank: POLICE_RANKS[0],
  caseTitle: '',
  suspectName: '',
  streetName: '',
  phase: 'auto', // 'auto' | 'voet' | 'wacht'
  suspect: null,
  suspectHp: 100,
  dist: 0,
  arrestP: 0,
  dispatchT: 0,
  crook: null,
};

export const sloopDerby = {
  active: false,
  timeLeft: 120,
  score: 0,
  combo: 1,
  comboT: 0,
  lastTotal: 0,
  best: +(localStorage.getItem('nieuwegein-sloop-best') || 0),
};

let scene = null, beacon = null, copCar = null, sloopCar = null, spikeMesh = null, pinT = 0, caseIdx = 0;
export const spikeState = { active: false, x: 0, z: 0, cd: 0 };

export function dropSpikeStrip() {
  if (!dienstState.active || spikeState.cd > 0) return false;
  const co = Math.cos(pl.h), si = -Math.sin(pl.h);
  spikeState.x = pl.x + co * 6.5;
  spikeState.z = pl.z + si * 6.5;
  spikeState.y = ground(spikeState.x, spikeState.z, 2.5).h + 0.08;
  spikeState.active = true;
  spikeState.cd = 14;
  if (!spikeMesh) {
    spikeMesh = new T.Group();
    const bar = new T.Mesh(new T.BoxGeometry(0.42, 0.10, 5.2), new T.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
    for (let i = -4; i <= 4; i++) {
      const sp = new T.Mesh(new T.ConeGeometry(0.06, 0.24, 5), new T.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.9 }));
      sp.position.set(0, 0.14, i * 0.56);
      spikeMesh.add(sp);
    }
    spikeMesh.add(bar);
    scene?.add(spikeMesh);
  }
  spikeMesh.visible = true;
  spikeMesh.position.set(spikeState.x, spikeState.y, spikeState.z);
  spikeMesh.rotation.y = pl.h;
  sfx.piep?.();
  ui.toast('De spijkermat ligt', 'spike');
  return true;
}

export function switchPoliceVehicle(type = 'gran') {
  if (!dienstState.active) return;
  const x = pl.x, z = pl.z, h = pl.h;
  if (copCar) { if (pl.car === copCar) { copCar.driven = false; pl.car = null; pl.mode = 'walk'; } cars.del(copCar); }
  copCar = makeCar({
    type: type === 'sprinter' ? 'sprinter' : 'gran',
    bel: 9, kit: 'balk', col: [.90, .91, .92], nood: 1,
    x, z, y: ground(x, z, 2.5).h, h, state: 'park', gestolen: true,
  });
  cars.add(copCar);
  enterCar(copCar);
  pl.fp = false;
  ui.toast(type === 'sprinter' ? 'ME Bus (Mercedes Sprinter) ingezet!' : 'Noodhulp BMW 2 Gran Tourer ingezet!', 'pveh');
}

export function fireTaser() {
  if (!dienstState.active || dienstState.phase !== 'voet' || !dienstState.crook) return false;
  const cr = dienstState.crook;
  const d = Math.hypot(cr.x - pl.x, cr.z - pl.z);
  if (d > 19) return false;
  cr.speed = 1.1;
  sparks(cr.x, cr.y + 1.0, cr.z, 18);
  sfx.piep?.();
  say(cr, 'AU! MIJN BEEN!', 2.2);
  ui.toast('Raak. Loop ernaartoe en druk op E om aan te houden', 'taser');
  return true;
}

function makeCrookMesh() {
  const g = new T.Group();
  const dark = new T.MeshStandardMaterial({ color: 0x16191f, roughness: 0.9 });
  const stripe = new T.MeshStandardMaterial({ color: 0xe6e8ee, roughness: 0.85 });
  const skin = new T.MeshStandardMaterial({ color: 0xd9b092, roughness: 0.75 });
  const beanie = new T.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.8 });

  const legL = new T.Mesh(new T.BoxGeometry(0.18, 0.68, 0.18), dark); legL.position.set(-0.13, 0.34, 0);
  const legR = new T.Mesh(new T.BoxGeometry(0.18, 0.68, 0.18), dark); legR.position.set(0.13, 0.34, 0);
  const torso = new T.Mesh(new T.BoxGeometry(0.48, 0.68, 0.28), dark); torso.position.set(0, 1.02, 0);
  const band = new T.Mesh(new T.BoxGeometry(0.50, 0.12, 0.30), stripe); band.position.set(0, 1.08, 0);
  const head = new T.Mesh(new T.BoxGeometry(0.30, 0.30, 0.30), skin); head.position.set(0, 1.54, 0);
  const hat = new T.Mesh(new T.BoxGeometry(0.32, 0.14, 0.32), beanie); hat.position.set(0, 1.69, 0);
  const armL = new T.Mesh(new T.BoxGeometry(0.14, 0.56, 0.14), dark); armL.position.set(-0.32, 1.06, 0);
  const armR = new T.Mesh(new T.BoxGeometry(0.14, 0.56, 0.14), dark); armR.position.set(0.32, 1.06, 0);

  g.add(legL, legR, torso, band, head, hat, armL, armR);
  return { root: g, legL, legR, armL, armR };
}

function updateRank() {
  const idx = Math.min(POLICE_RANKS.length - 1, Math.floor(dienstState.arrests / 2));
  dienstState.rank = POLICE_RANKS[idx];
}

export function buildPolitieDienst(sc) {
  scene = sc;
  const g = new T.Group();
  const mat = new T.MeshBasicMaterial({ color: 0xff2233, transparent: true, opacity: 0.92 });
  const cone = new T.Mesh(new T.ConeGeometry(0.68, 1.45, 6).rotateX(Math.PI), mat);
  cone.position.y = 3.35;
  const ring = new T.Mesh(new T.RingGeometry(2.2, 2.65, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff3344, side: T.DoubleSide, transparent: true, opacity: 0.75 }));
  ring.position.y = 0.25;
  g.add(cone, ring);
  g.visible = false;
  beacon = g;
  scene.add(beacon);
  G.onSloopBonus = n => addSloopScore(n * 100);
}

function cleanupSuspect() {
  if (dienstState.suspect) { cars.del(dienstState.suspect); dienstState.suspect = null; }
  if (dienstState.crook) { scene?.remove(dienstState.crook.mesh.root); dienstState.crook = null; }
  if (beacon) beacon.visible = false;
}

function spawnSuspect() {
  if (!scene) return;
  cleanupSuspect();
  const sc = CASES[caseIdx++ % CASES.length];
  dienstState.caseTitle = sc.title;
  dienstState.suspectName = sc.suspect;
  dienstState.phase = 'auto';
  dienstState.suspectHp = 100;
  dienstState.arrestP = 0;
  pinT = 0;

  let picked = null;
  nearSegs(pl.x, pl.z, 210, e => {
    if (picked || !CARS(e.k) || e.L < 14) return;
    const mid = e.p[e.p.length >> 1];
    const d = Math.hypot(mid[0] - pl.x, mid[2] - pl.z);
    if (d >= 85 && d <= 190) picked = e;
  });

  let c;
  if (!picked) {
    const q = nearest(pl.x + 110, pl.z - 60, CARS, 240) || { x: pl.x + 80, z: pl.z, h: 0 };
    c = makeCar({ type: sc.car, col: sc.col, x: q.x, z: q.z, y: ground(q.x, q.z, 1e9).h, h: q.h, state: 'ai', v: 14, pace: 1.45 });
  } else {
    const R = new Route(CARS, e => e.o ? 0 : 1.5, 7);
    R.start(picked, 1, 0.5);
    R.s = R.s0;
    const q = R.at(R.s);
    c = makeCar({
      type: sc.car, col: sc.col,
      x: q.x, z: q.z, y: q.y, h: Math.atan2(-q.dz, q.dx),
      state: 'ai', R, v: 15, pace: 1.48,
    });
  }
  cars.add(c);
  dienstState.suspect = c;
  dienstState.streetName = streetAt(c.x, c.z) || 'Nieuwegein';
  try { goTo(c.x, c.z, 1); } catch {}
  sfx.alarm?.();
  ui.toast(`${sc.title}: ${sc.suspect}. Rijd de auto klem tot de verdachte uitstapt`, '112');
}

function bailOutCrook() {
  const s = dienstState.suspect;
  if (!s) return;
  const cx = s.x - Math.sin(s.h) * 2.1, cz = s.z - Math.cos(s.h) * 2.1;
  const cy = ground(cx, cz, s.y + 1.5).h;
  const mesh = makeCrookMesh();
  mesh.root.position.set(cx, cy, cz);
  scene?.add(mesh.root);
  dienstState.crook = { x: cx, y: cy, z: cz, h: 0, ph: 0, mesh, speed: 4.8 };
  dienstState.phase = 'voet';
  s.R = null; s.v = 0; s.vx = 0; s.vz = 0;
  puff(0, s.x, s.y + 1.1, s.z, 0, 1.2, 0, 0.9, 1.4, [0.32, 0.32, 0.34], 0.72);
  say(dienstState.crook, 'NOOIT! IK GEEF ME NIET OVER!', 4.2);
  ui.toast(`${dienstState.suspectName} vlucht te voet. Kom dichtbij en druk op E om aan te houden`, 'bail');
  sfx.alarm?.();
}

export function tryArrestCrook() {
  if (!dienstState.active || dienstState.phase !== 'voet' || !dienstState.crook) return false;
  const d = Math.hypot(dienstState.crook.x - pl.x, dienstState.crook.z - pl.z);
  if (d > 6.5) return false;
  completeArrest();
  return true;
}

export function politiePrompt() {
  if (!dienstState.active || dienstState.phase !== 'voet' || !dienstState.crook) return null;
  const d = Math.hypot(dienstState.crook.x - pl.x, dienstState.crook.z - pl.z);
  if (d <= 6.5) return { txt: `${dienstState.suspectName} in de boeien slaan!` };
  return null;
}

function completeArrest() {
  dienstState.arrests++;
  updateRank();
  addMoney(200);
  sfx.arrest?.();
  const target = dienstState.crook || dienstState.suspect;
  if (target) sparks(target.x, target.y + 1.0, target.z, 22);
  ui.toast(`Aangehouden. € 200 erbij, je rang is ${dienstState.rank}`, 'arrest');
  cleanupSuspect();
  dienstState.phase = 'wacht';
  dienstState.dispatchT = 3.2;
}

export function startPolitieDienst() {
  stopPolitieDienst();
  dienstState.active = true;
  dienstState.arrests = 0;
  updateRank();

  const q = nearest(-38, -174, CARS, 120) || { x: -38, z: -174, h: 0 };
  copCar = makeCar({
    type: 'gran', bel: 9, kit: 'balk', col: [.90, .91, .92], nood: 1,
    x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true,
  });
  cars.add(copCar);
  enterCar(copCar);
  pl.fp = false;
  pl.nitro = 1;
  spawnSuspect();
}

export function stopPolitieDienst() {
  dienstState.active = false;
  cleanupSuspect();
  spikeState.active = false;
  spikeState.cd = 0;
  if (spikeMesh) spikeMesh.visible = false;
  if (copCar) { if (pl.car === copCar) { copCar.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; } cars.del(copCar); copCar = null; }
}

export function updatePolitieDienst(dt) {
  if (!dienstState.active) return;

  if (dienstState.phase === 'wacht') {
    dienstState.dispatchT -= dt;
    if (dienstState.dispatchT <= 0) spawnSuspect();
    return;
  }
  if (spikeState.cd > 0) spikeState.cd = Math.max(0, spikeState.cd - dt);
  if (spikeState.active && dienstState.phase === 'auto' && dienstState.suspect) {
    const s = dienstState.suspect;
    if (Math.hypot(s.x - spikeState.x, s.z - spikeState.z) < 6.0) {
      spikeState.active = false;
      if (spikeMesh) spikeMesh.visible = false;
      dienstState.suspectHp = Math.max(0, dienstState.suspectHp - 52);
      s.v = Math.min(s.v || 0, 5);
      sparks(s.x, s.y + 0.5, s.z, 26);
      sfx.hit?.(0.9);
      ui.toast('De spijkermat heeft de banden lek geprikt', 'spikehit');
    }
  }

  // FASE 2: Boef vlucht te voet!
  if (dienstState.phase === 'voet' && dienstState.crook) {
    const cr = dienstState.crook;
    const dx = cr.x - pl.x, dz = cr.z - pl.z, dist = Math.hypot(dx, dz) || 1;
    const p = { x: cr.x + (dx / dist) * cr.speed * dt, z: cr.z + (dz / dist) * cr.speed * dt };
    collide(p, 0.45, cr.y, 1.6);
    cr.x = p.x; cr.z = p.z;
    cr.y = ground(cr.x, cr.z, cr.y + 2).h;
    cr.h = Math.atan2(dx, dz);
    cr.ph += cr.speed * dt * 2.8;
    cr.mesh.root.position.set(cr.x, cr.y, cr.z);
    cr.mesh.root.rotation.y = cr.h;
    cr.mesh.legL.rotation.x = Math.sin(cr.ph) * 0.7;
    cr.mesh.legR.rotation.x = -Math.sin(cr.ph) * 0.7;
    cr.mesh.armL.rotation.x = -Math.sin(cr.ph) * 0.65;
    cr.mesh.armR.rotation.x = Math.sin(cr.ph) * 0.65;
    dienstState.dist = Math.round(dist);

    if (beacon) {
      beacon.visible = true;
      beacon.position.set(cr.x, cr.y - 0.6 + Math.sin(G.time * 7) * 0.25, cr.z);
      beacon.rotation.y += dt * 4;
    }
    if (dist < 4.0) completeArrest();
    return;
  }

  // FASE 1: Auto-achtervolging
  const s = dienstState.suspect;
  if (!s) { dienstState.phase = 'wacht'; dienstState.dispatchT = 1.5; return; }

  const dist = Math.hypot(s.x - pl.x, s.z - pl.z);
  const plSpd = Math.hypot(pl.vx, pl.vz);

  if (s.R) {
    s.R.extend();
    s.R.trim(s.R.s);
    if (dist < 14 && plSpd < 4.5) s.v = Math.max(0, s.v - 8 * dt);
    else s.v = clamp(s.v + (18.5 - s.v) * dt * 1.15, 0, 24);
    s.R.s += s.v * dt;
    const f = s.R.at(s.R.s + 1.3), r = s.R.at(s.R.s - 1.3);
    const h = Math.atan2(-(f.z - r.z), f.x - r.x);
    s.h += angDiff(s.h, h) * Math.min(1, dt * 8);
    s.x = (f.x + r.x) * 0.5;
    s.z = (f.z + r.z) * 0.5;
    s.y = ground(s.x, s.z, s.y + 2).h;
    s.dist += s.v * dt;
    cars.move(s);
  }

  // Rammen beschadigt de vluchtauto
  if (dist < 4.6 && plSpd > 6.5) {
    const dmg = clamp(plSpd * 1.4, 8, 28) * dt * 5;
    dienstState.suspectHp = Math.max(0, dienstState.suspectHp - dmg);
    sparks(s.x, s.y + 0.85, s.z, 3);
  }

  dienstState.dist = Math.round(dist);
  if (G.time % 1.5 < dt) dienstState.streetName = streetAt(s.x, s.z) || dienstState.streetName;
  if (beacon) {
    beacon.visible = true;
    beacon.position.set(s.x, s.y + Math.sin(G.time * 6) * 0.25, s.z);
    beacon.rotation.y += dt * 3;
  }

  const sSpeed = Math.hypot(s.vx || 0, s.vz || 0) + (s.R ? s.v : 0);
  if (dist < 13 && sSpeed < 6.0) pinT += dt;
  else pinT = Math.max(0, pinT - dt * 0.5);
  dienstState.arrestP = clamp(pinT / 1.4, 0, 1);

  if (dienstState.suspectHp <= 0 || pinT >= 1.4) {
    bailOutCrook();
  }
}

export function politieDienstMarkers() {
  if (!dienstState.active) return [];
  const t = dienstState.phase === 'voet' ? dienstState.crook : dienstState.suspect;
  if (!t) return [];
  return [{ x: t.x, z: t.z, r: 9.5, c: dienstState.phase === 'voet' ? '#ff9800' : '#ff2233', s: '#fff', tx: dienstState.phase === 'voet' ? 'B' : '!' }];
}

// ---- Sloop-Derby (120 sec chaos)
export function switchSloopVehicle(type = 'mustang') {
  if (!sloopDerby.active) return;
  const x = pl.x, z = pl.z, h = pl.h;
  if (sloopCar) { if (pl.car === sloopCar) { sloopCar.driven = false; pl.car = null; pl.mode = 'walk'; } cars.del(sloopCar); }
  const col = type === 'brand' ? [.62, .012, .012] : type === 'hgv' ? [.86, .42, .02] : [.82, .22, .02];
  sloopCar = makeCar({ type, col, x, z, y: ground(x, z, 2.5).h, h, state: 'park', gestolen: true });
  cars.add(sloopCar);
  enterCar(sloopCar);
  pl.fp = false;
  pl.nitro = 1;
}

export function sloopRank(score) {
  return score >= 5000 ? 'LEGENDARISCH' : score >= 2500 ? 'Nieuwegein Ramp' : score >= 1000 ? 'Sloopkogel' : 'Sloper';
}

export function startSloopDerby() {
  stopSloopDerby();
  sloopDerby.active = true;
  sloopDerby.timeLeft = 120;
  sloopDerby.score = 0;
  sloopDerby.combo = 1;
  sloopDerby.comboT = 0;
  sloopDerby.lastTotal = sloopStats.totaal;

  const q = nearest(-38, -174, CARS, 120) || { x: -38, z: -174, h: 0 };
  sloopCar = makeCar({ type: 'mustang', col: [.82, .22, .02], x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true });
  cars.add(sloopCar);
  enterCar(sloopCar);
  pl.fp = false;
  pl.nitro = 1;
  spawnDerbyVaten();
  ui.toast('Je hebt twee minuten. De nitro raakt niet op en je hebt een raketwerper en granaten', 'sderby');
}

export function stopSloopDerby() {
  sloopDerby.active = false;
  clearDerbyVaten();
  if (sloopCar) { if (pl.car === sloopCar) { sloopCar.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; } cars.del(sloopCar); sloopCar = null; }
}

export function addSloopScore(pts) {
  if (!sloopDerby.active) return;
  sloopDerby.comboT = 4.5;
  sloopDerby.score += Math.round(pts * sloopDerby.combo);
  sloopDerby.combo = Math.min(10, sloopDerby.combo + 1);
  if (sloopDerby.score > sloopDerby.best) {
    sloopDerby.best = sloopDerby.score;
    try { localStorage.setItem('nieuwegein-sloop-best', String(sloopDerby.best)); } catch {}
  }
}

export function updateSloopDerby(dt) {
  if (!sloopDerby.active) return;
  pl.nitro = 1;
  sloopDerby.timeLeft = Math.max(0, sloopDerby.timeLeft - dt);
  if (sloopDerby.comboT > 0) {
    sloopDerby.comboT -= dt;
    if (sloopDerby.comboT <= 0) sloopDerby.combo = 1;
  }
  const d = sloopStats.totaal - sloopDerby.lastTotal;
  if (d > 0) {
    sloopDerby.lastTotal = sloopStats.totaal;
    addSloopScore(d * 100);
  }
  if (sloopDerby.timeLeft <= 0) {
    sloopDerby.active = false;
    sfx.win?.();
    ui.toast(`De tijd is om: ${sloopDerby.score} punten. Je record is ${sloopDerby.best}`, 'sderbyend');
  }
}

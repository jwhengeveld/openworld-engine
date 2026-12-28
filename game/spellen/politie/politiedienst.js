// Politie Dienst (echte 112 boevenjacht in 2 fases: auto-achtervolging + te voet aanhouden) & Sloop-Derby (120s chaos).
import { STAD, sleutel, leesOud } from '../../engine/kern/stad.js'; import * as T from 'three';
import { G, ground, collide, clamp, angDiff } from '../../engine/kern/core.js';
import { cars, makeCar, say, outfit } from '../../engine/leven/actors.js';
import { Route, nearest, CARS, nearSegs, streetAt, startWeg } from '../../engine/wereld/net.js';
import { pl, enterCar } from '../../engine/speler/player.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js'; import { sloopStats } from '../../engine/effect/sloop.js';
import { addMoney } from '../../engine/kern/voortgang.js'; import { goTo, game } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks, puff } from '../../engine/effect/fx.js';
import { spawnDerbyVaten, clearDerbyVaten } from '../stadextra.js';

export const POLICE_RANKS = ['Aspirant', 'Agent', 'Hoofdagent', 'Inspecteur', 'Commissaris'];
const CASES = STAD.boeven || [];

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
  best: +(leesOud('sloop-best', 'nieuwegein-sloop-best') || 0),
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
  ui.toast('Raak. Ren ernaartoe, dichtbij houd je hem aan', 'taser');
  return true;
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
  G.onDeuk = (c, n) => { if (G.gameMode === 'sloop') { if (c && c !== pl.car) sloopDerby.autos?.add(c); addSloopScore(Math.ceil(n * 20) * 10); } }; // hoe harder de klap, hoe meer punten
}

G.tekenDienst = human => { const c = dienstState.crook; if (c && Math.hypot(c.x - G.eye.x, c.z - G.eye.z) < 160) human(c, c.x, c.y, c.z, c.h, c.ph, 0, c.v); };
function cleanupSuspect() {
  if (dienstState.suspect) { cars.del(dienstState.suspect); dienstState.suspect = null; }
  if (dienstState.crook) dienstState.crook = null;
  if (beacon) beacon.visible = false;
}

/** een weg op afstand a tot b, liefst recht voor je: daar duikt de vluchtauto op */
function wegVoor(a, b) {
  let beste = null, w = -9;
  nearSegs(pl.x, pl.z, b + 20, e => {
    if (!CARS(e.k) || e.L < 14) return;
    const m = e.p[e.p.length >> 1], dx = m[0] - pl.x, dz = m[2] - pl.z, d = Math.hypot(dx, dz); if (d < a || d > b) return;
    const v = (dx * Math.cos(pl.h) - dz * Math.sin(pl.h)) / d + Math.random() * .3; if (v > w) { w = v; beste = e; }
  });
  return beste;
}
function vluchtRoute(e) { const R = new Route(CARS, e => e.o ? 0 : 1.5, 7); R.start(e, 1, .5); R.s = R.s0; return R; }
let kwijt = 0;
/** ben je hem te lang kwijt, dan ziet de meldkamer hem verderop weer rijden, dicht bij jou in de buurt */
function weerGezien(s, dist, dt) {
  if (dist < 280) { kwijt = 0; return; } kwijt += dt; if (kwijt < 5) return;
  const e = wegVoor(110, 210); if (!e) { kwijt = 3; return; } kwijt = 0; s.R = vluchtRoute(e); s.v = 8; const q = s.R.at(s.R.s); s.x = q.x; s.z = q.z; s.y = q.y; s.h = Math.atan2(-q.dz, q.dx); cars.move(s);
  const w = streetAt(s.x, s.z); ui.toast(w ? `Meldkamer: gezien op ${w}` : 'Meldkamer: hij is weer gezien', '112'); goTo(s.x, s.z, 1);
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

  const picked = wegVoor(85, 190);

  let c;
  if (!picked) {
    const q = nearest(pl.x + 110, pl.z - 60, CARS, 240) || { x: pl.x + 80, z: pl.z, h: 0 };
    c = makeCar({ type: sc.car, col: sc.col, x: q.x, z: q.z, y: ground(q.x, q.z, 1e9).h, h: q.h, state: 'ai', v: 14, pace: 1.45 });
  } else {
    const R = vluchtRoute(picked);
    const q = R.at(R.s);
    c = makeCar({
      type: sc.car, col: sc.col,
      x: q.x, z: q.z, y: q.y, h: Math.atan2(-q.dz, q.dx),
      state: 'ai', R, v: 15, pace: 1.48,
    });
  }
  cars.add(c);
  dienstState.suspect = c;
  dienstState.streetName = streetAt(c.x, c.z) || STAD.naam;
  try { goTo(c.x, c.z, 1); } catch {}
  sfx.alarm?.();
  ui.toast(`${sc.title}: ${sc.suspect.replace(/\.$/, '')}. ${pl.mode === 'walk' ? 'Stap in en rijd' : 'Rijd'} de auto klem tot de verdachte uitstapt`, '112');
}

function bailOutCrook() {
  const s = dienstState.suspect;
  if (!s) return;
  const cx = s.x - Math.sin(s.h) * 2.1, cz = s.z - Math.cos(s.h) * 2.1;
  const cy = ground(cx, cz, s.y + 1.5).h;
  dienstState.crook = { ...outfit(), fig: ['ma12', 'ma02', 'ma17', 'ma13'][dienstState.arrests % 4], t1: [.02, .02, .024, .92], x: cx, y: cy, z: cz, h: s.h, ph: 0, v: 0, sc: 1, s: 1, speed: 4.6, adem: 1 };
  dienstState.phase = 'voet';
  s.R = null; s.v = 0; s.vx = 0; s.vz = 0;
  puff(0, s.x, s.y + 1.1, s.z, 0, 1.2, 0, 0.9, 1.4, [0.32, 0.32, 0.34], 0.72);
  say(dienstState.crook, 'NOOIT! IK GEEF ME NIET OVER!', 4.2);
  ui.toast(`${dienstState.suspectName} vlucht te voet. Stap uit en ren erachteraan`, 'bail');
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

  const q = startWeg();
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
    // rent weg, raakt buiten adem en zoekt langs een muur een andere kant op
    cr.adem = Math.max(.72, cr.adem - dt * .012); cr.wijk = (cr.wijk || 0) * (1 - Math.min(1, dt * .8)); const weg = Math.atan2(-dz, dx) + cr.wijk; cr.h += angDiff(cr.h, weg) * Math.min(1, dt * 6); cr.v = cr.speed * cr.adem;
    const p = { x: cr.x + Math.cos(cr.h) * cr.v * dt, z: cr.z - Math.sin(cr.h) * cr.v * dt };
    if (collide(p, 0.45, cr.y, 1.6) && Math.abs(cr.wijk) < .6) cr.wijk = Math.random() < .5 ? 1.5 : -1.5;
    cr.x = p.x; cr.z = p.z;
    cr.y = ground(cr.x, cr.z, cr.y + 2).h;
    cr.ph += cr.v * dt * 2.1;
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
  weerGezien(s, dist, dt);

  if (s.R) {
    s.R.extend();
    s.R.trim(s.R.s);
    if (dist < 14 && plSpd < 4.5) s.v = Math.max(0, s.v - 8 * dt);
    else { // vlak achter hem geeft hij vol gas, is hij je kwijt dan rijdt hij gewoon mee; schade maakt hem trager
      const wil = (dist > 220 ? 4.5 : dist > 130 ? 8 : dist > 70 ? 12 : 17.5) * (.55 + .45 * dienstState.suspectHp / 100); s.v += (wil - s.v) * Math.min(1, dt * 1.15); }
    const teVoet = pl.mode === 'walk' && copCar && !copCar.driven; if (teVoet) { if (game.way?.n === 1) { game.way.x = copCar.x; game.way.z = copCar.z; } else if (!game.way) goTo(copCar.x, copCar.z, 1); } // eerst terug naar je eigen wagen
    else if (dist > 25 && game.way?.n === 1) { game.way.x = s.x; game.way.z = s.z; } else if (dist > 45 && !game.way) goTo(s.x, s.z, 1);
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
  return score >= 5000 ? 'LEGENDARISCH' : score >= 2500 ? `${STAD.naam} Ramp` : score >= 1000 ? 'Sloopkogel' : 'Sloper';
}

export function startSloopDerby() {
  stopSloopDerby();
  sloopDerby.active = true;
  sloopDerby.timeLeft = 120;
  sloopDerby.score = 0;
  sloopDerby.combo = 1;
  sloopDerby.comboT = 0;
  sloopDerby.lastTotal = sloopStats.totaal; sloopDerby.begin = { ...sloopStats }; sloopDerby.reeks = 1; sloopDerby.autos = new Set(); sloopDerby.oud = sloopDerby.best;

  const q = startWeg();
  sloopCar = makeCar({ type: 'mustang', col: [.82, .22, .02], x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true });
  cars.add(sloopCar);
  enterCar(sloopCar);
  pl.fp = false;
  pl.nitro = 1;
  spawnDerbyVaten();
  ui.toast('Je hebt twee minuten. De nitro raakt niet op en je hebt een raketwerper en granaten', 'sderby');
}

export function stopSloopDerby() {
  sluitUitslag();
  sloopDerby.active = false;
  clearDerbyVaten();
  if (sloopCar) { if (pl.car === sloopCar) { sloopCar.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; } cars.del(sloopCar); sloopCar = null; }
}

export function addSloopScore(pts) {
  if (!sloopDerby.active) return;
  sloopDerby.comboT = 4.5;
  sloopDerby.score += Math.round(pts * sloopDerby.combo);
  sloopDerby.combo = Math.min(10, sloopDerby.combo + 1); sloopDerby.reeks = Math.max(sloopDerby.reeks, sloopDerby.combo);
  if (sloopDerby.score > sloopDerby.best) {
    sloopDerby.best = sloopDerby.score;
    try { localStorage.setItem(sleutel('sloop-best'), String(sloopDerby.best)); } catch {}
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
    const d = sloopDerby, b = d.begin, n = k => sloopStats[k] - b[k], record = d.score > d.oud && d.score > 0;
    toonUitslag({ kop: record ? 'Nieuw record' : sloopRank(d.score), baan: 'Twee minuten slopen', rijen: [{ naam: 'Punten', tijd: d.score, ik: true }, { naam: 'Auto’s geramd', tijd: d.autos.size }, { naam: 'Lantaarnpalen', tijd: n('lamp') }, { naam: 'Verkeersborden', tijd: n('bord') }, { naam: 'Andere dingen omver', tijd: Math.max(0, n('totaal') - n('lamp') - n('bord')) }, { naam: 'Beste reeks', tijd: `${d.reeks} keer` }], tekst: record ? (d.oud ? `Je oude record was ${d.oud} punten.` : 'Dit is je eerste record. Sloop snel achter elkaar door, dan telt alles dubbel, driedubbel en meer.') : `Je record staat op ${d.best} punten. Sloop snel achter elkaar door, dan telt alles dubbel, driedubbel en meer.`, knoppen: [['Nog een keer', startSloopDerby], ['Verder rijden', null]] });
  }
}

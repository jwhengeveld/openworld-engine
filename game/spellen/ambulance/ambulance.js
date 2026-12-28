// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen.
import { STAD } from '../../engine/kern/stad.js';
import * as T from 'three';
import { G, ground, tegelOp } from '../../engine/kern/core.js';
import { cars, makeCar, outfit } from '../../engine/leven/actors.js';
import { nearest, navigate, CARS, streetAt, startWeg } from '../../engine/wereld/net.js';
import { pl, enterCar, applyHandlingPreset } from '../../engine/speler/player.js';
import { addMoney } from '../../engine/kern/voortgang.js'; import { goTo } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks } from '../../engine/effect/fx.js';

const ONGEVALLEN = ['Fietsongeval', 'Valpartij', 'Sportblessure', 'Iemand is onwel geworden', 'Verkeersongeval'];
/** meters over de weg, niet hemelsbreed */ const rijAfstand = (x, z) => navigate(pl.x, pl.z, x, z, CARS)?.len ?? Math.hypot(x - pl.x, z - pl.z) * 1.5;
/** een plek aan een straat op rijafstand: de eerste melding dichtbij, daarna steeds iets verder weg */
function meldPlek(nr) {
  const r0 = 260 + Math.min(4, nr) * 90; let b = null;
  for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, r = r0 * (.8 + Math.random() * .5), q = nearest(pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, k => CARS(k) && k > 1, 70); if (!q) continue; const d = Math.hypot(q.x - pl.x, q.z - pl.z), st = streetAt(q.x, q.z); if (d < 170 || !st) continue; const R = navigate(pl.x, pl.z, q.x, q.z, CARS); let l = 0; if (R) for (let j = 1; j < R.length; j++) l += Math.hypot(R[j][0] - R[j - 1][0], R[j][1] - R[j - 1][1]); if (R && l < d * 1.9 && l < r0 * 2.2) return q; b ||= q; }
  return b || nearest(pl.x, pl.z, CARS, 400) || { x: pl.x + 60, z: pl.z };
}

let scene = null;
const mens = (fig, x, z, h, act, o) => ({ ...outfit(), fig, x, z, y: ground(x, z, 2.5).h, h, ph: 0, v: 0, s: 1, sc: 1, act, ...o });
const HOSPITAL_RAW = STAD.ziekenhuis || { x: 0, z: 0 }; // St. Antonius Ziekenhuis Nieuwegein (Koekoekslaan 1)
export const ambuState = {
  active: false,
  phase: 'ophalen', // 'ophalen' | 'ziekenhuis' | 'wacht'
  title: '',
  street: '',
  saved: 0,
  timeLeft: 90,
  stability: 100,
  dist: 0, tijd0: 90, bezig: 0,
  tx: 0, ty: 0, tz: 0,
  waitT: 0,
};

let ambuCar = null, ambuBeacon = null, ambuZone = null, hospPos = null, ambuIdx = 0;

/** de patiënt ligt op straat, een omstander zwaait je binnen, twee verpleegkundigen stappen uit de wagen */ let patient = null, omstander = null, zusters = [];
function ensureAmbuMeshes() {
  if (ambuBeacon) return; ambuBeacon = new T.Group(); ambuBeacon.visible = false; scene?.add(ambuBeacon);
  ambuZone = new T.Mesh(new T.RingGeometry(4.3, 4.7, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x22ee77, side: T.DoubleSide, transparent: true, opacity: .6, depthWrite: false })); ambuZone.visible = false; scene?.add(ambuZone);
}
function zetPatient() { const q = nearest(ambuState.tx, ambuState.tz, CARS, 40), h = q?.h || 0, x = ambuState.tx - Math.sin(h) * 2.6, z = ambuState.tz - Math.cos(h) * 2.6, i = ambuIdx % 4;
  patient = mens(['ma02', 'fa14', 'ma13', 'fa06'][i], x, z, h + .4, null, { ligt: 1 }); omstander = mens(['fa04', 'ma12', 'fa09', 'ma17'][i], x + Math.cos(h) * 1.5, z - Math.sin(h) * 1.5, h + Math.PI / 2, 'zwaai'); zusters = []; }
function tekenAmbu(human, zetMens) {
  if (patient && !patient.weg) zetMens(patient, patient.x, patient.y + .16, patient.z, patient.h, 0, 0, 1, { pitch: Math.PI / 2 });
  if (omstander) human(omstander, omstander.x, omstander.y, omstander.z, omstander.h, omstander.ph, 0, 0);
  for (const h of zusters) human(h, h.x, h.y, h.z, h.h, h.ph, 0, h.v); }
/** verpleegkundige loopt naar een punt; geeft de afstand */ function loopNaar(h, x, z, dt, v = 2.1) { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d < .25) { h.v = 0; return 0; } h.v = v; h.h = Math.atan2(-dz, dx); const s = Math.min(d, v * dt); h.x += dx / d * s; h.z += dz / d * s; h.y = ground(h.x, h.z, h.y + 1).h; h.ph += s * 2.1; return d; }

function dispatchAmbu() {
  ensureAmbuMeshes();
  if (!hospPos) {
    const hq = nearest(HOSPITAL_RAW.x, HOSPITAL_RAW.z, CARS, 140) || HOSPITAL_RAW;
    hospPos = { x: hq.x, z: hq.z, y: ground(hq.x, hq.z, 2.5).h };
  }
  const q = meldPlek(ambuIdx), ac = { title: ONGEVALLEN[ambuIdx++ % ONGEVALLEN.length] };
  ambuState.phase = 'ophalen';
  ambuState.title = ac.title;
  ambuState.tx = q.x;
  ambuState.tz = q.z;
  ambuState.ty = ground(q.x, q.z, 2.5).h;
  ambuState.street = streetAt(q.x, q.z) || STAD.naam;
  ambuState.timeLeft = Math.round(45 + rijAfstand(q.x, q.z) / 9);
  ambuState.stability = 100; ambuState.bezig = 0; patient = omstander = null; zusters = [];
  ambuState.waitT = 0;

  ambuBeacon.visible = true;
  ambuBeacon.position.set(ambuState.tx, ambuState.ty, ambuState.tz);
  ambuZone.visible = true;
  ambuZone.position.set(ambuState.tx, ambuState.ty + 0.16, ambuState.tz);
  try { goTo(ambuState.tx, ambuState.tz, 1); } catch {}
  sfx.alarm?.();
  ui.toast(`${ac.title}, ${ambuState.street}. Haal de patiënt op`, 'ambu');
}

export function startAmbulance() {
  stopAmbulance();
  ambuState.active = true;
  ambuState.saved = 0;
  const q = startWeg();
  ambuCar = makeCar({
    type: 'sprinter', bel: 8, kit: 'balk', col: [.86, .58, .01], nood: 1,
    x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true,
  });
  cars.add(ambuCar);
  enterCar(ambuCar);
  pl.fp = false;
  applyHandlingPreset('standaard');
  dispatchAmbu();
}

export function stopAmbulance() {
  ambuState.active = false; patient = omstander = null; zusters = []; ambuState.bezig = 0;
  if (ambuBeacon) ambuBeacon.visible = false;
  if (ambuZone) ambuZone.visible = false;
  if (ambuCar) {
    if (pl.car === ambuCar) { ambuCar.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; }
    cars.del(ambuCar); ambuCar = null;
  }
}

export function ambulancePrompt() {
  if (!ambuState.active || ambuState.phase === 'wacht') return null;
  return ambuState.dist < 26 && ambuState.dist > 9 ? { t: 'wacht', txt: ambuState.phase === 'ophalen' ? 'Stop naast de patiënt' : 'Stop bij de spoedingang' } : null;
}

export function ambulanceActionE() {
  if (!ambuState.active || ambuState.phase === 'wacht') return false;
  return false; // stilstaan bij de patiënt is genoeg
}

function advanceAmbuPhase() {
  if (ambuState.phase === 'ophalen') {
    ambuState.phase = 'ziekenhuis';
    ambuState.tx = hospPos.x;
    ambuState.tz = hospPos.z;
    ambuState.ty = hospPos.y;
    ambuState.street = HOSPITAL_RAW.adres || 'Ziekenhuis';
    ambuState.timeLeft = Math.round(45 + rijAfstand(hospPos.x, hospPos.z) / 9);
    ambuBeacon.position.set(ambuState.tx, ambuState.ty, ambuState.tz);
    ambuZone.position.set(ambuState.tx, ambuState.ty + 0.16, ambuState.tz);
    try { goTo(ambuState.tx, ambuState.tz, 1); } catch {}
    sfx.ok?.();
    ui.toast('De patiënt ligt in de wagen. Rijd naar ' + (HOSPITAL_RAW.naam || 'het ziekenhuis'), 'ambuhosp');
  } else if (ambuState.phase === 'ziekenhuis') {
    ambuState.saved++;
    const bonus = Math.round(180 + ambuState.stability * 0.7);
    addMoney(bonus);
    sfx.win?.();
    sparks(ambuState.tx, ambuState.ty + 1.2, ambuState.tz, 22);
    ambuBeacon.visible = false; patient = omstander = null;
    ambuZone.visible = false;
    ambuState.phase = 'wacht';
    ambuState.waitT = 4;
    ui.toast(`De patiënt is op tijd binnen. € ${bonus} erbij`, 'ambusave');
  }
}

export function updateAmbulance(dt) {
  if (!ambuState.active) return;
  if (ambuState.phase === 'wacht') {
    ambuState.waitT -= dt;
    if (ambuState.waitT <= 0) dispatchAmbu();
    return;
  }
  // ook als je even uitstapt, telt waar de ambulance staat
  const wg = pl.car === ambuCar || !ambuCar ? pl : ambuCar;
  const d = Math.hypot(ambuState.tx - wg.x, ambuState.tz - wg.z);
  ambuState.dist = Math.round(d);
  if (ambuBeacon) ambuBeacon.rotation.y += dt * 1.8;

  if (!patient && ambuState.phase === 'ophalen' && d < 150 && tegelOp(ambuState.tx, ambuState.tz)) zetPatient();
  if (!ambuState.bezig) {
    ambuState.timeLeft = Math.max(0, ambuState.timeLeft - dt); ambuState.stability = Math.max(20, ambuState.stability - dt * (ambuState.phase === 'ziekenhuis' ? .35 : .25)); if (ambuState.phase === 'ziekenhuis' && (pl.dash || 0) > .2) ambuState.stability = Math.max(20, ambuState.stability - dt * 12);
    if (ambuState.timeLeft <= 0) { ui.toast('De tijd is om. Een andere ambulance neemt het over, er komt een nieuwe melding', 'ambufail'); ambuBeacon.visible = ambuZone.visible = false; ambuState.phase = 'wacht'; ambuState.waitT = 2; return; }
    if (d < 9.5 && Math.abs(wg.v || 0) < .8) { ambuState.bezig = .01; const c = Math.cos(wg.h), s = Math.sin(wg.h); zusters = [0, 1].map(i => mens(i ? 'farts' : 'fa15', wg.x - c * (3.6 + i * .5) + s * (i ? 1 : -1) * .7, wg.z + s * (3.6 + i * .5) + c * (i ? 1 : -1) * .7, wg.h + Math.PI, null, { t1: [.75, .62, .02, .95], t2: [.02, .05, .16, .95] })); if (omstander) omstander.act = 'praat'; ui.toast(ambuState.phase === 'ophalen' ? 'De verpleegkundigen helpen de patiënt. Blijf even staan' : 'De patiënt gaat naar binnen', 'ambuhelp'); }
    return;
  }
  // inladen of uitladen: lopen, knielen, terug naar de wagen; rijd je weg, dan begint het opnieuw
  if (Math.abs(wg.v || 0) > 2.5) { ambuState.bezig = 0; zusters = []; if (patient) patient.weg = 0; return; }
  ambuState.bezig += dt; const c = Math.cos(wg.h), s = Math.sin(wg.h), ax = wg.x - c * 3.4, az = wg.z + s * 3.4, op = ambuState.phase === 'ophalen' && patient;
  if (op && ambuState.bezig < 6) { zusters.forEach((h, i) => { const e = i ? 1 : -1; if (!loopNaar(h, patient.x + Math.sin(patient.h) * e * .75 + Math.cos(patient.h) * .4, patient.z + Math.cos(patient.h) * e * .75 - Math.sin(patient.h) * .4, dt, 2.7)) { h.act = 'hurk'; h.h = Math.atan2(h.z - patient.z, patient.x - h.x); h.klaar = 1; } }); if (zusters.every(h => h.klaar)) { ambuState.bezig = 6; ambuState.kniel = 2.4; } return; }
  if (ambuState.kniel > 0) { ambuState.kniel -= dt; return; }
  if (op) { patient.weg = 1; for (const h of zusters) h.act = null; }
  const klaar = zusters.map((h, i) => op ? loopNaar(h, ax, az, dt, 2.3) < .6 : loopNaar(h, wg.x - c * 9, wg.z + s * 9, dt, 2) < .6 || ambuState.bezig > 4).every(Boolean);
  if (klaar || ambuState.bezig > 13) { ambuState.bezig = 0; zusters = []; if (omstander) omstander.act = 'zwaai'; advanceAmbuPhase(); }
}

export function ambulanceMarkers() {
  if (!ambuState.active || ambuState.phase === 'wacht') return [];
  return [{ x: ambuState.tx, z: ambuState.tz, r: 9.5, c: ambuState.phase === 'ziekenhuis' ? '#22c55e' : '#10b981', s: '#fff', tx: '+' }];
}

/* patiënt, omstander en verpleegkundigen tekenen mee met de rest van de mensen */ { const voor = G.tekenHulp; G.tekenHulp = (human, zetMens) => { voor?.(human, zetMens); if (ambuState.active) tekenAmbu(human, zetMens); }; }
export function buildAmbulance(sc) { scene = sc; }

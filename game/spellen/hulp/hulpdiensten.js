// Hulpdiensten 112 (Brandweer & Ambulance naar St. Antonius Ziekenhuis) + Kindvriendelijke Gouden Sterren speurtocht.
import { STAD } from '../../engine/kern/stad.js'; import { puntLamp } from '../../engine/beeld/licht.js';
import * as T from 'three';
import { G, ground, clamp, muren, tegelOp } from '../../engine/kern/core.js';
import { cars, makeCar, outfit, say } from '../../engine/leven/actors.js';
import { nearest, navigate, CARS, streetAt, startWeg } from '../../engine/wereld/net.js';
import { pl, enterCar, leave, applyHandlingPreset } from '../../engine/speler/player.js';
import { addMoney } from '../../engine/kern/voortgang.js'; import { goTo } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff, sparks } from '../../engine/effect/fx.js';

// =================== 1. BRANDWEER 112 ===================
const BRANDEN = ['Woningbrand', 'Containerbrand', 'Schuurbrand', 'Brand in een flat', 'Autobrand', 'Dakbrand'], ONGEVALLEN = ['Fietsongeval', 'Valpartij', 'Sportblessure', 'Iemand is onwel geworden', 'Verkeersongeval'];
/** meters over de weg, niet hemelsbreed */ const rijAfstand = (x, z) => navigate(pl.x, pl.z, x, z, CARS)?.len ?? Math.hypot(x - pl.x, z - pl.z) * 1.5;
/** een plek aan een straat op rijafstand: de eerste melding dichtbij, daarna steeds iets verder weg */
function meldPlek(nr) {
  const r0 = 260 + Math.min(4, nr) * 90; let b = null;
  for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, r = r0 * (.8 + Math.random() * .5), q = nearest(pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, k => CARS(k) && k > 1, 70); if (!q) continue; const d = Math.hypot(q.x - pl.x, q.z - pl.z), st = streetAt(q.x, q.z); if (d < 170 || !st) continue; const R = navigate(pl.x, pl.z, q.x, q.z, CARS); let l = 0; if (R) for (let j = 1; j < R.length; j++) l += Math.hypot(R[j][0] - R[j - 1][0], R[j][1] - R[j - 1][1]); if (R && l < d * 1.9 && l < r0 * 2.2) return q; b ||= q; }
  return b || nearest(pl.x, pl.z, CARS, 400) || { x: pl.x + 60, z: pl.z };
}

export const brandState = {
  active: false,
  title: '',
  street: '',
  extinguished: 0,
  firePct: 100,
  dist: 0,
  spraying: false,
  waitT: 0,
  x: 0, y: 0, z: 0,
};

let scene = null, fireCar = null, fireGrp = null, fireLight = null, fireIdx = 0;
/** elke haard brandt op een eigen plek aan de gevel: { x, y, z, nx, nz, hp } */ let haarden = [], kijkers = [], gevel = null;
const mens = (fig, x, z, h, act, o) => ({ ...outfit(), fig, x, z, y: ground(x, z, 2.5).h, h, ph: 0, v: 0, s: 1, sc: 1, act, ...o });

function ensureFireMesh() {
  if (fireGrp) return fireGrp;
  fireGrp = new T.Group(); fireLight = puntLamp(0xff6a00, 32, 1.4); fireGrp.add(fireLight); fireGrp.visible = false; scene?.add(fireGrp);
  return fireGrp;
}

/** kiest de gevel die brandt: een flinke muur vlak bij de weg, met de haarden op raamhoogte. Zonder muur (auto, container) brandt het op straat */
function zoekGevel() {
  const X = brandState.x, Z = brandState.z; let b = null, bs = -1e9;
  if (!/Autobrand|Containerbrand/.test(brandState.title)) muren(X, Z, 30, w => {
    const L = Math.hypot(w[2] - w[0], w[3] - w[1]), H = w[5] - w[4], mx = (w[0] + w[2]) / 2, mz = (w[1] + w[3]) / 2, d = Math.hypot(mx - X, mz - Z); if (L < 4.5 || H < 4.5 || d > 28 || d < 5) return;
    let nx = -(w[3] - w[1]) / L, nz = (w[2] - w[0]) / L; if ((X - mx) * nx + (Z - mz) * nz < 0) { nx = -nx; nz = -nz; } const recht = ((X - mx) * nx + (Z - mz) * nz) / d, sc = Math.min(L, 12) + Math.min(H, 9) * .8 + recht * 9 - d * .55; if (sc > bs) { bs = sc; b = { mx, mz, nx, nz, tx: (w[2] - w[0]) / L, tz: (w[3] - w[1]) / L, L: Math.min(L, 11), H, y: w[4] }; } });
  gevel = b; haarden = [];
  if (b) { const y0 = ground(b.mx + b.nx * 1.5, b.mz + b.nz * 1.5, 2.5).h; brandState.x = b.mx + b.nx * .4; brandState.z = b.mz + b.nz * .4; brandState.y = y0; for (const [t, y] of [[-.3, 1.5], [.28, 1.7], [.02, Math.min(4.3, b.H - .8)]]) haarden.push({ x: b.mx + b.tx * b.L * t + b.nx * .35, z: b.mz + b.tz * b.L * t + b.nz * .35, y: y0 + y, nx: b.nx, nz: b.nz, hp: 100 }); }
  else { brandState.y = ground(X, Z, 2.5).h; for (let i = 0; i < 3; i++) haarden.push({ x: X + Math.cos(i * 2.1) * 1.1, z: Z + Math.sin(i * 2.1) * 1.1, y: brandState.y + .5, nx: 0, nz: 0, hp: 100 }); }
  // omstanders op veilige afstand
  kijkers = []; const nx = b?.nx ?? 1, nz = b?.nz ?? 0; ['fa09', 'ma02', 'fa04', 'ma12'].forEach((fig, i) => { const o = (i - 1.5) * 2.1 + (i > 1 ? 5 : -5), v = 9 + (i % 2) * 1.3, x = brandState.x + nx * v - nz * o, z = brandState.z + nz * v + nx * o; kijkers.push(mens(fig, x, z, Math.atan2(z - brandState.z, brandState.x - x), ['foto', 'schouders', 'praat', 'bel'][i])); });
  fireGrp.position.set(brandState.x + nx * 1.6, brandState.y + 2.4, brandState.z + nz * 1.6);
}
G.tekenHulp = (human, zetMens) => { if (brandState.active) for (const h of kijkers) human(h, h.x, h.y, h.z, h.h, h.ph += .02, 0, 0); if (ambuState.active) tekenAmbu(human, zetMens); };

function dispatchFire() {
  const q = meldPlek(fireIdx), fc = { title: BRANDEN[fireIdx++ % BRANDEN.length] };
  brandState.title = fc.title;
  brandState.x = q.x;
  brandState.z = q.z;
  brandState.y = ground(q.x, q.z, 2.5).h;
  brandState.street = streetAt(q.x, q.z) || STAD.naam;
  brandState.firePct = 100;
  brandState.waitT = 0;

  const fg = ensureFireMesh();
  fg.visible = true; haarden = []; kijkers = []; gevel = null;
  fg.position.set(brandState.x, brandState.y + 2.4, brandState.z);
  try { goTo(brandState.x, brandState.z, 1); } catch {}
  sfx.alarm?.();
  ui.toast(`${fc.title}, ${brandState.street}. Houd bij de brand F ingedrukt om te blussen`, 'brand');
}

export function startBrandweer() {
  stopBrandweer();
  brandState.active = true;
  brandState.extinguished = 0;
  const q = startWeg();
  fireCar = makeCar({
    type: 'brand', id: .01 /* effen lak, geen metallic: anders spiegelt het rood roze */, col: [.62, .012, .012], nood: 1,
    x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true,
  });
  cars.add(fireCar);
  enterCar(fireCar);
  pl.fp = false;
  applyHandlingPreset('standaard');
  dispatchFire();
}

export function stopBrandweer() {
  brandState.active = false; haarden = []; kijkers = [];
  brandState.spraying = false;
  if (fireGrp) fireGrp.visible = false;
  if (fireLight) fireLight.intensity = 0;
  if (fireCar) {
    if (pl.car === fireCar) { fireCar.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; }
    cars.del(fireCar); fireCar = null;
  }
}

let smokeT = 0, spraySndT = 0;
export function updateBrandweer(dt, wantSpray = false) {
  if (!brandState.active) return;
  if (brandState.waitT > 0) {
    brandState.waitT -= dt;
    if (brandState.waitT <= 0) dispatchFire();
    return;
  }
  const d = Math.hypot(brandState.x - pl.x, brandState.z - pl.z);
  brandState.dist = Math.round(d);
  if (!haarden.length && d < 170 && tegelOp(brandState.x, brandState.z)) zoekGevel();
  const aan = haarden.filter(h => h.hp > 0), k = clamp(brandState.firePct / 100, .12, 1);
  if (fireLight) fireLight.intensity = haarden.length ? (34 + Math.sin(G.time * 17) * 9 + Math.sin(G.time * 41) * 5) * k : 0;

  // vlammen likken langs de gevel omhoog, daarboven trekt de rook weg
  smokeT -= dt;
  if (smokeT <= 0 && d < 260) {
    smokeT = d < 90 ? .035 : .1;
    for (const h of aan) { const q = .35 + h.hp / 150, R = () => Math.random() - .5;
      for (let i = 0; i < 2; i++) puff(1, h.x + R() * 1.5 * q - h.nz * R(), h.y + R() * .5, h.z + R() * 1.5 * q + h.nx * R(), h.nx * .5 + R() * .5, 2.6 + Math.random() * 2.2, h.nz * .5 + R() * .5, (.32 + Math.random() * .3) * q, .42 + Math.random() * .3, Math.random() < .4 ? [15, 8, 1.6] : [13, 3.4, .35], .85);
      if (Math.random() < .3) puff(2, h.x, h.y + .4, h.z, h.nx * 1.5 + R() * 2.4, 3 + Math.random() * 3, h.nz * 1.5 + R() * 2.4, .035, .7, [9, 3.6, .7], 1); }
    const h = aan[Math.random() * aan.length | 0]; if (h || !haarden.length) puff(0, (h?.x ?? brandState.x) + Math.random() - .5, (h?.y ?? brandState.y) + 1.6, (h?.z ?? brandState.z) + Math.random() - .5, .5 + (h?.nx || 0) * .4, 3.6 + Math.random() * 1.6, (h?.nz || 0) * .4, .7 + k * .7, 2.6, [.07, .07, .075], .5);
  }

  const canSpray = wantSpray && d < 32 && aan.length > 0;
  brandState.spraying = canSpray;
  if (canSpray) {
    // de straal komt van het dak, valt in een boog op de haard die het dichtst in je rijrichting ligt
    const opDak = pl.mode === 'car', ox = pl.x + (opDak ? Math.cos(pl.h) * .6 : 0), oy = pl.y + (opDak ? 3.3 : 1.25), oz = pl.z - (opDak ? Math.sin(pl.h) * .6 : 0);
    let doel = aan[0], bs = 1e9; for (const h of aan) { const a = Math.atan2(-(h.z - oz), h.x - ox) - pl.h, sc = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 9 + Math.hypot(h.x - ox, h.z - oz) * .25 + h.y * .4; if (sc < bs) { bs = sc; doel = h; } }
    const tv = .55 + d * .014, vx = (doel.x - ox) / tv, vz = (doel.z - oz) / tv, vy = (doel.y - oy) / tv + 5.5 * tv;
    for (let i = 0; i < 7; i++) { const t0 = Math.random() * .03, w = () => (Math.random() - .5) * .55; puff(3, ox + vx * t0, oy + vy * t0, oz + vz * t0, vx + w(), vy + w(), vz + w(), .10 + Math.random() * .10, tv * (.92 + Math.random() * .1), [.72, .84, .92], .62); }
    for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28; puff(3, doel.x, doel.y, doel.z, doel.nx * 2.5 + Math.cos(a) * 1.8, 1.4 + Math.random() * 2, doel.nz * 2.5 + Math.sin(a) * 1.8, .12, .6, [.75, .85, .92], .5); }
    if (Math.random() < .5) puff(0, doel.x, doel.y + .3, doel.z, doel.nx * 1.4, 2.4, doel.nz * 1.4, .6, 1.5, [.85, .87, .9], .42);
    if ((spraySndT -= dt) <= 0) { spraySndT = .3; sfx.geiser?.(.55); }
    doel.hp = Math.max(0, doel.hp - dt * 40); if (doel.hp <= 0) { sfx.ok?.(); for (let i = 0; i < 8; i++) puff(0, doel.x, doel.y, doel.z, doel.nx + Math.random() - .5, 1.5 + Math.random() * 2, doel.nz + Math.random() - .5, .7, 1.8, [.86, .88, .9], .5); }
  }
  // wat je laat branden, wakkert weer aan
  for (const h of haarden) if (h.hp > 0 && h.hp < 100 && !canSpray) h.hp = Math.min(100, h.hp + dt * 5);
  if (haarden.length) brandState.firePct = haarden.reduce((a, h) => a + h.hp, 0) / haarden.length;
  if (haarden.length && brandState.firePct <= 0) {
    brandState.extinguished++; addMoney(225); sfx.win?.(); fireLight.intensity = 0; brandState.spraying = false; brandState.waitT = 7;
    kijkers.forEach((h, i) => { h.act = i & 1 ? 'juich' : 'klap'; if (h.mn) h.mn.anr = undefined; }); if (kijkers[0]) say(kijkers[0], ['Goed gedaan, zeg!', 'Mijn kat zat al buiten hoor', 'Helden zijn jullie!'][brandState.extinguished % 3], 4);
    ui.toast('De brand is geblust. € 225 erbij', 'firewin');
  }
}

export function brandweerMarkers() {
  if (!brandState.active || brandState.waitT > 0) return [];
  return [{ x: brandState.x, z: brandState.z, r: 9.5, c: '#ff5500', s: '#fff', tx: 'B' }];
}

// =================== 2. AMBULANCE 112 ===================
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

// =================== 3. VRIJ SPEURTOCHT STERREN ===================
const STAR_COORDS = STAD.sterren || [];

export const vrijState = { active: false, found: 0, total: STAR_COORDS.length };
const starMeshes = [];

export function buildHulpdiensten(sc) {
  scene = sc;
  const geo = new T.OctahedronGeometry(0.68, 0);
  const mat = new T.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffaa00, emissiveIntensity: 1.5, roughness: 0.2, metalness: 0.85 });
  for (const [x, z] of STAR_COORDS) {
    const m = new T.Mesh(geo, mat);
    m.visible = false;
    scene.add(m);
    starMeshes.push({ x, z, y: 0, mesh: m, taken: false });
  }
}

export function startVrijStars() {
  vrijState.active = true;
  vrijState.found = 0;
  for (const s of starMeshes) {
    s.taken = false;
    s.y = ground(s.x, s.z, 2.5).h + 1.15;
    s.mesh.position.set(s.x, s.y, s.z);
    s.mesh.visible = true;
  }
}

export function stopVrijStars() {
  vrijState.active = false;
  for (const s of starMeshes) s.mesh.visible = false;
}

export function updateVrijStars(dt) {
  if (!vrijState.active) return;
  for (const s of starMeshes) {
    if (s.taken) continue;
    s.mesh.rotation.y += dt * 2.2;
    s.mesh.position.y = s.y + Math.sin(G.time * 3.5 + s.x) * 0.22;
    if (Math.hypot(s.x - pl.x, s.z - pl.z) < 3.0) {
      s.taken = true;
      s.mesh.visible = false;
      vrijState.found++;
      addMoney(20);
      sfx.ring?.();
      sparks(s.x, s.y, s.z, 18);
      if (vrijState.found >= vrijState.total) {
        addMoney(200);
        sfx.win?.();
        ui.toast('Je hebt alle tien de sterren gevonden. € 200 erbij', 'starwin');
        startVrijStars();
      } else {
        ui.toast(`Ster ${vrijState.found} van ${vrijState.total} gevonden. € 20 erbij`, 'star');
      }
    }
  }
}

export function vrijMarkers() {
  if (!vrijState.active) return [];
  return starMeshes.filter(s => !s.taken).map(s => ({ x: s.x, z: s.z, r: 6.5, c: '#ffd24a', s: '#78350f', tx: '★' }));
}

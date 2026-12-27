// Hulpdiensten 112 (Brandweer & Ambulance naar St. Antonius Ziekenhuis) + Kindvriendelijke Gouden Sterren speurtocht.
import * as T from 'three';
import { G, ground, clamp } from './core.js';
import { cars, makeCar } from './actors.js';
import { nearest, CARS, streetAt } from './net.js';
import { pl, enterCar, leave, applyHandlingPreset } from './player.js';
import { goTo, addMoney } from './game.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';
import { puff, sparks } from './fx.js';

// =================== 1. BRANDWEER 112 ===================
const FIRE_CALLS = [
  { title: 'Woningbrand Batau-Noord', x: -480, z: -1460 },
  { title: 'Autobrand A.C. Verhoefweg', x: -240, z: -260 },
  { title: 'Containerbrand Cityplaza', x: 110, z: -120 },
  { title: 'Schuurbrand Vreeswijk', x: 460, z: 2020 },
  { title: 'Loodsbrand Plettenburg', x: 1180, z: 260 },
];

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

function ensureFireMesh() {
  if (fireGrp) return fireGrp;
  fireGrp = new T.Group();
  const c1 = new T.Mesh(new T.ConeGeometry(1.9, 5.2, 8), new T.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.9 }));
  c1.position.y = 2.6;
  const c2 = new T.Mesh(new T.ConeGeometry(1.25, 3.8, 7), new T.MeshBasicMaterial({ color: 0xffcc22, transparent: true, opacity: 0.92 }));
  c2.position.set(0.35, 1.9, 0.25);
  const c3 = new T.Mesh(new T.ConeGeometry(1.1, 3.2, 7), new T.MeshBasicMaterial({ color: 0xff2200, transparent: true, opacity: 0.85 }));
  c3.position.set(-0.4, 1.6, -0.35);
  const ring = new T.Mesh(new T.RingGeometry(4.2, 4.9, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff6600, side: T.DoubleSide, transparent: true, opacity: 0.45 }));
  ring.position.y = 0.16;
  fireLight = new T.PointLight(0xff6a00, 0, 32, 1.4);
  fireLight.position.y = 3.2;
  fireGrp.add(c1, c2, c3, ring, fireLight);
  fireGrp.visible = false;
  scene?.add(fireGrp);
  return fireGrp;
}

function dispatchFire() {
  const fc = FIRE_CALLS[fireIdx++ % FIRE_CALLS.length];
  const q = nearest(fc.x, fc.z, CARS, 140) || { x: fc.x, z: fc.z };
  brandState.title = fc.title;
  brandState.x = q.x;
  brandState.z = q.z;
  brandState.y = ground(q.x, q.z, 2.5).h;
  brandState.street = streetAt(q.x, q.z) || 'Nieuwegein';
  brandState.firePct = 100;
  brandState.waitT = 0;

  const fg = ensureFireMesh();
  fg.visible = true;
  fg.position.set(brandState.x, brandState.y, brandState.z);
  fireLight.intensity = 42;
  try { goTo(brandState.x, brandState.z, 1); } catch {}
  sfx.alarm?.();
  ui.toast(`112 BRAND: ${fc.title} (${brandState.street})! Houd F of Spatie om te blussen!`, 'brand');
}

export function startBrandweer() {
  stopBrandweer();
  brandState.active = true;
  brandState.extinguished = 0;
  const q = nearest(-38, -174, CARS, 120) || { x: -38, z: -174, h: 0 };
  fireCar = makeCar({
    type: 'brand', col: [.62, .012, .012], nood: 1,
    x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true,
  });
  cars.add(fireCar);
  enterCar(fireCar);
  pl.fp = false;
  applyHandlingPreset('standaard');
  dispatchFire();
}

export function stopBrandweer() {
  brandState.active = false;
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
  const k = clamp(brandState.firePct / 100, 0.12, 1.0);

  if (fireGrp) {
    fireGrp.visible = true;
    fireGrp.children[0].scale.set(k, k * (0.9 + Math.sin(G.time * 14) * 0.14), k);
    fireGrp.children[1].scale.set(k, k * (0.9 + Math.cos(G.time * 18) * 0.16), k);
    fireGrp.children[2].scale.set(k, k * (0.9 + Math.sin(G.time * 11 + 1) * 0.15), k);
    fireLight.intensity = (34 + Math.sin(G.time * 17) * 10) * k;
  }

  smokeT -= dt;
  if (smokeT <= 0) {
    smokeT = 0.08;
    puff(0, brandState.x + (Math.random() - 0.5) * 1.4, brandState.y + 3.2 * k, brandState.z + (Math.random() - 0.5) * 1.4,
      (Math.random() - 0.5) * 1.2, 3.8, (Math.random() - 0.5) * 1.2,
      1.35 * k + 0.4, 1.8, brandState.spraying ? [0.85, 0.88, 0.92] : [0.16, 0.16, 0.18], 0.58);
  }

  const canSpray = wantSpray && d < 28;
  brandState.spraying = canSpray;
  if (canSpray) {
    // Waterkanon vanaf het dak van de brandweerwagen richting de vlammen
    const ox = pl.x, oy = pl.y + 2.8, oz = pl.z;
    const tx = brandState.x, ty = brandState.y + 1.6, tz = brandState.z;
    for (let i = 0; i < 3; i++) {
      const f = 0.15 + Math.random() * 0.7;
      puff(3, ox + (tx - ox) * f, oy + (ty - oy) * f + Math.sin(f * Math.PI) * 2.2, oz + (tz - oz) * f,
        (tx - ox) * 0.5, 1.2, (tz - oz) * 0.5, 0.34, 0.35, [0.75, 0.92, 1.0], 0.82);
    }
    if ((spraySndT -= dt) <= 0) { spraySndT = 0.42; sfx.geiser?.(0.7); }
    brandState.firePct = Math.max(0, brandState.firePct - dt * 24);
    if (brandState.firePct <= 0) {
      brandState.extinguished++;
      addMoney(225);
      sfx.win?.();
      sparks(brandState.x, brandState.y + 1.5, brandState.z, 24);
      if (fireGrp) fireGrp.visible = false;
      brandState.spraying = false;
      brandState.waitT = 3.0;
      ui.toast(`BRAND GEBLUST! +€225 (Totaal: ${brandState.extinguished})`, 'firewin');
    }
  }
}

export function brandweerMarkers() {
  if (!brandState.active || brandState.waitT > 0) return [];
  return [{ x: brandState.x, z: brandState.z, r: 9.5, c: '#ff5500', s: '#fff', tx: 'B' }];
}

// =================== 2. AMBULANCE 112 ===================
const HOSPITAL_RAW = { x: -402.9, z: 248.4 }; // St. Antonius Ziekenhuis Nieuwegein (Koekoekslaan 1)
const AMBU_CALLS = [
  { title: 'Fietsongeval Park Oudegein', x: 180, z: 1320 },
  { title: 'Onwel geworden Cityplaza', x: 95, z: -135 },
  { title: 'Sportblessure Galecop', x: 520, z: -2320 },
  { title: 'Valpartij Vreeswijk', x: 460, z: 2020 },
  { title: 'Verkeersongeval Batau-Noord', x: -480, z: -1460 },
];

export const ambuState = {
  active: false,
  phase: 'ophalen', // 'ophalen' | 'ziekenhuis' | 'wacht'
  title: '',
  street: '',
  saved: 0,
  timeLeft: 90,
  stability: 100,
  dist: 0,
  tx: 0, ty: 0, tz: 0,
  waitT: 0,
};

let ambuCar = null, ambuBeacon = null, ambuZone = null, hospPos = null, ambuIdx = 0;

function ensureAmbuMeshes() {
  if (ambuBeacon) return;
  ambuBeacon = new T.Group();
  const matG = new T.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.9 });
  const cone = new T.Mesh(new T.ConeGeometry(0.68, 1.5, 6).rotateX(Math.PI), matG);
  cone.position.y = 3.2;
  const crossH = new T.Mesh(new T.BoxGeometry(0.9, 0.25, 0.25), new T.MeshBasicMaterial({ color: 0xffffff })); crossH.position.y = 4.6;
  const crossV = new T.Mesh(new T.BoxGeometry(0.25, 0.9, 0.25), new T.MeshBasicMaterial({ color: 0xffffff })); crossV.position.y = 4.6;
  ambuBeacon.add(cone, crossH, crossV);
  ambuBeacon.visible = false;
  scene?.add(ambuBeacon);

  ambuZone = new T.Mesh(
    new T.RingGeometry(4.0, 4.9, 28).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x22ee77, side: T.DoubleSide, transparent: true, opacity: 0.72 })
  );
  ambuZone.visible = false;
  scene?.add(ambuZone);
}

function dispatchAmbu() {
  ensureAmbuMeshes();
  if (!hospPos) {
    const hq = nearest(HOSPITAL_RAW.x, HOSPITAL_RAW.z, CARS, 140) || HOSPITAL_RAW;
    hospPos = { x: hq.x, z: hq.z, y: ground(hq.x, hq.z, 2.5).h };
  }
  const ac = AMBU_CALLS[ambuIdx++ % AMBU_CALLS.length];
  const q = nearest(ac.x, ac.z, CARS, 140) || ac;
  ambuState.phase = 'ophalen';
  ambuState.title = ac.title;
  ambuState.tx = q.x;
  ambuState.tz = q.z;
  ambuState.ty = ground(q.x, q.z, 2.5).h;
  ambuState.street = streetAt(q.x, q.z) || 'Nieuwegein';
  ambuState.timeLeft = 90;
  ambuState.stability = 100;
  ambuState.waitT = 0;

  ambuBeacon.visible = true;
  ambuBeacon.position.set(ambuState.tx, ambuState.ty, ambuState.tz);
  ambuZone.visible = true;
  ambuZone.position.set(ambuState.tx, ambuState.ty + 0.16, ambuState.tz);
  try { goTo(ambuState.tx, ambuState.tz, 1); } catch {}
  sfx.alarm?.();
  ui.toast(`112 AMBULANCE: ${ac.title} (${ambuState.street}) — haal patiënt op!`, 'ambu');
}

export function startAmbulance() {
  stopAmbulance();
  ambuState.active = true;
  ambuState.saved = 0;
  const q = nearest(-38, -174, CARS, 120) || { x: -38, z: -174, h: 0 };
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
  ambuState.active = false;
  if (ambuBeacon) ambuBeacon.visible = false;
  if (ambuZone) ambuZone.visible = false;
  if (ambuCar) {
    if (pl.car === ambuCar) { ambuCar.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; }
    cars.del(ambuCar); ambuCar = null;
  }
}

export function ambulancePrompt() {
  if (!ambuState.active || ambuState.phase === 'wacht') return null;
  if (ambuState.dist < 13 && Math.abs(pl.v || 0) < 3.5) {
    return { txt: ambuState.phase === 'ophalen' ? 'Patiënt inladen' : 'Afleveren bij St. Antonius SEH' };
  }
  return null;
}

export function ambulanceActionE() {
  if (!ambuState.active || ambuState.phase === 'wacht') return false;
  if (ambuState.dist < 13 && Math.abs(pl.v || 0) < 3.5) {
    advanceAmbuPhase();
    return true;
  }
  return false;
}

function advanceAmbuPhase() {
  if (ambuState.phase === 'ophalen') {
    ambuState.phase = 'ziekenhuis';
    ambuState.tx = hospPos.x;
    ambuState.tz = hospPos.z;
    ambuState.ty = hospPos.y;
    ambuState.street = 'Koekoekslaan (St. Antonius SEH)';
    ambuState.timeLeft = 90;
    ambuBeacon.position.set(ambuState.tx, ambuState.ty, ambuState.tz);
    ambuZone.position.set(ambuState.tx, ambuState.ty + 0.16, ambuState.tz);
    try { goTo(ambuState.tx, ambuState.tz, 1); } catch {}
    sfx.ok?.();
    ui.toast('Patiënt aan boord! Met spoed naar St. Antonius Ziekenhuis (Koekoekslaan)!', 'ambuhosp');
  } else if (ambuState.phase === 'ziekenhuis') {
    ambuState.saved++;
    const bonus = Math.round(180 + ambuState.stability * 0.7);
    addMoney(bonus);
    sfx.win?.();
    sparks(ambuState.tx, ambuState.ty + 1.2, ambuState.tz, 22);
    ambuBeacon.visible = false;
    ambuZone.visible = false;
    ambuState.phase = 'wacht';
    ambuState.waitT = 3.0;
    ui.toast(`PATIËNT GERED! +€${bonus} (St. Antonius SEH · Totaal: ${ambuState.saved})`, 'ambusave');
  }
}

export function updateAmbulance(dt) {
  if (!ambuState.active) return;
  if (ambuState.phase === 'wacht') {
    ambuState.waitT -= dt;
    if (ambuState.waitT <= 0) dispatchAmbu();
    return;
  }
  const d = Math.hypot(ambuState.tx - pl.x, ambuState.tz - pl.z);
  ambuState.dist = Math.round(d);
  if (ambuBeacon) ambuBeacon.rotation.y += dt * 1.8;

  if (ambuState.phase === 'ziekenhuis') {
    ambuState.timeLeft = Math.max(0, ambuState.timeLeft - dt);
    if ((pl.dash || 0) > 0.2) ambuState.stability = Math.max(20, ambuState.stability - dt * 12);
    if (ambuState.timeLeft <= 0) {
      ui.toast('Tijd om! Nieuwe 112-oproep wordt doorgeschakeld...', 'ambufail');
      ambuState.phase = 'wacht';
      ambuState.waitT = 2.0;
      return;
    }
  }
  if (d < 10 && Math.abs(pl.v || 0) < 2.5) advanceAmbuPhase();
}

export function ambulanceMarkers() {
  if (!ambuState.active || ambuState.phase === 'wacht') return [];
  return [{ x: ambuState.tx, z: ambuState.tz, r: 9.5, c: ambuState.phase === 'ziekenhuis' ? '#22c55e' : '#10b981', s: '#fff', tx: '+' }];
}

// =================== 3. VRIJ SPEURTOCHT STERREN ===================
const STAR_COORDS = [
  [68, 22], [18, -32], [-34, -172], [-145, -18], [160, 48],
  [210, 220], [-200, 120], [180, 560], [-160, -480], [280, -320],
];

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
        ui.toast('Hoera! Alle 10 Gouden Sterren gevonden! +€200 bonus', 'starwin');
        startVrijStars();
      } else {
        ui.toast(`Gouden Ster ${vrijState.found}/${vrijState.total} gevonden! +€20`, 'star');
      }
    }
  }
}

export function vrijMarkers() {
  if (!vrijState.active) return [];
  return starMeshes.filter(s => !s.taken).map(s => ({ x: s.x, z: s.z, r: 6.5, c: '#ffd24a', s: '#78350f', tx: '★' }));
}

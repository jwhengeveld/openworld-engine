// Vliegen boven Nieuwegein: 3 vliegtuigen (Sport, F-35 Straaljager, Dubbeldekker), Sky Ring pijl, cockpitview & rook.
import * as T from 'three';
import { G, rand, ground, clamp, lerp } from './core.js';
import { pl } from './player.js';
import { input } from './input.js';
import { sfx } from './audio.js';
import { puff, sparks } from './fx.js';
import { addMoney } from './game.js';
import { ui } from './ui.js';

export const PLANE_TYPES = {
  sport: { id: 'sport', naam: 'Sport', cruise: 38, max: 54, turbo: 76, turn: 1.18 },
  jet: { id: 'jet', naam: 'F-35 Jet', cruise: 62, max: 88, turbo: 118, turn: 1.48 },
  biplane: { id: 'biplane', naam: 'Dubbeldekker', cruise: 30, max: 44, turbo: 62, turn: 1.55 },
};

export const plane = {
  x: 20, y: 64, z: 120,
  h: Math.PI / 2, pitch: 0.02, roll: 0,
  speed: 38, propAng: 0,
};

export const planeState = {
  active: false,
  type: 'sport',
  ringsHit: 0,
  ringsTotal: 12,
  smoke: true,
  alt: 64,
  speedKmh: 137,
  headingDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
};

const RING_COORDS = [
  [0, 58, -40], [-20, 62, -260], [-180, 68, -720], [-480, 74, -1450],
  [220, 78, -2150], [920, 72, -1350], [1250, 66, -320], [1050, 62, 540],
  [480, 58, 1280], [360, 56, 2080], [-380, 64, 1520], [-460, 60, 420],
];

let scene = null, rootGrp = null, propGrp = null, arrowMesh = null, camSnap = false;
const models = {}, rings = [], burnerCones = [];

function makeSport() {
  const g = new T.Group();
  const white = new T.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.28, metalness: 0.15 });
  const blue = new T.MeshStandardMaterial({ color: 0x0b3f9e, roughness: 0.3, metalness: 0.2 });
  const orange = new T.MeshStandardMaterial({ color: 0xff6200, roughness: 0.28, metalness: 0.15 });
  const dark = new T.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.5, metalness: 0.6 });
  const glass = new T.MeshStandardMaterial({ color: 0x152538, roughness: 0.08, metalness: 0.85, transparent: true, opacity: 0.78 });
  const fuse = new T.Mesh(new T.BoxGeometry(5.6, 1.05, 1.12), white);
  const tailBoom = new T.Mesh(new T.BoxGeometry(3.2, 0.72, 0.68), white); tailBoom.position.set(-3.9, 0.16, 0);
  const nose = new T.Mesh(new T.BoxGeometry(1.15, 0.92, 0.98), orange); nose.position.set(3.25, -0.02, 0);
  const stripe = new T.Mesh(new T.BoxGeometry(8.8, 0.20, 1.16), blue); stripe.position.set(-0.6, -0.14, 0);
  const canopy = new T.Mesh(new T.BoxGeometry(2.3, 0.72, 0.92), glass); canopy.position.set(0.55, 0.72, 0);
  const wing = new T.Mesh(new T.BoxGeometry(1.75, 0.16, 10.8), white); wing.position.set(0.45, 0.12, 0);
  const tipL = new T.Mesh(new T.BoxGeometry(1.15, 0.55, 0.14), orange); tipL.position.set(0.25, 0.36, -5.4);
  const tipR = new T.Mesh(new T.BoxGeometry(1.15, 0.55, 0.14), orange); tipR.position.set(0.25, 0.36, 5.4);
  const vTail = new T.Mesh(new T.BoxGeometry(1.55, 1.95, 0.15), blue); vTail.position.set(-4.85, 1.05, 0);
  const hTail = new T.Mesh(new T.BoxGeometry(1.1, 0.12, 3.6), white); hTail.position.set(-4.75, 0.38, 0);
  const pg = new T.Group(); pg.position.set(3.92, -0.02, 0);
  pg.add(new T.Mesh(new T.SphereGeometry(0.2, 8, 6), dark), new T.Mesh(new T.BoxGeometry(0.06, 2.35, 0.22), dark));
  g.userData.prop = pg;
  g.add(fuse, tailBoom, nose, stripe, canopy, wing, tipL, tipR, vTail, hTail, pg);
  return g;
}

function makeJet() {
  const g = new T.Group();
  const hull = new T.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.32, metalness: 0.65 });
  const dark = new T.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.4, metalness: 0.75 });
  const glass = new T.MeshStandardMaterial({ color: 0xd4a020, roughness: 0.06, metalness: 0.9, transparent: true, opacity: 0.78 });
  const glow = new T.MeshBasicMaterial({ color: 0x33aaff, transparent: true, opacity: 0.85 });

  const body = new T.Mesh(new T.BoxGeometry(8.2, 1.05, 1.85), hull);
  const nose = new T.Mesh(new T.ConeGeometry(0.85, 3.4, 8).rotateZ(-Math.PI / 2), dark); nose.position.set(5.75, -0.05, 0);
  const canopy = new T.Mesh(new T.BoxGeometry(2.8, 0.68, 1.0), glass); canopy.position.set(2.2, 0.72, 0);
  // Deltavleugels & dubbele gekantelde staartvinnen
  const wing = new T.Mesh(new T.BoxGeometry(3.8, 0.14, 10.6), hull); wing.position.set(-0.6, 0.05, 0);
  const tailL = new T.Mesh(new T.BoxGeometry(2.1, 1.85, 0.14), hull); tailL.position.set(-3.4, 1.05, -1.05); tailL.rotation.x = -0.35;
  const tailR = new T.Mesh(new T.BoxGeometry(2.1, 1.85, 0.14), hull); tailR.position.set(-3.4, 1.05, 1.05); tailR.rotation.x = 0.35;
  const hTail = new T.Mesh(new T.BoxGeometry(1.8, 0.12, 4.8), hull); hTail.position.set(-3.8, 0.1, 0);
  // Afterburner nozzles + flames
  const noz = new T.Mesh(new T.CylinderGeometry(0.45, 0.55, 0.9, 10).rotateZ(Math.PI / 2), dark); noz.position.set(-4.35, 0, 0);
  const flame = new T.Mesh(new T.ConeGeometry(0.42, 3.2, 8).rotateZ(Math.PI / 2), glow); flame.position.set(-6.2, 0, 0);
  burnerCones.push(flame);
  g.add(body, nose, canopy, wing, tailL, tailR, hTail, noz, flame);
  return g;
}

function makeBiplane() {
  const g = new T.Group();
  const red = new T.MeshStandardMaterial({ color: 0xcc1f1a, roughness: 0.32, metalness: 0.15 });
  const cream = new T.MeshStandardMaterial({ color: 0xf4ecd6, roughness: 0.45 });
  const dark = new T.MeshStandardMaterial({ color: 0x222226, roughness: 0.5, metalness: 0.6 });
  const fuse = new T.Mesh(new T.BoxGeometry(5.2, 1.1, 1.05), red);
  const nose = new T.Mesh(new T.CylinderGeometry(0.55, 0.52, 0.7, 10).rotateZ(Math.PI / 2), cream); nose.position.set(2.85, 0, 0);
  const wLow = new T.Mesh(new T.BoxGeometry(1.45, 0.14, 9.2), red); wLow.position.set(0.7, -0.2, 0);
  const wTop = new T.Mesh(new T.BoxGeometry(1.45, 0.14, 9.6), red); wTop.position.set(0.85, 1.45, 0);
  for (const s of [-2.4, 2.4]) {
    const st = new T.Mesh(new T.BoxGeometry(0.1, 1.65, 0.1), cream); st.position.set(0.8, 0.62, s); g.add(st);
  }
  const vTail = new T.Mesh(new T.BoxGeometry(1.3, 1.5, 0.14), cream); vTail.position.set(-2.9, 0.8, 0);
  const hTail = new T.Mesh(new T.BoxGeometry(1.0, 0.12, 3.2), red); hTail.position.set(-2.9, 0.25, 0);
  const pg = new T.Group(); pg.position.set(3.26, 0, 0);
  pg.add(new T.Mesh(new T.SphereGeometry(0.18, 8, 6), dark), new T.Mesh(new T.BoxGeometry(0.06, 2.4, 0.22), cream));
  g.userData.prop = pg;
  g.add(fuse, nose, wLow, wTop, vTail, hTail, pg);
  return g;
}

export function buildPlane(sc) {
  scene = sc;
  rootGrp = new T.Group();
  rootGrp.visible = false;
  models.sport = makeSport();
  models.jet = makeJet();
  models.biplane = makeBiplane();
  Object.values(models).forEach(m => { m.visible = false; rootGrp.add(m); });

  // Gouden 3D-pijl boven de neus die altijd naar de dichtstbijzijnde Sky Ring wijst
  arrowMesh = new T.Mesh(
    new T.ConeGeometry(0.55, 1.8, 6).rotateZ(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffd24a })
  );
  arrowMesh.position.set(0, 3.2, 0);
  rootGrp.add(arrowMesh);
  scene.add(rootGrp);

  const ringGeo = new T.TorusGeometry(9.5, 0.62, 10, 28);
  const ringMat = new T.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffa800, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.8 });
  for (const [x, y, z] of RING_COORDS) {
    const m = new T.Mesh(ringGeo, ringMat);
    m.position.set(x, y, z);
    m.visible = false;
    scene.add(m);
    rings.push({ x, y, z, mesh: m, hit: false });
  }
  G.planeStep = planeStep;
  G.planeCam = planeCam;
}

export function setPlaneType(type = 'sport') {
  if (!PLANE_TYPES[type]) type = 'sport';
  planeState.type = type;
  for (const [k, m] of Object.entries(models)) m.visible = k === type;
  propGrp = models[type]?.userData?.prop || null;
  if (planeState.active) ui.toast(`Vliegtuig: ${PLANE_TYPES[type].naam}`, 'ptype');
}

export function startPlane(type = planeState.type) {
  planeState.active = true;
  planeState.ringsHit = 0;
  planeState.smoke = true;
  setPlaneType(type);
  for (const r of rings) { r.hit = false; r.mesh.visible = true; }
  Object.assign(plane, { x: 20, y: 66, z: 120, h: Math.PI / 2, pitch: 0.0, roll: 0.0, speed: PLANE_TYPES[type].cruise });
  Object.assign(pl, { mode: 'plane', x: plane.x, y: plane.y, z: plane.z, h: plane.h, v: plane.speed, show: false, fp: false, nitro: 1, nitroOn: false });
  if (rootGrp) rootGrp.visible = true;
  camSnap = true;
  ui.toast('Vlieg door de gouden ringen. Met de pijltjes klim en duik je', 'plane');
}

export function stopPlane() {
  planeState.active = false;
  if (rootGrp) rootGrp.visible = false;
  for (const r of rings) r.mesh.visible = false;
  if (pl.mode === 'plane') { pl.mode = 'walk'; pl.show = true; pl.fp = false; pl.y = ground(pl.x, pl.z, 2.5).h; pl.vy = pl.v = pl.vx = pl.vz = 0; }
}

export function togglePlaneSmoke() {
  if (!planeState.active) return;
  planeState.smoke = !planeState.smoke;
  ui.toast(planeState.smoke ? 'Airshow-rook AAN' : 'Airshow-rook UIT', 'psmoke');
}

let smokeT = 0;
export function planeStep(dt) {
  if (!planeState.active) return;
  const spec = PLANE_TYPES[planeState.type] || PLANE_TYPES.sport;
  const boost = !!input.run;
  pl.nitroOn = boost;
  const targetSpd = boost ? spec.turbo : input.y > 0 ? spec.max : input.y < 0 ? spec.cruise * 0.65 : spec.cruise;
  plane.speed = lerp(plane.speed, targetSpd, 1 - Math.exp(-dt * 2.4));

  const targetRoll = -input.x * 0.95;
  plane.roll = lerp(plane.roll, targetRoll, 1 - Math.exp(-dt * 4.4));
  plane.h += -Math.sin(plane.roll) * spec.turn * dt;

  let pitchIn = input.pitchKey || 0;
  if (!pitchIn && Math.abs(pl.pitch) > 0.04) pitchIn = clamp(-pl.pitch * 0.9, -1, 1);
  plane.pitch = lerp(plane.pitch, pitchIn * 0.68, 1 - Math.exp(-dt * 3.0));

  const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
  const co = Math.cos(plane.h), si = -Math.sin(plane.h);
  plane.x += co * cp * plane.speed * dt;
  plane.z += si * cp * plane.speed * dt;
  plane.y += sp * plane.speed * dt;

  if (rand(plane.x, plane.z) < -360) {
    const ang = Math.atan2(plane.z, -plane.x);
    plane.h += clamp(Math.atan2(Math.sin(ang - plane.h), Math.cos(ang - plane.h)), -1, 1) * dt * 1.8;
  }
  const gh = ground(plane.x, plane.z, plane.y + 5).h;
  if (plane.y < gh + 3.5) {
    plane.y = gh + 3.5;
    plane.pitch = Math.max(plane.pitch, 0.22);
    sparks(plane.x, plane.y - 1.2, plane.z, 3);
  }
  plane.y = Math.min(plane.y, 280);

  planeState.alt = Math.round(plane.y - Math.max(0, gh));
  planeState.speedKmh = Math.round(plane.speed * 3.6); G.vlucht = { v: plane.speed * 3.6, hoogte: planeState.alt, koers: planeState.headingDeg };
  planeState.headingDeg = Math.round(((90 - plane.h * 180 / Math.PI) % 360 + 360) % 360);
  planeState.pitchDeg = Math.round(plane.pitch * 180 / Math.PI);
  planeState.rollDeg = Math.round(plane.roll * 180 / Math.PI);

  Object.assign(pl, { x: plane.x, y: plane.y, z: plane.z, h: plane.h, v: plane.speed, vx: co * plane.speed, vz: si * plane.speed });
  if (rootGrp) {
    rootGrp.visible = true;
    rootGrp.position.set(plane.x, plane.y, plane.z);
    rootGrp.rotation.set(plane.roll, plane.h, plane.pitch, 'YXZ');
  }
  if (propGrp) {
    plane.propAng += dt * (28 + plane.speed * 0.8);
    propGrp.rotation.x = plane.propAng;
  }
  for (const fc of burnerCones) {
    fc.scale.y = boost ? 1.8 + Math.random() * 0.45 : 0.75 + Math.random() * 0.15;
  }

  // Richtingpijl naar dichtstbijzijnde Sky Ring
  let nearR = null, nearD = 1e9;
  for (const r of rings) {
    if (r.hit) continue;
    const d = Math.hypot(r.x - plane.x, r.z - plane.z);
    if (d < nearD) { nearD = d; nearR = r; }
  }
  if (arrowMesh && nearR) {
    arrowMesh.visible = !pl.fp;
    const targetH = Math.atan2(-(nearR.z - plane.z), nearR.x - plane.x);
    arrowMesh.rotation.set(0, targetH - plane.h, 0);
  }

  smokeT -= dt;
  if (smokeT <= 0 && (planeState.smoke || boost)) {
    smokeT = 0.04;
    if (planeState.smoke) {
      const col = (G.frame % 3 === 0) ? [0.95, 0.36, 0.04] : (G.frame % 3 === 1) ? [0.95, 0.96, 0.98] : [0.06, 0.32, 0.95];
      puff(0, plane.x - co * 5.8, plane.y, plane.z - si * 5.8, 0, 0.2, 0, 0.95, 2.2, col, 0.45);
    }
    if (boost) {
      for (const side of [-5.2, 5.2]) {
        puff(0, plane.x - si * side, plane.y + 0.1, plane.z + co * side, 0, 0, 0, 0.32, 1.0, [0.95, 0.97, 1.0], 0.35);
      }
    }
  }

  for (const r of rings) {
    if (r.hit) continue;
    r.mesh.rotation.y += dt * 0.9;
    if (Math.hypot(plane.x - r.x, plane.y - r.y, plane.z - r.z) < 12.2) {
      r.hit = true;
      r.mesh.visible = false;
      planeState.ringsHit++;
      addMoney(25);
      sfx.ring?.();
      sparks(r.x, r.y, r.z, 26);
      if (planeState.ringsHit >= planeState.ringsTotal) {
        addMoney(250);
        sfx.win?.();
        ui.toast('Alle twaalf ringen gehaald. € 250 erbij, ze hangen er weer opnieuw', 'ringwin');
        planeState.ringsHit = 0;
        for (const q of rings) { q.hit = false; q.mesh.visible = true; }
      } else {
        ui.toast(`Ring ${planeState.ringsHit} van ${planeState.ringsTotal}. € 25 erbij`, 'ring');
      }
    }
  }
}

export function planeCam(dt, cam, setFov) {
  const co = Math.cos(plane.h), si = -Math.sin(plane.h);
  if (pl.fp) {
    if (rootGrp) rootGrp.visible = true;
    cam.position.set(plane.x + co * 1.4, plane.y + 0.95, plane.z + si * 1.4);
    cam.lookAt(plane.x + co * 45, plane.y + plane.pitch * 35, plane.z + si * 45);
    setFov(cam, 72 + (pl.nitroOn ? 10 : 0), dt);
    return;
  }
  const back = (planeState.type === 'jet' ? 19.5 : 16.5) + (pl.nitroOn ? 3.5 : 0);
  const k = camSnap ? 1 : 1 - Math.exp(-dt * 6);
  camSnap = false;
  cam.position.x = lerp(cam.position.x, plane.x - co * back, k);
  cam.position.y = lerp(cam.position.y, plane.y + 5.2 - plane.pitch * 6.0, k);
  cam.position.z = lerp(cam.position.z, plane.z - si * back, k);
  cam.lookAt(plane.x + co * 18, plane.y + plane.pitch * 8, plane.z + si * 18);
  setFov(cam, 62 + clamp((plane.speed - 35) * 0.4, 0, 20) + (pl.nitroOn ? 6 : 0), dt);
}

export function planeMarkers() {
  if (!planeState.active) return [];
  return rings.filter(r => !r.hit).map(r => ({ x: r.x, z: r.z, r: 7.5, c: '#ffd24a', s: '#7a4f00', tx: '◯' }));
}

// Hollandse sloep & zeilboot (fysica bewerkt naar QusaiAlbonni/three-sails en pibvbp/sailing-school, MIT).
// Drijfvermogen met golven, rompsleep, roerwerking, motorstand én optionele zeilstand (Spatie) met schijnbare wind en helling.
import * as T from 'three';
import { G, U, CLS, ground, clamp, lerp, angDiff } from '../kern/core.js';
import { input } from '../kern/input.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { splash } from '../effect/fx.js';
import { laadModel } from '../bouw/bibliotheek.js';

const isWater = g => !g.deck && g.c === CLS.water;
const golf = (x, z, t, w) => {
  const amp = .035 + w * .085;
  return (Math.sin(x * .21 + t * 1.65) + Math.cos(z * .17 + t * 1.25) * .8 + Math.sin((x + z) * .33 - t * 2.1) * .35) * amp;
};

export const bootState = {
  active: false,
  x: 0, y: 0, z: 0, h: 0,
  v: 0, vx: 0, vz: 0, yr: 0,
  pitch: 0, roll: 0,
  zeil: false,
  trim: .5,
  waterY: 0,
  windDir: 2.35, // ~ZW
  windSpd: 6,
  giek: 0,
  lastSplash: 0,
};

let grp = null, mast = null, giekGrp = null, zeilMesh = null, roerMesh = null, built = false;

function buildMesh(scene) {
  if (built) return;
  built = true;
  grp = new T.Group();
  grp.visible = false;

  const rompMat = new T.MeshStandardMaterial({ color: 0x1e354d, roughness: .32, metalness: .1 });
  const randMat = new T.MeshStandardMaterial({ color: 0xefe9dc, roughness: .45 });
  const houtMat = new T.MeshStandardMaterial({ color: 0x7c4824, roughness: .58 });
  const metaalMat = new T.MeshStandardMaterial({ color: 0x9aa3ad, roughness: .3, metalness: .7 });
  const zeilMat = new T.MeshStandardMaterial({ color: 0xf8f6f0, roughness: .82, side: T.DoubleSide });

  // Romp (+x is boeg, -x is spiegel)
  const hullGeo = new T.BoxGeometry(4.8, .68, 1.85);
  const hull = new T.Mesh(hullGeo, rompMat);
  hull.position.set(0, .18, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  grp.add(hull);

  // Spitse boeg
  const bowGeo = new T.ConeGeometry(1.05, 1.55, 4);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateZ(-Math.PI / 2);
  bowGeo.scale(1, .52, 1.18);
  const bow = new T.Mesh(bowGeo, rompMat);
  bow.position.set(3.05, .22, 0);
  bow.castShadow = true;
  grp.add(bow);

  // Dekrand en bankjes
  const rand = new T.Mesh(new T.BoxGeometry(4.9, .14, 1.98), randMat);
  rand.position.set(0, .54, 0);
  grp.add(rand);

  const vloer = new T.Mesh(new T.BoxGeometry(4.1, .08, 1.56), houtMat);
  vloer.position.set(-.1, .45, 0);
  grp.add(vloer);

  for (const bx of [-1.45, .1, 1.45]) {
    const bank = new T.Mesh(new T.BoxGeometry(.48, .08, 1.62), houtMat);
    bank.position.set(bx, .56, 0);
    grp.add(bank);
  }

  // Roer aan de spiegel
  roerMesh = new T.Mesh(new T.BoxGeometry(.55, .62, .07), houtMat);
  roerMesh.position.set(-2.55, .05, 0);
  grp.add(roerMesh);

  // Buitenboordmotor / helmstok
  const mot = new T.Mesh(new T.BoxGeometry(.36, .66, .34), metaalMat);
  mot.position.set(-2.42, .45, 0);
  grp.add(mot);

  // Mast + giek + driehoekig grootzeil (zichtbaar in zeilstand)
  mast = new T.Group();
  const paal = new T.Mesh(new T.CylinderGeometry(.055, .07, 4.9, 10), metaalMat);
  paal.position.set(.55, 2.85, 0);
  paal.castShadow = true;
  mast.add(paal);

  giekGrp = new T.Group();
  giekGrp.position.set(.55, 1.25, 0);
  const giek = new T.Mesh(new T.CylinderGeometry(.04, .045, 2.65, 8).rotateZ(Math.PI / 2), metaalMat);
  giek.position.set(-1.32, 0, 0);
  giekGrp.add(giek);

  const sGeo = new T.BufferGeometry();
  const verts = new Float32Array([
    0, 0, 0,
    -2.55, 0, 0,
    0, 3.85, 0,
    0, 0, 0,
    -1.28, .06, .16,
    0, 1.9, .12,
  ]);
  sGeo.setAttribute('position', new T.BufferAttribute(verts, 3));
  sGeo.setIndex([0, 1, 2]);
  sGeo.computeVertexNormals();
  zeilMesh = new T.Mesh(sGeo, zeilMat);
  zeilMesh.castShadow = true;
  giekGrp.add(zeilMesh);
  mast.add(giekGrp);
  mast.visible = false;
  grp.add(mast);

  // Navigatielampjes (bakboord rood, stuurboord groen)
  const rood = new T.Mesh(new T.SphereGeometry(.06, 8, 8), new T.MeshBasicMaterial({ color: 0xff2828 }));
  rood.position.set(1.9, .68, -.78);
  const groen = new T.Mesh(new T.SphereGeometry(.06, 8, 8), new T.MeshBasicMaterial({ color: 0x20ff58 }));
  groen.position.set(1.9, .68, .78);
  grp.add(rood, groen);

  scene.add(grp);
  // optionele CC0 roeiboot-variant uit de asset-bibliotheek (vervangt niets tot hij geladen is)
  laadModel('boot-roei').then(m => {
    m.name = 'roei-glb';
    m.scale.setScalar(1.65);
    m.rotation.y = Math.PI / 2;
    m.visible = false;
    grp.add(m);
    bootState.roeiModel = m;
  }).catch(() => {});
}

export function initBoot(scene) {
  buildMesh(scene);
  G.tekenBoot = () => {
    if (!grp) return;
    grp.visible = bootState.active;
    if (!bootState.active) return;
    grp.position.set(bootState.x, bootState.y, bootState.z);
    grp.rotation.order = 'YXZ';
    grp.rotation.set(bootState.roll, bootState.h, bootState.pitch);
    if (mast) mast.visible = bootState.zeil;
    if (giekGrp) giekGrp.rotation.y = bootState.giek;
    if (roerMesh) roerMesh.rotation.y = -clamp(input.x * .55, -.6, .6);
  };
}

function zoekWater(x, z, y) {
  const g0 = ground(x, z, y + 1);
  if (isWater(g0)) return { x, z, h: g0.h };
  for (const r of [2.6, 4.4, 6.2]) {
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const wx = x + Math.cos(a) * r, wz = z + Math.sin(a) * r;
      const g = ground(wx, wz, y + 2);
      if (isWater(g)) return { x: wx, z: wz, h: g.h };
    }
  }
  return null;
}

export function bootThing(pl) {
  if (!pl || pl.mode !== 'walk') return null;
  const w = zoekWater(pl.x, pl.z, pl.y);
  if (!w) return null;
  return {
    t: 'ding',
    o: {
      go: () => enterBoot(pl, w.x, w.z, w.h),
    },
    txt: () => 'Stap in de sloep / zeilboot',
  };
}

export function enterBoot(pl, wx, wz, wy) {
  if (grp && !built) return;
  bootState.active = true;
  bootState.x = wx;
  bootState.z = wz;
  bootState.y = wy;
  bootState.waterY = wy;
  bootState.h = pl.h;
  bootState.v = 0;
  bootState.vx = 0;
  bootState.vz = 0;
  bootState.yr = 0;
  bootState.pitch = 0;
  bootState.roll = 0;
  bootState.zeil = false;
  pl.mode = 'boat';
  pl.show = false;
  pl.swim = false;
  Object.assign(pl, { x: wx, y: wy, z: wz, vx: 0, vz: 0, vy: 0, v: 0 });
  sfx.splash?.();
  ui.toast('Sloep gestart. Spatie wisselt tussen motor- en zeilstand');
}

export function toggleZeil() {
  if (!bootState.active) return false;
  bootState.zeil = !bootState.zeil;
  sfx.swoosh?.();
  ui.toast(bootState.zeil ? 'Zeil gehesen! W/S trimt het zeil, A/D stuurt' : 'Zeil omlaag — motorstand actief');
  return true;
}

export function leaveBoot(pl) {
  if (!bootState.active) return;
  bootState.active = false;
  if (grp) grp.visible = false;
  // Probeer de dichtstbijzijnde droge oever te vinden binnen 6,5 meter
  for (const r of [2.5, 4.2, 6.2]) {
    for (let i = 0; i < 12; i++) {
      const a = bootState.h + i * Math.PI / 6;
      const ox = bootState.x + Math.cos(a) * r;
      const oz = bootState.z + Math.sin(a) * r;
      const g = ground(ox, oz, bootState.waterY + 3);
      if (!isWater(g) && g.h < bootState.waterY + 2.2) {
        pl.x = ox; pl.z = oz; pl.y = g.h + .05;
        pl.swim = false;
        return;
      }
    }
  }
  // Anders spring je naast de boot het water in om te zwemmen
  pl.x = bootState.x + Math.sin(bootState.h) * 2.2;
  pl.z = bootState.z + Math.cos(bootState.h) * 2.2;
  pl.y = bootState.waterY - .9;
  pl.swim = true;
}

export function bootStep(dt, pl) {
  if (!bootState.active) return;
  const b = bootState;
  const wind = U.uWind.value || .4;
  b.windSpd = 2.8 + wind * 9.5;
  b.windDir = 2.35 + Math.sin(G.time * .03) * .25;

  const co = Math.cos(b.h), si = -Math.sin(b.h);
  let vf = b.vx * co + b.vz * si;
  let vs = -b.vx * si + b.vz * co;

  // Roer: effectiever naarmate de boot vaart maakt (plus boegschroef-hulp bij stilstand)
  const steer = -input.x;
  const flow = Math.abs(vf);
  const turnPower = (.38 + Math.min(1, flow / 4.5) * .92) * (vf < -.3 ? -.75 : 1);
  b.yr = lerp(b.yr, steer * turnPower, 1 - Math.exp(-dt * 3.8));
  b.h += b.yr * dt;

  let heelTarget = steer * clamp(flow / 10, 0, .14);

  if (b.zeil) {
    // Zeilstand: lift/weerstand model op basis van schijnbare wind
    b.trim = clamp(b.trim + input.y * dt * .55, .15, 1);
    const windX = Math.cos(b.windDir) * b.windSpd;
    const windZ = Math.sin(b.windDir) * b.windSpd;
    const appX = windX - b.vx;
    const appZ = windZ - b.vz;
    const appSpd = Math.hypot(appX, appZ);
    const appAngle = angDiff(b.h, Math.atan2(-appZ, appX));
    const absA = Math.abs(appAngle);

    // Giek beweegt naar de lijzijde
    const side = appAngle >= 0 ? -1 : 1;
    const giekDoel = side * clamp(Math.PI - absA, .18, 1.35) * (.55 + b.trim * .55);
    b.giek = lerp(b.giek, giekDoel, 1 - Math.exp(-dt * 3.2));

    // Dode hoek (tegen de wind in binnen ~35°) levert nauwelijks stuwkracht
    let drive = 0;
    if (absA > .58) {
      const efficiency = Math.sin(clamp((absA - .45) / 2.2, 0, Math.PI));
      const trimMatch = 1 - Math.min(.75, Math.abs(b.trim - clamp((Math.PI - absA) / 2.4, .2, 1)) * 1.1);
      drive = appSpd * .62 * (0.35 + efficiency * 1.25) * trimMatch;
      heelTarget += side * clamp(appSpd * efficiency * .022, -.28, .28);
    }
    vf += (drive - vf * .42 - vf * Math.abs(vf) * .045) * dt;
    vf = clamp(vf, -.8, 11.8);
  } else {
    // Motorstand: direct voor- en achteruit
    const thr = input.y * (input.run ? 1.35 : 1);
    const accel = thr > 0 ? thr * 4.4 : thr * 2.8;
    vf += (accel - vf * .52 - vf * Math.abs(vf) * .055) * dt;
    vf = clamp(vf, -3.6, 10.5);
    b.giek = lerp(b.giek, 0, 1 - Math.exp(-dt * 4));
  }

  // Kielweerstand zijwaarts
  vs *= Math.exp(-dt * 3.4);
  const c2 = Math.cos(b.h), s2 = -Math.sin(b.h);
  b.vx = c2 * vf - s2 * vs;
  b.vz = s2 * vf + c2 * vs;

  const nx = b.x + b.vx * dt;
  const nz = b.z + b.vz * dt;
  const gCheck = ground(nx + c2 * 2.1, nz + s2 * 2.1, b.waterY + 1.5);
  const gMid = ground(nx, nz, b.waterY + 1.5);

  if (isWater(gCheck) && isWater(gMid)) {
    b.x = nx;
    b.z = nz;
    b.waterY = lerp(b.waterY, gMid.h, 1 - Math.exp(-dt * 6));
  } else {
    // Zachtjes terugveren van de kade/oever
    b.vx *= -.32;
    b.vz *= -.32;
    vf *= -.25;
  }

  // Drijfvermogen via 4 hoeken van de romp op de golven
  const t = G.time;
  const hF = golf(b.x + c2 * 1.9, b.z + s2 * 1.9, t, wind);
  const hB = golf(b.x - c2 * 1.9, b.z - s2 * 1.9, t, wind);
  const hL = golf(b.x - s2 * .8, b.z + c2 * .8, t, wind);
  const hR = golf(b.x + s2 * .8, b.z - c2 * .8, t, wind);
  const targetY = b.waterY + (hF + hB + hL + hR) * .25 + .08;
  b.y = lerp(b.y, targetY, 1 - Math.exp(-dt * 8));
  b.pitch = lerp(b.pitch, clamp(Math.atan2(hF - hB, 3.8) + clamp(vf * .007, -.04, .09), -.22, .22), 1 - Math.exp(-dt * 6));
  b.roll = lerp(b.roll, clamp(Math.atan2(hL - hR, 1.6) + heelTarget, -.35, .35), 1 - Math.exp(-dt * 5));
  b.v = vf;
  G.boatZeil = b.zeil;

  if (Math.abs(vf) > 2.2 && t - b.lastSplash > .22) {
    b.lastSplash = t;
    splash(b.x + c2 * 2.4, b.waterY + .05, b.z + s2 * 2.4, 4);
  }

  Object.assign(pl, { x: b.x, y: b.y, z: b.z, h: b.h, v: b.v, vx: b.vx, vz: b.vz, steer });
}

export function bootCam(dt, cam, setFov, pl) {
  const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw);
  const dist = pl.fp ? .4 : 9.2 + Math.abs(pl.v) * .22;
  if (pl.fp) {
    const co = Math.cos(pl.h), si = -Math.sin(pl.h);
    cam.position.set(pl.x - co * .8, pl.y + 1.68, pl.z - si * .8);
    cam.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
    setFov(cam, 68, dt);
    return;
  }
  const ty = pl.y + 1.7;
  const px = pl.x + s * Math.cos(pl.pitch) * dist;
  const pz = pl.z + c * Math.cos(pl.pitch) * dist;
  const py = Math.max(pl.y + 1.6, ty - Math.sin(pl.pitch) * dist + 1.8);
  cam.position.lerp(new T.Vector3(px, py, pz), 1 - Math.exp(-dt * 7));
  cam.lookAt(pl.x, pl.y + 1.1, pl.z);
  setFov(cam, 62 + Math.min(10, Math.abs(pl.v) * .45), dt);
}

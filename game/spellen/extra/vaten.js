// Vaten die ontploffen als je ze raakt.
import { STAD } from '../../engine/kern/stad.js';
import * as T from 'three';
import { ground, G } from '../../engine/kern/core.js';
import { poles } from '../../engine/wereld/props.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff, sparks } from '../../engine/effect/fx.js';
import { fractureBurst } from '../../engine/effect/sloop.js';
import { scene } from '../stadextra.js';
import { postNieuws } from './nieuws.js';

export const vaten = [];
const derbyVaten = [];
let _vatGeo = null,
  _bandGeo = null,
  _vatMat = null,
  _bandMat = null;

/** vaten die ontploffen, in groepjes van drie */
export function bouwVaten(sc) {
  const vatGeo = (_vatGeo = new T.CylinderGeometry(0.32, 0.32, 0.94, 12).translate(0, 0.47, 0));
  const bandGeo = (_bandGeo = new T.CylinderGeometry(0.332, 0.332, 0.16, 12).translate(0, 0.52, 0));
  const vatMat = (_vatMat = new T.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.42, metalness: 0.35 }));
  const bandMat = (_bandMat = new T.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.1 }));
  const vatClusters = STAD.vaten || [];
  for (const [cx, cz] of vatClusters) {
    const base = nearest(cx, cz, CARS, 120) || { x: cx, z: cz };
    const bx = base.x + 5.5,
      bz = base.z + 3.5;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1,
        vx = bx + Math.cos(a) * 0.95,
        vz = bz + Math.sin(a) * 0.95;
      const vy = ground(vx, vz).h;
      const g = new T.Group();
      const body = new T.Mesh(vatGeo, vatMat);
      const band = new T.Mesh(bandGeo, bandMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body, band);
      g.position.set(vx, vy, vz);
      sc.add(g);
      const pole = { x: vx, z: vz, y: vy, r: 0.38, vat: null };
      const vRec = { x: vx, y: vy, z: vz, mesh: g, pole, intact: true, timer: 0, respawn: 0 };
      pole.vat = vRec;
      poles.add(pole);
      vaten.push(vRec);
    }
  }
}

export function spawnDerbyVaten() {
  clearDerbyVaten();
  if (!scene || !_vatGeo) return 0;
  const spots = STAD.derbyvaten || [];
  for (const [cx, cz] of spots) {
    const base = nearest(cx, cz, CARS, 80) || { x: cx, z: cz, h: 0 };
    const sx = -Math.sin(base.h || 0),
      sz = Math.cos(base.h || 0);
    const bx = base.x + sx * 2.8,
      bz = base.z + sz * 2.8;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1,
        vx = bx + Math.cos(a) * 0.92,
        vz = bz + Math.sin(a) * 0.92;
      const vy = ground(vx, vz, 2.5).h;
      const g = new T.Group();
      const body = new T.Mesh(_vatGeo, _vatMat);
      const band = new T.Mesh(_bandGeo, _bandMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body, band);
      g.position.set(vx, vy, vz);
      scene.add(g);
      const pole = { x: vx, z: vz, y: vy, r: 0.38, vat: null };
      const vRec = { x: vx, y: vy, z: vz, mesh: g, pole, intact: true, timer: 0, respawn: 0, derby: true };
      pole.vat = vRec;
      poles.add(pole);
      vaten.push(vRec);
      derbyVaten.push(vRec);
    }
  }
  return derbyVaten.length;
}

export function clearDerbyVaten() {
  for (const v of derbyVaten) {
    v.intact = false;
    v.timer = 0;
    v.pole.kapot = true;
    scene?.remove(v.mesh);
    const idx = vaten.indexOf(v);
    if (idx !== -1) vaten.splice(idx, 1);
  }
  derbyVaten.length = 0;
}

function ontplofVat(v) {
  if (!v.intact) return;
  v.intact = false;
  v.timer = 0;
  v.respawn = 45;
  v.mesh.visible = false;
  v.pole.kapot = true;
  sfx.boom?.();
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * 6.283,
      sp = 2 + Math.random() * 7;
    puff(
      2,
      v.x,
      v.y + 0.6,
      v.z,
      Math.cos(a) * sp,
      2 + Math.random() * 7,
      Math.sin(a) * sp,
      0.42 + Math.random() * 0.4,
      0.65 + Math.random() * 0.35,
      i % 2 ? [9, 3.6, 0.6] : [8, 1.4, 0.2],
      1
    );
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * 6.283,
      sp = 1 + Math.random() * 4;
    puff(
      0,
      v.x,
      v.y + 0.9,
      v.z,
      Math.cos(a) * sp,
      2.5 + Math.random() * 4,
      Math.sin(a) * sp,
      0.85,
      2.1,
      [0.16, 0.16, 0.18],
      0.68
    );
  }
  sparks(v.x, v.y + 0.6, v.z, 20);
  fractureBurst(v.x, v.y + 0.5, v.z, 0, 0, 'vat', 12);
  G.slowMo?.(0.42, 0.65);
  // Impuls aan de speler als je dichtbij bent
  const dp = Math.hypot(pl.x - v.x, pl.z - v.z);
  if (dp < 11) {
    const nx = (pl.x - v.x) / (dp || 1),
      nz = (pl.z - v.z) / (dp || 1),
      f = (1 - dp / 11) * (pl.mode === 'car' ? 14 : 9);
    pl.vx += nx * f;
    pl.vz += nz * f;
    if (pl.mode === 'walk') {
      pl.vy = Math.max(pl.vy, 5.5);
      pl.air = 0.25;
    }
  }
  if (dp < 60) {
    G.shake?.(dp < 15 ? 0.85 : 0.45);
    if (dp < 30) G.rumble?.(0.9, 0.7, 260);
    G.heatUp?.(1, 'Explosie!');
    postNieuws(`Knallen gemeld in ${STAD.naam}! Hulpdiensten rukken uit.`);
  }
  if (G.gameMode === 'sloop') G.onSloopBonus?.(2.5);
  // Kettingreactie: naburige vaten binnen 6.5 m ontploffen na 0.18 s
  for (const o of vaten) {
    if (o !== v && o.intact && o.timer <= 0 && Math.hypot(o.x - v.x, o.z - v.z) < 6.5) {
      o.timer = 0.18 + Math.random() * 0.12;
    }
  }
}
/** elk beeld: vaten: aftellen, raken en na een tijd weer neerzetten */
export function stapVaten(dt) {
  for (const v of vaten) {
    if (!v.intact) {
      v.respawn -= dt;
      if (v.respawn <= 0 && Math.hypot(pl.x - v.x, pl.z - v.z) > 45) {
        v.intact = true;
        v.pole.kapot = false;
        v.mesh.visible = true;
      }
      continue;
    }
    if (v.timer > 0) {
      v.timer -= dt;
      if (v.timer <= 0) {
        ontplofVat(v);
        continue;
      }
    }
    if (pl.mode === 'car' && Math.abs(pl.v) > 4 && Math.hypot(pl.x - v.x, pl.z - v.z) < 2.1) {
      ontplofVat(v);
    }
  }
}

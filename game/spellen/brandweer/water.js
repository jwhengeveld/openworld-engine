// Water van de brandweerwagen: de tank, de brandkraan (uit de stadsgegevens, anders een ondergrondse kraan naast de weg), bijvullen uit de sloot en de slangen op straat.
import * as T from 'three';
import { STAD } from '../../engine/kern/stad.js';
import { G, ground, cls } from '../../engine/kern/core.js';
import { CLS } from '../../engine/kern/staat.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { speel } from '../../engine/geluid/klank.js';

export const water = { tank: 100, bron: '', gebruikt: 0, kraan: null };
const N = 28,
  SLANG = 34;
let kraanM = null,
  aanvoer = null,
  hand = null;
const V = new T.Vector3(),
  W = new T.Vector3(),
  OP = new T.Vector3(0, 1, 0),
  Q = new T.Quaternion(),
  M = new T.Matrix4(),
  S = new T.Vector3();

function slang(scene, kleur) {
  const m = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 6),
    new T.MeshStandardMaterial({ color: kleur, roughness: 0.9 }),
    N
  );
  m.frustumCulled = false;
  m.visible = false;
  m.castShadow = false;
  scene.add(m);
  return m;
}
export function buildWater(scene) {
  const b = new GB().mat(0.45, 0.2).col([0.55, 0.03, 0.02]);
  b.at(0, 0.34, 0).cyl(0.075, 0.085, 0.68, 10);
  b.at(0, 0.72, 0).cyl(0.11, 0.11, 0.09, 10);
  b.col([0.55, 0.55, 0.55]).mat(0.35, 0.8);
  for (const z of [-0.13, 0.13]) b.at(0, 0.52, z, Math.PI / 2).cyl(0.055, 0.055, 0.1, 10);
  b.col([0.85, 0.66, 0.02]).mat(0.6);
  b.at(0, 0.03, 0).cyl(0.24, 0.24, 0.05, 14);
  kraanM = new T.Mesh(b.build(), propMat());
  kraanM.castShadow = true;
  kraanM.visible = false;
  scene.add(kraanM);
  aanvoer = slang(scene, 0xd8d4c4);
  hand = slang(scene, 0x9a2a1c);
}

/** een slang van a naar b die over de grond ligt, met een paar slagen erin */
function leg(m, ax, ay, az, bx, by, bz, dik) {
  const nu = [ax, ay, az, bx, by, bz].map(v => Math.round(v * 20)).join();
  if (m.visible && m.userData.ligt === nu) return;
  m.userData.ligt = nu; // ligt al zo: niet elk beeld de grond opnieuw aftasten
  const L = Math.hypot(bx - ax, bz - az) || 1,
    sx = -(bz - az) / L,
    sz = (bx - ax) / L,
    punt = (i, o) => {
      const u = i / N,
        golf = Math.sin(u * 11) * Math.sin(u * Math.PI) * Math.min(0.45, L * 0.03),
        x = ax + (bx - ax) * u + sx * golf,
        z = az + (bz - az) * u + sz * golf,
        los = Math.min(1, u * 6, (1 - u) * 6),
        eind = ay + (by - ay) * u;
      o.set(x, los < 1 ? eind * (1 - los) + (ground(x, z, eind + 1).h + dik) * los : ground(x, z, eind + 1).h + dik, z);
    };
  punt(0, V);
  for (let i = 0; i < N; i++) {
    punt(i + 1, W);
    const dx = W.x - V.x,
      dy = W.y - V.y,
      dz = W.z - V.z,
      l = Math.hypot(dx, dy, dz) || 0.01;
    Q.setFromUnitVectors(OP, S.set(dx / l, dy / l, dz / l));
    M.compose(V.set(V.x + dx / 2, V.y + dy / 2, V.z + dz / 2), Q, S.set(dik, l * 1.08, dik));
    m.setMatrixAt(i, M);
    V.copy(W);
  }
  m.instanceMatrix.needsUpdate = true;
  m.visible = true;
}

/** de achterkant van de wagen, waar de slangen zitten */
const achter = car => ({ x: car.x - Math.cos(car.h) * 3.4, y: car.y + 0.9, z: car.z + Math.sin(car.h) * 3.4 });

/** de brandkraan bij deze melding: eentje uit de stadsgegevens in de buurt, anders de plek die is aangewezen */
export function zetKraan(x, z, anders) {
  let b = null,
    bd = 45;
  for (const [kx, kz] of STAD.brandkranen || []) {
    const d = Math.hypot(kx - x, kz - z);
    if (d < bd && d > 4 && cls(kx, kz) !== CLS.water && cls(kx, kz) !== CLS.building) {
      bd = d;
      b = { x: kx, z: kz };
    }
  }
  const p = b || anders;
  if (!p) return (water.kraan = null);
  const y = ground(p.x, p.z, pl.y + 4).h;
  water.kraan = { x: p.x, z: p.z, y };
  kraanM.position.set(p.x, y, p.z);
  kraanM.visible = true;
  return water.kraan;
}
export function ruimWater() {
  water.kraan = null;
  water.bron = '';
  for (const m of [kraanM, aanvoer, hand]) if (m) m.visible = false;
}

/** open water vlak naast de wagen (de sloot, een gracht): daar kan de zuigslang in */
function sloot(car) {
  for (const r of [3.5, 6, 8.5])
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283,
        x = car.x + Math.cos(a) * r,
        z = car.z + Math.sin(a) * r;
      if (cls(x, z) === CLS.water && !ground(x, z, car.y + 1).deck) return { x, z, y: ground(x, z, car.y + 1).h };
    }
  return null;
}

let slootT = 0,
  bij = null,
  aanT = null;
/** elk beeld: aansluiten, bijvullen en de slangen neerleggen */
export function stapWater(dt, car, spuit, opDak) {
  const stil = !!car && Math.abs(car.v || 0) < 1 && (pl.car !== car || Math.hypot(pl.vx || 0, pl.vz || 0) < 1),
    k = water.kraan;
  let bron = '',
    eind = null;
  if (
    car &&
    k &&
    Math.hypot(car.x - k.x, car.z - k.z) < (water.bron === 'brandkraan' ? SLANG : 17) &&
    (stil || water.bron === 'brandkraan')
  ) {
    bron = 'brandkraan';
    eind = { x: k.x, y: k.y + 0.52, z: k.z };
  } else if (stil && (water.tank < 95 || water.bron === 'sloot')) {
    if ((slootT -= dt) <= 0) {
      slootT = 0.5;
      bij = sloot(car);
    }
    if (bij) {
      bron = 'sloot';
      eind = { x: bij.x, y: bij.y, z: bij.z };
    }
  }
  if (bron !== water.bron) {
    if (bron) {
      speel('klik', 0.7);
      if (aanT !== bron)
        ui.toast(
          bron === 'brandkraan'
            ? 'Slang op de brandkraan, de tank loopt vol'
            : 'Zuigslang in de sloot, de tank loopt vol',
          'brandwater'
        );
      aanT = bron;
    }
    water.bron = bron;
  }
  if (bron) water.tank = Math.min(100, water.tank + dt * (bron === 'brandkraan' ? 22 : 12));
  if (eind) {
    const a = achter(car);
    leg(aanvoer, a.x, a.y, a.z, eind.x, eind.y, eind.z, 0.09);
  } else if (aanvoer) aanvoer.visible = false;
  // wie met de straalpijp op straat staat, trekt een slang achter zich aan
  if (spuit && !opDak && car) {
    const a = achter(car);
    leg(hand, a.x, a.y, a.z, pl.x, pl.y + 1, pl.z, 0.06);
  } else if (hand) hand.visible = false;
}

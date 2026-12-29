// De speler: waar hij is en wat hij doet (pl), en de stap per beeld die lopen, rijden, fietsen en de camera aanstuurt.
import { regels } from '../kern/spelregels.js';
import { G, ground, tegelOp, haag, clamp, lerp, smooth } from '../kern/core.js';
import { spotLamp } from '../beeld/licht.js';
import { stroomKlaar } from '../wereld/world.js';
import { tramStep } from '../ov/tram.js';
import { input } from '../kern/input.js';
import { inside } from '../wereld/shops.js';
import { STAD } from '../kern/stad.js';
import { bootStep, bootCam } from './boot.js';
import { camOpnieuw, kijkRust, camera, setFov } from './camera.js';
import { out, leave } from './doen.js';
import { walkStep } from './lopen.js';
import { carStep, bikeStep, doorHaag } from './autorijden.js';
import { begrensKijk } from './kijkstand.js';
export { HANDLING_PRESETS, handling, setHandling, applyHandlingPreset } from './rijgedrag.js';
export { raakVast } from './vast.js';
export { nearThing, act, naarBinnen, out, enterCar, leave, toggleDrone } from './doen.js';

/** waar je te voet begint, uit stad.json */
export const START = STAD.start || STAD.startWeg || [0, 0];
export const pl = {
  mode: 'walk',
  x: START[0],
  z: START[1],
  y: 0,
  h: 3.1,
  yaw: 1.53,
  pitch: -0.06,
  vx: 0,
  vz: 0,
  vy: 0,
  ph: 0,
  vis: 0,
  pose: 0,
  show: true,
  fp: false,
  swim: false,
  air: 0,
  fig: 'ma06',
  eigen: true,
  c1: [0.42, 0.09, 0.03],
  c2: [0.03, 0.045, 0.09],
  c3: [0.08, 0.045, 0.022],
  s: 1,
  car: null,
  bc: [0.05, 0.06, 0.08],
  dist: 0,
  lean: 0,
  steer: 0,
  v: 0,
  dash: 0,
  nitro: 1,
  nitroOn: false,
  nitroTik: 0,
  gear: 1,
  rpm: 0.2,
  suspY: 0,
  suspV: 0,
  slipStream: 0,
  lekBand: 0,
};
let spot;
/** maakt de lamp van de speler en zet die in de scène */
export function buildPlayer(scene) {
  spot = spotLamp(0xfff0d8, 60, 0.62, 0.7, 1.5);
  scene.add(spot, spot.target);
}
/** zet de speler op x, z met richting h en laadt zo nodig de omgeving */
export function place(x, z, h) {
  if (inside.on) out();
  pl.lift = 0;
  if (pl.mode !== 'walk') leave(true);
  Object.assign(pl, { x, z, vx: 0, vz: 0, vy: 0, v: 0 });
  if (h !== undefined) {
    pl.h = h;
    pl.yaw = h - Math.PI / 2;
  }
  pl.y = ground(x, z).h;
  camOpnieuw();
  pl.fly = null;
  pl.y0 = undefined;
  if (tegelOp(x, z) || G.debug) return;
  pl.reis = true;
  const f = document.getElementById('fade');
  f.classList.add('on');
  G.eye.set(x, pl.y + 2, z);
  stroomKlaar(x, z).then(() => {
    pl.y = ground(x, z).h;
    camOpnieuw();
    pl.reis = false;
    setTimeout(() => f.classList.remove('on'), 250);
  });
}

/** verwerkt per beeld kijken, bewegen, camera en lamp van de speler */
export function updatePlayer(dt, cam) {
  if (pl.reis) {
    pl.vx = pl.vz = pl.v = 0;
    camera(dt, cam);
    return;
  }
  if (pl.boost > 0) pl.boost -= dt;
  const drag = G.viewDrag(input.look());
  if (G.cabGrijp?.()) drag.x = drag.y = 0;
  {
    const z = G.mikM?.() || 0;
    if (z > 0.05) {
      const f = lerp(1, clamp(cam.fov / 62, 0.16, 1), z);
      drag.x *= f;
      drag.y *= f;
    }
  }
  kijkRust(drag.x || drag.y ? 0 : dt);
  pl.yaw -= drag.x;
  pl.pitch = begrensKijk(pl.pitch - drag.y);
  if (regels.besturing && pl.mode === 'car') {
    pl.fp = false;
    pl.show = false;
    regels.besturing.stap(dt);
    regels.besturing.camera(dt, cam, setFov);
    camOpnieuw();
    spot.intensity = 0;
    return;
  }
  if (pl.mode === 'plane') {
    regels.toestel?.stap(dt);
    regels.toestel?.camera(dt, cam, setFov);
    spot.intensity = 0;
    return;
  }
  if (pl.mode === 'boat') {
    pl.show = false;
    bootStep(dt, pl);
    bootCam(dt, cam, setFov, pl);
    camOpnieuw();
    spot.intensity = 0;
    return;
  }
  if (pl.mode === 'walk') walkStep(dt);
  else if (pl.mode === 'car') carStep(dt);
  else {
    pl.nitroOn = false;
    if (pl.mode === 'bike') bikeStep(dt);
    else if (pl.mode === 'tram') tramStep(dt);
  }
  if (haag.t === G.time && (pl.mode === 'car' || pl.mode === 'bike')) doorHaag(dt);
  if (pl.mode === 'drone') {
    G.droneStap(dt, cam);
    return;
  }
  camera(dt, cam);
  const night = smooth(0.25, 0.7, G.night);
  if (pl.mode === 'car' || pl.mode === 'bike') {
    const co = Math.cos(pl.h),
      si = -Math.sin(pl.h),
      f = pl.mode === 'car' ? 2 : 0.6;
    spot.position.set(pl.x + co * f, pl.y + 0.75, pl.z + si * f);
    spot.target.position.set(pl.x + co * 16, pl.y - 0.4, pl.z + si * 16);
    spot.intensity = night * (pl.mode === 'car' ? 150 : 26);
  } else spot.intensity = 0;
}

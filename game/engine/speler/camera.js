// De camera achter of in de ogen van de speler, en het schudden bij een klap.
import * as T from 'three';
import { eerste } from '../kern/haken.js';
import { plafond, lerp, G, clamp, ground, rayWalls, smooth, angDiff } from '../kern/core.js';
import { regels } from '../kern/spelregels.js';
import { TYPES } from '../bouw/geo.js';
import { tramCam, tramNaloop } from '../ov/tram.js';
import { input } from '../kern/input.js';
import { inside, toL } from '../wereld/shops.js';
import { pl } from './player.js';
import { beeldhoek, standVan, rustigTempo, HURK } from './kijkstand.js';

/** waar de camera achter de speler staat */
export const cp = new T.Vector3();
/** tot waar kan de camera onder het plafond blijven (fractie van de arm) */
function onderPlafond(ty, px, py, pz, f) {
  const vrij = t => {
    const c = plafond(lerp(pl.x, px, t), lerp(pl.z, pz, t), pl.y + 0.3);
    return c === null || lerp(ty, py, t) < c - 0.32;
  };
  for (let i = 1; i < 11; i++)
    if (!vrij((f * i) / 10)) {
      let a = (f * (i - 1)) / 10,
        b = (f * i) / 10;
      for (let q = 0; q < 5; q++) {
        const m = (a + b) / 2;
        if (vrij(m)) a = m;
        else b = m;
      }
      return a;
    }
  return f;
}
/** achter de auto: afstand en hoogte van de camera, hoe ver hij omlaag kijkt en de kijkhoek; `…v` = erbij per m/s. Het tweede is voor een race (spelregel snelbeeld) */
const ACHTER = [
  { ver: 5.6, verv: 0.055, hoog: 1.6, neer: -0.155, hoek: 62, hoekv: 0.22, hoekmax: 9 },
  { ver: 4.55, verv: 0.018, hoog: 1.55, neer: -0.15, hoek: 64, hoekv: 0.3, hoekmax: 14 },
];
/** hoeveel de camera boven de ogen van het poppetje moet om over de bovenrand van het stuur heen te kijken */
const overStuur = (oog, st) => (st ? clamp(st[1] + st[3] * Math.cos(st[4]) + 0.09 - oog[1], 0, 0.12) : 0);
let oogH = 1.64,
  tempo = 0,
  onder = 0,
  camD = 4.2,
  shake = 0,
  camInit = false,
  idle = 0,
  camLead = 0;
/** laat het beeld schudden, van 0 tot 1; een zachtere klap maakt een hardere niet zwakker */
export function schud(v) {
  shake = Math.max(shake, v);
}
/** de camera begint opnieuw achter de speler, zonder erheen te glijden */
export function camOpnieuw() {
  camInit = false;
}
/** hoe lang de speler niet zelf rondkijkt: 0 = hij kijkt nu, anders komt dt erbij. Na een tel draait de camera vanzelf achter de auto */
export function kijkRust(dt) {
  idle = dt ? idle + dt : 0;
}
/** het beeld laten schudden vanuit een stad of spel (naar een idee van SimonSaysGiveMeSmile) */
G.shake = v => schud(clamp(v, 0, 1));
/** zet per beeld de camera achter of in de ogen van de speler */
export function camera(dt, cam) {
  if (G.w3 < 0.5 && pl.mode === 'walk') {
    pl.yaw += angDiff(pl.yaw, pl.h - Math.PI / 2) * (1 - Math.exp(-dt * 3));
    pl.pitch = lerp(pl.pitch, -0.12, 1 - Math.exp(-dt * 3));
  }
  const veh = pl.mode === 'car' || pl.mode === 'bike';
  const co = Math.cos(pl.h),
    si = -Math.sin(pl.h),
    A = ACHTER[+(regels.snelbeeld && pl.mode === 'car')];
  if (veh && (idle > 1.1 || !camInit) && !input.mouseHeld) {
    /* in een slip kijkt de camera voor 65% mee naar de snelheidsvector (palermo-drive) */ const glij =
        pl.mode === 'car' && pl.v > 6 ? clamp(Math.atan2(pl.vz * co - pl.vx * si, pl.v), -0.65, 0.65) * 0.65 : 0,
      want = pl.h - glij - Math.PI / 2 + (pl.v < -1.5 ? Math.PI : 0);
    pl.yaw += angDiff(pl.yaw, want) * (camInit ? 1 - Math.exp(-dt * (1.2 + Math.min(3, Math.abs(pl.v) * 0.25))) : 1);
    pl.pitch = lerp(pl.pitch, pl.fp ? -0.06 : A.neer, 1 - Math.exp(-dt * 1.5));
  }
  if (pl.mode === 'tram') {
    tramCam(dt, cam, setFov);
    camInit = true;
    return;
  }
  tramNaloop(dt);
  pl.tr0 = 0;
  const s = Math.sin(pl.yaw),
    c = Math.cos(pl.yaw),
    cps = Math.cos(pl.pitch),
    snp = Math.sin(pl.pitch);
  shake = G.set?.rust ? 0 : Math.max(0, shake - dt * 1.8);
  const rust = G.set?.rust ? 0 : 1,
    sh = shake * shake * 0.5,
    T_ = G.time,
    wv = pl.mode === 'car' ? Math.abs(pl.v) : 0,
    weg_ =
      rust *
      (smooth(24, 50, wv) * (pl.off ? 2 : 1) * 0.009 +
        (pl.lekBand > 0 ? Math.abs(Math.sin(T_ * 14)) * 0.012 * Math.min(1, wv / 12) : 0)),
    jx = (Math.sin(T_ * 61) + Math.sin(T_ * 97 + 1)) * 0.25 * sh,
    jy = (Math.sin(T_ * 71 + 2) + Math.sin(T_ * 113)) * (0.25 * sh + weg_ * 0.5) + Math.sin(T_ * 23) * weg_ * 0.35,
    jr =
      Math.sin(T_ * 53 + 0.7) * shake * 0.02 -
      (rust && pl.mode === 'car' && !pl.fp
        ? clamp((pl.yr || 0) * pl.v, -9, 9) * 0.0022
        : 0); /* schudden met golven in plaats van losse sprongen, en een beetje meehellen in de bocht */
  if (pl.camWeg) {
    pl.camWeg = 0;
    camInit = false;
  }
  if (G.busCam?.(dt, cam, setFov)) {
    camInit = true;
    return;
  }
  tempo = veh && camInit ? rustigTempo(tempo, Math.abs(pl.v), dt) : Math.abs(pl.v);
  if (pl.fp || eerste('binnenin', pl) || pl.lift === 'g' || G.mikKijker?.() || G.kijkerAan?.()) {
    const voet = pl.mode === 'walk',
      stand = standVan(true, G.set?.ogen, G.set?.achter);
    /* je eigen lijf zien: de speler wordt een stukje achter de camera getekend (leven/tekenen.js) */
    pl.lijf = voet && stand === 'lijf' && !pl.swim && !inside.on && !G.combatAan?.() && !G.kijkerAan?.() && pl.fp;
    pl.show = pl.lijf;
    oogH = lerp(oogH, pl.duik ? HURK.oog : 1.64, 1 - Math.exp(-dt * 14));
    const deint = rust && G.set?.deining !== false;
    let hx = pl.x,
      hz = pl.z,
      hy = pl.y + oogH + (deint ? Math.sin(pl.ph * 2) * 0.018 * Math.min(1, pl.vis) : 0);
    if (pl.mode === 'car') {
      const o = TYPES[pl.car.type].oog;
      hx = pl.x + co * o[0] - si * o[2];
      hz = pl.z + si * o[0] + co * o[2];
      hy = pl.y + o[1] + overStuur(o, TYPES[pl.car.type].stuur);
    } else if (pl.mode === 'bike') {
      hx = pl.x - co * 0.05;
      hz = pl.z - si * 0.05;
      hy = pl.y + 1.62;
      pl.show2 = false;
    }
    if (pl.swim) hy = Math.max(pl.y + 1.48, (pl.wSurf ?? pl.y + 1.1) + 0.34);
    cam.position.set(hx + jx, hy + jy, hz);
    cam.rotation.set(
      pl.pitch,
      pl.yaw,
      (pl.mode === 'bike' ? -pl.lean * 0.5 : pl.car && TYPES[pl.car.type].k === 'motor' ? -pl.car.roll * 0.5 : 0) + jr,
      'YXZ'
    );
    {
      if (G.kijkerAan?.()) {
        setFov(cam, 62 / (G.kijkerZoom?.() || 6), dt * 6);
      } else {
        const z = voet ? G.mikM?.() || 0 : 0,
          basis = beeldhoek(G.set?.fov, voet ? stand : 'ogen');
        setFov(
          cam,
          z > 0.02 ? lerp(basis - 2, G.mikZoom(), z) : basis + (voet ? 0 : Math.min(4, tempo * 0.1)),
          z > 0.02 ? dt * 5 : voet ? dt * 3 : dt * 0.6
        ); /* achter het stuur volgt de kijkhoek de rustige snelheid: anders zoomt het beeld bij elk gas geven en remmen */
      }
    }
    camInit = true;
    return;
  }
  pl.lijf = false;
  pl.show = pl.mode === 'walk';
  pl.show2 = true;
  const dicht = pl.mode === 'walk' && G.set?.achter === 'schouder';
  const mz = pl.mode === 'walk' ? G.mikM?.() || 0 : 0;
  const pb = !inside.on && plafond(pl.x, pl.z, pl.y + 0.3) !== null;
  onder = lerp(onder, pb ? 1 : 0, 1 - Math.exp(-dt * 2.5));
  const v = veh ? tempo : Math.abs(pl.v),
    D =
      pl.mode === 'car'
        ? A.ver +
          v * A.verv +
          (TYPES[pl.car.type].k === 'van'
            ? 1.3
            : TYPES[pl.car.type].k === 'motor'
              ? -1.2
              : TYPES[pl.car.type].big
                ? 6.5
                : 0)
        : pl.mode === 'bike'
          ? 4.1
          : lerp(dicht ? 1.9 : lerp(3.3, 2.75, onder), dicht ? 1.5 : 1.85, mz),
    hy = pl.mode === 'car' ? (TYPES[pl.car.type].big ? 3 : A.hoog) : pl.mode === 'bike' ? 1.55 : 1.55,
    side = pl.mode === 'walk' ? lerp(dicht ? 0.55 : 0.42, 0.66, mz) : 0;
  camLead = lerp(
    camLead,
    pl.mode === 'car' && !pl.fp ? clamp(-(pl.yr || 0) * 0.28, -0.28, 0.28) : 0,
    1 - Math.exp(-dt * 4.5)
  );
  const tx = pl.x + c * (side + camLead * 1.4),
    tz = pl.z - s * (side + camLead * 1.4),
    ty = pl.y + hy;
  const px = tx + s * cps * D,
    pz = tz + c * cps * D,
    py = ty - snp * D;
  let f = 1;
  if (inside.on) {
    const van = toL(pl.x, pl.z);
    for (let t = 1; t > 0.1; t -= 0.05) {
      const [a, b] = toL(lerp(pl.x, px, t), lerp(pl.z, pz, t)),
        yy = lerp(ty, py, t) - pl.y;
      f = t;
      if (inside.zicht) {
        if (yy > 0.3 && inside.zicht(a, b, yy, van)) break;
        f = 0; // geen plek achter de speler: kijk dan door zijn ogen
        continue;
      }
      if (Math.abs(a) < inside.W / 2 - 0.25 && b > 0.25 && b < inside.D - 0.25 && yy < 2.95 && yy > 0.3) break;
    }
  } else {
    f = rayWalls(pl.x, ty, pl.z, px, py, pz);
    if (pb) f = onderPlafond(ty, px, py, pz, f);
  }
  f = Math.max(inside.zicht ? 0 : 0.12, f * 0.92 - 0.02 + (f >= 1 ? 0.1 : 0));
  f = Math.min(1, f);
  camD = f < camD ? f : lerp(camD, f, 1 - Math.exp(-dt * 4));
  if (!camInit) camD = f;
  if (pl.mode === 'walk' && camD * D < 0.9) pl.show = false;
  /* rug tegen de muur: liever geen achterhoofd vol in beeld */ const y0 = lerp(ty, py, camD),
    x0 = lerp(pl.x, px, camD),
    z0 = lerp(pl.z, pz, camD),
    g = inside.on ? pl.y + 0.28 : ground(x0, z0, pb ? pl.y + 1 : Math.max(pl.y + 1, y0 + 0.3)).h + 0.28;
  cp.set(x0 + jx, Math.max(y0, g) + jy, z0);
  cam.position.copy(cp);
  cam.rotation.set(pl.pitch, pl.yaw + camLead * 0.16, jr, 'YXZ');
  if (y0 < g) cam.rotation.x = Math.max(pl.pitch - Math.atan2(g - y0, Math.max(0.6, camD * D)) * (1 - mz), -1.35);
  /* tegen een helling op: over het hoofd heen omlaag kijken, zodat je jezelf blijft zien; bij nitro in racemodus een strakke FOV-boost */ setFov(
    cam,
    lerp(
      A.hoek +
        Math.min(A.hoekmax, v * A.hoekv) +
        (pl.mode === 'car' ? smooth(12, 42, v) * 4 + (regels.snelbeeld && pl.nitroOn ? 7 : 0) : 0),
      48,
      mz
    ),
    mz > 0.02 ? dt * 4 : pl.nitroOn && regels.snelbeeld ? dt * 2.4 : dt * 0.7
  );
  camInit = true;
}
/** laat de beeldhoek van de camera geleidelijk naar f graden gaan */
export const setFov = (cam, f, dt) => {
  const n = lerp(cam.fov, f, 1 - Math.exp(-dt * 3));
  if (Math.abs(n - cam.fov) > 0.02) {
    cam.fov = n;
    cam.updateProjectionMatrix();
    G.fovDirty = true;
  }
};

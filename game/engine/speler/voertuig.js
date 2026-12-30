// Een eigen voertuig voor een spel: een tank, een grasmaaier, een hovercraft. Het spel rekent zelf uit waar het rijdt en waar de camera hangt;
// dit bestand regelt wat er verder bij hoort: instappen, het motorgeluid, de kaart, de stad eromheen en weer uitstappen.
import { G, ground, clamp } from '../kern/core.js';
import { regels } from '../kern/spelregels.js';
import { zetLive } from '../kern/live.js';
import { cars, makeCar, bump, ruimVerkeer } from '../leven/actors.js';
import { poles } from '../wereld/props.js';
import { treeHash, velBomen } from '../wereld/nature.js';
import { slaOm } from '../effect/sloop.js';
import { pl, enterCar } from './player.js';
import { deuk } from './botsen.js';

/**
 * Zet de speler in een eigen voertuig op (x, z) met richting h.
 * `stap(dt)` en `camera(dt, cam, zetFov)` lopen elk beeld; `zetFov(graden, tempo = 1)` zoomt soepel naar die beeldhoek; `motor` is 'kart', 'diesel' of 'zwaar'; `dicht` is een Set van toetsen die niets doen.
 * `aanraak` noemt de knoppen op een aanraakscherm: { vuur, richt, rem, extra }, met de tekst die erop staat; `extra` is de claxontoets (toetsH in het spel).
 * Geeft { zet, weg }: zet({ x, y, z, h, v, gas }) vertelt elk beeld waar het voertuig is, weg() laat de speler weer lopen.
 */
export function eigenVoertuig({ x, z, h = 0, stap, camera, motor = 'diesel', dicht = new Set(), aanraak = {} }) {
  const plek = makeCar({ type: 'mini21', x, z, y: ground(x, z).h, h, state: 'park', gestolen: true });
  plek.hide = true;
  cars.add(plek);
  regels.besturing = {
    stap,
    camera: (dt, cam, fov) => camera(dt, cam, (graden, tempo = 1) => fov(cam, graden, dt * tempo)),
    motor,
    dicht,
    aanraak,
  };
  if (pl.car !== plek) enterCar(plek);
  Object.assign(pl, { fp: false, x, z, y: plek.y, v: 0, vx: 0, vz: 0, h, yaw: h - Math.PI / 2 });
  const mijn = regels.besturing;
  return {
    zet(q) {
      Object.assign(plek, { x: q.x, z: q.z, y: q.y, h: q.h });
      cars.move(plek);
      Object.assign(pl, { x: q.x, z: q.z, y: q.y, h: q.h, v: q.v, thr: q.gas ?? 0 });
    },
    weg() {
      if (regels.besturing === mijn) regels.besturing = null;
      if (pl.car === plek) {
        plek.driven = false;
        pl.car = null;
        Object.assign(pl, { mode: 'walk', show: true, pose: 0, v: 0, vx: 0, vz: 0, nitroOn: false, camWeg: 1 });
      }
      cars.del(plek);
    },
  };
}

/** Geen mensen en rijdende auto's op straat zolang dit spel loopt; bij het volgende spel is de stad vanzelf weer gewoon */
export function legeStad() {
  zetLive(false);
  G.crowd = 0;
  G.geenBurgers = true;
  ruimVerkeer();
}

/**
 * Alles wat een zwaar voertuig omver duwt: palen, borden en bomen vallen om, geparkeerde auto's schuiven opzij met een deuk.
 * `lang` en `breed` zijn de halve maten, `v` de snelheid in m/s. Geeft terug wat er geraakt is: { paal, boom, auto }.
 */
export function omver({ x, y, z, h, lang, breed, v }, doorSpeler = true) {
  const uit = { paal: 0, boom: 0, auto: 0 },
    vaart = Math.abs(v),
    cx = Math.cos(h),
    cz = -Math.sin(h),
    ver = lang + 2,
    raakt = (o, marge) => {
      const ax = o.x - x,
        az = o.z - z;
      return Math.abs(ax * cx + az * cz) < lang + marge && Math.abs(az * cx - ax * cz) < breed + marge;
    };
  if (vaart > 0.6) {
    poles.near(x, z, ver, o => {
      if (o.kapot || !o.breek || !raakt(o, 0.2)) return;
      slaOm(o, cx * v * 1.2, cz * v * 1.2, x, z, doorSpeler);
      uit.paal++;
    });
    let boom = null;
    treeHash.near(x, z, ver, o => {
      if (raakt(o, 0.2)) boom = o;
    });
    if (boom) {
      velBomen(boom.x, boom.z, 0.4);
      uit.boom++;
    }
  }
  cars.near(x, z, ver + 2, c => {
    if (c.hide || c.driven || Math.abs(c.y - y) > 2 || !raakt(c, 0.9)) return;
    const ax = c.x - x,
      az = c.z - z,
      l = Math.hypot(ax, az) || 1,
      k = clamp(vaart * 0.8, 1.4, 12);
    bump(c, (ax / l) * k + cx * v * 0.35, (az / l) * k + cz * v * 0.35, (Math.random() - 0.5) * 1.2);
    if (vaart < 1.5 || c.omverT > G.time) return;
    c.omverT = G.time + 0.5;
    deuk(c, x + cx * lang * 0.8, z + cz * lang * 0.8, 5 + vaart);
    uit.auto++;
  });
  return uit;
}

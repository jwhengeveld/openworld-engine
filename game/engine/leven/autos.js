// Een auto maken (soort, kleur, bestuurder), en wat er met hem gebeurt als hij geraakt wordt en los uitglijdt.
import * as T from 'three';
import { LAND } from '../kern/land.js';
import { ZIJ } from '../kern/stad.js';
import { glij } from '../speler/botsen.js';
import { clamp } from '../kern/core.js';
import { autoKleur, TYPES } from '../bouw/geo.js';
import { kies } from './wagens.js';
import { nearSegs, CARS } from '../wereld/net.js';
import { moving, cars } from './actors.js';
import { outfit } from './kleding.js';
import { carOff } from './aanvoer.js';

const KLEUR = {
  t2: [
    [0.62, 0.22, 0.03],
    [0.1, 0.3, 0.16],
    [0.05, 0.25, 0.38],
    [0.55, 0.1, 0.04],
  ],
  ambu: [new T.Color(LAND.ambulance.lak).toArray()],
  t221: [
    [0.03, 0.22, 0.34],
    [0.38, 0.03, 0.03],
    [0.1, 0.28, 0.2],
  ],
  isetta: [
    [0.22, 0.42, 0.55],
    [0.5, 0.06, 0.05],
    [0.62, 0.58, 0.45],
  ],
  mustang: [
    [0.32, 0.01, 0.012],
    [0.02, 0.05, 0.18],
    [0.02, 0.02, 0.022],
  ],
  motor: [
    [0.02, 0.022, 0.025],
    [0.012, 0.12, 0.1],
    [0.34, 0.02, 0.015],
    [0.03, 0.09, 0.26],
    [0.62, 0.6, 0.55],
    [0.5, 0.16, 0.02],
  ],
  prius: [
    [0.4, 0.41, 0.43],
    [0.7, 0.7, 0.69],
    [0.03, 0.03, 0.035],
  ],
  tesla: [
    [0.72, 0.72, 0.71],
    [0.03, 0.03, 0.035],
    [0.2, 0.21, 0.23],
    [0.02, 0.06, 0.2],
    [0.35, 0.02, 0.03],
  ],
  sprinter: [
    [0.74, 0.74, 0.73],
    [0.74, 0.74, 0.73],
    [0.3, 0.31, 0.33],
    [0.03, 0.08, 0.22],
    [0.06, 0.06, 0.065],
  ],
};
/** kiest met getal r een lakkleur die past bij autosoort t */
export const verf = (t, r) => {
  const k = KLEUR[t];
  return k ? k[(r * k.length) | 0] : autoKleur(r);
};
/** een agent in uniform */
export const maakAgent = () => ({
  ...outfit(),
  rol: 'boa',
  politie: true,
  t1: [0.008, 0.022, 0.068, 0.96],
  t2: [0.007, 0.016, 0.045, 0.96],
});
/** maakt het uiterlijk van de bestuurder, passend bij politie, bus, brandweer of ambulance */
export const maakBestuurder = c => {
  const isPol = c.state === 'cop' || c.bel === 9 || c.kit === 'balk';
  if (isPol) return maakAgent();
  const rol =
    c.type === 'bus' ? 'chauffeur' : c.type === 'brand' ? 'brandweer' : c.type === 'ambu' ? 'arts' : undefined;
  return { ...outfit(), ...(rol ? { rol } : {}) };
};
/** maakt een auto met soort, kleur, plek en bestuurder volgens de opties o */
export function makeCar(o) {
  const i = o.id ?? Math.random(),
    type = o.type || kies(Math.random()),
    c = Object.assign(
      {
        x: 0,
        y: 0,
        z: 0,
        h: 0,
        pitch: 0,
        roll: 0,
        type,
        col: verf(type, Math.random()),
        id: i,
        v: 0,
        vx: 0,
        vz: 0,
        dist: 0,
        steer: 0,
        state: 'park',
        brake: false,
        lt: 0,
        bel:
          type === 'sprinter' && i % 0.5 < 0.3
            ? ((i * 97) % 8) | 0
            : type === 'hgv'
              ? ((i * 97) % 8) | 0
              : type === 'brand'
                ? 0
                : type === 'ambu'
                  ? 8
                  : -1,
      },
      o
    );
  if (c.state === 'ai' || c.state === 'cop' || c.state === 'racer') {
    c.drv ||= maakBestuurder(c);
    if (c.state === 'cop' && !c.pax) c.pax = maakAgent();
    else if (
      c.state === 'ai' &&
      !c.pax &&
      !TYPES[c.type]?.big &&
      c.type !== 'isetta' &&
      c.type !== 'motor' &&
      c.id % 0.45 < 0.1
    )
      c.pax = outfit();
  }
  return c;
}
/** een geparkeerde auto die midden in een rijstrook staat, schuift hooguit 1,2 m naar de kant; past dat niet, dan staat hij er niet (anders rijdt het verkeer dwars door hem heen). Geeft false als hij weg moet */
export function uitDeBaan(o) {
  const C = Math.cos(o.h),
    S = -Math.sin(o.h),
    t = TYPES[o.type];
  let mx = 0,
    mz = 0,
    weg = 0;
  nearSegs(o.x, o.z, 8, (e, k) => {
    if (!CARS(e.k)) return;
    const A = e.p[k],
      B = e.p[k + 1],
      L = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1,
      ux = (B[0] - A[0]) / L,
      uz = (B[2] - A[2]) / L,
      rx = o.x - A[0],
      rz = o.z - A[2],
      langs = rx * ux + rz * uz;
    if (langs < -1 || langs > L + 1 || Math.abs(A[1] + (B[1] - A[1]) * clamp(langs / L, 0, 1) - o.y) > 1.5) return;
    const d = -rx * uz + rz * ux,
      breed = (Math.abs(S * ux - C * uz) * t.L) / 2 + Math.abs(C * ux + S * uz) * 0.95,
      off = Math.min(carOff(e), A[3]);
    for (const kant of e.o ? [ZIJ] : [1, -1])
      if (Math.abs(d - off * kant) < breed + 0.35) {
        const uit = d >= 0 ? 1 : -1,
          v = off + breed + 0.4 - Math.abs(d);
        if (v > weg) {
          weg = v;
          mx = -uz * uit * v;
          mz = ux * uit * v;
        }
      }
  });
  if (weg > 1.2) return false;
  o.x += mx;
  o.z += mz;
  return true;
}
export const loose = []; // bussen en vrachtwagens blijven op de doorgaande wegen
/** een aangereden of losse auto glijdt uit */
export function bump(c, vx, vz, spin) {
  if (c.state === 'cop' || c.state === 'racer') {
    c.bvx = (c.bvx || 0) + vx;
    c.bvz = (c.bvz || 0) + vz;
    c.bspin = (c.bspin || 0) + spin;
    c.stun = Math.max(c.stun || 0, Math.hypot(vx, vz) > 10 ? 1.0 : 0.32);
    return;
  }
  if (c.state === 'ai') {
    const i = moving.indexOf(c);
    if (i >= 0) moving.splice(i, 1);
    c.state = 'wreck';
    c.R = null;
    c.vx = Math.cos(c.h) * c.v * 0.5;
    c.vz = -Math.sin(c.h) * c.v * 0.5;
  }
  c.home = false;
  c.vx += vx;
  c.vz += vz;
  c.spin = (c.spin || 0) + spin;
  c.rest = false;
  if (!loose.includes(c)) loose.push(c);
}
/** laat een losse of geraakte auto uitglijden en tegen andere auto's botsen */
export const slide = (c, dt) => glij(c, dt, cars, bump);

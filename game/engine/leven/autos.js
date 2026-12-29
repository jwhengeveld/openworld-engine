// Een auto maken (soort, kleur, bestuurder), en wat er met hem gebeurt als hij geraakt wordt en los uitglijdt.
import { ZIJ } from '../kern/stad.js';
import { glij } from '../speler/botsen.js';
import { clamp } from '../kern/core.js';
import { autoKleur, TYPES } from '../bouw/geo.js';
import { kies } from './wagens.js';
import { nearSegs, CARS } from '../wereld/net.js';
import { moving, cars } from './actors.js';
import { outfit } from './kleding.js';
import { carOff } from './aanvoer.js';

const KLEUR = { t2: [[.62, .22, .03], [.10, .30, .16], [.05, .25, .38], [.55, .10, .04]], t221: [[.03, .22, .34], [.38, .03, .03], [.10, .28, .20]], isetta: [[.22, .42, .55], [.50, .06, .05], [.62, .58, .45]], mustang: [[.32, .01, .012], [.02, .05, .18], [.02, .02, .022]], prius: [[.40, .41, .43], [.70, .70, .69], [.03, .03, .035]], tesla: [[.72, .72, .71], [.03, .03, .035], [.20, .21, .23], [.02, .06, .20], [.35, .02, .03]], sprinter: [[.74, .74, .73], [.74, .74, .73], [.30, .31, .33], [.03, .08, .22], [.06, .06, .065]] };
/** kiest met getal r een lakkleur die past bij autosoort t */
export const verf = (t, r) => { const k = KLEUR[t]; return k ? k[r * k.length | 0] : autoKleur(r); };
/** een agent in uniform */
export const maakAgent = () => ({ ...outfit(), rol: 'boa', politie: true, t1: [.008, .022, .068, .96], t2: [.007, .016, .045, .96] });
/** maakt het uiterlijk van de bestuurder, passend bij politie, bus, brandweer of ambulance */
export const maakBestuurder = c => { const isPol = c.state === 'cop' || c.bel === 9 || c.kit === 'balk'; if (isPol) return maakAgent(); const rol = c.type === 'bus' ? 'chauffeur' : c.type === 'brand' ? 'brandweer' : (c.type === 'sprinter' && c.bel === 8) ? 'arts' : undefined; return { ...outfit(), ...(rol ? { rol } : {}) }; };
/** maakt een auto met soort, kleur, plek en bestuurder volgens de opties o */
export function makeCar(o) { const i = o.id ?? Math.random(), type = o.type || kies(Math.random()), c = Object.assign({ x: 0, y: 0, z: 0, h: 0, pitch: 0, roll: 0, type, col: verf(type, Math.random()), id: i, v: 0, vx: 0, vz: 0, dist: 0, steer: 0, state: 'park', brake: false, lt: 0, bel: type === 'sprinter' && i % .5 < .3 ? i * 97 % 8 | 0 : type === 'hgv' ? i * 97 % 8 | 0 : type === 'brand' ? 0 : -1 }, o); if (c.state === 'ai' || c.state === 'cop' || c.state === 'racer') { c.drv ||= maakBestuurder(c); if (c.state === 'cop' && !c.pax) c.pax = maakAgent(); else if (c.state === 'ai' && !c.pax && !TYPES[c.type]?.big && c.type !== 'isetta' && (c.id % .45) < .10) c.pax = outfit(); } return c; }
/** een geparkeerde auto die midden in een rijstrook staat, schuift hooguit 1,2 m naar de kant; past dat niet, dan staat hij er niet (anders rijdt het verkeer dwars door hem heen). Geeft false als hij weg moet */
export function uitDeBaan(o) { const C = Math.cos(o.h), S = -Math.sin(o.h), t = TYPES[o.type]; let mx = 0, mz = 0, weg = 0;
  nearSegs(o.x, o.z, 8, (e, k) => { if (!CARS(e.k)) return; const A = e.p[k], B = e.p[k + 1], L = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, ux = (B[0] - A[0]) / L, uz = (B[2] - A[2]) / L, rx = o.x - A[0], rz = o.z - A[2], langs = rx * ux + rz * uz; if (langs < -1 || langs > L + 1 || Math.abs(A[1] + (B[1] - A[1]) * clamp(langs / L, 0, 1) - o.y) > 1.5) return;
    const d = -rx * uz + rz * ux, breed = Math.abs(S * ux - C * uz) * t.L / 2 + Math.abs(C * ux + S * uz) * .95, off = Math.min(carOff(e), A[3]); for (const kant of e.o ? [ZIJ] : [1, -1]) if (Math.abs(d - off * kant) < breed + .35) { const uit = d >= 0 ? 1 : -1, v = off + breed + .4 - Math.abs(d); if (v > weg) { weg = v; mx = -uz * uit * v; mz = ux * uit * v; } } });
  if (weg > 1.2) return false; o.x += mx; o.z += mz; return true; }
export const loose = []; // bussen en vrachtwagens blijven op de doorgaande wegen
/** een aangereden of losse auto glijdt uit */
export function bump(c, vx, vz, spin) { if (c.state === 'cop' || c.state === 'racer') { c.bvx = (c.bvx || 0) + vx; c.bvz = (c.bvz || 0) + vz; c.bspin = (c.bspin || 0) + spin; c.stun = Math.max(c.stun || 0, Math.hypot(vx, vz) > 10 ? 1.0 : .32); return; } if (c.state === 'ai') { const i = moving.indexOf(c); if (i >= 0) moving.splice(i, 1); c.state = 'wreck'; c.R = null; c.vx = Math.cos(c.h) * c.v * .5; c.vz = -Math.sin(c.h) * c.v * .5; } c.home = false; c.vx += vx; c.vz += vz; c.spin = (c.spin || 0) + spin; c.rest = false; if (!loose.includes(c)) loose.push(c); }
/** laat een losse of geraakte auto uitglijden en tegen andere auto's botsen */
export const slide = (c, dt) => glij(c, dt, cars, bump);

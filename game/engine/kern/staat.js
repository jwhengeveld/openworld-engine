// Gedeelde staat en kleine rekenfuncties. Wereld: x = oost, y = NAP-hoogte, z = -noord (meters, oorsprong = stadhuis).
import { STAD } from './stad.js';
import * as T from 'three/webgpu';
export const G = {
  time: 0,
  hour: 11.5,
  wet: 0,
  rain: 0,
  night: 0,
  eye: new T.Vector3(),
  w3: 1,
  wt: 0,
  wi: 0,
  vr: 0,
  rainK: 1,
  hemel: null,
  spiegel: false,
  mobile:
    /Mobi|Android|iPhone|iPad|iPod|Tablet|Silk|PlayBook/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 &&
      (matchMedia('(pointer:coarse)').matches || /Mac/.test(navigator.platform || navigator.userAgent))),
};
export const U = {
  // waarden die alle materialen delen (worden shaderknopen, zie glsl.js: uniform)
  uTime: { value: 0 },
  uWet: { value: 0 },
  /** teller per getekend beeld (0–63): laat ruis ook bewegen als de tijd stilstaat, zoals in de fotostand */
  uBeeld: { value: 0 },
  uPeil: { value: 0 }, // hoogte van het water waar je bij staat
  uDek: { value: 0 },
  uNight: { value: 0 },
  uUit: { value: 0 },
  uSun: { value: new T.Vector3(0, 1, 0) },
  uSunCol: { value: new T.Color(1, 1, 1) },
  uAmb: { value: new T.Color(0.5, 0.6, 0.7) },
  uLampMap: { value: null },
  uLampR: { value: new T.Vector4(0, 0, 600, 0) },
  uOrtho: { value: null },
  uPlayer: { value: new T.Vector3() },
  uWind: { value: 0.5 },
  uNear: { value: 55 },
  uCam: { value: new T.Vector3() },
  uLeaf: { value: 1 },
  uAut: { value: 0 },
  uSnow: { value: 0 },
  uSpr: { value: 0 },
  uIso: { value: 0 },
  uTop: { value: 0 },
  uCut: { value: 0 },
  uCutY: { value: 0 },
  uKap: { value: 0 },
  uShade: { value: 0 },
  uRef: { value: null },
  uRefP: { value: new T.Vector4(0, 0, 0, 0) },
  uPx: { value: new T.Vector2(0.001, 0.002) },
  uHemel: { value: null },
  uZonH: { value: null },
  uHal: { value: new T.Vector4(0.5, 0.45, 0.38, 0.9) },
  uZonV: { value: new T.Vector4(1, 0, 1, 400) },
}; // seizoenen: blad aan de boom, herfstkleur, sneeuw, voorjaar
/** venster van de gegevens (meters, z = zuid), uit stad.json, en de tegelmaat */
export const GEB = STAD.venster || { x: -2500, z: -4000, w: 6000, h: 7750 },
  TEGEL = 250,
  TX0 = GEB.x / TEGEL,
  TY0 = -(GEB.z + GEB.h) / TEGEL,
  TNX = GEB.w / TEGEL,
  TNY = GEB.h / TEGEL;
/** GLSL: wereldplek (xz) naar 0..1 in het venster */ export const inVak = p =>
  `((${p}-vec2(${GEB.x}.,${GEB.z}.))/vec2(${GEB.w}.,${GEB.h}.))`;
export const CLS = {
  none: 0,
  asphalt: 1,
  brick: 2,
  cycle: 3,
  cyclebrick: 4,
  tiles: 5,
  footasphalt: 6,
  parking: 7,
  grasspave: 8,
  driveway: 9,
  grass: 10,
  shrub: 11,
  forest: 12,
  yard: 13,
  plaza: 14,
  paved: 15,
  sand: 16,
  water: 17,
  building: 18,
  track: 19,
  platform: 20,
  stairs: 21,
  sport: 22,
  bank: 23,
};
/** houdt x binnen de grenzen a en b */
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  /** mengt van a naar b met aandeel t */
  lerp = (a, b, t) => a + (b - a) * t,
  /** vloeiende overgang van 0 naar 1 als x van a naar b gaat */
  smooth = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
/** kortste verschil in radialen van hoek a naar hoek b */
export const angDiff = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
/** maakt uit een startgetal een herhaalbare toevalsgenerator met waarden van 0 tot 1 */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** vast pseudo-toevalsgetal van 0 tot 1 voor het gehele punt x, y */
export const hash2 = (x, y) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

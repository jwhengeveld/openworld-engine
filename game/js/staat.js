// Gedeelde staat en kleine rekenfuncties. Wereld: x = oost, y = NAP-hoogte, z = -noord (meters, oorsprong = stadhuis).
import * as T from 'three/webgpu';
export const G = { time: 0, dt: 0, hour: 11.5, wet: 0, rain: 0, night: 0, quality: 1, eye: new T.Vector3(), w3: 1, wt: 0, wi: 0, vr: 0, rainK: 1, rainP: 1, hemel: null, spiegel: false, mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && matchMedia('(pointer:coarse)').matches) };
export const U = { // waarden die alle materialen delen (worden shaderknopen, zie glsl.js: uniform)
  uTime: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 }, uUit: { value: 0 }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color(1, 1, 1) }, uAmb: { value: new T.Color(.5, .6, .7) },
  uLampMap: { value: null }, uLampR: { value: new T.Vector4(0, 0, 600, 0) }, uOrtho: { value: null }, uPlayer: { value: new T.Vector3() }, uWind: { value: .5 }, uNear: { value: 55 }, uCam: { value: new T.Vector3() },
  uLeaf: { value: 1 }, uAut: { value: 0 }, uSnow: { value: 0 }, uSpr: { value: 0 }, uIso: { value: 0 }, uTop: { value: 0 }, uCut: { value: 0 }, uCutY: { value: 0 }, uShade: { value: 0 }, uRef: { value: null }, uRefP: { value: new T.Vector4(0, 0, 0, 0) }, uPx: { value: new T.Vector2(.001, .002) }, uHemel: { value: null }, uZonH: { value: null }, uHal: { value: new T.Vector4(.5, .45, .38, .9) }, uZonV: { value: new T.Vector4(1, 0, 1, 400) } }; // seizoenen: blad aan de boom, herfstkleur, sneeuw, voorjaar
/** halve maat van het gegevensgebied, speelstraal en tegelmaat (meters) */
export const HALF = 2500, PLAY = 2400, TEGEL = 250;
export const CLS = { none: 0, asphalt: 1, brick: 2, cycle: 3, cyclebrick: 4, tiles: 5, footasphalt: 6, parking: 7, grasspave: 8, driveway: 9, grass: 10, shrub: 11, forest: 12, yard: 13, plaza: 14, paved: 15, sand: 16, water: 17, building: 18, track: 19, platform: 20, stairs: 21, sport: 22, bank: 23 };
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

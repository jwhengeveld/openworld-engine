// Gedeelde staat, laden en hulpfuncties. Wereld: x = oost, y = NAP-hoogte, z = -noord (meters, oorsprong = stadhuis).
import * as T from 'three';
export const G = { time: 0, dt: 0, hour: 11.5, wet: 0, rain: 0, night: 0, quality: 1, eye: new T.Vector3(), w3: 1, wt: 0, wi: 0, vr: 0, rainK: 1, rainP: 1, mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && matchMedia('(pointer:coarse)').matches) };
export const U = { // uniforms die alle materialen delen
  uTime: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color(1, 1, 1) }, uAmb: { value: new T.Color(.5, .6, .7) },
  uLampMap: { value: null }, uOrtho: { value: null }, uPlayer: { value: new T.Vector3() }, uWind: { value: .5 }, uNear: { value: 55 }, uCam: { value: new T.Vector3() },
  uLeaf: { value: 1 }, uAut: { value: 0 }, uSnow: { value: 0 }, uSpr: { value: 0 }, uIso: { value: 0 }, uTop: { value: 0 }, uCut: { value: 0 }, uCutY: { value: 0 }, uShade: { value: 0 }, uRef: { value: null }, uRefP: { value: new T.Vector4(0, 0, 0, 0) } }; // seizoenen: blad aan de boom, herfstkleur, sneeuw, voorjaar
export const HALF = 1200, CLS = { none: 0, asphalt: 1, brick: 2, cycle: 3, cyclebrick: 4, tiles: 5, footasphalt: 6, parking: 7, grasspave: 8, driveway: 9, grass: 10, shrub: 11, forest: 12, yard: 13, plaza: 14, paved: 15, sand: 16, water: 17, building: 18, track: 19, platform: 20, stairs: 21, sport: 22, bank: 23 };
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// ---- laden met echte voortgang
const prog = { got: 0, total: 74e6 }; export let onProgress = () => {}; export const setProgress = f => onProgress = f;
async function haal(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; prog.got += value.length; onProgress(Math.min(.98, prog.got / prog.total)); }
  const o = new Uint8Array(n); let q = 0; for (const p of parts) { o.set(p, q); q += p.length; } return o;
}
const pakken = {}; /** pakketten loslaten zodra het spel draait, dat scheelt geheugen */ export const losPak = () => { for (const k in pakken) delete pakken[k]; };
async function bytes(url) { const p = window.PAK?.[url]; if (!p) return haal(url); const u = await (pakken[p[0]] ||= haal('pak/' + p[0] + '.bin')); return u.slice(p[1], p[1] + p[2]); }
export async function bin(name) { // gzip-pakketje uitpakken (tenzij de server dat al deed)
  let b = await bytes('data/' + name + '.bin');
  if (b[0] === 31 && b[1] === 139) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return b.buffer;
}
export async function json(name) { return JSON.parse(new TextDecoder().decode(await bytes('data/' + name + '.json'))); }
export async function image(url) { return createImageBitmap(new Blob([await bytes(url)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
export async function texture(url, o = {}) {
  const im = await image(url); let src = im;
  if (o.max && im.width > o.max) { src = await createImageBitmap(im, { resizeWidth: o.max, resizeHeight: Math.round(im.height * o.max / im.width), resizeQuality: 'high' }); im.close(); }
  const t = new T.Texture(src); t.flipY = false; t.colorSpace = o.linear ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = o.aniso ?? 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}
export async function textureArray(names, size, linear) {
  const D = new Uint8Array(size * size * 4 * names.length), c = new OffscreenCanvas(size, size), g = c.getContext('2d', { willReadFrequently: true });
  const ims = await Promise.all(names.map(n => image(`tex/${n}.jpg`)));
  ims.forEach((im, i) => { g.drawImage(im, 0, 0, size, size); D.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); im.close(); });
  const t = new T.DataArrayTexture(D, size, size, names.length); t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---- hoogte en ondergrond
let TER, DECK, CL, TOP;
export async function loadRasters() { const [a, b, c] = await Promise.all([bin('terrain'), bin('deck'), bin('classes')]); TER = new Int16Array(a); DECK = new Int16Array(b); const u = new Uint8Array(c); CL = u.subarray(0, 4800 * 4800); TOP = u.subarray(4800 * 4800); }
export function terrain(x, z) { let c = (x + HALF) / 2 - .5, r = (HALF + z) / 2 - .5; c = clamp(c, 0, 1198.99); r = clamp(r, 0, 1198.99); const i = c | 0, j = r | 0, u = c - i, v = r - j, k = j * 1200 + i; return ((TER[k] * (1 - u) + TER[k + 1] * u) * (1 - v) + (TER[k + 1200] * (1 - u) + TER[k + 1201] * u) * v) / 100; }
export function deck(x, z) { let c = x + HALF - .5, r = HALF + z - .5; if (c < 0 || r < 0 || c > 2398 || r > 2398) return null; const i = c | 0, j = r | 0, k = j * 2400 + i, u = c - i, v = r - j; let s = 0, w = 0; for (const [q, a] of [[k, (1 - u) * (1 - v)], [k + 1, u * (1 - v)], [k + 2400, (1 - u) * v], [k + 2401, u * v]]) if (DECK[q] > -32000) { s += DECK[q] * a; w += a; } return w > .35 ? s / w / 100 : null; }
export const cls = (x, z) => { const c = (x + HALF) * 2 | 0, r = (HALF + z) * 2 | 0; return c < 0 || r < 0 || c > 4799 || r > 4799 ? 0 : CL[r * 4800 + c]; };
export const clsTop = (x, z) => { const c = (x + HALF) * 2 | 0, r = (HALF + z) * 2 | 0; return c < 0 || r < 0 || c > 4799 || r > 4799 ? 0 : TOP[r * 4800 + c]; };
const OFF = new Float32Array(32); for (const [c, o] of [[1, -.1], [2, -.1], [3, -.07], [4, -.07], [7, -.08], [8, -.08], [9, -.03], [19, -.05], [10, .02]]) OFF[c] = o;
/** hoogte van de grond onder een voertuig/persoon op hoogte y (kiest brugdek of maaiveld) */
G.plats = []; // losse vlakken, zoals tramperrons
export function ground(x, z, y = 1e9) { for (const p of G.plats) { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < 30 && y > p.h - 1 && Math.abs(dx * p.c + dz * p.s) < p.l && Math.abs(-dx * p.s + dz * p.c) < p.w) return { h: p.h + (p.sl ? clamp((dx * p.c + dz * p.s) / p.l * .5 + .5, 0, 1) * p.sl : 0), c: 14, deck: false }; } const t = terrain(x, z), d = deck(x, z); if (d !== null && y > d - 1.3 && d > t - 1) return { h: d, c: clsTop(x, z) || 6, deck: true }; const c = cls(x, z); return { h: t + OFF[c], c, deck: false }; }

// ---- muren als botsingslijnen in een raster van 8 m
const grid = new Map(), GC = 8, gk = (i, j) => (i + 500) * 1000 + j + 500; export let SEG;
export function addSeg(i) { const a = i * 6, x0 = Math.min(SEG[a], SEG[a + 2]), x1 = Math.max(SEG[a], SEG[a + 2]), z0 = Math.min(SEG[a + 1], SEG[a + 3]), z1 = Math.max(SEG[a + 1], SEG[a + 3]); for (let p = Math.floor((x0 - 1) / GC); p <= Math.floor((x1 + 1) / GC); p++) for (let q = Math.floor((z0 - 1) / GC); q <= Math.floor((z1 + 1) / GC); q++) { const k = gk(p, q); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); } }
export async function loadWalls(extra) { const w = new Float32Array(await bin('walls')); const n = w.length / 6; SEG = new Float32Array((n + extra.length) * 6); for (let i = 0; i < n; i++) { const a = i * 6; SEG.set([w[a], -w[a + 1], w[a + 2], -w[a + 3], w[a + 4], w[a + 5]], a); } extra.forEach((e, i) => SEG.set(e, (n + i) * 6)); for (let i = 0; i < n + extra.length; i++) addSeg(i); }
/** duw een cirkel uit muren; geeft true bij contact. p = {x,z} */
export function collide(p, r, y, hgt = 1.6, out) {
  let hit = false; const l = grid.get(gk(Math.floor(p.x / GC), Math.floor(p.z / GC))); if (!l) return false;
  for (let it = 0; it < 2; it++) for (const i of l) { const a = i * 6; if (y + hgt < SEG[a + 4] || y + .35 > SEG[a + 5]) continue; const ax = SEG[a], az = SEG[a + 1], dx = SEG[a + 2] - ax, dz = SEG[a + 3] - az, L = dx * dx + dz * dz; const t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / L, 0, 1), ex = p.x - ax - dx * t, ez = p.z - az - dz * t, d = Math.hypot(ex, ez); if (d < r && d > 1e-5) { p.x += ex / d * (r - d); p.z += ez / d * (r - d); hit = true; if (out) { out.x = ex / d; out.z = ez / d; } } }
  return hit;
}
/** eerste muur op een lijn (voor de camera): fractie 0..1 */
export function rayWalls(x0, y0, z0, x1, y1, z1) { let best = 1; const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4) + 1, seen = new Set(); for (let s = 0; s <= n; s++) { const l = grid.get(gk(Math.floor(lerp(x0, x1, s / n) / GC), Math.floor(lerp(z0, z1, s / n) / GC))); if (l) for (const i of l) { if (seen.has(i)) continue; seen.add(i); const a = i * 6, ax = SEG[a], az = SEG[a + 1], bx = SEG[a + 2] - ax, bz = SEG[a + 3] - az, dx = x1 - x0, dz = z1 - z0, den = dx * bz - dz * bx; if (Math.abs(den) < 1e-9) continue; const t = ((ax - x0) * bz - (az - z0) * bx) / den, u = ((ax - x0) * dz - (az - z0) * dx) / den; if (t > 0 && t < best && u >= 0 && u <= 1) { const y = lerp(y0, y1, t); if (y < SEG[a + 5] && y > SEG[a + 4] - 1) best = t; } } } return best; }
/** ruimtelijk raster voor kleine obstakels (bomen, palen, auto's) */
export class Hash { constructor(c = 10) { this.c = c; this.m = new Map(); } k(x, z) { return (Math.floor(x / this.c) + 500) * 1000 + Math.floor(z / this.c) + 500; } add(o) { const k = this.k(o.x, o.z); let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(o); o._k = k; } del(o) { const l = this.m.get(o._k); if (l) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } } move(o) { const k = this.k(o.x, o.z); if (k !== o._k) { this.del(o); this.add(o); } } near(x, z, r, f) { const c = this.c; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) { const l = this.m.get((i + 500) * 1000 + j + 500); if (l) for (let q = l.length - 1; q >= 0; q--) f(l[q]); } } }

// ---- materiaal-uitbreiding: schaduwcascades + gedeelde GLSL
export const COMMON = /* glsl */`
uniform float uTime,uWet,uNight,uWind,uNear,uLeaf,uAut,uSnow,uSpr,uIso,uTop,uCut,uCutY,uShade; uniform vec3 uSun,uSunCol,uAmb,uPlayer,uCam; uniform sampler2D uLampMap;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);} float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.15+vn(p*8.3)*.08;}
vec3 lampLight(vec3 w,float up){vec4 l=texture2D(uLampMap,vec2(w.x+1200.,w.z+1200.)/2400.);return vec3(1.,.74,.44)*(1.-exp(-1.5*l.r))*up*uNight*(1.15+uTop*2.4);}
vec3 leafCol(vec3 c,float t,vec3 w){ if(t<0.)return c; float l=dot(c,vec3(.3,.6,.1)); vec3 a=t<.30?vec3(2.1,1.30,.16):t<.54?vec3(2.1,.80,.12):t<.70?vec3(1.7,.34,.10):t<.86?vec3(1.25,.74,.30):vec3(1.15,1.20,.32); c=mix(c,a*l*1.2,uAut*(.70+.30*vn(w.xz*.9+w.y*.8))); c=mix(c,c*vec3(1.35,1.25,.80),uSpr*.8); if(t>.78)c=mix(c,(t>.90?vec3(.74,.36,.46):vec3(.76,.72,.68))*(.6+.5*vn(w.xz*7.+w.y*5.)),uSpr*smoothstep(.25,.5,vn(w.xz*3.+w.y*4.))); return c;}
`;
// doorkijkgat: wat tussen de camera en de speler staat, lost op
export const CUT = 'if(uCut>.01&&vW.y>uCutY){ vec3 ca=uPlayer+vec3(0.,1.,0.),cd=normalize(cameraPosition-ca),cw=vW-ca; float ct=dot(cw,cd),cr=length(cw-cd*ct); if(ct>0.&&cr<uCut&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(uCut*.80,uCut,cr))discard; }';
const SNOW = k => `if(uSnow>.01){ vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); float sk=(${k})*uSnow*smoothstep(.45,.80,nw.y+(vn(vW.xz*3.1)-.5)*.3); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.78,.84)*(.92+.12*vn(vW.xz*1.3)),sk); roughnessFactor=mix(roughnessFactor,.82,sk); }`;
// spiegeling van de echte omgeving; de straal wordt gecorrigeerd voor de plek waar de kubus is getekend
export const REFL = /* glsl */`uniform samplerCube uRef; uniform vec4 uRefP;
vec3 omg(vec3 w,vec3 R,float ru){ vec3 d=w-uRefP.xyz; float l=length(d.xz),rb=max(34.,l+14.); float b=dot(d,R),c=dot(d,d)-rb*rb,t=-b+sqrt(max(0.,b*b-c)); if(R.y<-.004){ float tf=(-1.9-d.y)/R.y; if(tf>0.)t=min(t,tf); } vec3 q=d+R*t; return textureLod(uRef,q,max(0.,7.5*sqrt(max(ru,.04))-1.5)).rgb; }`;
const REFX = e => `#include <lights_fragment_maps>
#if defined( RE_IndirectSpecular )
{ float rk=clamp(${e},0.,1.)*uRefP.w; if(rk>.01){ vec3 Rw=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz); radiance=mix(radiance,omg(vW,Rw,material.roughness),rk);
#ifdef USE_CLEARCOAT
 vec3 Rc=normalize((vec4(reflect(-geometryViewDir,geometryClearcoatNormal),0.)*viewMatrix).xyz); clearcoatRadiance=mix(clearcoatRadiance,omg(vW,Rc,material.clearcoatRoughness),rk);
#endif
 } }
#endif`;
export function patch(mat, { refl,  vHead = '', vBegin = '', vNormal = '', vEnd = '', fHead = '', fColor = '', fRough = '', fNormal = '', fEmis = '', fEnd = '', fAo = '', fMat = '', uniforms = {}, key = '', envK, snow = '1.', cut = true }) {
  if (G.csm) G.csm.setupMaterial(mat); const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { prev?.(s, r); Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vW;\n${vHead}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${vNormal}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vBegin}`)
      .replace('#include <project_vertex>', `#ifdef USE_INSTANCING\n vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\n vW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif\n#include <project_vertex>`).replace('#include <fog_vertex>', `#include <fog_vertex>\n${vEnd}`);
    s.fragmentShader = (envK ? `#define ENVK (${envK})\n` : '') + s.fragmentShader.replace('#include <lights_fragment_maps>', refl ? REFX(refl) : '#include <lights_fragment_maps>').replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vW;\n${refl ? REFL : ''}\n${fHead}`).replace('#include <map_fragment>', `#include <map_fragment>\n${cut ? CUT : ''}\n${fColor}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${fRough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${fNormal}\n${snow === '0.' ? '' : SNOW(snow)}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${fEmis}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float cs=1.-uShade*smoothstep(.50,.64,fbm(vW.xz*.0045-vec2(uTime*.011,uTime*.006))); reflectedLight.directDiffuse*=cs; reflectedLight.directSpecular*=cs; }`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${fMat}`).replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${fAo}`).replace('#include <opaque_fragment>', `${fEnd}\n#include <opaque_fragment>`); };
  mat.customProgramCacheKey = () => key || mat.uuid; return mat;
}
// nevel met zonnegloed en bodemlaag
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogW;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vFogW=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW;\n uniform float fogDensity;\n#endif';
T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n float fd=length(vFogW); float fogFactor=1.-exp(-fogDensity*fd-fogDensity*fogDensity*fd*fd*.35); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*mix(.42,1.,smoothstep(.1,.85,fogFactor)),fogFactor);\n#endif';

// hemellicht op matte vlakken: minder blauw en zwakker dan de spiegeling, zodat zon en schaduw de juiste verhouding houden
T.ShaderChunk.lights_fragment_maps = T.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', 'vec3 ibl0=getIBLIrradiance( geometryNormal ); irradiance += mix(vec3(dot(ibl0,vec3(.3,.6,.1))),ibl0,.13)*.66;').replace('radiance += iblRadiance;', 'iblRadiance=mix(vec3(dot(iblRadiance,vec3(.3,.6,.1))),iblRadiance,ENVS); radiance += iblRadiance*ENVK;').replace(/clearcoatRadiance \+= ([^;]*);/, 'vec3 ccr=$1; clearcoatRadiance += mix(vec3(dot(ccr,vec3(.3,.6,.1))),ccr,ENVS)*.8;');
T.ShaderChunk.envmap_physical_pars_fragment = '#ifndef ENVK\n#define ENVK 1.\n#endif\n#ifndef ENVS\n#define ENVS .5\n#endif\n' + T.ShaderChunk.envmap_physical_pars_fragment;

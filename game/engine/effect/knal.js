// Ontploffingen en rondvliegende stukken: flits, vuurbal, schokgolf, rook, brandplek, brokstukken en een knal die op afstand later en doffer aankomt.
// Opbouw in lagen naar "Leonida" (MIT, (c) 2026 BridgeMind): damage/index.ts, particles/effects.ts en audio/recipes/explosions.ts; hier opnieuw geschreven voor losse vaste rijen.
import * as T from 'three';
import { G, ground, clamp, Veel, patch } from '../kern/core.js';
import { puntLamp } from '../beeld/licht.js';
import { puff } from './fx.js';
import { sfx } from '../geluid/audio.js';

const PI = Math.PI, R = (a = 1, b = 0) => b + Math.random() * (a - b), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler();

// ---------- losse stukken: alles in één keer getekend, met zwaartekracht en stuiteren
class Stukken {
  constructor(geo, mat, cap, half) { this.v = new Veel(geo, mat, cap, { kleur: true }); this.v.name = 'stukken'; this.half = half; this.L = Array.from({ length: cap }, () => ({ aan: false, k: [1, 1, 1] })); this.i = 0; this.vuil = false; }
  /** nieuw stuk; is alles bezet, dan maakt het oudste plaats */
  erbij(x, y, z, vx, vy, vz, sx, sy, sz, kleur, duur, brand = 0) { const q = this.L[this.i = (this.i + 1) % this.L.length]; Object.assign(q, { aan: true, ligt: false, x, y, z, vx, vy, vz, sx, sy, sz, a: R(6), b: R(6), c: R(6), wa: R(12, -12), wb: R(12, -12), wc: R(12, -12), t: 0, duur, brand, rk: 0, heet: brand > 0 ? R(5, 2.5) : 0, gk: 0 }); q.k[0] = kleur[0]; q.k[1] = kleur[1]; q.k[2] = kleur[2]; this.vuil = true; }
  stap(dt) {
    let leeft = 0; for (const q of this.L) {
      if (!q.aan) continue; q.t += dt; if (q.t > q.duur) { q.aan = false; this.vuil = true; continue; } leeft++; if (q.brand > 0 && (q.brand -= dt, (q.rk -= dt) < 0)) { q.rk = .05; puff(0, q.x, q.y, q.z, 0, .8, 0, .16, 1.3, [.05, .05, .055], .45); puff(5, q.x, q.y, q.z, 0, .6, 0, .16, .3, [1, 1, 1], .8); }
      if (q.heet > 0 && (q.heet -= dt, (q.gk -= dt) < 0)) { q.gk = .09; const h = Math.min(1, q.heet / 3) * (.75 + .25 * Math.random()), m = Math.max(q.sx, q.sz); puff(6, q.x, q.y + .03, q.z, 0, 0, 0, m * .95, .2, [2.4 * h, .55 * h * h, .05 * h], .75); if (Math.random() < .07) puff(2, q.x, q.y + .05, q.z, R(.6, -.6), R(1.8, .6), R(.6, -.6), .022, R(.9, .4), [6, 2.4, .5], 1); if (q.ligt && Math.random() < .12) puff(0, q.x, q.y + .1, q.z, 0, .5, 0, .14, 1.8, [.16, .16, .17], .22); } // nagloeiend
      if (q.ligt) { if (q.duur - q.t < .6) this.vuil = true; continue; } this.vuil = true;
      q.vy -= 15 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.wa * dt; q.b += q.wb * dt; q.c += q.wc * dt;
      if (q.vy < 0) { const h = ground(q.x, q.z, q.y + .8).h + this.half * Math.min(q.sx, q.sy, q.sz); if (q.y < h) { q.y = h; q.vx *= .62; q.vz *= .62; q.wa *= .5; q.wb *= .5; q.wc *= .5; if (q.vy < -2.4) q.vy *= -.34; else { q.vy = 0; if (q.vx * q.vx + q.vz * q.vz < .3) { q.ligt = true; q.a = Math.round(q.a / PI) * PI; q.c = Math.round(q.c / PI) * PI; } } } }
    }
    if (!this.vuil) return; this.vuil = false; let n = 0; const v = this.v;
    for (const q of this.L) { if (!q.aan) continue; const w = clamp((q.duur - q.t) / .5, 0, 1); M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.a, q.b, q.c)), S.set(q.sx * w, q.sy * w, q.sz * w)); v.leg(n, M); v.K[n * 3] = q.k[0]; v.K[n * 3 + 1] = q.k[1]; v.K[n * 3 + 2] = q.k[2]; n++; }
    v.klaar(n);
  }
}
/** hoekige scherf: een blokje met scheve punten, zodat niets op een dobbelsteen lijkt */
function scherfGeo() { const g = new T.BoxGeometry(1, 1, 1, 1, 1, 1).toNonIndexed(), p = g.attributes.position, sch = (x, y, z) => .5 + .5 * Math.sin(x * 12.3 + y * 7.7 + z * 9.1); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = .45 + .75 * sch(x, y, z); p.setXYZ(i, x * s, y * (.5 + .5 * s), z * s); } g.computeVertexNormals(); g.setIndex(Array.from({ length: p.count }, (_, i) => i)); g.deleteAttribute('uv'); return g; }
let scherf = null, wiel = null, vlek = null, lamp = null, lampT = 0, lampD = 1, lampK = 0;

export const SOORT = { glass: [[.55, .75, .80], .09, 1], metal: [[.20, .21, .23], .15, .7], concrete: [[.28, .27, .24], .16, 1], hout: [[.16, .09, .045], .17, .5], plastic: [[.03, .14, .08], .15, .6], vat: [[.55, .03, .02], .24, .5] };
/** stukken laten wegvliegen; kleur in lineair rood, groen, blauw */
export function scherven(x, y, z, n, { kleur = SOORT.metal[0], maat = .15, plat = .6, v = 4, op = 3.5, vx = 0, vz = 0, duur = 8, brand = 0 } = {}) {
  if (!scherf) return; for (let i = 0; i < n; i++) { const a = R(6.283), s = v * R(1.4, .4), m = maat * R(1.5, .55), t = R(1.15, .8); scherf.erbij(x + R(.3, -.3), y + R(.35, -.05), z + R(.3, -.3), vx + Math.cos(a) * s, op * R(1.5, .5), vz + Math.sin(a) * s, m * R(1.6, .8), m * plat * R(1, .4), m, [kleur[0] * t, kleur[1] * t, kleur[2] * t], duur * R(1.3, .8), i < brand ? R(1.6, .8) : 0); }
}
/** laat een los wiel wegvliegen vanaf x, y, z met snelheid vx, vy, vz */
export const losWiel = (x, y, z, vx, vy, vz) => wiel?.erbij(x, y, z, vx, vy, vz, 1, 1, 1, [1, 1, 1], 14, 1.5);

// ---------- plekken op de grond: brandplekken die blijven en schokgolven die uitlopen
const NV = 44, NG = 6, vl = Array.from({ length: NV + NG }, () => ({ s: 0, x: 0, y: 0, z: 0, a: 0, r: 0, u: 0, t: 0 })); let vi = 0, gi = 0, vVuil = false, vA, vB;
function maakVlek(scene) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); const at = n => { const a = new T.InstancedBufferAttribute(new Float32Array((NV + NG) * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }; vA = at('iA'); vB = at('iB'); g.instanceCount = 0;
  vlek = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 iA,iB; varying vec2 q; varying vec4 c; void main(){ q=position.xz; c=iB; float s=sin(iB.z),k=cos(iB.z); vec2 p=vec2(q.x*k-q.y*s,q.x*s+q.y*k)*iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+vec3(p.x,0.,p.y),1.); }',
    fragmentShader: `varying vec2 q; varying vec4 c; void main(){ float d=length(q),h=atan(q.y,q.x),a; vec3 o;
 if(c.x<.5){ float n=sin(h*7.+c.z*3.)*.10+sin(h*17.+c.z*9.)*.06+sin(h*31.)*.03; float st=vn(vec2(h*9.+c.z*7.,d*2.)), kr=vn(q*9.+c.z*13.); a=smoothstep(1.,.28,d+n+(st-.5)*.35)*c.y; o=mix(vec3(.004),vec3(.022,.019,.016),smoothstep(.2,.9,d))*(.6+.8*kr); vec3 gl=vec3(2.6,.55,.05)*c.w*c.w*smoothstep(.62,.86,vn(q*6.5+c.z*3.)*.65+kr*.35)*smoothstep(.75,.15,d); gl_FragColor=vec4(o*a+gl*a,a); }
 else { float w=.10+.10*c.w; a=smoothstep(w,0.,abs(d-.86))*c.y; gl_FragColor=vec4(vec3(1.5,1.25,.95)*a*.55,a*.18); }
 if(a<.01)discard; }` })); vlek.frustumCulled = false; vlek.renderOrder = 3; vlek.visible = false; vlek.name = 'brandplek'; scene.add(vlek);
}
function stapVlekken(dt) {
  for (let i = NV; i < NV + NG; i++) { const q = vl[i]; if (!q.a) continue; q.t += dt; const u = q.t / .42; vVuil = true; if (u >= 1) { q.a = 0; continue; } q.s = q.r0 * (1 - (1 - u) * (1 - u)); q.a = .9 * (1 - u); q.u = 1 - u; }
  for (let i = 0; i < NV; i++) { const q = vl[i]; if (q.a && q.u > 0) { q.u = Math.max(0, q.u - dt / 5); vVuil = true; } }
  if (!vVuil) return; vVuil = false; let n = 0; vl.forEach((q, i) => { if (!q.a) return; const o = n++ * 4; vA.array.set([q.x, q.y, q.z, q.s], o); vB.array.set([i < NV ? 0 : 1, q.a, q.r, q.u], o); }); vlek.geometry.instanceCount = n; vlek.visible = n > 0; vA.needsUpdate = vB.needsUpdate = true;
}
function brandplek(x, z, y, s) { if (!vlek) return; const q = vl[vi = (vi + 1) % NV]; Object.assign(q, { x, y: y + .025, z, s, a: .86, r: R(6), u: 1 }); vVuil = true; }
function schokgolf(x, z, y, s) { const q = vl[NV + (gi = (gi + 1) % NG)]; Object.assign(q, { x, y: y + .06, z, r0: s, s: .1, a: .9, u: 1, r: R(6), t: 0 }); vVuil = true; }

// ---------- geluid van een plek in de stad
/** afstand, links/rechts en vertraging van een plek ten opzichte van de speler */
export function hoor(x, z) { const p = G.pl, m = G.R.cam.matrixWorld.elements, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), k = Math.hypot(m[0], m[2]) || 1; return { d, pan: d < 2 ? 0 : clamp((dx * m[0] + dz * m[2]) / (d * k), -1, 1) * Math.min(.75, d / 25), dl: Math.min(d, 700) / 343 }; }

/** maakt de brokstukken, losse wielen, brandplekken en flitslamp voor ontploffingen */
export function buildKnal(scene) {
  const m = patch(new T.MeshStandardMaterial({ roughness: .5, metalness: .15 }), { key: 'scherf', cut: false });
  scherf = new Stukken(scherfGeo(), m, 260, .3); const w = new T.CylinderGeometry(.32, .32, .2, 18); w.deleteAttribute('uv'); wiel = new Stukken(w, patch(new T.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .8 }), { key: 'loswiel', cut: false }), 12, .32); scene.add(scherf.v, wiel.v); maakVlek(scene); lamp = puntLamp(0xffb070, 40, 1.5); scene.add(lamp);
}
/** beweegt per beeld de brokstukken en brandplekken en dooft de flits */
export function stapKnal(dt) { if (!scherf) return; scherf.stap(dt); wiel.stap(dt); stapVlekken(dt); if (lampT > 0) { lampT -= dt; const u = Math.max(0, lampT / lampD); lamp.intensity = lampK * u * u * (.8 + .2 * Math.random()); } else if (lamp.intensity) lamp.intensity = 0; }

/** beeld en geluid van een ontploffing; schade aan mensen en auto's regelt combat.js */
export function ontplof(x, y, z, straal = 10, kracht = 1) {
  const k = straal / 10, g = ground(x, z, y + 1).h, laag = y - g < 3.5, veel = G.qn === 'laag' ? .55 : 1, N = n => Math.ceil(n * veel); y = Math.max(y, g + .3);
  lamp.position.set(x, y + 1.6, z); lamp.distance = straal * 4.2; lampD = lampT = .55; lampK = 420 * kracht;
  puff(5, x, y + .8, z, 0, 0, 0, 2.6 * k, .13, [2.2, 2.2, 2.2], 1);
  puff(6, x, y + 1, z, 0, 0, 0, 7.5 * k, .16, [9, 6.4, 3], 1); puff(6, x, y + 1.4, z, 0, 1.5, 0, 5.5 * k, .9, [1.5, .55, .12], .55); // felle kern, daarna de gloed van de vuurbal
  for (let i = 0; i < N(28); i++) { const a = R(6.283), h = Math.random(), s = R(15, 5) * k; puff(5, x + Math.cos(a) * .5, y + R(.9), z + Math.sin(a) * .5, Math.cos(a) * s * (1 - h * .5), h * s * .9 + 1, Math.sin(a) * s * (1 - h * .5), R(1.6, .9) * k, R(1.35, .6), [1, 1, 1], .97, R(.07), 4.6); }
  for (let i = 0; i < N(14); i++) { const a = R(6.283), s = R(3.2, .5) * k, c = R(.11, .04); puff(0, x + Math.cos(a) * R(1.4), y + R(2.6, .8), z + Math.sin(a) * R(1.4), Math.cos(a) * s, R(6.5, 2.8) * k, Math.sin(a) * s, R(1.5, .9) * k, R(5.5, 3), [c * 1.1, c, c], .82, R(.75, .25), .5); } // de zwarte paddenstoel die uit het vuur omhoog komt
  for (let i = 0; i < N(30); i++) { const a = R(6.283), s = R(4.5, .8) * k, c = R(.17, .05); puff(0, x + Math.cos(a) * R(1.6), y + R(2.2, .4), z + Math.sin(a) * R(1.6), Math.cos(a) * s, R(5.5, 2) * k, Math.sin(a) * s, R(1.8, 1.1) * k, R(6, 3), [c, c, c * 1.08], .85, R(.6, .08)); }
  for (let i = 0; i < N(46); i++) { const a = R(6.283), s = R(24, 7) * k; puff(2, x, y + .5, z, Math.cos(a) * s * .7, R(13, 2) * k, Math.sin(a) * s * .7, R(.05, .025), R(1.6, .4), [9, 4, 1], 1, 0, .8); }
  for (let i = 0; i < N(14); i++) puff(2, x + R(2, -2) * k, y + R(3, .5), z + R(2, -2) * k, R(3, -3), R(6, 2), R(3, -3), R(.03, .018), R(2.4, 1.2), [6, 2.2, .4], 1, R(.4, .1), 1.2);
  if (laag) { for (let i = 0; i < N(18); i++) { const a = i / N(18) * 6.283 + R(.2), s = R(17, 11) * k; puff(1, x + Math.cos(a), g + .3, z + Math.sin(a), Math.cos(a) * s, .5, Math.sin(a) * s, .55 * k, R(1.5, .8), [.36, .32, .26], .34, .03, 2.8); } schokgolf(x, z, g, straal * 1.25); if (![21, 22].includes(ground(x, z, y + 1).c)) brandplek(x, z, g, straal * .36); }
  scherven(x, y + .5, z, N(18), { kleur: [.05, .05, .055], maat: .2, v: 9 * k, op: 8 * k, brand: 6 });
  const h = hoor(x, z), v = 1 / (1 + h.d / 38); sfx.boom?.(h, v); const s = 1 - h.d / 75; if (s > 0) { G.shake?.(clamp(.95 * kracht * s, .08, 1)); G.rumble?.(.9 * s, .7 * s, 280); }
}

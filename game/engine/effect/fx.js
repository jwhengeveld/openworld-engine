// Effecten: rook, stof, vonken, spatwater, blaadjes en bandensporen.
import * as T from 'three'; import { G, U, ground, lerp } from '../kern/core.js'; import { pl } from '../speler/player.js'; import { inside } from '../wereld/shops.js'; import { TYPES } from '../bouw/geo.js'; import { buildSporen, spoorWiel, wisWiel, updateSporen } from './sporen.js';
export { spoorWiel, wisWiel };
const N = 1500, V = 17, F = new Float32Array(N * V), NW = 72; let n = 0, mesh, A, B, C, ti = 0, windMesh, windA, windD, windOn = 0;
/** Eén deeltje. soort: 0 rook, 1 stof, 2 vonk (met staart), 3 water, 4 blad, 5 vuur (geeft licht). wacht = pas over zoveel tellen beginnen.
 *  Alles staat in één vaste rij getallen (x y z, snelheid, maat, tijd, duur, kleur, dekking, draai, soort, rem): een deeltje dat klaar is ruilt van plek met het laatste, dus er ontstaat nooit afval. */
export function puff(k, x, y, z, vx = 0, vy = 0, vz = 0, s = .5, life = 1.2, c = GRIJS, a = .5, wacht = 0, rem = 0) { const o = (n < N ? n++ : Math.random() * N | 0) * V; F[o] = x; F[o + 1] = y; F[o + 2] = z; F[o + 3] = vx; F[o + 4] = vy; F[o + 5] = vz; F[o + 6] = s; F[o + 7] = -wacht; F[o + 8] = life; F[o + 9] = c[0]; F[o + 10] = c[1]; F[o + 11] = c[2]; F[o + 12] = a; F[o + 13] = Math.random() * 6; F[o + 14] = k; F[o + 15] = rem; F[o + 16] = s; }
const GRIJS = [.6, .6, .62];
export const sparks = (x, y, z, n) => { for (let i = 0; i < n; i++) puff(2, x, y, z, (Math.random() - .5) * 8, 1 + Math.random() * 4, (Math.random() - .5) * 8, .05, .35 + Math.random() * .4, [7, 3.2, .8], 1); };
export const glassBurst = (x, y, z, n = 14) => { for (let i = 0; i < n; i++) puff(2, x, y, z, (Math.random() - .5) * 7, 1.2 + Math.random() * 4.2, (Math.random() - .5) * 7, .06 + Math.random() * .04, .55 + Math.random() * .45, [1.8, 2.7, 3.4], .95); };
export const backfire = (x, y, z, dx, dz) => { for (let i = 0; i < 6; i++) puff(2, x, y, z, -dx * (4 + Math.random() * 4) + (Math.random() - .5), (Math.random() - .5) * .8, -dz * (4 + Math.random() * 4) + (Math.random() - .5), .14 + Math.random() * .06, .18 + Math.random() * .08, i % 2 ? [8, 2.6, .5] : [1.8, 3.2, 8], .95); puff(0, x, y, z, -dx * 2, .5, -dz * 2, .22, .65, [.28, .28, .32], .42); };
/** opspattend water: veel fijne druppels en wat schuim op het oppervlak */ export const splash = (x, y, z, n) => { for (let i = 0; i < n * 2; i++) { const a = Math.random() * 6.28, v = .6 + Math.random() * 2.8; puff(3, x + Math.cos(a) * .25, y, z + Math.sin(a) * .25, Math.cos(a) * v, 1.2 + Math.random() * 3.2, Math.sin(a) * v, .025 + Math.random() ** 2 * .05, .65, [.72, .80, .84], .7); } for (let i = 0; i < Math.min(10, n / 4); i++) { const a = Math.random() * 6.28; puff(0, x + Math.cos(a) * .4, y + .04, z + Math.sin(a) * .4, Math.cos(a) * .5, 0, Math.sin(a) * .5, .16, .8, [.80, .86, .88], .22); } };
export function buildFx(scene) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const at = () => { const a = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(T.DynamicDrawUsage); return a; }; g.setAttribute('iA', A = at()); g.setAttribute('iB', B = at()); g.setAttribute('iC', C = at()); g.instanceCount = 0;
  mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uSunCol: U.uSunCol, uAmb: U.uAmb, uNight: U.uNight }, vertexShader: `attribute vec4 iA,iB,iC; varying vec2 q; varying vec4 c; varying float k,sd,u;
void main(){ q=position.xy; c=iB; k=iC.x; sd=iC.y; u=iC.z; float a=iC.y; vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy; if(k>3.5&&k<4.5)r.y*=.4+.6*abs(sin(a*3.));
 vec4 m=viewMatrix*vec4(iA.xyz,1.); if(k>1.5&&k<2.5){ vec2 v=iC.zw; float l=length(v); vec2 d=l>.01?v/l:vec2(1.,0.); r=d*position.x*(1.+l)+vec2(-d.y,d.x)*position.y*.55; } m.xy+=r*iA.w; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 q; varying vec4 c; varying float k,sd,u; uniform vec3 uSunCol,uAmb; uniform float uNight;
void main(){ float d=length(q),a,bij=0.; vec3 o,L=min(uSunCol*.20+uAmb*.7+vec3(.05)*uNight,vec3(1.3)); float n=sin(q.x*5.+sd*7.)*sin(q.y*4.3+sd*3.)*.18+sin(q.x*11.+sd*5.)*sin(q.y*9.7-sd*4.)*.08;
 if(k<1.5){ a=smoothstep(1.,.1,d+n); o=c.rgb*L*(1.+n*.9); }
 else if(k<2.5){ a=smoothstep(1.,.0,d); o=c.rgb; bij=.85; }
 else if(k<3.5){ a=smoothstep(1.,.5,d); o=c.rgb*L; }
 else if(k<4.5){ a=step(d+abs(q.x)*.3,.9); o=c.rgb*L; }
 else { float h=clamp(1.15-u*1.1-d*.75+n*1.6,0.,1.); a=smoothstep(1.,.25,d+n*1.5); o=mix(vec3(.10,.018,.004),mix(vec3(2.6,.42,.03),vec3(9.,5.2,1.7),smoothstep(.45,.95,h)),smoothstep(.02,.45,h))*c.rgb; bij=.75*smoothstep(.1,.6,h); }
 a*=c.a; if(a<.01)discard; gl_FragColor=vec4(o*a,a*(1.-bij)); }` })); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add(mesh);
  buildSporen(scene);
  // windstrepen rond de camera bij hoge snelheid, nitro of slipstream
  const wg = new T.InstancedBufferGeometry();
  wg.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, .5], 3));
  wg.setIndex([0, 1, 2, 0, 2, 3]);
  windD = new Float32Array(NW * 4);
  for (let i = 0; i < NW; i++) {
    const ang = Math.random() * Math.PI * 2, rad = 2.8 + Math.random() * 10.5;
    windD[i * 4] = Math.cos(ang) * rad;
    windD[i * 4 + 1] = -1.2 + Math.random() * 4.4;
    windD[i * 4 + 2] = Math.random() * 34;
    windD[i * 4 + 3] = .55 + Math.random() * .95;
  }
  windA = new T.InstancedBufferAttribute(new Float32Array(NW * 4), 4).setUsage(T.DynamicDrawUsage);
  wg.setAttribute('iP', windA);
  wg.instanceCount = NW;
  windMesh = new T.Mesh(wg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { uO: { value: 0 } },
    vertexShader: `attribute vec4 iP; varying vec2 vUv; void main(){ vUv=position.xz+0.5; vec3 p=iP.xyz+vec3(position.x*.035,0.,position.z*iP.w*4.2); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uO; varying vec2 vUv; void main(){ float a=sin(vUv.y*3.14159)*(1.-abs(vUv.x-.5)*2.)*uO; if(a<.01)discard; gl_FragColor=vec4(vec3(.88,.94,1.)*a,a); }`
  }));
  windMesh.frustumCulled = false; windMesh.renderOrder = 7; windMesh.visible = false; scene.add(windMesh); }
/** elk deeltje een stap verder */
function stapDeeltjes(dt) {
  const k = 1 - Math.exp(-dt * 1.6);
  for (let i = n - 1; i >= 0; i--) {
    const o = i * V; const t = F[o + 7] += dt; if (t < 0) continue;
    if (t > F[o + 8]) { n--; if (i < n) F.copyWithin(o, n * V, n * V + V); continue; }
    F[o] += F[o + 3] * dt; F[o + 1] += F[o + 4] * dt; F[o + 2] += F[o + 5] * dt; const s = F[o + 14], r = F[o + 15] ? Math.exp(-dt * F[o + 15]) : 1; if (r < 1) { F[o + 3] *= r; F[o + 4] *= r; F[o + 5] *= r; }
    if (s < 2) { F[o + 3] = lerp(F[o + 3], .4, k); F[o + 5] = lerp(F[o + 5], .2, k); F[o + 4] = lerp(F[o + 4], .35, k); F[o + 6] += dt * Math.max(.1, .9 - t * .3) * Math.max(1, F[o + 16]); }
    else if (s < 4) F[o + 4] -= 11 * dt;
    else if (s < 5) { F[o + 4] = lerp(F[o + 4], -.5, k); F[o + 3] = lerp(F[o + 3], Math.sin(t * 4 + F[o + 13]) * .6, k); F[o + 13] += dt * 4; }
    else { F[o + 4] += 2.2 * dt; F[o + 6] += dt * F[o + 16] * 1.5 * (1 - t / F[o + 8]); F[o + 13] += dt * .7; }
  }
}
/** alles naar de videokaart; alleen wat gebruikt wordt gaat mee */
function toonDeeltjes() {
  const e = G.eye, m = G.R.cam.matrixWorldInverse.elements, a = A.array, b = B.array, c = C.array; let j = 0;
  for (let i = 0; i < n; i++) {
    const o = i * V, t = F[o + 7]; if (t < 0) continue; const q = j++ * 4, u = t / F[o + 8], k = F[o + 14], x = F[o], y = F[o + 1], z = F[o + 2], s = F[o + 6], na = Math.min(1, Math.hypot(x - e.x, y - e.y, z - e.z) / (s * 14)); /* vlak voor de lens klein houden; rook en stof worden daar juist doorzichtig, anders zie je losse stipjes */
    a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = k < 2 ? s : s * na * na; b[q] = F[o + 9]; b[q + 1] = F[o + 10]; b[q + 2] = F[o + 11]; b[q + 3] = F[o + 12] * (k < 2 ? na * na : 1) * (k === 4 ? 1 : k === 2 ? 1 - u * u : k === 5 ? Math.min(1, u * 14) * (1 - u * u) : Math.min(1, u * 8) * (1 - u)); c[q] = k; c[q + 1] = F[o + 13];
    if (k === 2) { const vx = F[o + 3] * .022 / s, vy = F[o + 4] * .022 / s, vz = F[o + 5] * .022 / s; c[q + 2] = m[0] * vx + m[4] * vy + m[8] * vz; c[q + 3] = m[1] * vx + m[5] * vy + m[9] * vz; } else { c[q + 2] = u; c[q + 3] = 0; }
  }
  mesh.geometry.instanceCount = j; mesh.visible = j > 0; if (j) for (const w of [A, B, C]) { w.clearUpdateRanges(); w.addUpdateRange(0, j * 4); w.needsUpdate = true; }
}
export function updateFx(dt) { if (!mesh) return; stapDeeltjes(dt); updateSporen(G.time);
  const v = Math.abs(pl.v || 0), co = Math.cos(pl.h), sn = -Math.sin(pl.h); ti -= dt;
  if (pl.mode === 'car' && !inside.on && !G.kartActive) { const t = TYPES[pl.car.type], g = ground(pl.x, pl.z, pl.y + .8), soft = [10, 11, 12, 13, 16, 23].includes(g.c), ax = t.ax[1], sk = pl.skid > .22 && pl.y - g.h < .3; [.72, -.72].forEach((s, i) => { const x = pl.x + co * ax - sn * s, z = pl.z + sn * ax + co * s, y = ground(x, z, pl.y + .8).h + .012, on = sk || (soft && v > 3), soort = soft ? 'zacht' : G.wet > .5 ? 'nat' : 'asfalt'; spoorWiel(i ? 'pl-R' : 'pl-L', x, y, z, on ? (soft ? .34 : pl.skid) : 0, soort); if (ti < 0 && sk && !soft) for (let q = 0; q < 4; q++) { /* verdeeld over het stukje dat het wiel net aflegde, zodat het één sliert is en geen rij wolkjes */ const u = (q + Math.random()) / 4 * .05; puff(0, x - pl.vx * u, y + .14, z - pl.vz * u, pl.vx * .2 + (Math.random() - .5) * 1.4, .4 + Math.random() * .6, pl.vz * .2 + (Math.random() - .5) * 1.4, .5 + Math.random() * .25, 1.2 + Math.random() * .7, [.74, .75, .78], .20 * pl.skid + .06); } if (ti < 0 && soft && v > 4) puff(1, x, y + .15, z, pl.vx * .15, .7, pl.vz * .15, .3, 1, [.40, .32, .22], .28); if (ti < 0 && G.wet > .5 && !soft && v > 6) puff(3, x, y + .1, z, pl.vx * .5 + Math.random() - .5, 1.2 + Math.random(), pl.vz * .5 + Math.random() - .5, .16, .5, [.5, .54, .57], .25); });
    if (ti < 0 && pl.thr > 0 && v < 5) puff(0, pl.x - co * t.L * .5, pl.y + .32, pl.z - sn * t.L * .5, -co, .2, -sn, .09, .7, [.5, .5, .52], .18);
    if (pl.shiftPop > .5) { pl.shiftPop = 0; backfire(pl.x - co * (t.L * .5 + .05), pl.y + .32, pl.z - sn * (t.L * .5 + .05), co, sn); }
    if (pl.nitroOn) for (const side of [-.38, .38]) { const ex = pl.x - co * (t.L * .5 + .05) - sn * side, ez = pl.z - sn * (t.L * .5 + .05) + co * side; for (let q = 0; q < 2; q++) { const w = 1.5 + Math.random() * 5, kern = Math.random() < .6; /* de vlam reist met de auto mee en is dus kort */ puff(2, ex, pl.y + .30, ez, pl.vx - co * w, (Math.random() - .5) * .5, pl.vz - sn * w, kern ? .10 : .07, .05 + Math.random() * .07, kern ? [.5, 2.0, 6] : [6, 2.4, .5], .8); } } } else { wisWiel('pl-L'); wisWiel('pl-R'); }
  if (windMesh) {
    const ss = pl.slipStream || 0, want = pl.mode === 'car' && (v > 28 || pl.nitroOn || ss > .25) ? Math.min(1, Math.max(0, (v - 28) / 22) + (pl.nitroOn ? .55 : 0) + ss * .45) : 0;
    windOn = lerp(windOn, want, Math.min(1, dt * 6));
    windMesh.visible = windOn > .03;
    if (windMesh.visible) {
      const cam = G.R.cam;
      windMesh.position.copy(cam.position);
      windMesh.rotation.set(0, G.viewYaw ?? pl.yaw, 0, 'YXZ');
      windMesh.material.uniforms.uO.value = windOn * .28;
      const spd = Math.max(24, v) * (pl.nitroOn ? 1.45 : 1);
      for (let i = 0; i < NW; i++) {
        const o = i * 4;
        windD[o + 2] = (windD[o + 2] + dt * spd * windD[o + 3]) % 34;
        windA.array[o] = windD[o];
        windA.array[o + 1] = windD[o + 1];
        windA.array[o + 2] = -32 + windD[o + 2];
        windA.array[o + 3] = windD[o + 3];
      }
      windA.needsUpdate = true;
    }
  }
  if (ti < 0) { ti = .045; if (U.uAut.value > .4 && !inside.on && Math.random() < .35) { const a = Math.random() * 6.28, r = 3 + Math.random() * 14; puff(4, pl.x + Math.cos(a) * r, pl.y + 3 + Math.random() * 5, pl.z + Math.sin(a) * r, 1, -.4, .4, .05, 6, [[.65, .28, .04], [.55, .40, .05], [.40, .14, .04]][Math.random() * 3 | 0], 1); } }
  toonDeeltjes(); }

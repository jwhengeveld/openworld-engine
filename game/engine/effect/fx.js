// Effecten: rook, stof, vonken, spatwater, blaadjes en bandensporen.
import { regels } from '../kern/spelregels.js';
import * as T from 'three';
import { G, U, ground, lerp } from '../kern/core.js';
import { pl } from '../speler/player.js';
import { inside } from '../wereld/shops.js';
import { TYPES } from '../bouw/geo.js';
import { buildSporen, spoorWiel, wisWiel, updateSporen } from './sporen.js';
export { spoorWiel, wisWiel };
const N = 1800,
  V = 18,
  F = new Float32Array(N * V),
  NW = 72;
let n = 0,
  mesh,
  A,
  B,
  C,
  ti = 0,
  windMesh,
  windA,
  windD,
  windOn = 0,
  vOud = 0,
  remT = 0;
const uZon = { value: new T.Vector3(0, 1, 0) },
  uOp = { value: new T.Vector2(0, 1) },
  EMMERS = 256,
  tel = new Uint16Array(EMMERS),
  rij = new Uint16Array(N),
  emmer = new Uint8Array(N); // zon en hoogte-as in beeldruimte, en de teller om van achter naar voor te tekenen
/** ruisplaat die rondom doorloopt: daarmee rafelen rook, stof, water en vuur uit, zonder zichtbare rondjes */
function ruisPlaat() {
  const S = 128,
    d = new Uint8Array(S * S * 4),
    h = (x, y, p, z) => {
      const q = Math.sin((x % p) * 127.1 + (y % p) * 311.7 + z * 74.7) * 43758.5453;
      return q - Math.floor(q);
    },
    ruis = (u, v, p, z) => {
      const x = u * p,
        y = v * p,
        i = Math.floor(x),
        j = Math.floor(y),
        a = x - i,
        b = y - j,
        s = a * a * (3 - 2 * a),
        t = b * b * (3 - 2 * b);
      return lerp(lerp(h(i, j, p, z), h(i + 1, j, p, z), s), lerp(h(i, j + 1, p, z), h(i + 1, j + 1, p, z), s), t);
    },
    fbm = (u, v, p, z) =>
      ruis(u, v, p, z) * 0.5 +
      ruis(u, v, p * 2, z + 1) * 0.28 +
      ruis(u, v, p * 4, z + 2) * 0.14 +
      ruis(u, v, p * 8, z + 3) * 0.08;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const o = (y * S + x) * 4;
      for (let k = 0; k < 4; k++)
        d[o + k] = Math.max(0, Math.min(255, ((fbm(x / S, y / S, k === 3 ? 9 : 4, k * 7) - 0.5) * 1.7 + 0.5) * 255));
    }
  const t = new T.DataTexture(d, S, S);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
/** Eén deeltje. soort: 0 rook, 1 stof, 2 vonk (met staart), 3 water, 4 blad, 5 vuur (geeft licht, wordt roet), 6 gloed (zachte lichtvlek). wacht = pas over zoveel tellen beginnen.
 *  Alles staat in één vaste rij getallen (x y z, snelheid, maat, tijd, duur, kleur, dekking, draai, soort, rem): een deeltje dat klaar is ruilt van plek met het laatste, dus er ontstaat nooit afval. */
export function puff(k, x, y, z, vx = 0, vy = 0, vz = 0, s = 0.5, life = 1.2, c = GRIJS, a = 0.5, wacht = 0, rem = 0) {
  const o = (n < N ? n++ : (Math.random() * N) | 0) * V;
  F[o] = x;
  F[o + 1] = y;
  F[o + 2] = z;
  F[o + 3] = vx;
  F[o + 4] = vy;
  F[o + 5] = vz;
  F[o + 6] = s;
  F[o + 7] = -wacht;
  F[o + 8] = life;
  F[o + 9] = c[0];
  F[o + 10] = c[1];
  F[o + 11] = c[2];
  F[o + 12] = a;
  F[o + 13] = Math.random() * 6;
  F[o + 14] = k;
  F[o + 15] = rem;
  F[o + 16] = s;
  F[o + 17] =
    k < 4 || k === 5
      ? ground(x, z, y + 0.8).h
      : -1e4; /* de grond onder het deeltje: rook loopt er zacht in weg, vonken stuiteren erop */
}
const GRIJS = [0.6, 0.6, 0.62];
/** spat n vonken alle kanten op vanaf punt x, y, z */
export const sparks = (x, y, z, n) => {
  for (let i = 0; i < n; i++)
    puff(
      2,
      x,
      y,
      z,
      (Math.random() - 0.5) * 8,
      1 + Math.random() * 4,
      (Math.random() - 0.5) * 8,
      0.05,
      0.35 + Math.random() * 0.4,
      [7, 3.2, 0.8],
      1
    );
};
/** laat n lichtblauwe glasscherfjes wegspatten vanaf punt x, y, z */
export const glassBurst = (x, y, z, n = 14) => {
  for (let i = 0; i < n; i++)
    puff(
      2,
      x,
      y,
      z,
      (Math.random() - 0.5) * 7,
      1.2 + Math.random() * 4.2,
      (Math.random() - 0.5) * 7,
      0.06 + Math.random() * 0.04,
      0.55 + Math.random() * 0.45,
      [1.8, 2.7, 3.4],
      0.95
    );
};
const backfire = (x, y, z, dx, dz) => {
  for (let i = 0; i < 6; i++)
    puff(
      2,
      x,
      y,
      z,
      -dx * (4 + Math.random() * 4) + (Math.random() - 0.5),
      (Math.random() - 0.5) * 0.8,
      -dz * (4 + Math.random() * 4) + (Math.random() - 0.5),
      0.14 + Math.random() * 0.06,
      0.18 + Math.random() * 0.08,
      i % 2 ? [8, 2.6, 0.5] : [1.8, 3.2, 8],
      0.95
    );
  puff(0, x, y, z, -dx * 2, 0.5, -dz * 2, 0.22, 0.65, [0.28, 0.28, 0.32], 0.42);
};
/** opspattend water: veel fijne druppels en wat schuim op het oppervlak */ export const splash = (x, y, z, n) => {
  for (let i = 0; i < n * 2; i++) {
    const a = Math.random() * 6.28,
      v = 0.6 + Math.random() * 2.8;
    puff(
      3,
      x + Math.cos(a) * 0.25,
      y,
      z + Math.sin(a) * 0.25,
      Math.cos(a) * v,
      1.2 + Math.random() * 3.2,
      Math.sin(a) * v,
      0.025 + Math.random() ** 2 * 0.05,
      0.65,
      [0.72, 0.8, 0.84],
      0.7
    );
  }
  for (let i = 0; i < Math.min(10, n / 4); i++) {
    const a = Math.random() * 6.28;
    puff(
      0,
      x + Math.cos(a) * 0.4,
      y + 0.04,
      z + Math.sin(a) * 0.4,
      Math.cos(a) * 0.5,
      0,
      Math.sin(a) * 0.5,
      0.16,
      0.8,
      [0.8, 0.86, 0.88],
      0.22
    );
  }
};
/** maakt de netten voor rook, stof en andere deeltjes en voegt ze toe */
export function buildFx(scene) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = () => {
    const a = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    a.setUsage(T.DynamicDrawUsage);
    return a;
  };
  g.setAttribute('iA', (A = at()));
  g.setAttribute('iB', (B = at()));
  g.setAttribute('iC', (C = at()));
  g.instanceCount = 0;
  mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { uSunCol: U.uSunCol, uAmb: U.uAmb, uNight: U.uNight, uZon, uOp, tRuis: { value: ruisPlaat() } },
      vertexShader: `attribute vec4 iA,iB,iC; uniform vec2 uOp; varying vec2 q,rv; varying vec4 c; varying float k,sd,u,hg;
void main(){ q=position.xy; c=iB; k=iC.x; sd=iC.y; u=iC.z; float a=iC.y; vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy; if(k>3.5&&k<4.5)r.y*=.4+.6*abs(sin(a*3.));
 vec4 m=viewMatrix*vec4(iA.xyz,1.); if(k>1.5&&k<3.5){ vec2 v=iC.zw; float l=length(v); vec2 d=l>.01?v/l:vec2(1.,0.); r=d*position.x*(1.+l)+vec2(-d.y,d.x)*position.y*(k<2.5?.55:.8); } rv=r; vec2 w=r*iA.w; hg=1.; if(k<1.5||k>4.5)hg=(iC.w+dot(uOp,w))/(.06+iA.w*.55); m.xy+=w; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 q,rv; varying vec4 c; varying float k,sd,u,hg; uniform vec3 uSunCol,uAmb,uZon; uniform float uNight; uniform sampler2D tRuis;
void main(){ float d=length(q),a,bij=0.; vec4 t=texture(tRuis,q*.52+vec2(sd*.37,sd*.61+u*.12)); float n=t.r-.5; vec3 o,L=min(uSunCol*.20+uAmb*.7+vec3(.05)*uNight,vec3(1.3));
 if(k<1.5){ a=smoothstep(1.,.18,d+n*1.05)*(.55+t.g*.9); if(k>.5)a*=.55+t.a*.95;
  vec3 nr=normalize(vec3(rv*.85+vec2(n,t.g-.5)*.9,sqrt(max(.04,1.-dot(rv,rv)*.6)))); float zl=clamp(dot(nr,uZon)*.55+.45,0.,1.), te=clamp(-uZon.z,0.,1.);
  vec3 lh=mix(uAmb,vec3(dot(uAmb,vec3(.3,.6,.1))),.6)*.62+vec3(.05)*uNight+uSunCol*(.04+.27*zl*zl+te*te*.22*clamp(1.-a*.8,0.,1.)); o=c.rgb*min(lh,vec3(1.35))*max(.25,1.+n*.8+(t.a-.5)*.9); a*=clamp(hg,0.,1.); }
 else if(k<2.5){ a=smoothstep(1.,.0,d); o=c.rgb; bij=.85; }
 else if(k<3.5){ a=smoothstep(1.,.35,d); o=c.rgb*min(L+uSunCol*clamp(-uZon.z,0.,1.)*.25,vec3(1.4)); }
 else if(k<4.5){ a=step(d+abs(q.x)*.3,.9); o=c.rgb*L; }
 else if(k<5.5){ float h=clamp(1.2-u*1.35-d*.62+n*1.5+(t.g-.5)*.7,0.,1.); a=smoothstep(1.,.22,d+n*1.25)*clamp(hg+.15,0.,1.); vec3 roet=vec3(.045,.040,.036)*L*(.7+t.g*.9); o=mix(roet,mix(vec3(1.5,.16,.012),mix(vec3(4.2,.95,.05),vec3(11.,6.6,2.4),smoothstep(.62,.97,h)),smoothstep(.34,.66,h))*c.rgb,smoothstep(.05,.42,h)); bij=.8*smoothstep(.18,.7,h); }
 else { float g=clamp(1.-d,0.,1.); a=g*g*clamp(hg+.6,0.,1.); o=c.rgb; bij=1.; }
 a*=c.a; if(a<.004)discard; a=min(a,1.); gl_FragColor=vec4(o*a,a*(1.-bij)); }`,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  scene.add(mesh);
  buildSporen(scene);
  // windstrepen rond de camera bij hoge snelheid, nitro of slipstream
  const wg = new T.InstancedBufferGeometry();
  wg.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 3)
  );
  wg.setIndex([0, 1, 2, 0, 2, 3]);
  windD = new Float32Array(NW * 4);
  for (let i = 0; i < NW; i++) {
    const ang = Math.random() * Math.PI * 2,
      rad = 2.8 + Math.random() * 10.5;
    windD[i * 4] = Math.cos(ang) * rad;
    windD[i * 4 + 1] = -1.2 + Math.random() * 4.4;
    windD[i * 4 + 2] = Math.random() * 34;
    windD[i * 4 + 3] = 0.55 + Math.random() * 0.95;
  }
  windA = new T.InstancedBufferAttribute(new Float32Array(NW * 4), 4).setUsage(T.DynamicDrawUsage);
  wg.setAttribute('iP', windA);
  wg.instanceCount = NW;
  windMesh = new T.Mesh(
    wg,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { uO: { value: 0 } },
      vertexShader: `attribute vec4 iP; varying vec2 vUv; void main(){ vUv=position.xz+0.5; vec3 p=iP.xyz+vec3(position.x*.035,0.,position.z*iP.w*4.2); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float uO; varying vec2 vUv; void main(){ float a=sin(vUv.y*3.14159)*(1.-abs(vUv.x-.5)*2.)*uO; if(a<.01)discard; gl_FragColor=vec4(vec3(.88,.94,1.)*a,a); }`,
    })
  );
  windMesh.frustumCulled = false;
  windMesh.renderOrder = 7;
  windMesh.visible = false;
  scene.add(windMesh);
}
/** elk deeltje een stap verder */
function stapDeeltjes(dt) {
  const k = 1 - Math.exp(-dt * 1.6);
  for (let i = n - 1; i >= 0; i--) {
    const o = i * V;
    const t = (F[o + 7] += dt);
    if (t < 0) continue;
    if (t > F[o + 8]) {
      n--;
      if (i < n) F.copyWithin(o, n * V, n * V + V);
      continue;
    }
    F[o] += F[o + 3] * dt;
    F[o + 1] += F[o + 4] * dt;
    F[o + 2] += F[o + 5] * dt;
    const s = F[o + 14],
      r = F[o + 15] ? Math.exp(-dt * F[o + 15]) : 1;
    if (r < 1) {
      F[o + 3] *= r;
      F[o + 4] *= r;
      F[o + 5] *= r;
    }
    if (s < 2) {
      F[o + 3] = lerp(F[o + 3], 0.4, k);
      F[o + 5] = lerp(F[o + 5], 0.2, k);
      F[o + 4] = lerp(F[o + 4], 0.35, k);
      F[o + 6] += dt * Math.max(0.1, 0.9 - t * 0.3) * Math.max(1, F[o + 16]);
    } else if (s < 4) {
      F[o + 4] -= 11 * dt;
      if (F[o + 4] < 0 && F[o + 1] < F[o + 17] + 0.02) {
        if (s === 3) {
          F[o + 7] = F[o + 8] + 1;
          continue;
        }
        F[o + 1] = F[o + 17] + 0.02;
        F[o + 4] *= -0.36;
        F[o + 3] *= 0.62;
        F[o + 5] *= 0.62;
        if (F[o + 4] < 0.5) F[o + 4] = 0;
      }
    } // druppels verdwijnen in het plasje, vonken stuiteren uit
    else if (s < 5) {
      F[o + 4] = lerp(F[o + 4], -0.5, k);
      F[o + 3] = lerp(F[o + 3], Math.sin(t * 4 + F[o + 13]) * 0.6, k);
      F[o + 13] += dt * 4;
    } else if (s === 5) {
      F[o + 4] += 2.2 * dt;
      F[o + 6] += dt * F[o + 16] * 1.5 * (1 - t / F[o + 8]);
      F[o + 13] += dt * 0.7;
    }
  }
}
/** alles naar de videokaart; alleen wat gebruikt wordt gaat mee. Van ver naar dichtbij (in emmers op afstand), anders knippert donkere rook door het vuur heen */
function toonDeeltjes() {
  const cam = G.R.cam,
    m = cam.matrixWorldInverse.elements,
    e = G.eye,
    a = A.array,
    b = B.array,
    c = C.array;
  let j = 0,
    q0 = 0;
  uOp.value.set(m[4], m[5]);
  uZon.value.copy(U.uSun.value).transformDirection(cam.matrixWorldInverse);
  tel.fill(0);
  for (let i = 0; i < n; i++) {
    const o = i * V;
    if (F[o + 7] < 0) continue;
    const d = Math.hypot(F[o] - e.x, F[o + 1] - e.y, F[o + 2] - e.z),
      h = EMMERS - 1 - Math.min(EMMERS - 1, (Math.log2(1 + d) * 26) | 0);
    emmer[i] = h;
    tel[h]++;
    j++;
  }
  for (let h = 0, som = 0; h < EMMERS; h++) {
    const t = tel[h];
    tel[h] = som;
    som += t;
  }
  for (let i = 0; i < n; i++) if (F[i * V + 7] >= 0) rij[tel[emmer[i]]++] = i;
  for (let r = 0; r < j; r++) {
    const o = rij[r] * V,
      t = F[o + 7],
      q = q0++ * 4,
      u = t / F[o + 8],
      k = F[o + 14],
      x = F[o],
      y = F[o + 1],
      z = F[o + 2],
      s = F[o + 6],
      na = Math.min(1, Math.hypot(x - e.x, y - e.y, z - e.z) / (s * 14)),
      dik =
        k < 2 ||
        k >
          4; /* vlak voor de lens klein houden; rook en stof worden daar juist doorzichtig, anders zie je losse stipjes */
    a[q] = x;
    a[q + 1] = y;
    a[q + 2] = z;
    a[q + 3] = dik ? s : s * na * na;
    b[q] = F[o + 9];
    b[q + 1] = F[o + 10];
    b[q + 2] = F[o + 11];
    b[q + 3] =
      F[o + 12] *
      (dik ? na * na : 1) *
      (k === 4
        ? 1
        : k === 2
          ? 1 - u * u
          : k === 5
            ? Math.min(1, u * 14) * (1 - u * u)
            : k === 6
              ? (1 - u) * (1 - u)
              : Math.min(1, u * 16) * (1 - u));
    c[q] = k;
    c[q + 1] = F[o + 13];
    if (k === 3) {
      const vx = (F[o + 3] * 0.006) / s,
        vy = (F[o + 4] * 0.006) / s,
        vz = (F[o + 5] * 0.006) / s;
      c[q + 2] = m[0] * vx + m[4] * vy + m[8] * vz;
      c[q + 3] = m[1] * vx + m[5] * vy + m[9] * vz;
    } /* een druppel is een streepje in zijn vliegrichting, geen sneeuwvlok */
    else if (k === 2) {
      if (b[q] > b[q + 2]) {
        const koel = 1 - u * u;
        b[q] *= 0.45 + 0.55 * koel;
        b[q + 1] *= koel * koel;
        b[q + 2] *= koel * koel;
      }
      /* een hete vonk koelt van geel naar dofrood */ const vx = (F[o + 3] * 0.022) / s,
        vy = (F[o + 4] * 0.022) / s,
        vz = (F[o + 5] * 0.022) / s;
      c[q + 2] = m[0] * vx + m[4] * vy + m[8] * vz;
      c[q + 3] = m[1] * vx + m[5] * vy + m[9] * vz;
    } else {
      c[q + 2] = u;
      c[q + 3] = y - F[o + 17];
    }
  }
  mesh.geometry.instanceCount = j;
  mesh.visible = j > 0;
  if (j)
    for (const w of [A, B, C]) {
      w.clearUpdateRanges();
      w.addUpdateRange(0, j * 4);
      w.needsUpdate = true;
    }
}
/** beweegt de deeltjes en sporen en maakt nieuwe bij rijden en remmen */
export function updateFx(dt) {
  if (!mesh) return;
  stapDeeltjes(dt);
  updateSporen(G.time);
  const v = Math.abs(pl.v || 0),
    co = Math.cos(pl.h),
    sn = -Math.sin(pl.h);
  ti -= dt;
  const rem = dt > 0 ? (vOud - v) / dt : 0;
  vOud = v;
  remT = rem > 7 && rem < 45 && pl.thr < 0 && v > 6 ? 0.18 : remT - dt;
  if (pl.mode === 'car' && !inside.on && !regels.besturing) {
    const t = TYPES[pl.car.type],
      motor = t.k === 'motor',
      pijp = motor ? 0.48 : 0.3,
      g = ground(pl.x, pl.z, pl.y + 0.8),
      soft = [10, 11, 12, 13, 16, 23].includes(g.c),
      ax = t.ax[1],
      laag = pl.y - g.h < 0.3,
      sk = pl.skid > 0.22 && laag,
      remt = remT > 0 && laag && !soft,
      gras = g.c === 10 || g.c === 11,
      nat = G.wet > 0.5 && !soft && !G.schuil,
      vx = pl.vx || 0,
      vz = pl.vz || 0; // vol remmen zet de banden ook op het asfalt
    (motor ? [0] : [0.72, -0.72]).forEach((s, i) => {
      const x = pl.x + co * ax - sn * s,
        z = pl.z + sn * ax + co * s,
        y = ground(x, z, pl.y + 0.8).h + 0.012,
        on = sk || remt || (soft && v > 3 && laag),
        soort = soft ? 'zacht' : G.wet > 0.5 ? 'nat' : 'asfalt';
      spoorWiel(i ? 'pl-R' : 'pl-L', x, y, z, on ? (soft ? 0.34 : Math.max(pl.skid, remt ? 0.5 : 0)) : 0, soort);
      spoorWiel(
        i ? 'pl-VR' : 'pl-VL',
        pl.x + co * t.ax[0] - sn * s,
        y,
        pl.z + sn * t.ax[0] + co * s,
        remt ? 0.4 : 0,
        soort
      ); // de voorwielen tekenen alleen bij het remmen
      if (ti >= 0 || !laag) return;
      if (sk && !soft && !nat)
        for (let q = 0; q < 4; q++) {
          /* verdeeld over het stukje dat het wiel net aflegde, zodat het één sliert is en geen rij wolkjes */ const u =
            ((q + Math.random()) / 4) * 0.05;
          puff(
            0,
            x - vx * u,
            y + 0.16,
            z - vz * u,
            vx * 0.2 + (Math.random() - 0.5) * 1.4,
            0.4 + Math.random() * 0.6,
            vz * 0.2 + (Math.random() - 0.5) * 1.4,
            0.45 + Math.random() * 0.3,
            1.2 + Math.random() * 0.8,
            [0.74, 0.75, 0.78],
            0.2 * pl.skid + 0.07
          );
        }
      if (soft && v > 3) {
        const kl = gras ? [0.46, 0.4, 0.25] : [0.6, 0.5, 0.35],
          sterk = Math.min(1, (v - 3) / 14 + (sk ? 0.5 : 0));
        for (let q = 0; q < 2; q++) {
          const u = ((q + Math.random()) / 2) * 0.05;
          puff(
            1,
            x - vx * u,
            y + 0.18,
            z - vz * u,
            vx * (0.4 + Math.random() * 0.3) + Math.random() - 0.5,
            0.5 + Math.random() * 0.9,
            vz * (0.4 + Math.random() * 0.3) + Math.random() - 0.5,
            0.36 + Math.random() * 0.3,
            0.9 + Math.random() * 0.9,
            kl,
            (gras ? 0.5 : 0.62) * sterk,
            0,
            1.5
          );
        }
        for (let q = 0; q < 3; q++)
          if (Math.random() < sterk)
            puff(
              3,
              x,
              y + 0.08,
              z,
              vx * (0.2 + Math.random() * 0.5) + (Math.random() - 0.5) * 2.5,
              1.2 + Math.random() * 2.4 * sterk,
              vz * (0.2 + Math.random() * 0.5) + (Math.random() - 0.5) * 2.5,
              0.018 + Math.random() * 0.028,
              0.7,
              gras && q ? [0.11, 0.19, 0.04] : [0.19, 0.13, 0.075],
              0.95
            );
      } // zand en graspollen die opvliegen
      if (nat && v > 5) {
        const sterk = Math.min(1, (v - 5) / 22);
        for (let q = 0; q < 2; q++) {
          const u = ((q + Math.random()) / 2) * 0.045;
          puff(
            1,
            x - vx * u,
            y + 0.22,
            z - vz * u,
            vx * (0.62 + Math.random() * 0.24) + (Math.random() - 0.5) * 1.2,
            0.5 + Math.random() * 1.3 * sterk,
            vz * (0.62 + Math.random() * 0.24) + (Math.random() - 0.5) * 1.2,
            0.42 + Math.random() * 0.3,
            0.6 + Math.random() * 0.55,
            [0.95, 0.98, 1.02],
            0.24 + 0.32 * sterk,
            0,
            1.6
          );
        } // de sluier opgezogen water achter het wiel
        for (let q = 0; q < 4; q++)
          puff(
            3,
            x,
            y + 0.1,
            z,
            vx * (0.35 + Math.random() * 0.4) + (Math.random() - 0.5) * 2,
            0.8 + Math.random() * 2.6 * sterk,
            vz * (0.35 + Math.random() * 0.4) + (Math.random() - 0.5) * 2,
            0.009 + Math.random() * 0.014,
            0.45,
            [0.66, 0.72, 0.78],
            0.4 * sterk + 0.12
          );
      }
    });
    if (ti < 0 && pl.thr > 0 && v < 5)
      puff(
        0,
        pl.x - co * t.L * 0.5,
        pl.y + 0.32,
        pl.z - sn * t.L * 0.5,
        -co,
        0.2,
        -sn,
        0.09,
        0.7,
        [0.5, 0.5, 0.52],
        0.18
      );
    if (pl.shiftPop > 0.5) {
      pl.shiftPop = 0;
      backfire(pl.x - co * (t.L * 0.5 + 0.05), pl.y + 0.32, pl.z - sn * (t.L * 0.5 + 0.05), co, sn);
    }
    if (pl.nitroOn)
      for (const side of motor ? [0.23] : [-0.38, 0.38]) {
        const ver = motor ? 0.88 : t.L * 0.5 + 0.05,
          ex = pl.x - co * ver - sn * side,
          ez = pl.z - sn * ver + co * side;
        for (let q = 0; q < 2; q++) {
          const w = 1.5 + Math.random() * 5,
            kern = Math.random() < 0.6;
          /* de vlam reist met de auto mee en is dus kort */ puff(
            2,
            ex,
            pl.y + pijp,
            ez,
            pl.vx - co * w,
            (Math.random() - 0.5) * 0.5,
            pl.vz - sn * w,
            kern ? 0.1 : 0.07,
            0.05 + Math.random() * 0.07,
            kern ? [0.5, 2.0, 6] : [6, 2.4, 0.5],
            0.8
          );
        }
      }
  } else {
    wisWiel('pl-L');
    wisWiel('pl-R');
    wisWiel('pl-VL');
    wisWiel('pl-VR');
  }
  if (windMesh) {
    const ss = pl.slipStream || 0,
      want =
        pl.mode === 'car' && (v > 28 || pl.nitroOn || ss > 0.25)
          ? Math.min(1, Math.max(0, (v - 28) / 22) + (pl.nitroOn ? 0.55 : 0) + ss * 0.45)
          : 0;
    windOn = lerp(windOn, want, Math.min(1, dt * 6));
    windMesh.visible = windOn > 0.03;
    if (windMesh.visible) {
      const cam = G.R.cam;
      windMesh.position.copy(cam.position);
      windMesh.rotation.set(0, G.viewYaw ?? pl.yaw, 0, 'YXZ');
      windMesh.material.uniforms.uO.value = windOn * 0.28;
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
  if (ti < 0) {
    ti = 0.045;
    if (U.uAut.value > 0.4 && !inside.on && Math.random() < 0.35) {
      const a = Math.random() * 6.28,
        r = 3 + Math.random() * 14;
      puff(
        4,
        pl.x + Math.cos(a) * r,
        pl.y + 3 + Math.random() * 5,
        pl.z + Math.sin(a) * r,
        1,
        -0.4,
        0.4,
        0.05,
        6,
        [
          [0.65, 0.28, 0.04],
          [0.55, 0.4, 0.05],
          [0.4, 0.14, 0.04],
        ][(Math.random() * 3) | 0],
        1
      );
    }
  }
  toonDeeltjes();
}

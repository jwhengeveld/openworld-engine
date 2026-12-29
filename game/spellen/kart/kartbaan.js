// De kartbaan in de stad: vloeiende middellijn, asfalt over gras en stoep, randen, borden, start, schansen, munten en voorwerpkisten.
import * as T from 'three';
import { G, U, ground, collide, clamp, angDiff, patch, Veel, elk, tegelOp } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { STAD } from '../../engine/kern/stad.js';
export const BANEN = STAD.kartbanen || [];
const ST = 2,
  PI = Math.PI;
let scene,
  groep = null,
  delen = [];
export const baan = { id: '', P: [], N: 0, L: 0, kisten: [], munten: [], platen: [], schansen: [], lampen: null };
/** gesloten lijn door de punten, elke 2 meter een monster met richting, breedte, bocht en hoogte */
export function lijn(def) {
  const Q = def.p.split(' ').map(s => s.split(',').map(v => v / 10)),
    n = Q.length,
    F = [];
  for (let i = 0; i < n; i++) {
    const a = Q[(i + n - 1) % n],
      b = Q[i],
      c = Q[(i + 1) % n],
      d = Q[(i + 2) % n];
    for (let k = 0; k < 8; k++) {
      const t = k / 8,
        t2 = t * t,
        t3 = t2 * t,
        f = j =>
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      F.push([f(0), f(1), b[2] + (c[2] - b[2]) * t]);
    }
  }
  let L = 0;
  const S = [0];
  for (let i = 1; i <= F.length; i++) {
    const a = F[i - 1],
      b = F[i % F.length];
    L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    S.push(L);
  }
  const N = Math.round(L / ST),
    P = [];
  for (let i = 0, k = 0; i < N; i++) {
    const s = (i * L) / N;
    while (S[k + 1] < s) k++;
    const t = (s - S[k]) / (S[k + 1] - S[k] || 1),
      a = F[k],
      b = F[(k + 1) % F.length];
    P.push({
      i,
      s,
      x: a[0] + (b[0] - a[0]) * t,
      z: a[1] + (b[1] - a[1]) * t,
      w: Math.max(2.9, a[2] + (b[2] - a[2]) * t),
    });
  }
  for (const p of P) {
    const a = P[(p.i + N - 2) % N],
      b = P[(p.i + 2) % N],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    p.tx = (b.x - a.x) / l;
    p.tz = (b.z - a.z) / l;
    p.h = Math.atan2(-p.tz, p.tx);
  }
  for (const p of P) {
    let k = 0;
    for (let j = -3; j < 3; j++) k += angDiff(P[(p.i + j + N) % N].h, P[(p.i + j + 1 + N) % N].h);
    p.k = k / (6 * ST);
  }
  return { P, N, L };
}
/** waar een muurtje of zuil net binnen de baan stond, schuift de lijn er plaatselijk omheen: per baan [meters vanaf de start, meters opzij (min = links)] */
const OMHEEN = {
  cityplaza: [
    [254, -0.7],
    [1028, -1.3],
  ],
};
function omheen(id, P) {
  for (const [s, d] of OMHEEN[id] || [])
    for (const p of P) {
      const a = Math.abs(p.s - s);
      if (a < 18) {
        const f = d * (0.5 + 0.5 * Math.cos((PI * a) / 18));
        p.x -= p.tz * f;
        p.z += p.tx * f;
      }
    }
}
/** de start komt midden op het langste rechte stuk */
function draaiStart(P, N, L) {
  let b = 0,
    bs = 1e9;
  for (let i = 0; i < N; i += 2) {
    let s = 0;
    for (let j = -22; j < 26; j++) s += Math.abs(P[(i + j + N) % N].k) * 6 - P[(i + j + N) % N].w * 0.012;
    if (s < bs) {
      bs = s;
      b = i;
    }
  }
  const R = [...P.slice(b), ...P.slice(0, b)];
  R.forEach((p, i) => {
    p.i = i;
    p.s = (i * L) / N;
  });
  return R;
}
const naast = (p, d) => [p.x - p.tz * d, p.z + p.tx * d]; // d > 0 = rechts van de rijrichting
export const bij = i => baan.P[((i % baan.N) + baan.N) % baan.N];

/** dichtstbijzijnde stuk baan, gezocht vanaf de vorige plek; geeft index, afstand langs en opzij */
export function plekOpBaan(x, z, i0, ver = 14) {
  const { P, N } = baan;
  let b = i0,
    bd = 1e9;
  for (let d = -ver; d <= ver; d++) {
    const p = P[(i0 + d + N) % N],
      q = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (q < bd) {
      bd = q;
      b = p.i;
    }
  }
  if (bd > 900) {
    for (const p of P) {
      const q = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (q < bd) {
        bd = q;
        b = p.i;
      }
    }
  }
  const p = P[b],
    dx = x - p.x,
    dz = z - p.z;
  return { i: b, langs: dx * p.tx + dz * p.tz, opzij: -dx * p.tz + dz * p.tx, p };
}

let mBaan, mKist, mPlaat;
const doekTex = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
function stoffen() {
  if (mBaan) return;
  mBaan = patch(new T.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), {
    key: 'kartbaan',
    uniforms: { uLen: (baan.uLen = { value: 1 }) },
    vHead: 'attribute vec4 aB; varying vec4 vB; attribute float aK; varying float vK;',
    vBegin: 'vB=aB; vK=aK;',
    fHead: 'varying vec4 vB; varying float vK; uniform float uLen;', // aB: opzij in m, langs in m, halve breedte, eigen asfalt
    fColor: `float op=abs(vB.x),rnd=op-vB.z,fw=fwidth(vB.x)+.004; float asf=smoothstep(.35,.65,vB.w); float n=fbm(vW.xz*3.1),g=h21(floor(vW.xz*55.)); vec3 kl=vec3(.062,.064,.069)*(.82+.30*n+.14*g); kl=mix(kl,vec3(.030),.35*smoothstep(1.5,.2,abs(op-1.15))*(.5+.5*n)); float dek=asf;
 float lijn=smoothstep(fw,0.,abs(rnd+.22)-.07); kl=mix(kl,vec3(.78),lijn*.92); dek=max(dek,lijn);
 float kb=smoothstep(.0,.02,rnd)*step(.02,vK); float ruit=step(.5,fract(vB.y/3.2)); vec3 kk=mix(vec3(.80),vec3(.60,.035,.03),ruit)*(.88+.18*n); kl=mix(kl,kk,kb); dek=max(dek,kb); if(rnd>.0&&vK<.02)dek=0.;
 float s=vB.y>uLen*.5?vB.y-uLen:vB.y; if(abs(s-9.)<1.2&&rnd<0.){ vec2 q=floor(vec2(vB.x,s)/.6); kl=mix(vec3(.02),vec3(.82),mod(q.x+q.y,2.)); dek=1.; }
 if(s<8.&&s>-14.&&rnd<-.3){ float v=mod(-s+.6,4.8); float ln=abs(abs(vB.x)-1.7); if((v<.14&&ln<.95)||(v<1.1&&abs(ln-.9)<.07)){ kl=vec3(.8); dek=1.; } }
 if(dek<.5)discard; diffuseColor.rgb=kl;`,
    fRough: 'roughnessFactor=mix(.86,.35,uWet);',
  });
  const vraag = doekTex(256, 256, (g, w) => {
    g.fillStyle = '#0b3f9e';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#fff';
    g.lineWidth = 12;
    g.beginPath();
    g.roundRect(20, 20, w - 40, w - 40, 26);
    g.stroke();
    g.fillStyle = '#ffd24a';
    g.font = '900 190px Overpass,Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', w / 2, w / 2 + 14);
  });
  mKist = patch(new T.MeshStandardMaterial(), {
    key: 'kartkist',
    uniforms: { tV: { value: vraag } },
    vHead: 'varying vec2 vT;',
    vBegin: 'vT=uv;',
    fHead: 'uniform sampler2D tV; varying vec2 vT; vec3 kv;',
    fColor: 'kv=texture2D(tV,vT).rgb; diffuseColor.rgb=kv;',
    fRough: 'roughnessFactor=.18;',
    fEmis: 'totalEmissiveRadiance+=kv*mix(.10,.55,uNight);',
  });
  mPlaat = patch(
    new T.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }),
    {
      key: 'kartplaat',
      vHead: 'varying vec2 vT;',
      vBegin: 'vT=uv;',
      fHead: 'varying vec2 vT; float pv;',
      fColor:
        'vec2 q=vec2(abs(vT.x-.5)*2.,vT.y); pv=step(.52,fract(q.y*3.-uTime*2.4+q.x*.9))*step(q.x,.86); diffuseColor.rgb=mix(vec3(.02,.05,.12),vec3(1.,.62,.05),pv); if(q.x>.93)diffuseColor.rgb=vec3(.8);',
      fEmis: 'totalEmissiveRadiance+=vec3(1.,.50,.03)*pv*1.1;',
    }
  );
}
/** Het wegdek: per rij de hoogste grond in de buurt, daarna glad gemaakt. Zo steekt er niets doorheen en rijden de karts over precies dit vlak. */
const KX = [-1.24, -1.18, -1, -0.72, -0.36, 0, 0.36, 0.72, 1, 1.18, 1.24],
  KM = KX.length;
let dek = null;
const opzij = (p, j) => {
  const X = KX[j],
    a = Math.abs(X);
  return a > 1 ? Math.sign(X) * (p.w + (a > 1.2 ? 0.95 : 0.75)) : X * p.w;
};
function meetRij(i) {
  const p = baan.P[i],
    R = dek.R;
  for (let j = 0; j < KM; j++) {
    const o = opzij(p, j);
    let m = -1e9;
    for (const [a, b] of [
      [0, 0],
      [-0.7, 0],
      [0.7, 0],
      [0, -0.5],
      [0, 0.5],
    ]) {
      const x = p.x - p.tz * (o + b) + p.tx * a,
        z = p.z + p.tx * (o + b) + p.tz * a,
        g = ground(x, z, p.y + 1.2);
      const goed = Math.abs(g.h - p.y) < 0.9 && !(g.c === 17 && !g.deck);
      if (goed) m = Math.max(m, g.h);
      if (!a && !b) dek.G[i * KM + j] = goed ? g.h : p.y;
    }
    R[i * KM + j] = m > -1e8 ? m : p.y;
  }
}
function maakRij(i) {
  const { P, N } = baan,
    { R, H, G: Gr, A } = dek,
    p = P[i],
    rij = d => ((i + d + N) % N) * KM;
  let bocht = 0;
  for (const d of [-6, -3, 0, 3, 6]) bocht = Math.max(bocht, Math.abs(bij(i + d).k));
  const kerb = bocht > 0.022 ? 1 : 0;
  let as = 0;
  for (let d = -3; d <= 3; d++) as += bij(i + d).asf / 7;
  let anders = false;
  for (let j = 0; j < KM; j++) {
    let s = 0;
    for (let d = -2; d <= 2; d++) {
      let m = -1e9;
      for (let e = -2; e <= 2; e++) m = Math.max(m, R[rij(d + e) + j]);
      s += m / 5;
    }
    const X = Math.abs(KX[j]),
      g = Gr[i * KM + j];
    let h = g + (s - g) * as + 0.035 + p.op + (X > 1 && X < 1.2 && kerb ? 0.03 : 0);
    if (X > 1.2) h = g - 0.12;
    const n = i * KM + j;
    if (Math.abs(H[n] - h) > 0.004) {
      H[n] = h;
      anders = true;
    }
    A[n] = kerb;
  }
  return anders;
}
function strook() {
  const { P, N, L } = baan,
    n = (N + 1) * KM,
    p = new Float32Array(n * 3),
    b = new Float32Array(n * 4),
    nr = new Float32Array(n * 3),
    ix = [];
  dek = {
    R: new Float32Array(N * KM),
    G: new Float32Array(N * KM),
    H: new Float32Array(N * KM),
    A: new Float32Array(n),
    i: 0,
  };
  for (let i = 0; i < N; i++) meetRij(i);
  for (let i = 0; i < N; i++) maakRij(i);
  for (let i = 0; i <= N; i++)
    for (let j = 0; j < KM; j++) {
      const q = P[i % N],
        o = opzij(q, j),
        [x, z] = naast(q, o),
        k = i * KM + j;
      p[k * 3] = x;
      p[k * 3 + 1] = dek.H[(i % N) * KM + j];
      p[k * 3 + 2] = z;
      nr[k * 3 + 1] = 1;
      b.set([o, (i * L) / N, q.w, q.asf], k * 4);
      if (i === N) dek.A[k] = dek.A[j];
      if (i < N && j < KM - 1) ix.push(k, k + KM, k + 1, k + 1, k + KM, k + KM + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', (dek.pos = new T.BufferAttribute(p, 3)));
  g.setAttribute('normal', new T.BufferAttribute(nr, 3));
  g.setAttribute('aB', (dek.b = new T.BufferAttribute(b, 4)));
  g.setAttribute('aK', new T.BufferAttribute(dek.A, 1));
  g.setIndex(ix);
  g.computeBoundingSphere();
  baan.uLen.value = L;
  const M = new T.Mesh(g, mBaan);
  M.material.side = T.DoubleSide;
  M.receiveShadow = true;
  return M;
}
/** wat voor grond ligt hier: klinkers blijven zichtbaar, over de trambaan ligt de baan iets hoger */
function soort(p) {
  const c = [-0.6, 0, 0.6].map(f => {
    const [x, z] = naast(p, p.w * f);
    return ground(x, z, p.y + 1.2);
  });
  p.st = c.filter(g => g.c === 2 || g.c === 14).length > 1 ? 0 : 1;
  p.sp = c.some(g => g.c === 19) ? 1 : 0;
}
function dekSoort(p) {
  let a = 0,
    s = 0;
  for (let j = -7; j <= 7; j++) a += bij(p.i + j).st;
  for (let j = -4; j <= 4; j++) s = Math.max(s, bij(p.i + j).sp * Math.min(1, (5 - Math.abs(j)) / 3));
  p.asf = a > 7 ? 1 : 0;
  p.op = s * 0.17;
}
/** Bij het bouwen staat alleen de stad bij de start klaar, verderop is de hoogte dan grof (soms anderhalve meter mis: de baan lag onder het gras).
    Zodra een stuk geladen is krijgt het zijn echte hoogte, en alles wat erop staat schuift mee */
function meetHoogte(p) {
  if (!tegelOp(p.x, p.z)) return;
  const g = ground(p.x, p.z, p.y + 2);
  if (Math.abs(g.h - p.y) < 3 && !(g.c === 17 && !g.deck)) p.y = g.h;
}
let opRij = new Map();
const hecht = (i, f) => {
  (opRij.get(i) || opRij.set(i, []).get(i)).push(f);
};
/** steekt er aan één kant een muur of zuil in de baan, dan schuift de lijn daar vloeiend opzij (hoogstens 2,5 meter). Zo blijft een baan die vanzelf uit de kaart komt vrij */
function ontwijk(p) {
  if (!tegelOp(p.x, p.z)) return;
  let L = null,
    R = null;
  for (let o = -p.w + 0.2; o <= p.w - 0.19; o += 0.4) {
    const [x, z] = naast(p, o);
    if (collide({ x, z }, 0.3, p.y + 0.15, 1.1, undefined, true)) {
      L ??= o;
      R = o;
    }
  }
  if (L === null) return;
  const s = L > 0.3 ? -(p.w - L + 0.3) : R < -0.3 ? p.w + R + 0.3 : 0; // muur rechts: naar links, en andersom; midden in de baan blijft zo
  if (Math.abs(s) < 0.6) return;
  const doel = clamp((p.d || 0) + s, -2.5, 2.5);
  for (let j = -9; j <= 9; j++) {
    const q = bij(p.i + j),
      d = doel * (0.5 + 0.5 * Math.cos((PI * j) / 10));
    if (Math.abs(d) <= Math.abs(q.d || 0)) continue;
    const e = d - (q.d || 0);
    q.d = d;
    q.x -= q.tz * e;
    q.z += q.tx * e;
    q.verlegd = true;
  }
}
/** in sommige steden loopt een baan vlak langs of door een muurtje: onthoud dan waar er wel ruimte is (voor de computerkarts) */
function meetVrij(p) {
  if (!tegelOp(p.x, p.z)) return;
  const R = Math.max(1, p.w - 1),
    vrij = [];
  let dicht = 0;
  for (let o = -R; o <= R + 0.01; o += R / 4) {
    const [x, z] = naast(p, o),
      d = collide({ x, z }, 0.8, p.y + 0.15, 1.1, undefined, true);
    if (d) dicht++;
    vrij.push(d ? null : o);
  }
  p.om = undefined;
  if (!dicht) return;
  let beste = 0,
    run = [];
  for (const o of [...vrij, null]) {
    if (o !== null) {
      run.push(o);
      continue;
    }
    const s = run.length && run.length * 10 - Math.abs(run[run.length >> 1]);
    if (s > beste) {
      beste = s;
      p.om = run[run.length >> 1];
    }
    run = [];
  }
} /* het midden van de breedste vrije strook */
/** de stad laadt onderweg bij: het wegdek rij voor rij opnieuw opmeten */
export function herstelDek(n = 8) {
  if (!dek?.pos) return;
  const { N } = baan;
  let vuil = false;
  for (let q = 0; q < n; q++) {
    const i = (dek.i = (dek.i + 1) % N),
      a = bij(i - 9);
    meetHoogte(bij(i));
    ontwijk(bij(i));
    soort(bij(i));
    meetVrij(bij(i));
    meetRij(i);
    const oud = a.asf;
    dekSoort(a);
    if (oud !== a.asf) {
      for (const r of a.i ? [a.i] : [0, N]) for (let j = 0; j < KM; j++) dek.b.array[(r * KM + j) * 4 + 3] = a.asf;
      dek.b.needsUpdate = true;
    }
    if (a.verlegd) {
      a.verlegd = false;
      vuil = true;
      for (const r of a.i ? [a.i] : [0, N])
        for (let j = 0; j < KM; j++) {
          const [x, z] = naast(a, opzij(a, j));
          dek.pos.array[(r * KM + j) * 3] = x;
          dek.pos.array[(r * KM + j) * 3 + 2] = z;
        }
    }
    if (maakRij(a.i)) {
      vuil = true;
      for (const f of opRij.get(a.i) || []) f();
      for (const r of a.i ? [a.i] : [0, N])
        for (let j = 0; j < KM; j++) dek.pos.array[(r * KM + j) * 3 + 1] = dek.H[a.i * KM + j];
    }
  }
  if (vuil) dek.pos.needsUpdate = true;
}
/** hoogte van het wegdek bij een plek op de baan (uitkomst van plekOpBaan), of de gewone grond h ernaast */
export function wegHoogte(q, h, y = q.p.y) {
  if (!dek) return h;
  const o = Math.abs(q.opzij),
    w = q.p.w;
  if (o > w + 0.75) return h;
  const s = Math.sign(q.opzij),
    X = o > w ? s * (1 + ((o - w) / 0.75) * 0.18) : q.opzij / w;
  let j = 1;
  while (j < KM - 3 && KX[j + 1] < X) j++;
  const u = clamp((X - KX[j]) / (KX[j + 1] - KX[j]), 0, 1),
    t = clamp(q.langs / ST, -1, 1),
    a = q.i * KM + j,
    b = ((q.i + (t < 0 ? -1 : 1) + baan.N) % baan.N) * KM + j,
    H = dek.H,
    e = Math.abs(t),
    r = (H[a] * (1 - u) + H[a + 1] * u) * (1 - e) + (H[b] * (1 - u) + H[b + 1] * u) * e;
  return Math.abs(r - y) > 1.4 && Math.abs(h - y) < Math.abs(r - y) ? h : r;
}
export const hoogteOp = (x, z, i, y) => wegHoogte(plekOpBaan(x, z, i, 6), ground(x, z, (y ?? bij(i).y) + 1.1).h, y);
/** ligt dit punt op de rijbaan? (rand = extra ruimte ernaast) */
let vakken = null;
function maakVakken() {
  vakken = new Map();
  for (const p of baan.P) {
    const k = Math.floor(p.x / 8) * 9973 + Math.floor(p.z / 8);
    (vakken.get(k) || vakken.set(k, []).get(k)).push(p);
  }
}
export function opBaan(x, z, y, rand = 0.5) {
  if (!vakken) return false;
  const a = Math.floor(x / 8),
    b = Math.floor(z / 8);
  for (let i = a - 1; i <= a + 1; i++)
    for (let j = b - 1; j <= b + 1; j++)
      for (const p of vakken.get(i * 9973 + j) || []) {
        const dx = x - p.x,
          dz = z - p.z;
        if (
          Math.abs(dx * p.tx + dz * p.tz) < 1.3 &&
          Math.abs(-dx * p.tz + dz * p.tx) < p.w + rand &&
          (y == null || Math.abs(y - p.y) < 3)
        )
          return true;
      }
  return false;
}
/** bochtbord: gezien door wie eraan komt wijzen de pijlen naar rechts (kant 1) of naar links (kant -1) */
export function bochtBord(kant) {
  const b = new GB().mat(0.4, 0.7).col([0.62, 0.64, 0.67]);
  for (const s of [-1.05, 1.05]) b.at(0.05, 0.55, s).box(0.07, 1.1, 0.07);
  b.mat(0.55, 0, 0).col([0.86, 0.87, 0.88]).at(0.01, 0.86, 0).box(0.05, 0.94, 2.6);
  b.col([0.72, 0.02, 0.02]).at(-0.004, 0.86, 0).box(0.05, 0.84, 2.5);
  b.col([0.95, 0.95, 0.95]).mat(0.5, 0, 1);
  for (const z of [-0.8, 0, 0.8])
    for (const s of [-1, 1]) b.at(-0.036, 0.86 + s * 0.17, kant * z, s * kant * 0.82).box(0.014, 0.16, 0.52);
  return b.build();
}
let gKist, gMunt, gPlaat, gSchans, gBord, gBand, gBoog, mBoog;
function vormen() {
  if (gKist) return;
  gKist = new T.BoxGeometry(1.15, 1.15, 1.15);
  gPlaat = new T.PlaneGeometry(3.4, 5).rotateX(-PI / 2).rotateY(-PI / 2);
  gMunt = new GB()
    .col([0.95, 0.62, 0.06])
    .mat(0.22, 0.9, 0)
    .at(0, 0, 0, PI / 2)
    .cyl(0.42, 0.42, 0.09, 22)
    .at()
    .col([1, 0.74, 0.14])
    .tor(0.38, 0.055, 6, 26);
  for (const s of [-1, 1])
    gMunt
      .at(0, 0, s * 0.045)
      .col([0.72, 0.42, 0.03])
      .box(0.07, 0.34, 0.02)
      .at(-0.11, 0, s * 0.045)
      .box(0.06, 0.34, 0.02)
      .at(0.11, 0, s * 0.045)
      .box(0.06, 0.34, 0.02);
  gMunt = gMunt.build();
  {
    const b = new GB().mat(0.7).col([0.045, 0.1, 0.28]);
    const R = [],
      n = 8;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        y = 0.92 * t * t * (3 - 2 * t) * 0.75 + 0.23 * t;
      R.push([
        [-2.4 + 4.8 * t, y + 0.02, -2.6],
        [-2.4 + 4.8 * t, y + 0.02, 2.6],
      ]);
    }
    b.grid(R, 0);
    for (let i = 0; i < 4; i++) {
      const t = 0.22 + i * 0.2,
        y = 0.92 * t * t * (3 - 2 * t) * 0.75 + 0.23 * t + 0.06;
      b.col([1, 0.62, 0.05]).mat(0.5, 0, 2.6);
      for (const s of [-1, 1]) b.at(-2.4 + 4.8 * t - 0.18, y, s * 0.62, 0, s * 0.62, 0.18).box(0.2, 0.03, 1.5);
    }
    b.col([0.75, 0.75, 0.77]).mat(0.4, 0.7);
    for (const s of [-2.62, 2.62]) b.bar(-2.4, 0.05, s, 2.4, 0.95, s, 0.05);
    b.col([0.05, 0.06, 0.08]).mat(0.6, 0.3).at(2.36, 0.46, 0).box(0.08, 0.92, 5.2);
    gSchans = b.build();
  }
  gBord = [bochtBord(1), bochtBord(-1)];
  {
    const b = new GB();
    for (let i = 0; i < 3; i++)
      for (let y = 0; y < 3; y++)
        b.mat(0.92)
          .col(y === 1 ? [0.7, 0.7, 0.69] : [0.022, 0.023, 0.026])
          .at(0, 0.13 + y * 0.25, (i - 1) * 0.64, PI / 2)
          .tor(0.21, 0.115, 8, 16);
    gBand = b.build();
  }
  mBoog = new T.MeshBasicMaterial({
    map: doekTex(1024, 128, (g, w, h) => {
      g.fillStyle = '#0b3f9e';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < 6; x++)
        for (let y = 0; y < 4; y++)
          if ((x + y) & 1) {
            g.fillStyle = '#fff';
            g.fillRect(x * 32, y * 32, 32, 32);
            g.fillRect(w - 32 - x * 32, y * 32, 32, 32);
          }
      g.fillStyle = '#fff';
      g.font = '900 84px Overpass,Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${String(STAD.naam || '').toUpperCase()} KART`.trim(), w / 2, h / 2 + 8, 600);
    }),
  });
}
export function startBoog(p) {
  const w = p.w + 1.5,
    g = new T.Group(),
    b = new GB();
  for (const s of [-1, 1]) {
    b.mat(0.4, 0.8).col([0.55, 0.57, 0.6]);
    for (const [a, c] of [
      [-0.28, -0.28],
      [0.28, -0.28],
      [-0.28, 0.28],
      [0.28, 0.28],
    ])
      b.bar(a, 0, s * w + c, a, 6.2, s * w + c, 0.035);
    for (let y = 0; y < 6; y++) {
      b.bar(-0.28, y, s * w - 0.28, 0.28, y + 1, s * w - 0.28, 0.018)
        .bar(-0.28, y, s * w + 0.28, 0.28, y + 1, s * w + 0.28, 0.018)
        .bar(-0.28, y + 1, s * w - 0.28, -0.28, y, s * w + 0.28, 0.018);
    }
    b.mat(0.8)
      .col([0.25, 0.26, 0.28])
      .at(0, 0.12, s * w)
      .box(1.1, 0.24, 1.1);
  }
  b.mat(0.5, 0.4)
    .col([0.05, 0.07, 0.12])
    .at(0, 5.6, 0)
    .box(0.42, 1.12, w * 2 + 0.7);
  b.col([0.04, 0.045, 0.05]).at(-0.26, 4.72, 0).box(0.16, 0.5, 3.1);
  const m = new T.Mesh(b.build(), propMat());
  m.castShadow = true;
  g.add(m);
  for (const s of [-1, 1]) {
    const d = new T.Mesh(new T.PlaneGeometry(Math.min(w * 2, 8.4), 1.02), mBoog);
    d.position.set(s * 0.23, 5.6, 0);
    d.rotation.y = (s * PI) / 2;
    g.add(d);
  }
  baan.lampen = [];
  for (let i = 0; i < 4; i++) {
    const l = new T.Mesh(new T.CircleGeometry(0.19, 20), new T.MeshBasicMaterial({ color: 0x1a0a0a }));
    l.position.set(-0.35, 4.72, (i - 1.5) * 0.7);
    l.rotation.y = -PI / 2;
    g.add(l);
    baan.lampen.push(l);
  }
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = p.h;
  return g;
}

/** bij het laden: van elk materiaal van de baan alvast een exemplaar in beeld zetten, zodat de videokaart het niet pas tijdens het kiezen of rijden hoeft te bouwen */
export function warmBaan(sc) {
  stoffen();
  vormen();
  const g = new T.Group();
  g.visible = false;
  for (const [geo, m] of [
    [gBord[0], propMat()],
    [gBand, propMat()],
    [gSchans, propMat()],
    [gMunt, propMat()],
    [gKist, mKist],
    [gPlaat, mPlaat],
  ]) {
    const v = new Veel(geo, m, 1);
    v.zet(0, 0, -50, 0, 0);
    v.klaar(1);
    g.add(v);
  }
  sc.add(g);
}
export function bouwBaan(def, sc) {
  scene = sc;
  ruimBaan();
  stoffen();
  vormen();
  const q = lijn(def);
  baan.def = def;
  baan.id = def.id;
  baan.N = q.N;
  baan.L = q.L;
  const P = (baan.P = draaiStart(q.P, q.N, q.L)),
    N = baan.N;
  omheen(def.id, P);
  let y = ground(P[0].x, P[0].z).h;
  for (let r = 0; r < 2; r++)
    for (const p of P) {
      const g = ground(p.x, p.z, y + 1.3);
      y = p.y = r && (Math.abs(g.h - y) > 1.6 || (g.c === 17 && !g.deck)) ? y : g.h;
    }
  for (const p of P) ontwijk(p);
  for (const p of P) {
    p.verlegd = false;
    soort(p);
    meetVrij(p);
  }
  for (const p of P) dekSoort(p);
  maakVakken();
  groep = new T.Group();
  scene.add(groep);
  groep.add(strook());
  const boog = startBoog(bij(5));
  groep.add(boog);
  opRij = new Map();
  hecht(bij(5).i, () => {
    boog.position.y = bij(5).y;
  });
  // rustige stukken voor schansen en platen, bochten voor borden
  const recht = (i, r) => {
      let k = 0;
      for (let j = -r; j <= r; j++) k = Math.max(k, Math.abs(bij(i + j).k));
      return k;
    },
    vrij = (i, L, r) => L.every(o => Math.min(Math.abs(o.i - i), N - Math.abs(o.i - i)) > r),
    kruising = v =>
      [-3, 0, 3].some(d => {
        const p = bij(v + d);
        return P.some(
          q =>
            Math.abs(q.y - p.y) < 3 &&
            Math.min(Math.abs(q.i - p.i), N - Math.abs(q.i - p.i)) > 25 &&
            Math.hypot(q.x - p.x, q.z - p.z) < p.w + q.w + 2
        );
      }),
    /* geen schans waar de baan zichzelf kruist: van opzij rijd je er tegenop */ S = (baan.schansen = []),
    PL = (baan.platen = []),
    K = (baan.kisten = []),
    C = (baan.munten = []);
  const nS = Math.max(1, Math.round(baan.L / 620)),
    nP = Math.round(baan.L / 230),
    nK = Math.max(3, Math.round(baan.L / 290));
  for (let t = 0; t < nS; t++) {
    const m = Math.round((N * (t + 0.62)) / nS);
    for (let d = 0; d < N / nS / 2; d++) {
      const i = [m + d, m - d]
        .map(v => (v + N) % N)
        .find(v => v > 45 && v < N - 45 && recht(v, 14) < 0.013 && bij(v).w > 3.1 && vrij(v, S, 60) && !kruising(v));
      if (i !== undefined) {
        const p = P[i];
        S.push({ i, dy: 0, x: p.x, y: hoogteOp(p.x, p.z, p.i), z: p.z, h: p.h, tx: p.tx, tz: p.tz });
        break;
      }
    }
  }
  for (let t = 0; t < nK; t++) {
    const m = Math.round((N * (t + 0.42)) / nK);
    for (let d = 0; d < 40; d++) {
      const i = (m + (d & 1 ? -1 : 1) * (d >> 1) + N) % N;
      if (recht(i, 5) > 0.03 || !vrij(i, S, 16)) continue;
      const p = P[i],
        n = p.w > 4.6 ? 5 : p.w > 3.4 ? 4 : 3,
        b = ((p.w - 0.9) * 2) / (n - 1);
      for (let j = 0; j < n; j++) {
        const [x, z] = naast(p, -p.w + 0.9 + b * j);
        K.push({ i, dy: 1.05, x, z, y: hoogteOp(x, z, p.i) + 1.05, weg: 0, f: j });
      }
      break;
    }
  }
  for (let t = 0; t < nP; t++) {
    const m = Math.round((N * (t + 0.8)) / nP);
    for (let d = 0; d < 30; d++) {
      const i = (m + d) % N;
      if (i < 24 || recht(i, 4) > 0.035 || !vrij(i, S, 14) || !vrij(i, K, 9) || !vrij(i, PL, 24)) continue;
      const p = P[i],
        [x, z] = naast(p, ((t % 3) - 1) * Math.max(0, p.w - 2));
      PL.push({ i, dy: 0, x, z, y: hoogteOp(x, z, p.i), h: p.h });
      break;
    }
  }
  for (let i = 26; i < N - 8; i += 44) {
    if (!vrij(i, K, 8) || !vrij(i, S, 9)) continue;
    const o = clamp(-Math.sign(bij(i + 4).k) * bij(i).w * 0.55 || ((i / 44) & 1 ? 1 : -1) * bij(i).w * 0.5, -4, 4);
    for (let j = 0; j < 4; j++) {
      const p = bij(i + j * 2),
        [x, z] = naast(p, o);
      C.push({ i: p.i, dy: 0.75, x, z, y: hoogteOp(x, z, p.i) + 0.75, weg: 0 });
    }
  }
  // borden en banden aan de buitenkant van de bochten; daar houdt een zachte rand de karts binnen
  const bord = [],
    band = [];
  for (const p of P) p.wal = 0;
  for (let i = 0; i < N; i++) {
    const p = P[i];
    if (Math.abs(p.k) < 0.034) continue;
    const s = Math.sign(p.k);
    /* k > 0 = linksom: buitenkant rechts */ for (let d = -4; d <= 3; d++) bij(i + d).wal = s;
  }
  for (let i = 0; i < N; i++) {
    const p = P[i];
    if (!p.wal) continue;
    const o = p.wal * (p.w + 1.5),
      [x, z] = naast(p, o),
      g = ground(x, z, p.y + 1.2);
    if (Math.abs(g.h - p.y) > 0.8 || (g.c === 17 && !g.deck)) continue;
    if (i % 4 === 0) bord.push([x, g.h, z, p.h + p.wal * -0.35, 1, p.wal, p]);
    else if (i % 4 === 2) band.push([x, g.h, z, p.h + PI / 2, 1, 0, p]);
  }
  const veel = (g, m, L, f) => {
    if (!L.length) return null;
    const v = new Veel(g, m, L.length);
    L.forEach((q, i) => f(v, q, i));
    v.klaar(L.length);
    groep.add(v);
    delen.push(v);
    return v;
  };
  /* wat vast op de baan staat krijgt later zijn echte hoogte: borden en banden van de grond ernaast, de rest van het wegdek */
  const schuif = (v, L, extra) =>
    L.forEach((q, i) =>
      hecht(q.i, () => {
        q.y = hoogteOp(q.x, q.z, q.i) + q.dy;
        if (v) {
          v.zet(i, q.x, q.y + extra, q.z, q.h);
          v.klaar(L.length);
        }
      })
    );
  const staand = (v, L, draai) =>
    L.forEach((q, i) =>
      hecht(q[6].i, () => {
        q[1] = ground(q[0], q[2], q[6].y + 1.2).h;
        v.zet(i, q[0], q[1], q[2], q[3] + draai);
        v.klaar(L.length);
      })
    );
  for (const k of [0, 1]) {
    const L = bord.filter(q => q[5] < 0 === !k),
      v = veel(gBord[k], propMat(), L, (v, q, i) => v.zet(i, q[0], q[1], q[2], q[3]));
    if (v) staand(v, L, 0);
  }
  /* buitenkant links = bocht naar rechts */ const bd = veel(gBand, propMat(), band, (v, q, i) =>
    v.zet(i, q[0], q[1], q[2], q[3] + PI / 2)
  );
  if (bd) staand(bd, band, PI / 2);
  schuif(
    veel(gSchans, propMat(), S, (v, q, i) => v.zet(i, q.x, q.y, q.z, q.h)),
    S,
    0
  );
  const pl = veel(gPlaat, mPlaat, PL, (v, q, i) => v.zet(i, q.x, q.y + 0.03, q.z, q.h));
  if (pl) pl.castShadow = false;
  schuif(pl, PL, 0.03);
  schuif(null, K, 0);
  schuif(null, C, 0); /* kisten en munten zet stapBaan elk beeld opnieuw */
  baan.vK = veel(gKist, mKist, K, (v, q, i) => v.zet(i, q.x, q.y, q.z, 0));
  baan.vM = veel(gMunt, propMat(), C, (v, q, i) => v.zet(i, q.x, q.y, q.z, 0));
  const vak = new Set();
  for (const p of P)
    for (let l = 0; l < ST; l += 0.6)
      for (let o = -p.w - 1.3; o <= p.w + 1.3; o += 0.6) {
        let [x, z] = naast(p, o);
        x += p.tx * l;
        z += p.tz * l;
        vak.add(Math.floor(x) * 8192 + Math.floor(z));
      }
  baan.vak = vak;
  G.geenGras = (x, z) => vak.has(Math.floor(x) * 8192 + Math.floor(z));
  G.grasNieuw?.();
  G.kartTrackPts = P.filter(p => p.i % 3 === 0).map(p => [p.x, p.z]);
  return baan;
}
export function ruimBaan() {
  if (groep) {
    scene.remove(groep);
    groep.traverse(o => {
      if (o.isMesh && !o.isVeel && o.geometry !== undefined) o.geometry.dispose();
    });
    for (const v of delen) v.geometry.dispose?.();
    groep = null;
    delen = [];
  }
  dek = vakken = null;
  opRij = new Map();
  baan.P = [];
  baan.N = 0;
  if (G.geenGras) {
    G.geenGras = null;
    G.grasNieuw?.();
  }
  G.kartTrackPts = null;
}
/** draaiende kisten en munten; wat net gepakt is komt na een poosje terug */
export function stapBaan(dt) {
  const t = G.time;
  for (const [L, v, sn] of [
    [baan.kisten, baan.vK, 1.5],
    [baan.munten, baan.vM, 3],
  ]) {
    if (!v || !L.length) continue;
    L.forEach((q, i) => {
      if (q.weg > 0) q.weg -= dt;
      const s = q.weg > 0 ? 0.0001 : Math.min(1, (q.s = Math.min(1, (q.weg > -1 ? q.s || 0 : 1) + dt * 3)));
      if (q.weg > 0) q.s = 0;
      v.zet(i, q.x, q.y + Math.sin(t * 2.2 + i) * 0.08, q.z, t * sn + i * 0.7, s);
    });
    v.klaar(L.length);
  }
}
/** hoogte van een schans op deze plek, of 0 */
export function schansHoogte(x, z) {
  for (const s of baan.schansen) {
    const dx = x - s.x,
      dz = z - s.z,
      u = dx * s.tx + dz * s.tz,
      v = -dx * s.tz + dz * s.tx;
    if (u > -2.4 && u < 2.4 && Math.abs(v) < 2.7) {
      const t = (u + 2.4) / 4.8;
      return 0.92 * t * t * (3 - 2 * t) * 0.75 + 0.23 * t;
    }
  }
  return 0;
}

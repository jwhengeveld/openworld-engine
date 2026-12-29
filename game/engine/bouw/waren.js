// Waren: gescande en zelfgemaakte spullen (kaas, fruit, schoenen, potten ...) uit een textuurvel. Een Spul plakt ze samen met hout, buizen en doek tot een model.
import * as T from 'three';
import { G, bin, texture, patch, perDing } from '../kern/core.js';
let H = null,
  P,
  N,
  W,
  I,
  vel = null,
  mat = null;
const V = T.Vector3,
  Q = new T.Quaternion(),
  E = new T.Euler(),
  M = new T.Matrix4(),
  K = new T.Matrix4(),
  p = new V(),
  s = new V();
/** breedte, hoogte en diepte van waar n in meters */
export const maat = n => H[n].slice(6, 9),
  /** zegt of er een waar met naam n bestaat */
  heeft = n => !!H?.[n],
  /** geeft de lijst met alle waren en hun gegevens */
  waren = () => H,
  /** geeft het textuurvel van de waren */
  warenVel = () => vel; // breedte, hoogte, diepte in meters
/** laadt de modellen en textuur van de waren en de benodigde lettertypen */
export async function laadWaren() {
  const F = f => document.fonts?.load(f).catch(() => 0);
  const [b, t] = await Promise.all([
    bin('waren'),
    texture('tex/waren.webp', { clamp: true, max: G.mobile || G.qn === 'laag' ? 2048 : 4096, aniso: 4 }),
    F('40px "Caveat Brush"'),
    F('900 40px Overpass'),
  ]);
  vel = t;
  const n = new DataView(b).getUint32(0, true);
  H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  let v = 0,
    i = 0,
    o = 4 + n;
  for (const k in H) {
    v = Math.max(v, H[k][9] + H[k][10]);
    i = Math.max(i, H[k][11] + H[k][12]);
  }
  const pak = (S, m) => {
    const a = new S(b.slice(o, o + m * S.BYTES_PER_ELEMENT));
    o += m * S.BYTES_PER_ELEMENT;
    return a;
  };
  P = pak(Int16Array, v * 3);
  N = pak(Int8Array, v * 3);
  W = pak(Uint16Array, v * 2);
  I = pak(Uint16Array, i);
  if (G.q?.simpel) for (const k in H) lichter(H[k]);
}
/** telefoonstand: van ieder licht model de hoekpunten die dicht bij elkaar liggen samennemen, tot hooguit een paar honderd driehoeken */
function lichter(d) {
  const v0 = d[9],
    i0 = d[11],
    ni = d[12];
  if (ni < 600) return;
  let gr = 0;
  for (let i = 0; i < d[10] * 3; i++) gr = Math.max(gr, Math.abs(P[v0 * 3 + i]));
  const cel = (gr * 2) / 13,
    wie = new Map(),
    naar = new Uint16Array(d[10]);
  for (let i = 0; i < d[10]; i++) {
    const o = (v0 + i) * 3,
      k =
        (Math.round(P[o] / cel) + 64) * 16384 +
        (Math.round(P[o + 1] / cel) + 64) * 128 +
        Math.round(P[o + 2] / cel) +
        64,
      a = wie.get(k);
    if (a === undefined) wie.set(k, i);
    naar[i] = a ?? i;
  }
  let n = 0;
  for (let i = 0; i < ni; i += 3) {
    const a = naar[I[i0 + i]],
      b = naar[I[i0 + i + 1]],
      c = naar[I[i0 + i + 2]];
    if (a !== b && b !== c && a !== c) {
      I[i0 + n++] = a;
      I[i0 + n++] = b;
      I[i0 + n++] = c;
    }
  }
  d[12] = n;
}
/** soorten oppervlak: 0 verf en plastic, 1 waar uit het vel, 2 bedrukt (borden en kaartjes), 3 gestreept zeildoek, 4 hout, 5 effen doek, 6 kunstgras, 7 verzinkt staal, 8 lamp, 9 glad metaal, 10 bedrukt doek, 11 waar in een andere kleur */
export const VERF = 0,
  DRUK = 2,
  ZEIL = 3,
  HOUT = 4,
  DOEK = 5,
  GRAS = 6,
  STAAL = 7,
  LAMP = 8,
  GLAD = 9,
  VLAG = 10,
  TINT = 11;
/** hoeveel hoekpunten kost een waar? */ export const punten = (n, ver = true) => H?.[n]?.[ver ? 10 : 1] || 0;
/** bouwer die waren, planken, buizen en doek samenvoegt tot één model */
export class Spul {
  /** ver: de lichte modellen gebruiken */ constructor(v = 8000, ver = false) {
    this.ver = ver || !!G.q?.simpel;
    this.n = this.m = 0;
    this.F = new T.Matrix4();
    this.dek = 0;
    this.p = new Float32Array(v * 3);
    this.q = new Int8Array(v * 4);
    this.w = new Float32Array(v * 2);
    this.c = new Uint8Array(v * 4);
    this.k = new Uint8Array(v * 4);
    this.i = new Uint32Array(v * 4);
  }
  ruim(v, i) {
    const nv = this.n + v,
      ni = this.m + i,
      g = (a, f) => {
        const b = new a.constructor(f);
        b.set(a);
        return b;
      };
    if (nv * 3 > this.p.length) {
      const m = Math.max(nv, ((this.p.length / 3) * 1.7) | 0);
      this.p = g(this.p, m * 3);
      this.q = g(this.q, m * 4);
      this.w = g(this.w, m * 2);
      this.c = g(this.c, m * 4);
      this.k = g(this.k, m * 4);
    }
    if (ni > this.i.length) this.i = g(this.i, Math.max(ni, (this.i.length * 1.7) | 0));
  }
  /** alles in f krijgt deze plek en stand erbij */
  op(x, y, z, h, rx, rz, f) {
    const o = this.F.clone();
    E.set(rx, h, rz, 'YXZ');
    this.F.multiply(K.compose(p.set(x, y, z), Q.setFromEuler(E), s.set(1, 1, 1)));
    f();
    this.F.copy(o);
    return this;
  }
  /** een hoekpunt */
  punt(x, y, z, a, b, c, u, v, r, g, l, w, so, ru, me) {
    const i = this.n++,
      e = this.F.elements,
      j = i * 3,
      q = i * 4;
    this.p[j] = e[0] * x + e[4] * y + e[8] * z + e[12];
    this.p[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    this.p[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const X = e[0] * a + e[4] * b + e[8] * c,
      Y = e[1] * a + e[5] * b + e[9] * c,
      Z = e[2] * a + e[6] * b + e[10] * c,
      L = 127 / (Math.hypot(X, Y, Z) || 1);
    this.q[q] = X * L;
    this.q[q + 1] = Y * L;
    this.q[q + 2] = Z * L;
    this.w[i * 2] = u;
    this.w[i * 2 + 1] = v;
    this.c[q] = Math.sqrt(r) * 255;
    this.c[q + 1] = Math.sqrt(g) * 255;
    this.c[q + 2] = Math.sqrt(l) * 255;
    this.c[q + 3] = w * 255;
    this.k[q] = so;
    this.k[q + 1] = ru * 255;
    this.k[q + 2] = me * 255;
    this.k[q + 3] = this.dek * 255;
    return i;
  }
  /** een waar neerzetten; o: rx, rz (kantelen), s (maat), sx/sy/sz, t (tint), ao (schaduw onderin), mid (om het midden draaien) */
  zet(naam, x, y, z, h = 0, o = {}) {
    const d = H?.[naam];
    if (!d) return this;
    const [, , , , ru, me, , hoog] = d,
      [v0, nv, i0, ni] = this.ver ? d.slice(9) : d;
    this.ruim(nv, ni);
    const sc = o.s || 1,
      sx = sc * (o.sx || 1),
      sy = sc * (o.sy || 1),
      sz = sc * (o.sz || 1);
    E.set(o.rx || 0, h, o.rz || 0, 'YXZ');
    K.compose(p.set(x, y, z), Q.setFromEuler(E), s.set(sx, sy, sz));
    if (o.mid) K.multiply(M.makeTranslation(0, -hoog / 2, 0));
    M.multiplyMatrices(this.F, K);
    const e = M.elements,
      t = o.t || [1, 1, 1],
      r = Math.sqrt(t[0]) * 255,
      g = Math.sqrt(t[1]) * 255,
      b = Math.sqrt(t[2]) * 255,
      a0 = o.ao ?? 0.5,
      n0 = this.n,
      R = (o.ru ?? ru) * 255,
      m0 = (o.me ?? me) * 255,
      D = (o.dek ?? this.dek) * 255,
      ix = 1 / (sx * sx),
      iy = 1 / (sy * sy),
      iz = 1 / (sz * sz);
    for (let i = 0; i < nv; i++) {
      const a = (v0 + i) * 3,
        X = P[a] * 2e-5,
        Y = P[a + 1] * 2e-5,
        Z = P[a + 2] * 2e-5,
        j = (n0 + i) * 3,
        q = (n0 + i) * 4,
        A = N[a] * ix,
        B = N[a + 1] * iy,
        C = N[a + 2] * iz;
      this.p[j] = e[0] * X + e[4] * Y + e[8] * Z + e[12];
      this.p[j + 1] = e[1] * X + e[5] * Y + e[9] * Z + e[13];
      this.p[j + 2] = e[2] * X + e[6] * Y + e[10] * Z + e[14];
      const nx = e[0] * A + e[4] * B + e[8] * C,
        ny = e[1] * A + e[5] * B + e[9] * C,
        nz = e[2] * A + e[6] * B + e[10] * C,
        L = 127 / (Math.hypot(nx, ny, nz) || 1);
      this.q[q] = nx * L;
      this.q[q + 1] = ny * L;
      this.q[q + 2] = nz * L;
      const w = (v0 + i) * 2,
        k = (n0 + i) * 2;
      this.w[k] = W[w] / 65535;
      this.w[k + 1] = W[w + 1] / 65535;
      const f = Math.min(1, (Y / hoog) * 1.7);
      this.c[q] = r;
      this.c[q + 1] = g;
      this.c[q + 2] = b;
      this.c[q + 3] = 255 * (a0 + (1 - a0) * f);
      this.k[q] = o.so || 1;
      this.k[q + 1] = R;
      this.k[q + 2] = m0;
      this.k[q + 3] = D;
    }
    if (sx * sy * sz < 0)
      for (let i = 0; i < ni; i += 3) {
        this.i[this.m++] = I[i0 + i] + n0;
        this.i[this.m++] = I[i0 + i + 2] + n0;
        this.i[this.m++] = I[i0 + i + 1] + n0;
      }
    else for (let i = 0; i < ni; i++) this.i[this.m++] = I[i0 + i] + n0;
    this.n += nv;
    return this;
  }
  /** iets uit de bouwdoos (GB) overnemen als verf, staal of lamp */
  gb(b, so = VERF, ao = 1) {
    const n = b.p.length / 3;
    this.ruim(n, b.i.length);
    const n0 = this.n;
    for (let i = 0; i < n; i++) {
      const a = i * 3;
      this.punt(
        b.p[a],
        b.p[a + 1],
        b.p[a + 2],
        b.n[a],
        b.n[a + 1],
        b.n[a + 2],
        b.p[a] + b.p[a + 2],
        b.p[a + 1],
        Math.min(1, b.c[a]),
        Math.min(1, b.c[a + 1]),
        Math.min(1, b.c[a + 2]),
        ao,
        b.r[a + 2] > 0.5 ? LAMP : so,
        b.r[a],
        b.r[a + 1]
      );
    }
    for (const k of b.i) this.i[this.m++] = k + n0;
    return this;
  }
  /** gebogen vlak f(u,v) -> [x,y,z]; o: so, k (kleur), uv(u,v), w(u,v) (hoe los het hangt, of schaduw) */
  vlak(nu, nv, f, { so = DOEK, k = [0.8, 0.8, 0.8], uv = (u, v) => [u, v], w = () => 0, ru = 0.9, me = 0 } = {}) {
    this.ruim((nu + 1) * (nv + 1), nu * nv * 6);
    const n0 = this.n,
      d = 1e-3;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu,
          v = j / nv,
          a = f(u, v),
          b = f(u + d, v),
          c = f(u, v + d),
          e = f(u - d, v),
          g = f(u, v - d),
          X = [b[0] - e[0], b[1] - e[1], b[2] - e[2]],
          Y = [c[0] - g[0], c[1] - g[1], c[2] - g[2]],
          q = uv(u, v);
        this.punt(
          a[0],
          a[1],
          a[2],
          X[1] * Y[2] - X[2] * Y[1],
          X[2] * Y[0] - X[0] * Y[2],
          X[0] * Y[1] - X[1] * Y[0],
          q[0],
          q[1],
          k[0],
          k[1],
          k[2],
          w(u, v),
          so,
          ru,
          me
        );
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = n0 + j * (nu + 1) + i,
          b = a + 1,
          c = a + nu + 1,
          e = c + 1;
        this.i[this.m++] = a;
        this.i[this.m++] = b;
        this.i[this.m++] = e;
        this.i[this.m++] = a;
        this.i[this.m++] = e;
        this.i[this.m++] = c;
      }
    return this;
  }
  /** plank of balk met afgeronde kanten: midden, lengte (x), dikte (y), breedte (z) */
  plank(x, y, z, l, d, b, h = 0, k = [0.4, 0.3, 0.2], o = {}) {
    const { so = HOUT, rx = 0, rz = 0, ru = 0.8, me = 0, ao = 1 } = o,
      band = ((this.n * 7) % 8) / 8,
      v0 = (this.n % 97) / 97,
      c = Math.min(0.004, d * 0.2),
      X = l / 2,
      Y = d / 2,
      Z = b / 2;
    this.ruim(24, 132);
    this.op(x, y, z, h, rx, rz, () => {
      const n0 = this.n,
        id = (sx, sy, sz, a) => n0 + ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + a,
        t = (a, b_, c_) => {
          this.i[this.m++] = a;
          this.i[this.m++] = b_;
          this.i[this.m++] = c_;
        };
      for (const sx of [-1, 1])
        for (const sy of [-1, 1])
          for (const sz of [-1, 1])
            for (let a = 0; a < 3; a++) {
              const px = sx * (a ? X - c : X),
                py = sy * (a === 1 ? Y : Y - c),
                pz = sz * (a === 2 ? Z : Z - c);
              this.punt(
                px,
                py,
                pz,
                a ? 0 : sx,
                a === 1 ? sy : 0,
                a === 2 ? sz : 0,
                so === HOUT ? band + (0.5 + (a === 2 ? sy * 0.46 : sz * 0.44)) / 8 : pz,
                so === HOUT ? v0 + px / 1.3 : px,
                k[0],
                k[1],
                k[2],
                ao,
                so,
                ru,
                me
              );
            }
      const vier = (a, b_, c_, d_, om) => {
        om ? (t(a, c_, b_), t(b_, c_, d_)) : (t(a, b_, c_), t(b_, d_, c_));
      };
      for (const q of [-1, 1]) {
        vier(id(q, -1, -1, 0), id(q, 1, -1, 0), id(q, -1, 1, 0), id(q, 1, 1, 0), q < 0);
        vier(id(-1, q, -1, 1), id(-1, q, 1, 1), id(1, q, -1, 1), id(1, q, 1, 1), q < 0);
        vier(id(-1, -1, q, 2), id(1, -1, q, 2), id(-1, 1, q, 2), id(1, 1, q, 2), q < 0);
      }
      for (const a of [-1, 1])
        for (const b_ of [-1, 1]) {
          vier(id(a, b_, -1, 0), id(a, b_, 1, 0), id(a, b_, -1, 1), id(a, b_, 1, 1));
          vier(id(a, -1, b_, 0), id(a, 1, b_, 0), id(a, -1, b_, 2), id(a, 1, b_, 2));
          vier(id(-1, a, b_, 1), id(1, a, b_, 1), id(-1, a, b_, 2), id(1, a, b_, 2));
          for (const c_ of [-1, 1]) t(id(a, b_, c_, 0), id(a, b_, c_, 1), id(a, b_, c_, 2));
        }
    });
    return this;
  }
  /** bedrukt vlak (r = [u0,v0,u1,v1] op het bordenvel), voorkant naar +x */
  druk(x, y, z, b, h, r, o = {}) {
    this.op(x, y, z, o.h || 0, o.rx || 0, o.rz || 0, () => {
      this.ruim(4, 6);
      const n0 = this.n;
      for (const [Y, Z, u, v] of [
        [-h / 2, b / 2, r[0], r[3]],
        [-h / 2, -b / 2, r[2], r[3]],
        [h / 2, b / 2, r[0], r[1]],
        [h / 2, -b / 2, r[2], r[1]],
      ])
        this.punt(0, Y, Z, 1, 0, 0, u, v, 1, 1, 1, 1, DRUK, o.ru ?? 0.6, 0);
      for (const k of [0, 1, 2, 1, 3, 2]) this.i[this.m++] = n0 + k;
    });
    return this;
  }
  /** overzetten naar een bouwdoos (GB) voor binnen, gespiegeld in z omdat een lokaal andersom ligt; vakcode 14 = waar, 28 = geverfde waar, 15 = bedrukt, 11 = hout, 10 = doek */
  binnen(b) {
    const n0 = b.p.length / 3,
      C = [0, 14, 15, 10, 11, 10, 0, 0, 7, 0, 15, 28];
    for (let i = 0; i < this.n; i++) {
      const a = i * 3,
        q = i * 4,
        w = i * 2,
        so = this.k[q],
        o = (so === 2 || so === 10 ? 1 : 0.35 + (0.65 * this.c[q + 3]) / 255) / 65025;
      b.p.push(this.p[a], this.p[a + 1], -this.p[a + 2]);
      b.n.push(this.q[q] / 127, this.q[q + 1] / 127, -this.q[q + 2] / 127);
      b.c.push(this.c[q] ** 2 * o, this.c[q + 1] ** 2 * o, this.c[q + 2] ** 2 * o);
      const c = C[so];
      c === 0 || c === 10
        ? b.r.push(this.k[q + 1] / 255, c ? (so === 3 ? 0.125 : 0) : this.k[q + 2] / 255, 0)
        : b.r.push(this.k[q + 1] / 255, this.w[w], this.w[w + 1]);
      b.a.push(c);
    }
    for (let i = 0; i < this.m; i++) b.i.push(this.i[i] + n0);
  }
  geo() {
    const g = new T.BufferGeometry(),
      n = this.n;
    g.setAttribute('position', new T.BufferAttribute(this.p.slice(0, n * 3), 3));
    g.setAttribute('normal', new T.BufferAttribute(this.q.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new T.BufferAttribute(this.w.slice(0, n * 2), 2));
    g.setAttribute('aC', new T.BufferAttribute(this.c.slice(0, n * 4), 4, true));
    g.setAttribute('aK', new T.BufferAttribute(this.k.slice(0, n * 4), 4, true));
    g.setIndex(
      new T.BufferAttribute(n < 65536 ? new Uint16Array(this.i.subarray(0, this.m)) : this.i.slice(0, this.m), 1)
    );
    g.computeBoundingSphere();
    return g;
  }
  /** als voorwerp; kleur = kleur van het licht dat door het zeil valt */
  mesh(kleur = [1, 0.9, 0.75]) {
    const m = new T.Mesh(this.geo(), mat);
    m.castShadow = m.receiveShadow = true;
    m.userData.zeil = new T.Color(...kleur);
    return m;
  }
}
/** een materiaal voor alles; bord = vel met borden en prijskaartjes */
export function spulMat(uni, bord) {
  return (mat ||= patch(new T.MeshStandardMaterial({ side: T.DoubleSide }), {
    key: 'waren',
    envS: '.7',
    envK: 'gKe',
    uniforms: { tA: uni.tA, tN: uni.tN, tW: { value: vel }, tB: { value: bord } },
    extra: { zeil: perDing('zeil', new T.Color(1, 1, 1), 'color') },
    vHead: 'attribute vec4 aC; attribute vec4 aK; varying vec4 vC; varying vec4 vK;',
    vBegin:
      'vC=aC; vK=aK; float so=floor(aK.x*255.+.5); if(so==3.||so==5.||so==10.){ float q=sin(uTime*2.3+position.z*2.1+position.y*3.)*.6+sin(uTime*3.9+position.z*5.3+position.x*2.)*.4; transformed+=objectNormal*(aC.a*.05*q*(.25+uWind)); }',
    fHead:
      'varying vec4 vC; varying vec4 vK; uniform sampler2DArray tA; uniform sampler2DArray tN; uniform sampler2D tW,tB; float gAo,gRu,gMe,gLa,gKe,gDi; vec3 gTr;',
    fColor: /* glsl */ `{ int so=int(vK.x*255.+.5); vec3 k=vC.rgb*vC.rgb*diffuseColor.rgb,c=k; gAo=vC.a; gRu=vK.y; gMe=vK.z; gLa=0.; gKe=1.; gTr=vec3(0.); gDi=length(vW-uCam); vec2 m=vUv; float px=max(fwidth(m.x),1e-5);
 vec3 w=texture2D(tW,vUv).rgb,b=texture2D(tB,vUv).rgb,h=texture(tA,vec3(vUv,11.),0.).rgb;
 if(so==1)c=w*k; else if(so==11)c=k*lum(w)*2.6;
 else if(so==2||so==10){ c=b; gAo=1.; }
 else if(so==3||so==5){ gAo=1.; float vuil=fbm(m*2.7)*.6+vn(vec2(m.x*26.,m.y*1.7))*.4; if(so==3){ float t=abs(fract(m.x/.5)-.5)*.5; float st=smoothstep(.125-px*.75-.0008,.125+px*.75+.0008,t); c=mix(k,vec3(.80,.77,.69),st); c*=1.-.30*smoothstep(.006+px,.0,abs(t-.125)); } gTr=c*c*1.35; c*=.82+.30*vuil; float v=smoothstep(.0005,.00015,px); c*=1.+v*.16*sin(m.x*3400.)*sin(m.y*3400.); }
 else if(so==4)c=mix(vec3(lum(h)),h,.8)/.23*.62*k+k*.30;
 else if(so==6){ gAo=1.; float f=vn(m*330.)*.6+vn(m*140.+7.)*.4; c=k*mix(.75,.25+1.2*f,smoothstep(.006,.001,px)); }
 else if(so==7)c=k*(.80+.32*vn(m*55.)+.12*vn(m*13.));
 else if(so==8)gLa=1.; else c=k*(.93+.10*vn(m*31.));
 diffuseColor.rgb=c; }`,
    fRough: 'roughnessFactor=clamp(gRu+(lum(diffuseColor.rgb)-.4)*-.10,.05,1.); metalnessFactor=gMe;',
    fNormal: /* glsl */ `{ int so=int(vK.x*255.+.5); float kb=smoothstep(7.,1.5,gDi); if(kb>.01&&(so==1||so==4||so==3||so==5||so==6||so==11)){ float hb=so==1||so==11?lum(diffuseColor.rgb)*.0016:so==4?lum(diffuseColor.rgb)*.0012:so==6?lum(diffuseColor.rgb)*.02:fbm(vUv*9.)*.004; hb*=kb; vec3 dx=dFdx(vW),dy=dFdy(vW),wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 r1=cross(dy,wn),r2=cross(wn,dx); float de=dot(dx,r1); vec3 gr=(r1*dFdx(hb)+r2*dFdy(hb))*sign(de); wn=normalize(abs(de)*wn-gr); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); } }`,
    fEmis: /* glsl */ `{ vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); float zv=zonvrij(vW),dk=vK.w; vec3 z=zeil*uSunCol*zv; totalEmissiveRadiance+=gTr*uSunCol*zv*max(0.,-dot(nw,uSun))*.30;
 totalEmissiveRadiance+=diffuseColor.rgb*gAo*z*dk*(.055+.075*max(nw.y,0.)); totalEmissiveRadiance+=diffuseColor.rgb*gAo*(lampLight(vW,.8)+vec3(1.,.70,.40)*uNight*dk*(.16+.85*max(0.,nw.y*.75+.35)));
 totalEmissiveRadiance+=gLa*diffuseColor.rgb*(.25+uNight*5.); }`,
    fAo: 'float ao=gAo*mix(1.,.62,vK.w); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao;',
  }));
}

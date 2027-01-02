// Echte logo's: een scherp vel (tex/logos.webp) en per logo de omtrek, voor losse letters met dikte, lichtbakken, uithangborden en raamstickers.
import * as T from 'three';
import { G, bin, json, texture, patch } from '../kern/core.js';
import { EIGENPAND, inGat, heeftLaag, stadsbestand } from '../kern/stad.js';
let L = null,
  vel = null,
  velStad = null,
  mat = null;
const vormen = new Map(),
  M = [1, 1],
  MS = [1, 1];
export let WK = null;
/** geeft de textuur met alle landelijke logo's */
export const logoVel = () => vel;
/** geeft de textuur met stadslogo's (of de landelijke textuur als fallback) */
export const logoVelStad = () => velStad || vel;
/** laadt de winkelgegevens, de omtrekken van de logo's en de logotextuur (+ optioneel eigen stadlogos) */
export async function laadLogos() {
  const taken = [
    json('winkels'),
    bin('logos'),
    texture('tex/logos.webp', { clamp: true, max: G.mobile || G.qn === 'laag' ? 2048 : 4096, aniso: 8 }),
  ];
  const heeftStad = heeftLaag('stadlogos');
  if (heeftStad) {
    taken.push(
      fetch(stadsbestand('stadlogos.bin'))
        .then(r => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null),
      texture(stadsbestand('stadlogos.webp'), { clamp: true, max: 2048, aniso: 8 }).catch(() => null)
    );
  }
  const [w, b, t, sb, st] = await Promise.all(taken);
  WK = w;
  w.puien = w.puien.filter(p => !inGat(EIGENPAND, (p[3] + p[5]) / 2, (p[4] + p[6]) / 2));
  /* nagebouwde panden hebben hun eigen pui */ const q = JSON.parse(new TextDecoder().decode(b));
  L = { ...q.logos };
  [M[0], M[1]] = q.maat;
  vel = t;
  velStad = null;
  if (heeftStad && sb && st) {
    try {
      let bytes = new Uint8Array(sb);
      if (bytes[0] === 0x1f && bytes[1] === 0x8b && typeof DecompressionStream !== 'undefined') {
        bytes = new Uint8Array(
          await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        );
      }
      const sq = JSON.parse(new TextDecoder().decode(bytes));
      [MS[0], MS[1]] = sq.maat || [1, 1];
      velStad = st;
      for (const [k, v] of Object.entries(sq.logos || {})) L[k] = { ...v, s: 1 };
    } catch (e) {
      console.warn('stadlogos niet geladen:', e);
    }
  }
}
/** zegt of er voor deze winkel of dit gebouw een logo bestaat */
export const heeftLogo = id => !!L?.[id];
/** breedte gedeeld door hoogte */ export const ratio = id => {
  const r = L[id].r;
  return r[2] / r[3];
};
/** plek op het vel: [u0, v0, u1, v1]; stadslogo's hebben v + 2 zodat de shader automatisch velStad leest */
export const plek = id => {
  const e = L[id],
    r = e.r,
    mm = e.s ? MS : M,
    dv = e.s ? 2 : 0;
  return [r[0] / mm[0], r[1] / mm[1] + dv, (r[0] + r[2]) / mm[0], (r[1] + r[3]) / mm[1] + dv];
};
/** maakt een scherp los logobordje (met transparantie) voor buitengevels en binnenwanden */
export function logoPlaat(id, maxW = 2.4, maxH = 1.2, { em = 0.35, dubbel = false } = {}) {
  const e = L?.[id];
  if (!e) return null;
  const r = e.r,
    mm = e.s ? MS : M,
    tex = e.s ? velStad : vel;
  if (!tex) return null;
  const rat = r[2] / r[3];
  let w = maxW,
    h = w / rat;
  if (h > maxH) {
    h = maxH;
    w = h * rat;
  }
  const g = new T.PlaneGeometry(w, h),
    uv = g.getAttribute('uv'),
    u0 = r[0] / mm[0],
    u1 = (r[0] + r[2]) / mm[0],
    // PlaneGeometry heeft v=1 boven en v=0 onder; de atlas heeft rij 0 boven (flipY=false in texture)
    vTop = r[1] / mm[1],
    vBot = (r[1] + r[3]) / mm[1];
  for (let i = 0; i < uv.count; i++) {
    const ux = uv.getX(i),
      uy = uv.getY(i);
    uv.setXY(i, ux < 0.5 ? u0 : u1, uy > 0.5 ? vTop : vBot);
  }
  uv.needsUpdate = true;
  const m = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: em,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.35,
      side: dubbel ? T.DoubleSide : T.FrontSide,
    })
  );
  m.userData.logoSize = [w, h];
  return m;
}
/** de overheersende kleur van een logo (lineair) */
/** omtrek als losse letters: voorkant en zijkanten, hoogte 1, midden op nul */
function vorm(id) {
  let v = vormen.get(id);
  if (v) return v;
  const { r, p, s } = L[id],
    mm = s ? MS : M,
    dv = s ? 2 : 0,
    h = r[3],
    vP = [],
    vU = [],
    vI = [],
    zP = [],
    zN = [],
    zU = [],
    zI = [],
    X = x => (x / 8 - r[2] / 2) / h,
    Y = y => (r[3] / 2 - y / 8) / h,
    Uu = (x, y) => [(r[0] + x / 8) / mm[0], (r[1] + y / 8) / mm[1] + dv];
  for (const poly of p) {
    const R = poly.map(q => {
        const a = [];
        for (let i = 0; i < q.length; i += 2) a.push(new T.Vector2(q[i], q[i + 1]));
        return a;
      }),
      f = T.ShapeUtils.triangulateShape(R[0], R.slice(1)),
      o = vP.length / 2,
      al = R.flat();
    for (const q of al) {
      vP.push(X(q.x), Y(q.y));
      vU.push(...Uu(q.x, q.y));
    }
    for (const [a, b, c] of f) {
      const A = al[a],
        B = al[b],
        C = al[c],
        s = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      s < 0 ? vI.push(o + a, o + b, o + c) : vI.push(o + a, o + c, o + b);
    }
    for (const q of R) {
      const op = T.ShapeUtils.area(q) > 0 ? 1 : -1,
        buiten = q === R[0] ? op : -op;
      for (let i = 0; i < q.length; i++) {
        const A = q[i],
          B = q[(i + 1) % q.length],
          dx = B.x - A.x,
          dy = B.y - A.y,
          l = Math.hypot(dx, dy) || 1,
          nx = (dy / l) * buiten,
          ny = (dx / l) * buiten,
          k = zP.length / 2;
        zP.push(X(A.x), Y(A.y), X(B.x), Y(B.y));
        zN.push(nx, ny, nx, ny);
        for (const Q of [A, B]) zU.push(...Uu(Q.x - nx * 6, Q.y + ny * 6));
        zI.push(k, k + 1);
      }
    }
  }
  v = { vP, vU, vI, zP, zN, zU, zI };
  vormen.set(id, v);
  return v;
}
/** verzamelt letters: positie, normaal en plek op het vel */
export class Letters {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.k = [];
    this.i = [];
  }
  /** logo id met hoogte h; plek(x, y, o) -> wereld, o = afstand tot de gevel; as = [rechts, omhoog, voor]; dik van o0 tot o1; li = hoe fel 's avonds */
  zet(id, h, op, as, o0, o1, li = 1) {
    const v = vorm(id),
      [R, O, N] = as,
      b = this.p.length / 3,
      m = v.vP.length / 2;
    for (let i = 0; i < m; i++) {
      this.p.push(...op(v.vP[i * 2] * h, v.vP[i * 2 + 1] * h, o1));
      this.n.push(...N);
      this.u.push(v.vU[i * 2], v.vU[i * 2 + 1]);
      this.k.push(li, 1);
    }
    for (const q of v.vI) this.i.push(b + q);
    const c = this.p.length / 3,
      z = v.zP.length / 2;
    for (let i = 0; i < z; i++) {
      const nx = v.zN[i * 2],
        ny = v.zN[i * 2 + 1];
      for (const o of [o0, o1]) {
        this.p.push(...op(v.zP[i * 2] * h, v.zP[i * 2 + 1] * h, o));
        this.n.push(R[0] * nx + O[0] * ny, R[1] * nx + O[1] * ny, R[2] * nx + O[2] * ny);
        this.u.push(v.zU[i * 2], v.zU[i * 2 + 1]);
        this.k.push(li, 0.55);
      }
    }
    for (let i = 0; i < z; i += 2) {
      const q = c + i * 2;
      this.i.push(q, q + 1, q + 3, q, q + 3, q + 2);
    }
    return this;
  }
  /** plat logo op een ruit of plaat (4 hoeken: linksonder, rechtsonder, rechtsboven, linksboven) */
  plat(id, P, N, li = 1) {
    const b = this.p.length / 3,
      [a, c, d, e] = plek(id);
    P.forEach(q => {
      this.p.push(...q);
      this.n.push(...N);
      this.k.push(li, 2);
    });
    this.u.push(a, e, d, e, d, c, a, c);
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    return this;
  }
  get leeg() {
    return !this.i.length;
  }
  mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aK', new T.Float32BufferAttribute(this.k, 2));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, letterM());
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    return m;
  }
}
const letterM = () =>
  (mat ||= patch(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.32 }), {
    key: 'letters',
    snow: '0.',
    envK: '.8',
    uniforms: { tL: { value: vel }, tL2: { value: velStad || vel } },
    vHead: 'attribute vec2 aK; varying vec2 vK;',
    vBegin: 'vK=aK;',
    fHead: 'varying vec2 vK; uniform sampler2D tL; uniform sampler2D tL2;',
    fColor:
      'vec4 lk=vUv.y>1.5?texture2D(tL2,vec2(vUv.x,vUv.y-2.)):texture2D(tL,vUv); if(vK.y>1.5&&lk.a<.5)discard; diffuseColor.rgb=lk.rgb*(vK.y<.7?.62:.96);',
    fRough: 'roughnessFactor=.34;',
    fEmis: 'totalEmissiveRadiance+=lk.rgb*(vK.y<.7?.35:1.)*vK.x*(.10+uNight*1.9);',
  }));

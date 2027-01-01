// Bomen, struiken en hagen: plaatsen, bijwerken rond de speler en omvallen.
import { roep } from '../kern/haken.js';
import * as T from 'three';
import { Hash, kaartKlas, G, bin, texture, Veel, lagen, hash2, U } from '../kern/core.js';
import { vlak16, vlak8 } from './tegel.js';
import { opTegel, afTegel, opGat } from './world.js';
import { opVak, inVakken } from './vakken.js';
import { vorm, bastM, bladM, platGeo, plat, vlekMat, vlek, haagGeo, SRT } from './groen/bladeren.js';
import { buildBuitenland } from './buitenland.js';
import { grass, grasOpnieuw, updateGrass } from './groen/gras.js';

const NSP = 8,
  VORM = [0.39, 0.34, 0.21, 0.41, 0.32, 0.55, 0.35, 0.15],
  MAXN = [70, 80, 60, 70, 40, 320, 80, 40];
let near = [],
  trees,
  cells = new Map(),
  bosM,
  struikM,
  haagW;
const hagen = new Map();
const CELL = 40,
  struiken = new Map();
export const treeHash = new Hash(10);
const sleutel = (x, z) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);
const rijbaan = (x, z) => {
  const k = kaartKlas(x, z);
  return k >= 1 && k <= 4;
};
/** ruimte rond een boom: schuift hem iets van de gevel af en geeft de straal die vrij is van muren (9 = geen muur in de buurt) */
function ruimte(x, z, r) {
  let px = 0,
    pz = 0,
    d0 = 99;
  for (let k = 0; k < 12; k++) {
    const c = Math.cos(k * 0.5236),
      s = Math.sin(k * 0.5236);
    for (let d = 0.5; d <= r + 1; d += 1)
      if (kaartKlas(x + c * d, z + s * d) === 18) {
        const w = 1 / (d + 0.3);
        px -= c * w;
        pz -= s * w;
        if (d < d0) d0 = d;
        break;
      }
  }
  if (d0 > r) return [0, 0, 9];
  const l = Math.hypot(px, pz);
  if (l < 0.25) return [0, 0, d0 < 1 ? 0 : d0 + 0.4];
  let m = Math.min(1.6, r - d0);
  if (!rijbaan(x, z))
    while (m > 0 && rijbaan(x + (px / l) * (m + 0.5), z + (pz / l) * (m + 0.5))) m = m > 0.4 ? m - 0.35 : 0;
  /* nooit de weg op */ return [
    (px / l) * m,
    (pz / l) * m,
    kaartKlas(x, z) === 18 && kaartKlas(x + (px / l) * 2, z + (pz / l) * 2) === 18 ? 0 : d0 + m + 0.3,
  ];
}
/** bladranden: met TAA een ruisdrempel (wordt vanzelf zacht), anders een vaste grens */
export const zacht = () =>
  G.q.taa ? ' diffuseColor.a=diffuseColor.a>.22+.42*rooster(gl_FragCoord.xy+31.)?1.:0.;' : '';
// de bomen staan op een rij van tien getallen per boom; een vak van een live stad krijgt daarin een stuk en geeft het later weer terug
const gaten = [];
let vol = 0;
function plaats(n) {
  const g = gaten.findIndex(q => q[1] >= n);
  if (g >= 0) {
    const q = gaten[g],
      st = q[0];
    q[0] += n;
    q[1] -= n;
    if (!q[1]) gaten.splice(g, 1);
    return st;
  }
  const st = vol;
  vol += n;
  if (!trees || trees.length < vol * 10) {
    const t = new Float32Array((inVakken ? vol + (vol >> 1) : vol) * 10);
    if (trees) t.set(trees);
    trees = t; // x,y,z,h,r,soort,draai,kleur
  }
  return st;
}
/** de bomen uit een pakket hun plek, soort en maat geven */
function* plant(basis, zaad) {
  const [o0, , N] = basis.deel('boom'),
    a = new Int16Array(N * 3),
    b = new Uint8Array(N * 6);
  vlak8(basis.b, vlak16(basis.b, o0, N, 3, a), N, 6, b);
  const st = plaats(N),
    uit = { st, n: N, T: [] };
  for (let e = 0; e < N; e++) {
    if (e % 300 === 299) yield;
    const i = st + e,
      q = e * 6;
    const bs = basis.h.boomSchaal || 8;
    let x = a[e * 3] / bs,
      z = -a[e * 3 + 1] / bs,
      r = b[q + 1] / 30,
      h = b[q] / 8;
    const [ux, uz, vrij] = ruimte(x, z, Math.max(r, h * 0.2));
    x += ux;
    z += uz;
    if (vrij < 9) {
      r = Math.min(r, vrij);
      if (vrij < 0.5) h = r = 0.02;
    }
    const y = a[e * 3 + 2] / 100,
      k = b[q + 2],
      R = hash2(zaad + e, 77),
      as = r / Math.max(h, 1),
      sp =
        k == 3
          ? R < 0.7 && as > 0.2
            ? 4
            : 7
          : k == 1 || as < 0.22 || vrij < h * 0.24
            ? 2
            : k == 0
              ? R < 0.32
                ? 0
                : R < 0.64
                  ? 1
                  : R < 0.82
                    ? 3
                    : 6
              : R < 0.25
                ? 6
                : R < 0.65
                  ? 1
                  : 3,
      L = (b[q + 3] + b[q + 4] + b[q + 5]) / 3 + 1,
      v = 0.82 + 0.36 * hash2(zaad + e, 5);
    trees.set(
      [
        x,
        y,
        z,
        h,
        vrij < 9 ? Math.min(r, VORM[sp] * h * 1.45) : Math.min(Math.max(r, VORM[sp] * h * 0.8), VORM[sp] * h * 1.45),
        sp,
        hash2(zaad + e, 3) * 6.283,
        v * (0.72 + (0.28 * b[q + 3]) / L),
        v * (0.72 + (0.28 * b[q + 4]) / L),
        v * (0.72 + (0.28 * b[q + 5]) / L),
      ],
      i * 10
    );
    const ck = sleutel(x, z),
      l = cells.get(ck);
    if (l) l.push(i);
    else cells.set(ck, [i]);
    const t = {
      x,
      z,
      r: Math.min(0.45, 0.1 + h * 0.014),
      h,
      i,
      kr: trees[i * 10 + 4] /* straal van de kruin, voor wat erdoorheen wil vliegen */,
    };
    treeHash.add(t);
    if (inVakken) uit.T.push(t);
  }
  lx = 1e9;
  return uit;
}
/** laadt de boomvormen en texturen en plaatst bomen, struiken en hagen */
export async function buildNature(scene, basis) {
  const [gb, imp, impn, impk, vel, bast] = await Promise.all([
    bin('treegeo'),
    texture('tex/imp.webp', { clamp: true, max: G.licht ? 1024 : 2048, aniso: 1 }),
    texture('tex/imp_n.webp', { clamp: true, linear: true, max: 1024, aniso: 1 }),
    texture('tex/imp_kaal.webp', { clamp: true, max: G.licht ? 1024 : 2048, aniso: 1 }),
    texture('tex/blad.webp', { clamp: true, max: G.licht ? 1024 : 2048, aniso: 2 }),
    lagen('tex/bast.webp', 7),
  ]);
  const hn = new DataView(gb).getUint32(0, true),
    H = JSON.parse(new TextDecoder().decode(new Uint8Array(gb, 4, hn))),
    base = 4 + hn,
    mats = [0, 1].map(q => ['uNear', 'uNear*.6'].map(r => (q ? bladM(vel, r) : bastM(bast, r))));
  for (const _ of plant(basis, 0));
  // -- dichtbij: volledige geometrie
  for (let s = 0; s < NSP; s++) {
    const t = H[s],
      ms = [],
      cap = MAXN[s];
    t.m.forEach((m, q) => {
      const im = new Veel(vorm(gb, base, m), mats[q][s === 5 ? 1 : 0], cap, { kleur: true });
      if (s !== 5) im.layers.enable(4);
      scene.add(im);
      ms.push(im);
    });
    near.push({ ms, cap });
  }
  // -- ver: platte bomen met normaalkaart uit 8 richtingen; in de schaduwkaart staan ze naar de zon
  const uni = { tI: { value: imp }, tIN: { value: impn }, tK: { value: impk } };
  bosM = plat(uni, false);
  struikM = plat(uni, true);
  buildBuitenland(bosM);
  const vlekM = vlekMat();
  G.bos = [];
  const bossen = (lijst, st0) => {
    const blok = new Map(),
      uit = [];
    for (const [ix, iy, st, n] of lijst) {
      const k = Math.floor(ix / 2) + ',' + Math.floor(iy / 2);
      if (!blok.has(k)) blok.set(k, []);
      blok.get(k).push([st0 + st, n]);
    }
    for (const L of blok.values()) {
      const n = L.reduce((q, l) => q + l[1], 0),
        A = new Float32Array(n * 4),
        B = new Float32Array(n * 4);
      let q = 0;
      for (const [st, c] of L)
        for (let i = st; i < st + c; i++, q++) {
          const o = i * 10;
          A.set([trees[o], trees[o + 1] - 0.05, trees[o + 2], trees[o + 3]], q * 4);
          B.set([trees[o + 4], trees[o + 6], trees[o + 5], trees[o + 8]], q * 4);
        }
      const w = new T.Mesh(platGeo(A, B), bosM);
      w.castShadow = w.receiveShadow = true;
      w.matrixAutoUpdate = false;
      w.layers.enable(1);
      w.layers.enable(4);
      scene.add(w);
      w.L = L;
      G.bos.push(w);
      const v = vlek(w.geometry, vlekM);
      (G.vlekken ||= []).push(v);
      scene.add(v);
      uit.push([w, v]);
    }
    return uit;
  };
  bossen(basis.h.bomen, 0);
  opVak.push(function* (v, P) {
    if (!P.heeft('boom')) return;
    const { st, n, T: B } = yield* plant(P, (v.a * 131 + v.b) * 5000);
    yield;
    const M = bossen(P.h.bomen, st);
    return () => {
      for (const [w, v] of M) {
        scene.remove(w, v);
        w.geometry.dispose();
        v.geometry.dispose();
        G.bos.splice(G.bos.indexOf(w), 1);
        G.vlekken.splice(G.vlekken.indexOf(v), 1);
      }
      const K = new Set();
      for (const t of B) {
        if (!t.kapot) treeHash.del(t);
        t.kapot = 1;
        K.add(sleutel(t.x, t.z));
      }
      for (const k of K) {
        const l = (cells.get(k) || []).filter(i => i < st || i >= st + n);
        l.length ? cells.set(k, l) : cells.delete(k);
      }
      if (n) gaten.push([st, n]);
      lx = 1e9;
    };
  });
  // -- heggen: dichtbij een vacht van echte takjes om de kern heen (de kern zit in props.js)
  haagW = new Veel(haagGeo(), mats[1][1], 300, { kleur: true });
  scene.add(haagW);
  opTegel.push(t => {
    if (!t.hek) return;
    const F = t.hek,
      L = (t.haagL = []);
    for (let i = 0; i < F.length; i += 8) {
      if (F[i + 7] !== 3) continue;
      const dx = F[i + 3] - F[i],
        dz = F[i + 4] - F[i + 1],
        l = Math.hypot(dx, dz);
      if (l < 0.3) continue;
      const n = Math.max(1, Math.round(l)),
        so = hash2(Math.round(F[i] / 9), Math.round(F[i + 1] / 9)) < 0.5 ? 38 : 20;
      for (let q = 0; q < n; q++) {
        const u = q / n,
          e = [
            F[i] + dx * u,
            F[i + 2] + (F[i + 5] - F[i + 2]) * u,
            F[i + 1] + dz * u,
            Math.atan2(-dz, dx),
            l / n,
            F[i + 6],
            so,
          ],
          k = sleutel(e[0], e[2]),
          c = hagen.get(k);
        L.push([k, e]);
        c ? c.push(e) : hagen.set(k, [e]);
      }
    }
    if (L.length) lx = 1e9;
  });
  afTegel.push(t => {
    for (const [k, e] of t.haagL || []) {
      const c = hagen.get(k),
        i = c ? c.indexOf(e) : -1;
      if (i >= 0) c.splice(i, 1);
      if (c && !c.length) hagen.delete(k);
    }
  });
  // -- struiken komen en gaan met de tegels
  opTegel.push(t => {
    if (!t.struik) return;
    const S = t.struik,
      n = S.length / 5,
      A = new Float32Array(n * 4),
      B = new Float32Array(n * 4),
      R = (t.struikR = new Float32Array(n * 6));
    for (let i = 0; i < n; i++) {
      const [x, y, z, h0, k] = S.subarray(i * 5, i * 5 + 5),
        h = h0 * 1.2 + 0.25;
      R.set([x, y, z, h, k, 0.75 + 0.5 * k], i * 6);
      A.set([x, y - 0.12, z, h], i * 4);
      B.set([Math.max(0.8, h * 0.75), k * 6.28, 5, 0.7 + 0.5 * k], i * 4);
      const ck = sleutel(x, z),
        l = struiken.get(ck);
      if (l) l.push([R, i * 6]);
      else struiken.set(ck, [[R, i * 6]]);
    }
    const w = (t.struikW = new T.Mesh(platGeo(A, B), struikM));
    w.castShadow = w.receiveShadow = true;
    w.matrixAutoUpdate = false;
    scene.add(w);
    lx = 1e9;
  });
  afTegel.push(t => {
    if (!t.struikW) return;
    scene.remove(t.struikW);
    t.struikW.geometry.dispose();
    for (const [k, l] of struiken) {
      const q = l.filter(e => e[0] !== t.struikR);
      if (q.length) struiken.set(k, q);
      else struiken.delete(k);
    }
  });
  grass(scene);
  opGat.push((x0, x1, z0, z1) => {
    grasOpnieuw();
    return ruimBomen((x0 + x1) / 2, (z0 + z1) / 2, 180, (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1);
  });
}
const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  P = new T.Vector3(),
  S = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0);
let lx = 1e9,
  lz = 1e9;
// ---- omvallende bomen: de staande boom verdwijnt uit beide lagen, de vallende tekent als extra exemplaar mee
const vallend = [],
  AS = new T.Vector3(),
  QV = new T.Quaternion();
/** hoogte van de voet van boom i */
export const boomHoogte = i => trees[i * 10 + 1];
/** staat er een boomkroon tussen (x, y, z) en de kijker? */
export function achterBoom(x, y, z, cam) {
  const ax = cam.x - x,
    ay = cam.y - y,
    az = cam.z - z,
    L = Math.hypot(ax, ay, az) || 1,
    dx = ax / L,
    dy = ay / L,
    dz = az / L;
  let raak = false;
  treeHash.near(x + dx * Math.min(L, 14) * 0.5, z + dz * Math.min(L, 14) * 0.5, 14, t => {
    if (raak || t.kapot || t.i === undefined) return;
    const o = t.i * 10,
      h = trees[o + 3],
      r = trees[o + 4],
      qx = trees[o] - x,
      qy = trees[o + 1] + h * 0.62 - y,
      qz = trees[o + 2] - z,
      s = qx * dx + qy * dy + qz * dz;
    if (s > 0 && s < L && Math.hypot(qx - dx * s, (qy - dy * s) * (r / Math.max(r, h * 0.4)), qz - dz * s) < r * 0.95)
      raak = true;
  });
  return raak;
}
/** laat boom t omvallen in richting vx, vz, geeft false als dat niet kan */
export function velBoom(t, vx, vz) {
  if (t.kapot || t.i === undefined) return false;
  t.kapot = 1;
  treeHash.del(t);
  const o = t.i * 10,
    l = Math.hypot(vx, vz) || 1;
  if (vallend.length > 11) vallend.shift();
  vallend.push({
    x: trees[o],
    y: trees[o + 1] - 0.05,
    z: trees[o + 2],
    h: trees[o + 3],
    r: trees[o + 4],
    s: trees[o + 5],
    d: trees[o + 6],
    k: trees[o + 8],
    nx: vx / l,
    nz: vz / l,
    a: 0.04,
    v: Math.min(1.1, l * 0.045),
    t: 0,
    lt: G.time,
  });
  trees[o + 3] = trees[o + 4] = 0.001;
  lx = 1e9;
  for (const w of G.bos) {
    let q = 0;
    for (const [st, n] of w.L) {
      if (t.i >= st && t.i < st + n) {
        const A = w.geometry.attributes.iA,
          k = (q + t.i - st) * 4;
        A.array[k + 3] = 0.001;
        w.geometry.attributes.iB.array[k] = 0.001;
        for (const b of [A, w.geometry.attributes.iB]) {
          b.addUpdateRange(k, 4);
          b.needsUpdate = true;
        }
        return (roep('boomOm', t, l), true);
      }
      q += n;
    }
  }
  roep('boomOm', t, l);
  return true;
}
/** bomen zonder vallen weghalen waar op(x, z) waar is, bijvoorbeeld op een racebaan. Geeft een functie terug die ze weer neerzet. */
export function ruimBomen(x, z, r, op) {
  const L = [],
    oud = [];
  treeHash.near(x, z, r, t => {
    if (!t.kapot && t.i !== undefined && op(t.x, t.z)) L.push(t);
  });
  for (const t of L) {
    const o = t.i * 10,
      e = { t, h: trees[o + 3], r: trees[o + 4], w: null };
    t.kapot = 1;
    treeHash.del(t);
    trees[o + 3] = trees[o + 4] = 0.001;
    zoek: for (const w of G.bos) {
      let q = 0;
      for (const [st, n] of w.L) {
        if (t.i >= st && t.i < st + n) {
          const A = w.geometry.attributes.iA,
            B = w.geometry.attributes.iB,
            k = (q + t.i - st) * 4;
          e.w = [A, B, k, A.array[k + 3], B.array[k]];
          A.array[k + 3] = 0.001;
          B.array[k] = 0.001;
          for (const b of [A, B]) {
            b.addUpdateRange(k, 4);
            b.needsUpdate = true;
          }
          break zoek;
        }
        q += n;
      }
    }
    oud.push(e);
  }
  lx = 1e9;
  return () => {
    for (const e of oud) {
      const o = e.t.i * 10;
      trees[o + 3] = e.h;
      trees[o + 4] = e.r;
      e.t.kapot = 0;
      treeHash.add(e.t);
      if (e.w) {
        const [A, B, k, a, b] = e.w;
        A.array[k + 3] = a;
        B.array[k] = b;
        for (const q of [A, B]) {
          q.addUpdateRange(k, 4);
          q.needsUpdate = true;
        }
      }
    }
    oud.length = 0;
    lx = 1e9;
  };
}
/** velt alle bomen binnen straal r rond x, z */
export function velBomen(x, z, r) {
  const L = [];
  treeHash.near(x, z, r, t => {
    if (Math.hypot(t.x - x, t.z - z) < r) L.push(t);
  });
  for (const t of L) velBoom(t, (t.x - x) * 4, (t.z - z) * 4);
}
function stapBomen() {
  const bij = new Array(NSP).fill(0);
  for (let i = vallend.length - 1; i >= 0; i--) {
    const b = vallend[i],
      dt = Math.min(0.05, Math.max(0, G.time - b.lt));
    b.lt = G.time;
    b.t += dt;
    if (b.t > 75) {
      vallend.splice(i, 1);
      near[b.s].ms.forEach(m => m.klaar(near[b.s].n || 0));
      continue;
    }
    if (!b.lig) {
      b.v += ((Math.sin(b.a) * 14) / Math.max(4, b.h)) * 1.5 * dt;
      b.a += b.v * dt;
      const eind = Math.PI / 2 - Math.min(0.16, (b.r * 0.35) / b.h);
      if (b.a >= eind) {
        b.a = eind;
        if (b.v > 0.5) {
          G.boomPlof?.(b);
          b.v *= -0.16;
        } else b.lig = 1;
      }
    }
  }
  for (const b of vallend) {
    const N = near[b.s],
      q = (N.n || 0) + bij[b.s];
    if (q >= N.cap) continue;
    bij[b.s]++;
    Q.setFromAxisAngle(UP, b.d);
    QV.setFromAxisAngle(AS.set(b.nz, 0, -b.nx), b.a);
    M.compose(P.set(b.x, b.y - Math.max(0, b.t - 68) * 0.35, b.z), QV.multiply(Q), S.set(b.r, b.h, b.r));
    for (const m of N.ms) {
      M.toArray(m.A, q * 16);
      m.A[q * 16 + 3] = SRT(b.s);
      m.K.fill(b.k, q * 3, q * 3 + 3);
    }
  }
  near.forEach((N, s) => {
    if (bij[s]) N.ms.forEach(m => m.klaar((N.n || 0) + bij[s]));
  });
}
let lr = 0;
/** werkt bomen en gras rond cx, cz bij en laat vallende bomen verder vallen */
export function updateNature(cx, cz) {
  if (Math.hypot(cx - lx, cz - lz) > 5 || Math.abs(U.uNear.value - lr) > 3) {
    lr = U.uNear.value;
    lx = cx;
    lz = cz;
    const cnt = new Array(NSP).fill(0),
      R = U.uNear.value,
      L = [];
    const c0 = Math.floor(cx / CELL),
      r0 = Math.floor(cz / CELL),
      n = Math.ceil(R / CELL);
    const zet = (s, v) => {
      const N = near[s],
        q = cnt[s]++;
      M.compose(P, Q, S);
      for (const m of N.ms) {
        M.toArray(m.A, q * 16);
        m.A[q * 16 + 3] = SRT(s);
        m.K.fill(v, q * 3, q * 3 + 3);
      }
    };
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++)
        for (const t of cells.get((c0 + i) * 1000 + r0 + j) || []) {
          const o = t * 10,
            d = Math.hypot(trees[o] - cx, trees[o + 2] - cz);
          if (d < R + 5) L.push([d, o]);
        }
    L.sort((a, b) => a[0] - b[0]);
    for (const [, o] of L) {
      const s = trees[o + 5];
      if (cnt[s] >= near[s].cap) continue;
      Q.setFromAxisAngle(UP, trees[o + 6]);
      P.set(trees[o], trees[o + 1] - 0.05, trees[o + 2]);
      S.set(trees[o + 4], trees[o + 3], trees[o + 4]);
      zet(s, trees[o + 8]);
    }
    const Rs = R * 0.6,
      Ls = [],
      n2 = Math.ceil(Rs / CELL);
    for (let i = -n2; i <= n2; i++)
      for (let j = -n2; j <= n2; j++)
        for (const e of struiken.get((c0 + i) * 1000 + r0 + j) || []) {
          const d = Math.hypot(e[0][e[1]] - cx, e[0][e[1] + 2] - cz);
          if (d < Rs + 4) Ls.push([d, e[0], e[1]]);
        }
    Ls.sort((a, b) => a[0] - b[0]);
    for (const [, shr, o] of Ls) {
      if (cnt[5] >= near[5].cap) break;
      Q.setFromAxisAngle(UP, shr[o + 4] * 6.28);
      const w = Math.max(0.8, shr[o + 3] * 0.75);
      P.set(shr[o], shr[o + 1] - 0.12, shr[o + 2]);
      S.set(w, shr[o + 3], w);
      zet(5, shr[o + 5]);
    }
    {
      const Lh = [],
        rh = Math.min(Rs, 34);
      for (let i = -n2; i <= n2; i++)
        for (let j = -n2; j <= n2; j++)
          for (const e of hagen.get((c0 + i) * 1000 + r0 + j) || []) {
            const d = Math.hypot(e[0] - cx, e[2] - cz);
            if (d < rh + 2) Lh.push([d, e]);
          }
      Lh.sort((a, b) => a[0] - b[0]);
      let q = 0;
      for (const [, e] of Lh) {
        if (q >= 300) break;
        M.compose(P.set(e[0], e[1] - 0.03, e[2]), Q.setFromAxisAngle(UP, e[3]), S.set(e[4], e[5], 1));
        M.toArray(haagW.A, q * 16);
        haagW.A[q * 16 + 3] = e[6];
        haagW.K.fill(0.72 + 0.3 * hash2(q, 4), q * 3, q * 3 + 3);
        q++;
      }
      haagW.klaar(q);
    }
    near.forEach((N, s) => {
      N.n = cnt[s];
      N.ms.forEach(m => m.klaar(cnt[s]));
    });
  }
  if (vallend.length) stapBomen();
  updateGrass(cx, cz);
}
export const GR = G.mobile ? 12 : 26,
  GSN = G.mobile ? 0.42 : 0.29;

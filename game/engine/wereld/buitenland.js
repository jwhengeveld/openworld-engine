// Het land buiten de stad: bomenrijen langs de sloten, bosjes, boerderijen en een dorp met een kerktoren aan de horizon. Het is verzonnen, behalve de bomen die op de luchtfoto staan.
import * as T from 'three';
import { G, U, GEB, kaartKlas, rand, grofT, patch, clamp } from '../kern/core.js';
import { platGeo } from './groen/bladeren.js';
import { scene } from './world.js';

const VER = 3300, // zo ver buiten het venster staat er nog iets
  PX = 10, // maat van een blokje op de luchtfoto
  BREED = [0.39, 0.34, 0.21, 0.41, 0.32]; // kruin ten opzichte van de hoogte, per soort
/** vast toeval per plek: elke keer hetzelfde land */
const h = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const zacht = (x, z) => {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = x - i,
    v = z - j,
    m = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
  return m(m(h(i, j), h(i + 1, j), u), m(h(i, j + 1), h(i + 1, j + 1), u), v);
};
/** hoeveel meter buiten het venster van de stad */
const buiten = (x, z) => Math.max(GEB.x - x, x - GEB.x - GEB.w, GEB.z - z, z - GEB.z - GEB.h);
/** loopt hier een rivier of zee uit de stad naar buiten? */
const water = (x, z) => {
  const X = clamp(x, GEB.x + 30, GEB.x + GEB.w - 30),
    Z = clamp(z, GEB.z + 30, GEB.z + GEB.h - 30),
    zij = X === x; // boven of onder het venster: dan ligt de oever links en rechts
  for (const q of [-45, 0, 45]) if (kaartKlas(X + (zij ? q : 0), Z + (zij ? 0 : q)) === 17) return true;
  return false;
};

/** zo hoog ligt het verzonnen land: net onder de lage kant van de stadsrand */
export function landHoogte() {
  const L = [];
  for (let i = 0; i < 80; i++) {
    const u = (i + 0.5) / 80;
    L.push(grofT(GEB.x + u * GEB.w, GEB.z + 40), grofT(GEB.x + u * GEB.w, GEB.z + GEB.h - 40));
    L.push(grofT(GEB.x + 40, GEB.z + u * GEB.h), grofT(GEB.x + GEB.w - 40, GEB.z + u * GEB.h));
  }
  return Math.min(L.sort((a, b) => a - b)[L.length >> 3] - 0.5, 60);
}

/** bomen en huizen op de luchtfoto, daar waar de stad zelf geen gegevens heeft */
function vanDeFoto(zet, dicht, V) {
  const im = U.uOrtho.value?.image,
    w = (GEB.w / PX) | 0,
    n = (GEB.h / PX) | 0;
  if (!im?.width || im.width < 64) return;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, w, n);
  const D = g.getImageData(0, 0, w, n).data;
  const licht = o => D[o] * 0.3 + D[o + 1] * 0.6 + D[o + 2] * 0.1;
  if (!G.q.simpel)
    for (let j = 2, m = 0; j < n - 3 && m < 7000; j += 2)
      for (let i = 2; i < w - 3; i += 2) {
        /* bebouwing: niet groen, en licht en donker liggen er vlak naast elkaar (daken en straten) */ const o = (j * w + i) * 4, // prettier-ignore
          x = GEB.x + (i + 0.5) * PX,
          z = GEB.z + (j + 0.5) * PX;
        if (kaartKlas(x, z) || h(i, j + 21) > 0.72 || D[o + 1] > D[o] * 1.04) continue;
        const R = rand(x, z);
        if (R > -25 || R < -800) continue;
        let a = 255,
          b = 0;
        for (let q = -2; q < 3; q++)
          for (let e = -2; e < 3; e++) {
            const l = licht(((j + q) * w + i + e) * 4);
            a = Math.min(a, l);
            b = Math.max(b, l);
          }
        if (b - a < 46) continue;
        m++;
        const rood = D[o] > D[o + 2] * 1.25;
        huis(V, x, grofT(x, z), z, (h(i >> 4, j >> 4) * 2 - 1) * 0.5 + (h(i >> 3, j >> 3) > 0.5 ? 1.57 : 0), 7 + 3 * h(i, 3 + j), 4.2, 4.6 + 1.6 * h(i >> 3, j), 8.5 + 2 * h(i >> 3, j + 1), MUUR[(h(i >> 3, j >> 2) * 4) | 0], DAK[rood ? 0 : 1 + ((h(i >> 2, j >> 3) * 2) | 0)]); // prettier-ignore
      }
  for (let j = 0, o = 0; j < n; j++)
    for (let i = 0; i < w; i++, o += 4) {
      const r = D[o],
        q = D[o + 1],
        b = D[o + 2],
        l = r * 0.3 + q * 0.6 + b * 0.1;
      if (l > 78 || l < 22 || q < r * 1.02 || q < b * 1.1) continue;
      const x = GEB.x + (i + h(i, j)) * PX,
        z = GEB.z + (j + h(j, i + 7)) * PX;
      if (kaartKlas(x, z) || h(i + 3, j + 5) > 0.5 * dicht) continue;
      zet(x, grofT(x, z), z, 7 + 8 * h(i, j + 11), (h(i >> 3, j >> 3) * 4) | 0);
    }
}
/** rijen op de grenzen van de weilanden (de akkers van de verre grond zijn 210 bij 95 meter) en bosjes erin */
function verzonnen(zet, y, dicht) {
  const i0 = Math.floor((GEB.x - VER) / 210),
    i1 = Math.ceil((GEB.x + GEB.w + VER) / 210),
    j0 = Math.floor((GEB.z - VER) / 95),
    j1 = Math.ceil((GEB.z + GEB.h + VER) / 95);
  for (let i = i0; i < i1; i++)
    for (let j = j0; j < j1; j++) {
      const X = i * 210,
        Z = j * 95,
        m = buiten(X + 105, Z + 47);
      if (m < -150 || m > VER) continue;
      const k = dicht * (1 - 0.75 * (m / VER)),
        staat = (x, z, hg, s) => buiten(x, z) > 25 && !water(x, z) && zet(x, y, z, hg, s);
      /* langs de sloot, drie akkers lang dezelfde rij */ if (h(i, Math.floor(j / 3)) < 0.2 * k) {
        const s = (h(i, j / 3 + 5) * 3) | 0,
          hg = 8 + 9 * h(i + 9, Math.floor(j / 3));
        for (let q = 0; q < 95; q += 9) if (h(i * 7 + q, j) < 0.88) staat(X + 1.5 * h(q, j), Z + q, hg * (0.85 + 0.3 * h(q, i + j)), s); // prettier-ignore
      }
      if (h(i + 40, j) < 0.09 * k) {
        const hg = 7 + 8 * h(i, j + 40);
        for (let q = 0; q < 210; q += 10) if (h(i + q, j * 3) < 0.88) staat(X + q, Z + 1.5 * h(q, i), hg * (0.85 + 0.3 * h(q, i - j)), 3); // prettier-ignore
      }
      if (zacht(i * 0.55 + 31, j * 0.26 + 7) > 0.74)
        for (let q = 0; q < 46 * k; q++)
          staat(X + 210 * h(q, i * 3 + j), Z + 95 * h(q + 50, i + j * 5), 9 + 9 * h(q, i + j), (h(q, 3) * 5) | 0);
    }
}
// ---- huizen: alles in één vorm
const MUUR = [[0.23, 0.118, 0.085], [0.17, 0.1, 0.078], [0.62, 0.6, 0.55], [0.31, 0.215, 0.15]], // prettier-ignore
  DAK = [[0.3, 0.1, 0.055], [0.075, 0.075, 0.085], [0.1, 0.085, 0.08], [0.26, 0.11, 0.07]]; // prettier-ignore
/** V.M: meters langs de muur en hoogte erop, voor de ramen; een dak heeft -9 */
function huis(V, x, y, z, a, l, b, g, n, muur, dak) {
  const c = Math.cos(a),
    s = Math.sin(a),
    p = (u, e, w) => [x + u * c + w * s, y + e, z - u * s + w * c],
    zet = (k, m, ...Q) => Q.forEach((q, i) => (V.P.push(...q), V.K.push(...k), V.M.push(...(m ? m[i] : [0, -9])))),
    vlak = (A, B, C, D, k, m) => zet(k, m && [0, 1, 2, 0, 2, 3].map(i => m[i]), A, B, C, A, C, D),
    A = [p(-l, -1, -b), p(l, -1, -b), p(l, -1, b), p(-l, -1, b)],
    B = [p(-l, g, -b), p(l, g, -b), p(l, g, b), p(-l, g, b)],
    O = [p(-l, n, 0), p(l, n, 0)];
  for (let i = 0; i < 4; i++) {
    const d = i % 2 ? b : l; // vanuit het midden gemeten, zodat de ramen netjes verdeeld zijn
    vlak(A[(i + 1) % 4], A[i], B[i], B[(i + 1) % 4], muur, [[d, -1], [-d, -1], [-d, g], [d, g]]); // prettier-ignore
  }
  vlak(B[1], B[0], O[0], O[1], dak);
  vlak(B[3], B[2], O[1], O[0], dak);
  zet(muur, 0, B[0], B[3], O[0], B[2], B[1], O[1]);
}
function toren(V, x, y, z, b, g, n) {
  const H = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => [x + u * b, z + w * b]), // prettier-ignore
    zet = (k, ...Q) => Q.forEach(q => (V.P.push(...q), V.K.push(...k), V.M.push(0, -9)));
  H.forEach(([u, w], i) => {
    const [e, f] = H[(i + 1) % 4],
      o = y - 1;
    zet([0.27, 0.14, 0.095], [e, o, f], [u, o, w], [u, y + g, w], [e, o, f], [u, y + g, w], [e, y + g, f]);
    zet([0.07, 0.085, 0.09], [e, y + g, f], [u, y + g, w], [x, y + n, z]);
  });
}
function huizen(zet, y, V) {
  const mx = GEB.x + GEB.w / 2,
    mz = GEB.z + GEB.h / 2;
  for (let d = 0; d < 9; d++) {
    /* een dorp: een lint van huizen met de kerk in het midden */ const a = ((d + 0.7 * h(d, 1)) / 9) * 2 * Math.PI,
      r = 500 + 1900 * h(d, 2),
      t = Math.min(GEB.w / 2 / Math.abs(Math.cos(a) || 1e-6), GEB.h / 2 / Math.abs(Math.sin(a) || 1e-6)),
      x = mx + Math.cos(a) * (t + r),
      z = mz + Math.sin(a) * (t + r),
      k = h(d, 4) * Math.PI;
    if (buiten(x, z) < 250 || water(x, z)) continue;
    toren(V, x, y, z, 3.4, 20 + 9 * h(d, 5), 42 + 16 * h(d, 6));
    huis(V, x + Math.cos(k) * 17, y, z - Math.sin(k) * 17, k, 14, 6.5, 9, 17, MUUR[0], DAK[1]);
    for (let i = 0; i < 90; i++) {
      const l = (h(i, d) - 0.5) * 620,
        w = ((i & 1) * 2 - 1) * (16 + 32 * ((h(i, d + 20) * 3) | 0)),
        u = x + Math.cos(k) * l + Math.sin(k) * w,
        v = z - Math.sin(k) * l + Math.cos(k) * w;
      if (Math.hypot(u - x, v - z) < 34) continue;
      const q = h(i, d + 9);
      if (q > 0.72) zet(u, y, v, 6 + 7 * h(i, 8), (h(i, 5) * 4) | 0);
      else huis(V, u, y, v, k + (q > 0.4 ? 0 : Math.PI / 2), 4 + 4 * h(i, 3), 3.6 + 1.4 * h(i, 6), 3 + 2.6 * h(i, 7), 7.5 + 2.5 * h(i, 9), MUUR[(h(i, 12) * 4) | 0], DAK[(h(i, 14 + d) * 4) | 0]); // prettier-ignore
    }
  }
  for (let i = 0; i < 260; i++) {
    /* losse boerderijen: een huis, een grote schuur en een paar bomen eromheen */ const x = GEB.x - VER + h(i, 61) * (GEB.w + 2 * VER), // prettier-ignore
      z = GEB.z - VER + h(i, 62) * (GEB.h + 2 * VER),
      m = buiten(x, z),
      a = (h(i, 63) > 0.5 ? 0 : Math.PI / 2) + (h(i, 64) - 0.5) * 0.2;
    if (m < 70 || h(i, 65) < m / VER || water(x, z)) continue;
    huis(V, x, y, z, a, 7, 4.4, 3, 8.5, MUUR[(h(i, 66) * 4) | 0], DAK[(h(i, 67) * 4) | 0]);
    huis(V, x + 24 * Math.cos(a + 1.2), y, z - 24 * Math.sin(a + 1.2), a, 15 + 9 * h(i, 68), 8, 3.6, 7.5, [0.16, 0.19, 0.16], DAK[1]); // prettier-ignore
    for (let q = 0; q < 7; q++) zet(x + 62 * (h(i, q) - 0.5), y, z + 62 * (h(q, i) - 0.5) + 14, 8 + 7 * h(q, i + 3), (h(i + q, 4) * 4) | 0); // prettier-ignore
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(V.P, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(V.K, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(V.M, 2));
  g.computeVertexNormals();
  const o = new T.Mesh(
    g,
    patch(new T.MeshStandardMaterial({ roughness: 0.9, vertexColors: true }), {
      key: 'erf',
      envK: '.45',
      snow: '.9',
      cut: false,
      /* per verdieping een rij ramen met een wit kozijn; ver weg vloeien ze samen met de muur */
      vHead: 'varying vec2 vMu;',
      vBegin: 'vMu=uv;',
      fHead: 'varying vec2 vMu; float eR;',
      fColor:
        'eR=0.; if(vMu.y>-5.){ float vd=floor(vMu.y/2.9); vec2 q=vec2(abs(fract(vMu.x/2.7+.5)-.5)*2.7,vMu.y-vd*2.9-1.55); float ver=smoothstep(.5,.12,fwidth(vMu.x)), k=step(q.x,.78)*step(abs(q.y),.78)*step(0.,vd), r=step(q.x,.66)*step(abs(q.y),.66)*step(0.,vd); diffuseColor.rgb*=.86+.28*vn(vMu*vec2(1.3,2.9)+vW.xz*.1); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.62),vec3(.045,.055,.065),r),k*ver); eR=r*step(.55,h21(floor(vec2(vMu.x/2.7+.5,vd))+floor(vW.xz*.11)))*ver; } else diffuseColor.rgb*=.8+.4*vn(vW.xz*.9);',
      fEmis: 'totalEmissiveRadiance+=vec3(1.,.62,.28)*uNight*(.018+eR*.9);',
    })
  );
  o.matrixAutoUpdate = false;
  o.layers.enable(1);
  o.name = 'buitenland';
  scene.add(o);
}
/** zet het land buiten de stad neer met het materiaal van de verre bomen */
export function buildBuitenland(bosM) {
  const y = landHoogte(),
    dicht = G.q.kaal ? 0.2 : G.q.simpel ? 0.3 : G.qn === 'laag' ? 0.45 : 0.7,
    mx = GEB.x + GEB.w / 2,
    mz = GEB.z + GEB.h / 2,
    S = Array.from({ length: 16 }, () => ({ A: [], B: [] })), // een taartpunt per kijkrichting
    zet = (x, hy, z, hg, s) => {
      const q = S[Math.min(15, ((Math.atan2(z - mz, x - mx) / (2 * Math.PI) + 0.5) * 16) | 0)];
      q.A.push(x, hy - 0.1, z, hg);
      q.B.push(hg * BREED[s] * (0.9 + 0.3 * h(x, z)), h(z, x) * 6.28, s, 0.85 + 0.3 * h(x + 1, z));
    };
  const V = { P: [], K: [], M: [] };
  vanDeFoto(zet, dicht, V);
  verzonnen(zet, y, dicht);
  huizen(zet, y, V);
  let n = 0;
  for (const { A, B } of S) {
    if (!A.length) continue;
    n += A.length / 4;
    const o = new T.Mesh(platGeo(new Float32Array(A), new Float32Array(B), true), bosM);
    o.matrixAutoUpdate = false;
    o.layers.enable(1);
    o.name = 'buitenbos';
    scene.add(o);
  }
  return n;
}

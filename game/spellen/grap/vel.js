// Eén tekenplaat met alle leesteksten en één net waarin alleen staat wat dichtbij hangt: samen één tekening, één materiaal en geen nieuwe spullen tijdens het spelen.
import * as T from 'three';
import { G, patch, hash2 } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { STAD } from '../../engine/kern/stad.js';
import { vulTekst } from '../../engine/kern/taal/taal.js';
import { t as woord } from './taal/index.js';
import { TEKSTEN, borden, maakKlaar } from './plaatsen.js';

/** per soort: maat op de plaat in punten, breedte en hoogte in meters, inkt, vlak en lettertype */
const HAND = '"Caveat Brush",cursive',
  DRUK = 'Overpass,Arial,sans-serif';
export const VORM = {
  briefje: { px: [152, 204], m: [0.23, 0.31], vlak: '#f6f3e6', inkt: '#22305a', letter: HAND },
  voordeur: { px: [204, 132], m: [0.32, 0.207], vlak: '#f4f5f2', inkt: '#1d3a2c', letter: DRUK, dik: 700 },
  krijt: { px: [176, 224], m: [0.58, 0.74], vlak: '#262b29', inkt: '#f3efe2', letter: HAND, rand: '#8a5a32' },
  bank: { px: [204, 64], m: [0.24, 0.075], vlak: '#b98f45', inkt: '#2b1e0c', letter: DRUK, dik: 600 },
  verboden: {
    px: [172, 220],
    m: [0.4, 0.512],
    vlak: '#f4f5f6',
    inkt: '#14213d',
    letter: DRUK,
    dik: 700,
    kop: '#b3151f',
  },
  halte: { px: [164, 212], m: [0.3, 0.388], vlak: '#ffffff', inkt: '#14213d', letter: DRUK, dik: 500, kop: '#0a4fa3' },
  plaquette: { px: [204, 148], m: [0.3, 0.218], vlak: '#54483a', inkt: '#efe2c4', letter: DRUK, dik: 600 },
};
const EFFEN = { hout: '#6b4a2c', paal: '#3d4a44', steen: '#8f8c84', rug: '#8d9094', papier: '#d9d5c6' };

/** breekt een tekst af op w punten; geeft de regels */
export function regels(g, tekst, w) {
  const L = [];
  let r = '';
  for (const woord of tekst.split(' ')) {
    const n = r ? r + ' ' + woord : woord;
    if (r && g.measureText(n).width > w) {
      L.push(r);
      r = woord;
    } else r = n;
  }
  if (r) L.push(r);
  return L;
}
function schrijf(g, tekst, x, y, w, h, V, max) {
  let L = [],
    p = max;
  for (; p > 7; p--) {
    g.font = `${V.letter === HAND ? '' : (V.dik || 600) + ' '}${p}px ${V.letter}`;
    L = regels(g, tekst, w);
    if (L.length * p * 1.12 <= h && L.every(r => g.measureText(r).width <= w)) break;
  }
  const b = y + (h - L.length * p * 1.12) / 2;
  L.forEach((r, i) => g.fillText(r, x + w / 2, b + (i + 0.82) * p * 1.12));
}
function tekenVel(g, soort, t, B, H) {
  const V = VORM[soort];
  g.fillStyle = V.rand || V.vlak;
  g.fillRect(0, 0, B, H);
  if (V.rand) {
    g.fillStyle = V.vlak;
    g.fillRect(8, 8, B - 16, H - 16);
  }
  g.textAlign = 'center';
  let boven = soort === 'briefje' ? 22 : 10;
  if (soort === 'briefje') {
    // een strookje plakband
    g.fillStyle = '#d8cfa4';
    g.fillRect(B / 2 - 24, 3, 48, 13);
  }
  if (V.kop) {
    const kop = Array.isArray(t) ? t[0] : woord('mededeling');
    g.fillStyle = V.kop;
    g.fillRect(0, 0, B, 46);
    g.fillStyle = '#fff';
    schrijf(g, kop, 8, 6, B - 16, 36, { ...V, dik: 800 }, 24);
    boven = 52;
  }
  g.fillStyle = V.inkt;
  schrijf(g, Array.isArray(t) ? t[1] : t, 13, boven, B - 26, H - boven - 10, V, soort === 'bank' ? 19 : 31);
}

let uvs = [],
  vast = {},
  net_ = null,
  P,
  N,
  U,
  n = 0;
/** tekent de plaat: alles in rijen naast elkaar, op telefoons half zo scherp */
function maakPlaat() {
  const k = G.q.simpel ? 0.55 : G.qn === 'laag' ? 0.7 : G.qn === 'middel' ? 0.85 : 1,
    B = 2048,
    vak = [];
  let x = 24,
    y = 0,
    rij = 0;
  // van hoog naar laag, dan blijft er weinig over
  const orde = TEKSTEN.map((_, i) => i).sort((a, b) => VORM[TEKSTEN[b][0]].px[1] - VORM[TEKSTEN[a][0]].px[1]);
  for (const i of orde) {
    const [b, h] = VORM[TEKSTEN[i][0]].px;
    if (x + b > B) {
      x = 0;
      y += rij + 4;
      rij = 0;
    }
    vak[i] = [x, y, b, h];
    x += b + 4;
    rij = Math.max(rij, h);
  }
  const H = Math.ceil((y + rij) / 64) * 64,
    c = document.createElement('canvas');
  c.width = Math.round(B * k);
  c.height = Math.round(H * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  const teken = () => {
    Object.entries(EFFEN).forEach(([naam, kleur], i) => {
      g.fillStyle = kleur;
      g.fillRect(0, i * 24, 22, 24);
      vast[naam] = [10 / B, (i * 24 + 11) / H, 12 / B, (i * 24 + 13) / H];
    });
    TEKSTEN.forEach(([s, maak], i) => {
      const t = maak(),
        [vx, vy, b, h] = vak[i];
      g.save();
      g.translate(vx, vy);
      const vul = q => vulTekst(q, { stad: STAD.naam, straat: woord('dezeStraat') });
      tekenVel(g, s, Array.isArray(t) ? t.map(vul) : vul(t), b, h);
      g.restore();
      uvs[i] = [(vx + 1) / B, (vy + 1) / H, (vx + b - 1) / B, (vy + h - 1) / H];
    });
  };
  teken();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = G.q.simpel ? 2 : 8;
  // een andere taal: dezelfde vakken, andere woorden
  haak('taal', () => {
    teken();
    t.needsUpdate = true;
  });
  return t;
}

/** een plat vlak: midden, kijkrichting a, achterover k, scheef r, breedte, hoogte en stuk van de plaat */
function vlak(x, y, z, a, k, r, b, h, uv) {
  if (n >= P.length / 12) return;
  const ca = Math.cos(a),
    sa = Math.sin(a),
    ck = Math.cos(k),
    sk = Math.sin(k),
    cr = Math.cos(r),
    sr = Math.sin(r),
    // naar buiten, naar rechts en omhoog, gezien door wie het leest
    nx = ca * ck,
    ny = sk,
    nz = -sa * ck,
    rx = -sa,
    rz = -ca,
    ux = -ca * sk,
    uy = ck,
    uz = sa * sk;
  [
    [-1, -1, 0, 3],
    [1, -1, 2, 3],
    [1, 1, 2, 1],
    [-1, 1, 0, 1],
  ].forEach(([p, q, i, j], v) => {
    const s = ((p * cr - (q * sr * h) / b) * b) / 2,
      t = ((q * cr + (p * sr * b) / h) * h) / 2,
      o = (n * 4 + v) * 3;
    P[o] = x + rx * s + ux * t;
    P[o + 1] = y + uy * t;
    P[o + 2] = z + rz * s + uz * t;
    N[o] = nx;
    N[o + 1] = ny;
    N[o + 2] = nz;
    U[(n * 4 + v) * 2] = uv[i];
    U[(n * 4 + v) * 2 + 1] = uv[j];
  });
  n++;
}
/** een staand balkje (vier zijden en een deksel) in een effen kleur */
function balk(x, y0, z, a, d, b, h, uv) {
  for (let q = 0; q < 4; q++) {
    const w = a + (q * Math.PI) / 2,
      uit = (q % 2 ? b : d) / 2;
    vlak(x + Math.cos(w) * uit, y0 + h / 2, z - Math.sin(w) * uit, w, 0, 0, q % 2 ? d : b, h, uv);
  }
  vlak(x, y0 + h, z, a, Math.PI / 2, 0, b, d, uv);
}
const TEKEN = {
  briefje(o, uv, [b, h]) {
    const c = Math.cos(o.h),
      s = -Math.sin(o.h),
      r = (hash2(o.t, 3) - 0.5) * 0.14,
      d = o.lamp ? 0.1 : 0.04;
    if (!o.lamp) balk(o.x, o.y, o.z, o.h, 0.06, 0.06, 1.62, vast.hout);
    vlak(o.x + c * d, o.y + 1.5, o.z + s * d, o.h, 0, r, b, h, uv);
    vlak(o.x + c * (d - 0.004), o.y + 1.5, o.z + s * (d - 0.004), o.h + Math.PI, 0, -r, b, h, vast.papier);
  },
  voordeur(o, uv, [b, h]) {
    vlak(o.x + Math.cos(o.h) * 0.045, o.y + 1.52, o.z - Math.sin(o.h) * 0.045, o.h, 0, 0, b, h, uv);
  },
  krijt(o, uv, [b, h]) {
    const c = Math.cos(o.h),
      s = -Math.sin(o.h);
    for (const e of [1, -1]) {
      const a = e > 0 ? o.h : o.h + Math.PI;
      vlak(o.x + c * 0.13 * e, o.y + 0.42, o.z + s * 0.13 * e, a, 0.2, 0, b, h, uv);
      vlak(o.x + c * 0.12 * e, o.y + 0.42, o.z + s * 0.12 * e, a + Math.PI, -0.2, 0, b, h, vast.hout);
      // de pootjes
      for (const q of [-1, 1])
        vlak(
          o.x + c * 0.215 * e + s * q * 0.26,
          o.y + 0.04,
          o.z + s * 0.215 * e - c * q * 0.26,
          a,
          0.2,
          0,
          0.05,
          0.1,
          vast.hout
        );
    }
  },
  bank(o, uv, [b, h]) {
    const d = -0.268;
    vlak(o.x + Math.cos(o.h) * d, o.y + 0.725, o.z - Math.sin(o.h) * d, o.h, 0.2, 0, b, h, uv);
  },
  verboden(o, uv, [b, h]) {
    const c = Math.cos(o.h) * 0.035,
      s = -Math.sin(o.h) * 0.035;
    balk(o.x, o.y, o.z, o.h, 0.05, 0.05, 1.52, vast.paal);
    vlak(o.x + c, o.y + 1.3, o.z + s, o.h, 0, 0, b, h, uv);
    vlak(o.x + c * 0.8, o.y + 1.3, o.z + s * 0.8, o.h + Math.PI, 0, 0, b, h, vast.rug);
  },
  halte(o, uv, [b, h]) {
    const c = Math.cos(o.h),
      s = -Math.sin(o.h),
      z = 1.45;
    vlak(o.x - c * 0.68 - Math.sin(o.h) * z, o.y + 1.5, o.z - s * 0.68 - Math.cos(o.h) * z, o.h, 0, 0, b, h, uv);
  },
  plaquette(o, uv, [b, h]) {
    balk(o.x, o.y, o.z, o.h, 0.22, 0.34, 0.82, vast.steen);
    vlak(o.x + Math.cos(o.h) * 0.03, o.y + 0.9, o.z - Math.sin(o.h) * 0.03, o.h, 0.72, 0, b, h, uv);
    vlak(o.x + Math.cos(o.h) * 0.02, o.y + 0.89, o.z - Math.sin(o.h) * 0.02, o.h + Math.PI, -0.72, 0, b, h, vast.steen);
  },
};

const MAX = 720;
/** tijdens het laden: de plaat, het materiaal en een leeg net */
export function bouwVel(scene) {
  const g = new T.BufferGeometry(),
    ix = new Uint16Array(MAX * 6);
  P = new Float32Array(MAX * 12);
  N = new Float32Array(MAX * 12);
  U = new Float32Array(MAX * 8);
  for (let i = 0; i < MAX; i++)
    ix.set(
      [0, 1, 2, 0, 2, 3].map(q => q + i * 4),
      i * 6
    );
  for (const [k, a, m] of [
    ['position', P, 3],
    ['normal', N, 3],
    ['uv', U, 2],
  ]) {
    const q = new T.BufferAttribute(a, m);
    q.setUsage(T.DynamicDrawUsage);
    g.setAttribute(k, q);
  }
  g.setIndex(new T.BufferAttribute(ix, 1));
  g.setDrawRange(0, 6);
  const mat = patch(new T.MeshStandardMaterial({ map: maakPlaat(), roughness: 0.75 }), {
    key: 'leesvel',
    envK: '.5',
    snow: '0.',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*(uNight*.05+lampLight(vW,.8));',
  });
  net_ = new T.Mesh(g, mat);
  net_.name = 'leesvel';
  net_.frustumCulled = false;
  net_.receiveShadow = true;
  net_.matrixAutoUpdate = false;
  scene.add(net_);
}
let ox = 1e9,
  oz = 1e9,
  straks = 1e9;
/** opnieuw vullen bij de volgende stap */
export const vernieuw = () => (ox = 1e9);
/** vult het net opnieuw als de camera een eindje verder is; hooguit een keer per zes meter */
export function stapVel(E, aan) {
  if (!net_) return;
  net_.visible = aan && n > 0;
  if (!aan || (Math.hypot(E.x - ox, E.z - oz) < 6 && G.time < straks)) return;
  ox = E.x;
  oz = E.z;
  const R = G.q.simpel ? 26 : 46,
    L = [];
  let wacht = false;
  borden.near(ox, oz, R, o => {
    const d = Math.hypot(o.x - ox, o.z - oz);
    if (d < R && !o.weg) L.push([d, o]);
  });
  L.sort((a, b) => a[0] - b[0]);
  n = 0;
  for (const [, o] of L) {
    if (!maakKlaar(o)) {
      if (!o.weg) wacht = true; // de grond is er nog niet
      continue;
    }
    TEKEN[o.s](o, uvs[o.t], VORM[o.s].m);
  }
  const g = net_.geometry;
  g.setDrawRange(0, n * 6);
  for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true;
  net_.visible = n > 0;
  straks = wacht ? G.time + 1 : 1e9; // over een tel nog eens kijken
}
/** het net zelf, voor de meting */
export const velMesh = () => net_;

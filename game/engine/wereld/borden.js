// Borden die nu kloppen: vertrektijden op de perrons en bij de bushokjes, en matrixborden boven de snelweg met de stand van dit moment.
import { STAD } from '../kern/stad.js';
import * as T from 'three';
import { G, patch, plekken, cls, tegelOp, ground, clamp } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';
import { live, vertrek, klok, sec, bijLive } from '../kern/live.js';
import { perronPlekken } from '../ov/tram.js';
const doek = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
  },
  verf = c => {
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = 8;
    return t;
  };
/** vlak met een eigen stuk van het vel: midden, langs (a, b), hoogte en breedte */
const vlak = (V, x, y, z, dx, dz, w, h, u0, v0, u1, v1) => {
    const q = V.p.length / 3;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      V.p.push(x + (dx * a * w) / 2, y + (b * h) / 2, z + (dz * a * w) / 2);
      V.n.push(-dz, 0, dx);
      V.u.push(a < 0 ? u0 : u1, b < 0 ? v1 : v0);
    }
    V.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
  },
  nieuwV = () => ({ p: [], n: [], u: [], i: [] });
const net = (V, m) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(V.p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(V.n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(V.u, 2));
  g.setIndex(V.i);
  const o = new T.Mesh(g, m);
  o.matrixAutoUpdate = false;
  return o;
};
// ================= vertrekborden
const N = 6,
  BW = 1024,
  BH = 336;
let S,
  bc,
  bg,
  bt,
  plek = [],
  bord = [],
  tk = 0;
function maakBorden() {
  [bc, bg] = doek(BW, BH * N);
  bt = verf(bc);
  const m = patch(new T.MeshStandardMaterial({ map: bt, roughness: 0.32 }), {
    key: 'dris',
    snow: '0.',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*(1.1+uNight*.5);',
  });
  const b = new GB();
  b.col([0.055, 0.06, 0.068]).mat(0.42, 0.5).at(0, 1.62, 0).cyl(0.055, 0.055, 3.24, 14);
  b.at(0, 2.86, 0.62).rbox(0.17, 0.72, 1.98, 0.035, 2);
  b.col([0.8, 0.42, 0.004]).mat(0.4).at(0, 3.3, 0.62).box(0.175, 0.05, 1.98);
  b.col([0.3, 0.31, 0.32]).mat(0.6, 0.4).at(0, 0.06, 0).cyl(0.13, 0.15, 0.12, 14);
  const kast = b.build();
  for (let i = 0; i < N; i++) {
    const V = nieuwV(),
      v0 = i / N + 0.002,
      v1 = (i + 1) / N - 0.002;
    vlak(V, 0.088, 2.85, 0.62, 0, -1, 1.88, 0.617, 0, v0, 1, v1);
    vlak(V, -0.088, 2.85, 0.62, 0, 1, 1.88, 0.617, 0, v0, 1, v1);
    const g = new T.Group(),
      k = new T.Mesh(kast, propMat()),
      w = net(V, m);
    k.castShadow = true;
    k.matrixAutoUpdate = false;
    g.add(k, w);
    g.visible = false;
    g.matrixAutoUpdate = false;
    S.add(g);
    bord.push({ g, p: null });
  }
}
/** vaste plekken: elk perron, en de bushokjes met een halte ernaast */
function zoekPlekken() {
  plek = [];
  const H = live.haltes,
    t = perronPlekken();
  for (const q of t) {
    const h = H.filter(h => Math.hypot(h.x - q.px, h.z - q.pz) < 60 && h.p.some(p => p[0].L[2] === 'tram'));
    if (h.length)
      plek.push({
        ...q,
        h: h.filter(
          e =>
            h.length < 2 ||
            Math.hypot(e.x - q.x, e.z - q.z) <= Math.min(...h.map(f => Math.hypot(f.x - q.x, f.z - q.z))) + 3
        ),
        naam: q.n,
      });
  }
  const A = plekken('abri');
  for (let i = 0; i < A.length; i += 5) {
    const x = A[i],
      y = A[i + 1],
      z = A[i + 2],
      r = A[i + 3],
      h = H.filter(h => Math.hypot(h.x - x, h.z - z) < 24 && !h.p.some(p => p[0].L[2] === 'tram')).sort(
        (a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)
      )[0];
    if (!h || t.some(q => Math.hypot(q.x - x, q.z - z) < 30)) continue;
    plek.push({ x, y, z, r, hok: [x, y, z, r], h: [h], naam: h.n.replace(STAD.naam + ', ', '') });
  }
}
/** het bord naast het bushokje, aan de kant met stoep; pas als de grond daar geladen is */
function zetNeer(p) {
  if (!p.hok) return;
  const [X, Y, Z, R] = p.hok,
    c = Math.cos(R),
    s = Math.sin(R);
  p.hok = null;
  let best = 99;
  for (const lx of [0.2, -0.55])
    for (const k of [1, -1]) {
      const lz = 2.42 * k,
        x = X + c * lx + s * lz,
        z = Z - s * lx + c * lz;
      let e = lx < 0 ? 0.2 : 0;
      for (const o of [-0.35, 0, 0.8, 1.6]) {
        const q = cls(x + s * o * k, z + c * o * k);
        e +=
          q === 18
            ? 5
            : o > 0.1
              ? 0
              : q === 1 || q === 3 || q === 17 || q === 19
                ? 4
                : q === 2
                  ? 1
                  : q === 10
                    ? 0.4
                    : 0;
      }
      if (e < best) {
        best = e;
        Object.assign(p, { x, z, r: R + (k < 0 ? Math.PI : 0), y: ground(x, z, Y + 1).h });
      }
    }
}
function schrijf(i, p) {
  const y0 = i * BH,
    g = bg,
    geel = '#ffb52b';
  g.fillStyle = '#040404';
  g.fillRect(0, y0, BW, BH);
  g.textBaseline = 'middle';
  const V = live.aan ? vertrek(p.h, 3, 5400) : [],
    L = '600 54px Overpass,Arial';
  g.fillStyle = geel;
  g.font = L;
  V.forEach((v, k) => {
    const y = y0 + 44 + k * 78,
      m = Math.round(v.t / 60);
    g.textAlign = 'left';
    g.font = '700 54px Overpass,Arial';
    g.fillText(v.r.p.L[1], 22, y + 4);
    g.font = L;
    g.fillText(v.r.p.naar, 142, y + 4, 610);
    g.textAlign = 'right';
    if (v.uit) {
      g.fillStyle = '#ff6a4d';
      g.fillText('vervalt', BW - 22, y + 4);
      g.fillStyle = geel;
    } else g.fillText(v.t < 40 ? 'nu' : m < 60 ? `${Math.max(1, m)} min` : klok(sec() + v.t), BW - 22, y + 4);
  });
  if (!V.length) {
    g.textAlign = 'center';
    g.fillText(live.aan ? 'Er rijdt nu niets meer' : 'Op tijd is een ruim begrip', BW / 2, y0 + 92);
    g.fillText(live.aan ? 'Lopen is ook gezond' : 'Kies Nu voor echte tijden', BW / 2, y0 + 170);
  }
  g.fillStyle = '#e9eef2';
  g.font = '600 40px Overpass,Arial';
  g.textAlign = 'left';
  g.fillText(p.naam, 22, y0 + BH - 32, 720);
  g.textAlign = 'right';
  g.fillText(klok(G.hour * 3600), BW - 22, y0 + BH - 32);
}
// ================= matrixborden
const CEL = ['', '30', '40', '50', '60', '70', '80', '90', '100', 'x', 'o', 'e', '<', '>', '110', '120'],
  MK = 4,
  SG = 1.32;
let mt,
  mm,
  poort = [];
function matrixVel() {
  const [c, g] = doek(1024, 1024),
    px = 1024 / MK;
  g.fillStyle = '#050505';
  g.fillRect(0, 0, 1024, 1024);
  const [d, k] = doek(48, 48);
  CEL.forEach((t, i) => {
    k.fillStyle = '#000';
    k.fillRect(0, 0, 48, 48);
    k.fillStyle = k.strokeStyle = '#fff';
    k.textAlign = 'center';
    k.textBaseline = 'middle';
    k.lineCap = 'butt';
    let kl = '#fff6d8',
      ring = false;
    if (/^\d/.test(t)) {
      ring = true;
      k.font = `800 ${t.length > 2 ? 19 : 25}px Overpass,Arial`;
      k.fillText(t, 24, 26);
    } else if (t === 'x') {
      kl = '#ff2a1c';
      k.lineWidth = 6;
      k.beginPath();
      k.moveTo(9, 9);
      k.lineTo(39, 39);
      k.moveTo(39, 9);
      k.lineTo(9, 39);
      k.stroke();
    } else if (t === 'o') {
      kl = '#35ff6a';
      k.lineWidth = 6;
      k.beginPath();
      k.moveTo(24, 6);
      k.lineTo(24, 38);
      k.moveTo(11, 26);
      k.lineTo(24, 40);
      k.lineTo(37, 26);
      k.stroke();
    } else if (t === 'e') {
      k.lineWidth = 5;
      k.beginPath();
      k.arc(24, 24, 18, 0, 7);
      k.moveTo(12, 37);
      k.lineTo(36, 11);
      k.stroke();
    } else if (t) {
      k.lineWidth = 6;
      const s = t === '<' ? 1 : -1;
      k.beginPath();
      k.moveTo(24 + s * 14, 10);
      k.lineTo(24 - s * 12, 36);
      k.moveTo(24 - s * 14, 20);
      k.lineTo(24 - s * 13, 37);
      k.lineTo(24 + s * 4, 37);
      k.stroke();
    }
    const D = k.getImageData(0, 0, 48, 48).data,
      X = (i % MK) * px,
      Y = ((i / MK) | 0) * px,
      s = px / 48;
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 48; x++) {
        const r = Math.hypot(x - 23.5, y - 23.5),
          rood = ring && r > 20.4 && r < 23.6,
          a = D[(y * 48 + x) * 4] > 110 && !(ring && r > 20);
        if (!rood && !a) continue;
        g.fillStyle = rood ? '#ff2a1c' : kl;
        g.beginPath();
        g.arc(X + (x + 0.5) * s, Y + (y + 0.5) * s, s * 0.4, 0, 7);
        g.fill();
      }
  });
  return verf(c);
}
const cel = c => {
  const i = CEL.indexOf(String(c || '').replace('!', ''));
  return i < 0 ? 0 : i;
};
/** portaal over de rijbaan: twee poten, een vakwerkligger en een bord boven elke strook */
function bouwPoort(p) {
  const [weg, , X, Yn, bear, eerste, L] = p,
    x = X,
    z = -Yn,
    a = (bear * Math.PI) / 180,
    fx = Math.sin(a),
    fz = -Math.cos(a),
    rx = -fz,
    rz = fx;
  let li = 0,
    re = 0;
  for (; li > -24 && cls(x + rx * (li - 0.5), z + rz * (li - 0.5)) === 1; li -= 0.5);
  for (; re < 24 && cls(x + rx * (re + 0.5), z + rz * (re + 0.5)) === 1; re += 0.5);
  const n = L.length;
  if (re - li < 4) return null;
  if (re - li > n * 3.6 + 7) {
    const m = clamp((li + re) / 2, -3, 3),
      h = (n * 3.6 + 5) / 2;
    li = Math.max(li, m - h);
    re = Math.min(re, m + h);
  }
  const y = ground(x, z, 60).h,
    h0 = Math.atan2(-rz, rx),
    b = new GB(),
    lig = y + 6.5,
    wd = re - li + 2.4,
    mid = (li + re) / 2;
  b.col([0.46, 0.48, 0.5]).mat(0.42, 0.75);
  for (const e of [li - 1.2, re + 1.2]) {
    const px = x + rx * e,
      pz = z + rz * e,
      g = ground(px, pz, y + 3).h;
    b.at(px, (g + lig + 0.5) / 2, pz, 0, h0, 0).rbox(0.34, lig + 0.5 - g, 0.34, 0.04, 2);
    b.at(px, g + 0.06, pz, 0, h0, 0).box(0.8, 0.16, 0.8);
  }
  const cx = x + rx * mid,
    cz = z + rz * mid;
  for (const [dy, d] of [
    [0, -0.35],
    [0, 0.35],
    [0.72, -0.35],
    [0.72, 0.35],
  ])
    b.at(cx + fx * d, lig + dy, cz + fz * d, 0, h0, 0).box(wd, 0.1, 0.1);
  const k = Math.max(3, Math.round(wd / 1.1));
  return { x, y, z, fx, fz, rx, rz, b, lig, li, re, n, eerste, h0, wd, k, weg, d: 0 };
}
function maakPoort(p) {
  const q = bouwPoort(p);
  if (!q) return null;
  const { b } = q,
    V = nieuwV(),
    sp = Math.min(3.6, (q.re - q.li) / q.n),
    m0 = clamp((q.li + q.re) / 2, -2.5, 2.5);
  b.at(0, 0, 0);
  for (let i = 0; i < q.k; i++)
    for (const d of [-0.35, 0.35]) {
      const e0 = q.li - 1.2 + (q.wd * i) / q.k,
        e1 = q.li - 1.2 + (q.wd * (i + 1)) / q.k,
        A = i % 2 ? 0.72 : 0,
        B = 0.72 - A;
      b.col([0.46, 0.48, 0.5])
        .mat(0.42, 0.75)
        .bar(
          q.x + q.rx * e0 + q.fx * d,
          q.lig + A,
          q.z + q.rz * e0 + q.fz * d,
          q.x + q.rx * e1 + q.fx * d,
          q.lig + B,
          q.z + q.rz * e1 + q.fz * d,
          0.035,
          6
        );
    }
  for (let i = 0; i < q.n; i++) {
    const e = m0 + (i - (q.n - 1) / 2) * sp,
      X = q.x + q.rx * e - q.fx * 0.62,
      Z = q.z + q.rz * e - q.fz * 0.62,
      y = q.lig + 0.42;
    b.col([0.02, 0.02, 0.022]).mat(0.5).at(X, y, Z, 0, q.h0, 0).rbox(SG, SG, 0.3, 0.05, 2);
    b.col([0.35, 0.36, 0.37])
      .mat(0.5, 0.5)
      .at(X + q.fx * 0.16, y, Z + q.fz * 0.16, 0, q.h0, 0)
      .rbox(SG * 0.8, SG * 0.8, 0.1, 0.03, 2);
    vlak(V, X - q.fx * 0.155, y, Z - q.fz * 0.155, q.rx, q.rz, SG - 0.1, SG - 0.1, 0, 0, 1 / MK, 1 / MK);
  }
  const o = new T.Mesh(b.build(), propMat());
  o.castShadow = true;
  o.matrixAutoUpdate = false;
  const w = net(V, mm);
  S.add(o, w);
  q.o = o;
  q.w = w;
  q.c = new Array(q.n).fill(-1);
  delete q.b;
  zetCodes(q);
  return q;
}
function zetCodes(q) {
  const u = q.w.geometry.attributes.uv;
  let ja = false;
  for (let i = 0; i < q.n; i++) {
    const c = live.aan ? cel(live.borden[q.eerste + i]) : 0;
    if (q.c[i] === c) continue;
    q.c[i] = c;
    ja = true;
    const r = 0.012,
      x = (c % MK) / MK + r,
      y = ((c / MK) | 0) / MK + r,
      e = 1 / MK - r * 2;
    /* randje eraf, anders lekt het buurvak door */ [
      [x, y + e],
      [x + e, y + e],
      [x + e, y],
      [x, y],
    ].forEach(([a, b], k) => u.setXY(i * 4 + k, a, b));
  }
  if (ja) u.needsUpdate = true;
}
// ================= bijhouden
/** geeft de bordplekken, matrixportalen en de functie zetNeer terug */
export const bordInfo = () => ({ plek, poort, zetNeer });
/** maakt de vertrekborden en het materiaal voor de matrixborden */
export function buildBorden(scene) {
  S = scene;
  maakBorden();
  mt = matrixVel();
  mm = patch(new T.MeshStandardMaterial({ map: mt, roughness: 0.4 }), {
    key: 'matrix',
    snow: '0.',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*(2.6+uNight*.8);',
  });
  bijLive(() => {
    plek = [];
    tk = 0;
  });
}
/** zet elke seconde borden bij de dichtste plekken en werkt matrixborden bij */
export function updateBorden(dt, x, z) {
  if (!S || (tk -= dt) > 0) return;
  tk = 1;
  if (!plek.length && live.haltes.length) zoekPlekken();
  const D = plek
    .map(p => [Math.hypot(p.x - x, p.z - z), p])
    .filter(q => q[0] < 170)
    .sort((a, b) => a[0] - b[0])
    .slice(0, N)
    .map(q => q[1]);
  for (const b of bord)
    if (b.p && !D.includes(b.p)) {
      b.p = null;
      b.g.visible = false;
    }
  for (const p of D)
    if (!bord.some(b => b.p === p)) {
      const b = bord.find(b => !b.p);
      if (!b) continue;
      if (p.hok) {
        if (!tegelOp(p.x, p.z)) continue;
        zetNeer(p);
      }
      b.p = p;
      b.g.position.set(p.x, p.y, p.z);
      b.g.rotation.y = p.r;
      b.g.updateMatrix();
      b.g.updateMatrixWorld(true);
      b.g.visible = true;
      b.v = 0;
    }
  let ja = false;
  bord.forEach((b, i) => {
    if (!b.p) return;
    if (b.v && G.time - b.v < 10) return;
    b.v = G.time;
    schrijf(i, b.p);
    ja = true;
  });
  if (ja) bt.needsUpdate = true;
  if (!live.weg) return;
  if (!poort.length) poort = live.weg.portalen.map(p => ({ p, q: null }));
  for (const e of poort) {
    const d = Math.hypot(e.p[2] - x, -e.p[3] - z);
    if (!e.q && e.q !== false && d < 850 && tegelOp(e.p[2], -e.p[3])) {
      e.q = maakPoort(e.p) || false;
      break;
    }
    if (e.q) {
      e.q.o.visible = e.q.w.visible = d < 1300;
      if (d < 1300) zetCodes(e.q);
    }
  }
}

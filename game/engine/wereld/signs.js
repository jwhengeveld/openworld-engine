// Verkeersborden, straatnaamborden en paaltjes langs de weg zetten.
// Heeft de stad data/borden.json (tools/bronnen/borden_ndw.py), dan staan de echte borden van het NDW op hun plek en in hun richting.
import { heeftLaag, STAD } from '../kern/stad.js';
import * as T from 'three';
import { json, G, rand, patch, ground, kaartKlas, hash2, collide, tegelOp, eenmalig } from '../kern/core.js';
import { opTegel, afTegel } from './world.js';
import { GB, Scatter } from '../bouw/geo.js';
import { net } from './net.js';
import { BL, KIND } from './bord/tekenen.js';
import { opVak } from './vakken.js';
import { LAND } from '../kern/land.js';
import { kiesBorden, echteBorden, maakBorden } from './bord/plaatsen.js';

const BORDEN = heeftLaag('borden') ? json('borden').catch(() => null) : Promise.resolve(null); // al tijdens het laden ophalen; zonder bestand kiest de engine zelf
const DEST = STAD.wijzers || [];
/** plaatst verkeersborden, straatnaamborden, wegwijzers en paaltjes langs de wegen */
export function buildSigns(scene, W) {
  // rood-witte fietswegwijzers en blauwe richtingborden als eigen textuur
  const R = [],
    used = [];
  for (const e of net.E) {
    if (e.k > 3 || e.L < 45) continue;
    for (const s of [1, -1]) {
      if (e.o && s < 0) continue;
      const k = s > 0 ? Math.max(0, e.p.length - 3) : Math.min(e.p.length - 2, 1),
        A = e.p[k],
        B = e.p[k + 1];
      const dx = (B[0] - A[0]) * s,
        dz = (B[2] - A[2]) * s,
        L = Math.hypot(dx, dz) || 1,
        fx = dx / L,
        fz = dz / L,
        off = 6.2,
        x = (A[0] + B[0]) / 2 - fz * off,
        z = (A[2] + B[2]) / 2 + fx * off;
      if (rand(x, z) < 0 || used.some(q => Math.hypot(q[0] - x, q[1] - z) < 190)) continue;
      const cl = kaartKlas(x, z);
      if (
        ![10, 5, 11, 23, 6, 9, 14].includes(cl) ||
        [0, 5, 10, 16].some(d => [0, 2.2, -2.2].some(o => kaartKlas(x - fx * d - fz * o, z - fz * d + fx * o) === 18))
      )
        continue;
      used.push([x, z]);
      const cand = [null, null, null];
      for (const [nm, X, Y] of DEST) {
        const vx = X - x,
          vz = -Y - z,
          D = Math.hypot(vx, vz);
        if (D < 160) continue;
        const co = (vx * fx + vz * fz) / D,
          si = (vx * -fz + vz * fx) / D,
          w = co > 0.72 ? 0 : si < 0 ? 1 : 2,
          sc = (w === 0 ? co : Math.abs(si)) - Math.abs(D - 2600) / 14000 + hash2(R.length, nm.length) * 0.25;
        if (co < -0.75) continue;
        if (!cand[w] || sc > cand[w][1]) cand[w] = [nm, sc];
      }
      const li = [
        ['↑', cand[0]],
        ['←', cand[1]],
        ['→', cand[2]],
      ]
        .filter(q => q[1])
        .map(q => [q[0], q[1][0]]);
      if (li.length) R.push({ x, z, a: Math.atan2(fz, -fx), li });
    }
    if (R.length >= 60) break;
  }
  const bw = 640,
    bh = 336,
    bc = document.createElement('canvas'),
    nc = 4,
    nr = Math.max(1, Math.ceil(R.length / nc)),
    kl = 0.72;
  bc.width = Math.round(bw * nc * kl);
  bc.height = Math.round(bh * nr * kl);
  const b2 = bc.getContext('2d');
  b2.scale(kl, kl);
  const bord = (V, x, y, z, a, w, h, uv) => {
    const nx = Math.cos(a),
      nz = -Math.sin(a),
      o = V.p.length / 3;
    for (const [d, e] of [
      [1, -1],
      [-1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      V.p.push(x - nz * w * d + nx * 0.05, y + h * e, z + nx * w * d + nz * 0.05);
      V.n.push(nx, 0, nz);
    }
    V.u.push(uv[0], uv[3], uv[2], uv[3], uv[2], uv[1], uv[0], uv[1]);
    V.ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  R.forEach((r, i) => {
    const X = (i % nc) * bw,
      Y = ((i / nc) | 0) * bh;
    b2.fillStyle = '#fff';
    b2.fillRect(X, Y, bw, bh);
    b2.fillStyle = BL;
    b2.beginPath();
    b2.roundRect(X + 6, Y + 6, bw - 12, bh - 12, 16);
    b2.fill();
    b2.fillStyle = '#fff';
    b2.textBaseline = 'middle';
    const rowh = (bh - 30) / Math.max(2, r.li.length);
    r.li.forEach(([ar, nm], k) => {
      const y = Y + 18 + rowh * (k + 0.5),
        left = ar !== '→';
      b2.font = '700 84px Arial';
      b2.textAlign = 'center';
      b2.fillText(ar, left ? X + 66 : X + bw - 66, y);
      if (/^A\d/.test(nm)) {
        b2.fillStyle = '#c8102e';
        b2.beginPath();
        b2.roundRect(left ? X + 130 : X + bw - 280, y - 36, 150, 72, 10);
        b2.fill();
        b2.strokeStyle = '#fff';
        b2.lineWidth = 4;
        b2.stroke();
        b2.fillStyle = '#fff';
        b2.font = '700 56px Overpass, Arial';
        b2.textAlign = 'center';
        b2.fillText(nm, left ? X + 205 : X + bw - 205, y + 5);
      } else {
        b2.font = '700 62px Overpass, Arial';
        b2.textAlign = left ? 'left' : 'right';
        b2.fillText(nm, left ? X + 130 : X + bw - 130, y + 5, bw - 170);
      }
    });
    r.uv = [(i % nc) / nc, ((i / nc) | 0) / nr, ((i % nc) + 1) / nc, (((i / nc) | 0) + 1) / nr];
  });
  G.routeSigns = R;
  const bt = eenmalig(new T.CanvasTexture(bc));
  bt.colorSpace = T.SRGBColorSpace;
  bt.flipY = false;
  bt.anisotropy = 8;
  const mat = (tex, key) =>
      patch(new T.MeshStandardMaterial({ map: tex, roughness: 0.38, side: T.DoubleSide, alphaTest: 0.5 }), {
        key,
        envK: '.5',
        snow: '0.',
        fColor: 'if(!gl_FrontFacing)diffuseColor.rgb=vec3(.34,.35,.36);',
        fEmis: 'totalEmissiveRadiance+=gl_FrontFacing?diffuseColor.rgb*(uNight*.16+lampLight(vW,1.)):vec3(0.);',
        uniforms: { tRand: { value: tex } },
        fHead: 'uniform sampler2D tRand;',
        schaduw: 'texture2D(tRand,vUv).a>.5',
      }),
    mb = mat(bt, 'anwb');
  const net_ = (V, m, klein) => {
    const q = new T.BufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute(V.p, 3));
    q.setAttribute('normal', new T.Float32BufferAttribute(V.n, 3));
    q.setAttribute('uv', new T.Float32BufferAttribute(V.u, 2));
    q.setIndex(V.ix);
    const o = new T.Mesh(q, m);
    if (klein) o.detail = 0.62;
    o.castShadow = true;
    o.matrixAutoUpdate = false;
    scene.add(o);
    return o;
  };
  const paal = (r, h, opt, it = []) => {
    const b = new GB().col([0.42, 0.43, 0.44]).mat(0.4, 0.6);
    b.at(0, h / 2, 0).cyl(r, r, h, 10);
    const geo = b.build();
    const sc = new Scatter(scene, geo, it, opt);
    sc.geo = geo;
    return sc;
  };
  const pp = paal(0.05, 3.8, { R: 260, cap: 80 }),
    staat = new Map();
  BORDEN.then(D => {
    const echt = D?.borden?.length && LAND.borden?.lijst ? echteBorden(D) : null;
    const zet = maakBorden(echt ? [...new Set(echt.flatMap(r => r.platen.map(p => p.k)))] : KIND, mat, net_, paal);
    zet(echt || kiesBorden());
    if (!echt)
      opVak.push((v, P) => {
        if (!P.heeft('i_bord')) return;
        const q = P.punten('i_bord'),
          B = new Float32Array((q.length / 4) * 5);
        for (let i = 0, o = 0; i < q.length; i += 4, o += 5) B.set([q[i], q[i + 2], q[i + 1], q[i + 3], 1], o);
        return zet(kiesBorden(B, (v.a * 131 + v.b) * 5000));
      });
  });
  opTegel.push(t => {
    const V = { p: [], n: [], u: [], ix: [] };
    for (const r of R) {
      if (tegelOp(r.x, r.z) !== t || collide({ x: r.x, z: r.z }, 1.2, ground(r.x, r.z).h)) continue;
      const y = ground(r.x, r.z).h;
      bord(V, r.x, y + 3.05, r.z, r.a, 1.45, 0.76, r.uv);
      for (const s of [-1, 1]) pp.add([r.x + Math.sin(r.a) * s, y, r.z + Math.cos(r.a) * s, 0]);
    }
    if (V.ix.length) staat.set(t.k, net_(V, mb));
  });
  afTegel.push(t => {
    const m = staat.get(t.k);
    if (m) {
      scene.remove(m);
      m.geometry.dispose();
      staat.delete(t.k);
      pp.wis(t);
    }
  });
}

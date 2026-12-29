// Een weg of pad dat in de gegevens over water loopt zonder brugdek: je viel er in het water. Waar het net van twee kanten
// op de oever aansluit en er hoogstens zestien meter niets onder zit, komt er een eenvoudige vlonder met leuning, ook om over te lopen en rijden.
import * as T from 'three';
import { G, CLS, cls, terrain, deck, tegelOp, TG, TEGEL } from '../kern/core.js';
import { opTegel, afTegel } from './world.js';
import { nearSegs } from './net.js';
import { GB, propMat } from '../bouw/geo.js';
const HALF = k => (k <= 2 ? 3.4 : k <= 3 ? 2.9 : k <= 6 ? 2.4 : k === 7 ? 1.6 : 1.1),
  STAP = 0.5,
  MAX = 32;

/** de stukken van een weg waar niets onder zit: rijen punten [x, y, z] met vaste grond ervoor en erna */
function gaten(e) {
  const S = [];
  for (let k = 0; k < e.p.length - 1; k++) {
    const a = e.p[k],
      b = e.p[k + 1],
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / STAP));
    for (let i = 0; i < n; i++)
      S.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n]);
  }
  const uit = [],
    vast = i => i >= 0 && i < S.length && tegelOp(S[i][0], S[i][2]) && terrain(S[i][0], S[i][2]) > S[i][1] - 0.15;
  let van = -1;
  S.forEach(([x, y, z], i) => {
    const leeg = !!tegelOp(x, z) && terrain(x, z) < y - 0.7 && deck(x, z) === null;
    if (leeg) {
      if (van < 0) van = i;
      return;
    }
    if (van > 0 && i - van > 1 && i - van <= MAX) {
      let a = van - 1,
        b = i;
      while (a > van - 10 && !vast(a)) a--;
      while (b < i + 9 && !vast(b)) b++;
      if (vast(a) && vast(b)) uit.push(S.slice(Math.max(0, a - 1), b + 2));
    }
    van = -1;
  });
  return uit;
}

const naast = ([x, , z]) => [-6, -3, 3, 6].some(a => [-6, -3, 3, 6].some(b => deck(x + a, z + b) !== null));
const staat = new Map();
/** legt vlonders waar een weg zonder brugdek over water loopt */
export function buildBrugjes(scene) {
  G.brugjes = [];
  const maak = t => {
    if (staat.has(t.k)) return;
    const x0 = t.ix * TEGEL,
      z0 = -(t.iy + 1) * TEGEL,
      gezien = new Set(),
      b = new GB(),
      hier = [];
    let er = false;
    nearSegs(x0 + TEGEL / 2, z0 + TEGEL / 2, TEGEL * 0.75, e => {
      if (e.k > 7 || gezien.has(e)) return;
      /* voetpaden niet: bij trappen, kelders en verhoogde pleinen hoort geen vlonder */ gezien.add(e);
      for (const S of gaten(e)) {
        const m = S[S.length >> 1];
        if (tegelOp(m[0], m[2]) !== t || S.some(naast) || !S.some(([x, , z]) => cls(x, z) === CLS.water)) continue;
        /* ligt er vlak naast al een dek, dan klopt de lijn van het net daar niet */ const half = HALF(e.k);
        er = true;
        hier.push([+m[0].toFixed(1), +m[2].toFixed(1), +((S.length - 1) * STAP).toFixed(1), e.k]);
        const D = (t.dek ||= new Int16Array(252 * 252).fill(-32768));
        for (let i = 0; i < S.length - 1; i++) {
          const [x, y, z] = S[i],
            [X, Y, Z] = S[i + 1],
            dx = X - x,
            dz = Z - z,
            l = Math.hypot(dx, dz) || 0.01,
            nx = -dz / l,
            nz = dx / l;
          for (let q = -half; q <= half; q += 0.5)
            for (let f = 0; f < 1; f += 0.5) {
              const c = Math.round(x + dx * f + nx * q - x0 + 0.5),
                r = Math.round(z + dz * f + nz * q - z0 + 0.5);
              if (c >= 0 && r >= 0 && c < 252 && r < 252 && D[r * 252 + c] <= -32000)
                D[r * 252 + c] = Math.round((y + (Y - y) * f) * 100);
            }
          const a = Math.atan2(-dz, dx),
            h = Math.atan2(Y - y, l),
            mx = (x + X) / 2,
            my = (y + Y) / 2,
            mz = (z + Z) / 2;
          const balk = (kant, hoog, breed, dik, lang = l + 0.06) =>
            b.at(mx + nx * kant, my + hoog, mz + nz * kant, 0, a, h).box(lang, dik, breed);
          b.col(e.k === 7 ? [0.2, 0.07, 0.055] : [0.09, 0.09, 0.092]).mat(0.9);
          balk(0, -0.09, half * 2, 0.2);
          b.col([0.22, 0.21, 0.19]).mat(0.85);
          for (const s of [-1, 1]) balk(s * half, -0.12, 0.22, 0.34);
          if (i && i < S.length - 2) {
            b.col([0.07, 0.08, 0.09]).mat(0.45, 0.6);
            for (const s of [-1, 1]) {
              balk(s * half, 0.98, 0.07, 0.07);
              if (!(i & 1)) balk(s * half, 0.5, 0.07, 0.96, 0.07);
            }
          }
        }
      }
    });
    if (!er) return;
    const mesh = new T.Mesh(b.build(), propMat());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    staat.set(t.k, mesh);
    G.brugjes.push(...hier);
  };
  opTegel.push(maak);
  afTegel.push(t => {
    const m = staat.get(t.k);
    if (m) {
      scene.remove(m);
      m.geometry.dispose();
      staat.delete(t.k);
    }
  });
  for (const t of TG.values()) maak(t);
}

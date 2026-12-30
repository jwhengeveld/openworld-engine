// Kiezen welk bord waar staat: uit de open kaart waar het bekend is, anders zoals het hoort.
import * as T from 'three';
import { plekken, kaartKlas, hash2, ground, eenmalig } from '../../kern/core.js';
import { nearest } from '../net.js';
import { poles as paalHash } from '../props.js';
import { Q, draw } from './tekenen.js';
import { LAND } from '../../kern/land.js';

/** zonder bordenbestand: op elke bordpaal van de kaart een bord dat bij de plek past */
export function kiesBorden(B_ = plekken('bord'), zaad = 0) {
  // knooppunten per wegkant
  const ends = (e, k, tt) => {
    let a = 0,
      b = 0;
    for (let i = 0; i < e.p.length - 1; i++) {
      const L = Math.hypot(e.p[i + 1][0] - e.p[i][0], e.p[i + 1][2] - e.p[i][2]);
      if (i < k) a += L;
      else if (i === k) {
        a += L * tt;
        b += L * (1 - tt);
      } else b += L;
    }
    return [a, b];
  };
  const L = [],
    rij = [];
  for (let i = 0; i < B_.length; i += 5) rij.push(B_.subarray(i, i + 5));
  rij.forEach((q, i) => {
    const x = q[0],
      z = q[2],
      y = q[1],
      h = hash2(zaad + i, 4);
    const r = nearest(x, z, k => k <= 6, 22),
      f = nearest(x, z, k => k === 7, 6);
    let a = q[3],
      S = null;
    const face = m => {
      const A = m.e.p[m.k],
        B = m.e.p[m.k + 1],
        dx = B[0] - A[0],
        dz = B[2] - A[2],
        L = Math.hypot(dx, dz) || 1,
        fx = dx / L,
        fz = dz / L,
        right = (x - m.x) * -fz + (z - m.z) * fx > 0;
      const s = right ? 1 : -1;
      return { a: Math.atan2(fz * s, -fx * s), s };
    };
    let park = false;
    for (const [ox, oz] of [
      [5, 0],
      [-5, 0],
      [0, 5],
      [0, -5],
      [3, 3],
      [-3, -3],
    ])
      if (kaartKlas(x + ox, z + oz) === 7) park = true;
    if (f && (!r || f.d < r.d * 0.7)) {
      a = face(f).a;
      S = h < 0.55 ? ['g12'] : h < 0.9 ? ['g11'] : ['c1', 'ob54'];
    } else if (r && r.d > 8.5 && [5, 6, 14].includes(kaartKlas(x, z))) S = h < 0.6 ? ['g7'] : ['c1', 'ob54'];
    else if (r) {
      const F = face(r);
      a = F.a;
      const [da, db] = ends(r.e, r.k, r.t),
        ahead = F.s > 0 ? db : da,
        behind = F.s > 0 ? da : db,
        big = r.e.k <= 3;
      if (r.e.o && F.s < 0) S = h < 0.7 ? ['c2', 'ob54'] : ['c2'];
      else if (r.e.o && behind < 20) S = ['c3'];
      else if (!big && ahead < 14) S = h < 0.72 ? ['b6'] : h < 0.78 ? ['b7'] : ['e1'];
      else if (!big && behind < 26) S = h < 0.55 ? ['zone30'] : ['a30'];
      else if (big && ahead < 22) S = h < 0.4 ? ['d1', 'b6'] : h < 0.7 ? ['b1'] : ['l2'];
      else if (big) S = h < 0.4 ? ['b1'] : h < 0.6 ? ['a50'] : h < 0.85 ? ['l2'] : ['j8'];
      else S = park ? ['e4'] : h < 0.45 ? ['e1'] : h < 0.7 ? ['l2'] : ['e4'];
    } else S = park ? ['e4'] : h < 0.5 ? ['g7'] : ['e1'];
    let yy = y + 2.42;
    const platen = [];
    for (const k of S) {
      const s = k === 'ob54' ? 0.25 : k === 'zone30' ? 0.38 : 0.31;
      platen.push({ a, k, s, dy: yy - y });
      yy -= k === 'ob54' ? 0.3 : S.length > 1 ? 0.52 : 0;
    }
    L.push({ x, y, z, a, platen });
  });
  return L;
}
/** de echte borden: per paal de plek, en per bord de rijrichting waarvoor het geldt (graden rechtsom vanaf noord) en de soort */
export function echteBorden(D) {
  const B_ = plekken('bord'),
    vak = new Map(),
    sleutel = (i, j) => i * 8192 + j;
  for (let p = 0; p < B_.length; p += 5) {
    const k = sleutel(Math.floor(B_[p] / 8), Math.floor(B_[p + 2] / 8));
    (vak.get(k) || vak.set(k, []).get(k)).push(p);
  }
  // de kaart weet de paal op een decimeter, het bordenbestand op een paar meter: elk bord naar de dichtstbijzijnde vrije paal
  const paren = [];
  D.borden.forEach((q, n) => {
    const I = Math.floor(q[0] / 8),
      J = Math.floor(q[1] / 8);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const p of vak.get(sleutel(I + i, J + j)) || []) {
          const d = Math.hypot(B_[p] - q[0], B_[p + 2] - q[1]);
          if (d < 4.5) paren.push([d, n, p]);
        }
  });
  const paalVan = new Map(),
    bezet = new Set();
  paren.sort((a, b) => a[0] - b[0]);
  for (const [, n, p] of paren)
    if (!paalVan.has(n) && !bezet.has(p)) {
      paalVan.set(n, p);
      bezet.add(p);
    }
  const L = [];
  D.borden.forEach((q, n) => {
    const p = paalVan.get(n);
    let x = q[0],
      z = q[1],
      y;
    if (p !== undefined) {
      x = B_[p];
      y = B_[p + 1];
      z = B_[p + 2];
    } else if (!D.soorten[q[3]].startsWith('D2')) {
      // geen paal op de kaart en in de rijbaan beland: dwars op de weg naar de kant (D2 staat echt op een vluchtheuvel)
      const m = nearest(x, z, k => k <= 7, 15),
        half = m && m.e.p[m.k][3];
      if (m && m.d < half + 0.3) {
        const b = (q[2] * Math.PI) / 180;
        let ux = x - m.x,
          uz = z - m.z,
          l = Math.hypot(ux, uz);
        if (l < 0.5) {
          ux = Math.cos(b);
          uz = Math.sin(b);
          l = 1;
        }
        /* midden op de weg: naar rechts */ x = m.x + (ux / l) * (half + 0.6);
        z = m.z + (uz / l) * (half + 0.6);
      }
    }
    const r = nearest(x, z, () => true, 40);
    if (p === undefined) y = r ? r.y : ground(x, z).h;
    const rijen = [];
    for (let i = 2; i < q.length; i += 2) {
      const k = D.soorten[q[i + 1]];
      if (!LAND.borden.lijst.kan(k)) continue;
      let R = rijen.find(R => Math.abs(((R.b - q[i] + 540) % 360) - 180) < 45);
      if (!R) {
        // de richting in het bestand is grof (meestal een kwartslag): loopt de weg ongeveer zo, dan telt de weg
        const b = (q[i] * Math.PI) / 180;
        let tx = Math.sin(b),
          tz = -Math.cos(b);
        if (r && r.d < 18) {
          const A = r.e.p[r.k],
            B = r.e.p[r.k + 1],
            dx = B[0] - A[0],
            dz = B[2] - A[2],
            l = Math.hypot(dx, dz) || 1,
            c = (dx * tx + dz * tz) / l;
          if (Math.abs(c) > 0.64) {
            tx = (dx / l) * Math.sign(c);
            tz = (dz / l) * Math.sign(c);
          }
        }
        rijen.push((R = { b: q[i], a: Math.atan2(tz, -tx), k: [] }));
      }
      R.k.push(k);
    }
    const platen = [];
    for (const R of rijen) {
      // onder elkaar; een onderbord zonder bord erboven blijft weg
      if (R.k.every(LAND.borden.lijst.onder)) continue;
      let yy = 2.45,
        vorige = 0;
      for (const k of R.k.slice(0, 4)) {
        const [s, h] = LAND.borden.lijst.maat(k);
        if (vorige) yy -= (vorige + h) / 2 + 0.015;
        if (yy - h / 2 < 0.7) break;
        vorige = h;
        platen.push({ a: R.a, k, s, dy: yy });
      }
    }
    if (platen.length) L.push({ x, y, z, a: platen[0].a, platen });
  });
  return L;
}
/** het vel met alle borden (KIND) tekenen; geeft een functie die borden en palen neerzet: L = [{ x, y, z, a, platen: [{ a, k, s, dy }] }], en die geeft weer een functie om ze weg te halen */
export function maakBorden(KIND, mat, net_, paal) {
  const COL = Math.max(6, Math.ceil(Math.sqrt(KIND.length))),
    rows = Math.ceil(KIND.length / COL),
    c = document.createElement('canvas'),
    m_ = Math.min(Q, Math.floor(4096 / COL));
  c.width = COL * m_;
  c.height = rows * m_;
  const g = c.getContext('2d');
  KIND.forEach((k, i) => {
    g.save();
    g.translate((i % COL) * m_, ((i / COL) | 0) * m_);
    g.scale(m_ / Q, m_ / Q);
    draw(g, k);
    g.restore();
  });
  const t = eenmalig(new T.CanvasTexture(c));
  t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8;
  const nr = new Map(KIND.map((k, i) => [k, i])),
    mr = mat(t, 'rvv'),
    rvvSc = paal(0.026, 2.7, { R: 150, cap: 220 }, []);
  return L => zetBorden(L, { COL, rows, nr, mr, rvvSc, KIND, net_ });
}
function zetBorden(L, { COL, rows, nr, mr, rvvSc, KIND, net_ }) {
  const vak = new Map(),
    poles = [],
    info = [];
  const quad = (x, y, z, a, s, k) => {
    const q_ = Math.floor(x / 500) * 1000 + Math.floor(z / 500);
    let V = vak.get(q_);
    if (!V) vak.set(q_, (V = { p: [], n: [], u: [], ix: [] }));
    const { p, n, u, ix } = V;
    const ix0 = ix.length,
      i = nr.get(k),
      u0 = (i % COL) / COL,
      v0 = ((i / COL) | 0) / rows,
      u1 = u0 + 1 / COL,
      v1 = v0 + 1 / rows,
      nx = Math.cos(a),
      nz = -Math.sin(a),
      rx = -nz * s,
      rz = nx * s,
      o = p.length / 3;
    x += nx * 0.035;
    z += nz * 0.035;
    for (const [d, e] of [
      [1, -1],
      [-1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      p.push(x + rx * d, y + s * e, z + rz * d);
      n.push(nx, 0, nz);
    }
    u.push(u0, v1, u1, v1, u1, v0, u0, v0);
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    return [q_, ix0];
  };
  for (const r of L) {
    let vk = null,
      ix0 = 0,
      ixN = 0;
    const platen = [];
    for (const p of r.platen) {
      const [q_, j0] = quad(r.x, r.y + p.dy, r.z, p.a, p.s, p.k);
      if (vk === null) {
        vk = q_;
        ix0 = j0;
      }
      ixN += 6;
      if (p.a === r.a) platen.push([p.dy, p.s, p.k]);
    }
    const item = [r.x, r.y, r.z, r.a];
    poles.push(item);
    info.push({ x: r.x, y: r.y, z: r.z, a: r.a, item, vk, ix0, ixN, platen });
  }
  const vakMesh = new Map(),
    staan = [];
  for (const [k, V] of vak.entries()) vakMesh.set(k, net_(V, mr, true));
  for (const q of poles) rvvSc.add(q);
  for (const r of info) {
    const m = vakMesh.get(r.vk);
    if (!m) continue;
    const o = {
      x: r.x,
      z: r.z,
      y: r.y,
      r: 0.09,
      breek: {
        soort: 'bord',
        sc: rvvSc,
        item: r.item,
        h: r.a,
        geo: m.geometry,
        ix0: r.ix0,
        ixN: r.ixN,
        platen: r.platen,
        paalGeo: rvvSc.geo,
        mat: mr,
        atlasRows: rows,
        atlasCol: COL,
        kinds: KIND,
      },
    };
    paalHash.add(o);
    staan.push(o);
  }
  return () => {
    for (const q of poles) rvvSc.weg(q);
    for (const o of staan) paalHash.del(o);
    for (const m of vakMesh.values()) {
      m.parent?.remove(m);
      m.geometry.dispose();
    }
  };
}

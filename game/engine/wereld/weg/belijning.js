// Strepen en vangrails op de grote wegen, per vak van 125 meter rond de speler. Waar Rijkswaterstaat ze heeft ingemeten komen ze uit data/snelweg.json; overal elders worden ze gemeten op het asfalt van de stad zelf, dus elke stad krijgt ze vanzelf.
import * as T from 'three';
import { G, TEGEL, tk, patch, cls, clsTop, tegelOp, ground, addSeg, wegSeg, taak } from '../../kern/core.js';
import { LAND } from '../../kern/land.js';
import { ZIJ } from '../../kern/stad.js';
import { net } from '../net.js';
import { rijbaan } from './rijbaan.js';
import { snelwegKlaar } from './snelweg.js';
import { punten, verdeeld, perVak, streep, banen, pijl, volgHoogte } from './gemeten.js';
import { bestaat } from '../world.js';
import { buitenDek, opDek, dekVorm, dekMat } from './buitendek.js';

const VAK = 125,
  /** wegsoorten met belijning: 0 snelweg, 1 hoofdweg */ GROOT = 1,
  GROEN = new Set([8, 10, 11, 12, 23]),
  /** doorsnede van een vangrail: afstand uit het hart en hoogte */ GOLF = [[0, 0.44], [0.07, 0.5], [0.07, 0.56], [0, 0.6], [0.07, 0.64], [0.07, 0.7], [0, 0.76]], // prettier-ignore
  /** en van een betonnen barrier */
  BETON = [[-0.3, 0], [-0.3, 0.08], [-0.17, 0.35], [-0.1, 0.85], [0.1, 0.85], [0.17, 0.35], [0.3, 0.08], [0.3, 0]]; // prettier-ignore
let scene = null,
  wit,
  staal,
  beton,
  klok = 0;
/** per vak: de wegen die er beginnen of doorheen lopen, en wat er staat */
const wegen = new Map(),
  staat = new Map(),
  /** per vak wat er is ingemeten */ echt = new Map(),
  /** vakjes van 12 meter waar ingemeten strepen liggen: daar rekent de computer niets uit */ bekend = new Set();
const sleutel = (i, j) => (i + 4000) * 10000 + j + 4000,
  vakVan = (x, z) => sleutel(Math.floor(x / VAK), Math.floor(z / VAK)),
  klein = (x, z) => Math.floor(x / 12) * 100003 + Math.floor(z / 12),
  asfalt = c => c === 1 || c === 26;
/** waar vandaan er naar de vloer gezocht wordt: niveau 1 ligt bovenop een viaduct, niveau 0 eronder, tenzij daar geen weg is */
const vanaf = (x, z, niveau) => (niveau || (clsTop(x, z) && !asfalt(cls(x, z))) ? 60 : -50);

/** de ingemeten snelweg over de vakken verdelen */
function neemOp(d) {
  const erbij = (k, soort, w) => {
    let l = echt.get(k);
    if (!l) echt.set(k, (l = { strepen: [], rails: [], barriers: [], vlakken: [] }));
    l[soort].push(w);
  };
  for (const r of d.strepen) {
    const U = verdeeld(punten(r, 2)),
      lijn = { U, niveau: r[1] };
    streep(r, vakVan, (k, s) => erbij(k, 'strepen', { ...s, lijn }), U);
    for (const q of verdeeld(punten(r, 2), 8)) bekend.add(klein(q.x, q.z));
  }
  for (const r of d.rails) {
    const U = verdeeld(punten(r, 2)),
      lijn = { U, niveau: r[1], rand: true };
    perVak(U, vakVan, (k, L) => erbij(k, r[0] ? 'barriers' : 'rails', { punten: L, lijn }));
  }
  for (const r of d.vlakken) {
    const P = punten(r, 2);
    for (const V of r[0] ? banen(P) : [P]) erbij(vakVan(...V[0]), 'vlakken', { P: V, niveau: r[1] });
  }
  for (const r of d.pijlen)
    for (const V of pijl(r)) erbij(vakVan(r[2] / 100, r[3] / 100), 'vlakken', { P: V, niveau: r[1] });
}

/** zoekt per vak welk stuk van elke grote weg erin ligt, in meters vanaf het begin van die weg */
function verdeel() {
  wegen.clear();
  for (const e of net.E) {
    if (e.k > GROOT || e.L < 12) continue;
    let nu = null,
      stuk = null,
      s = 0;
    e.p.forEach((q, i) => {
      if (i) s += Math.hypot(q[0] - e.p[i - 1][0], q[2] - e.p[i - 1][2]);
      if (bekend.has(klein(q[0], q[2]))) return (nu = stuk = null);
      const k = vakVan(q[0], q[2]);
      if (stuk) stuk.tot = s;
      if (k === nu) return;
      nu = k;
      stuk = { e, van: s, tot: s };
      let l = wegen.get(k);
      if (!l) wegen.set(k, (l = []));
      l.push(stuk);
    });
  }
}
/** een veelhoek met om de vier meter een punt op de rand, zodat hij de helling volgt */
const fijner = P =>
  P.flatMap((q, i) => {
    const v = P[(i || P.length) - 1],
      n = Math.ceil(Math.hypot(q[0] - v[0], q[1] - v[1]) / 4);
    return Array.from({ length: n }, (_, j) => [
      v[0] + ((q[0] - v[0]) * (j + 1)) / n,
      v[1] + ((q[1] - v[1]) * (j + 1)) / n,
    ]);
  });
const streepVorm = (L, V = []) => {
  const p = [],
    z = [],
    ix = [];
  for (const { breed, tand, punten } of L)
    punten.forEach((q, i) => {
      const y = (q.h ?? ground(q.x, q.z, q.y + 1.5).h) + 0.03,
        n = p.length / 3;
      p.push(q.x, y, q.z, q.x, y, q.z);
      const b = (tand && i ? 0.04 : breed) / 2;
      z.push(q.nx, q.nz, b, -q.nx, -q.nz, b);
      if (i) ix.push(n - 2, n, n - 1, n, n + 1, n - 1);
    });
  for (const { P, niveau } of V) {
    if (!tegelOp(...P[0])) continue;
    const F = fijner(P),
      n = p.length / 3;
    for (const [x, y] of F) {
      p.push(x, ground(x, y, vanaf(x, y, niveau)).h + 0.03, y);
      z.push(0, 0, 1);
    }
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(
      F.map(q => new T.Vector2(...q)),
      []
    )) {
      const [A, B, C] = [F[a], F[b], F[c]],
        om = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0;
      ix.push(n + a, n + (om ? c : b), n + (om ? b : c));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); // prettier-ignore
  g.setAttribute('aZ', new T.Float32BufferAttribute(z, 3));
  g.setIndex(ix);
  return g;
};
/** de plaat met golf en om de vier meter een paal; zet meteen de botsing neer */
const railVorm = (R, wie) => {
  const p = [],
    ix = [];
  const vlak = (a, b, c, d) => {
    const n = p.length / 3;
    p.push(...a, ...b, ...c, ...d);
    ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const L of R) {
    const H = L.map(q => q.h ?? ground(q.x, q.z, q.y + 1.5).h),
      kop = i => (i === 0 || i === L.length - 1) && !L[i].door;
    // de golf wijst naar de weg; aan het begin en eind zakt de rail in de grond
    const punt = (i, [u, h]) => {
      const q = L[i],
        eind = kop(i) ? 0.62 : 0;
      return [q.x - q.nx * q.k * u, H[i] + h - eind, q.z - q.nz * q.k * u];
    };
    for (let i = 0; i < L.length; i++) {
      const q = L[i],
        b = 0.05,
        top = H[i] + (kop(i) ? 0.1 : 0.72),
        X = q.x + q.nx * q.k * 0.09,
        Z = q.z + q.nz * q.k * 0.09,
        h = (sx, sz, y) => [X + q.nx * sx * b + q.nz * sz * b, y, Z + q.nz * sx * b - q.nx * sz * b];
      for (const [a, c] of [
        [
          [-1, -1],
          [1, -1],
        ],
        [
          [1, -1],
          [1, 1],
        ],
        [
          [1, 1],
          [-1, 1],
        ],
        [
          [-1, 1],
          [-1, -1],
        ],
      ])
        // prettier-ignore
        vlak(h(...a, H[i] - 0.2), h(...c, H[i] - 0.2), h(...c, top), h(...a, top));
      if (!i) continue;
      for (let g = 0; g < GOLF.length - 1; g++) vlak(punt(i - 1, GOLF[g]), punt(i, GOLF[g]), punt(i, GOLF[g + 1]), punt(i - 1, GOLF[g + 1])); // prettier-ignore
      const v = L[i - 1];
      addSeg([v.x, v.z, q.x, q.z, Math.min(H[i], H[i - 1]) - 0.3, Math.max(H[i], H[i - 1]) + 0.8], wie);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
};
/** de doorsnede van een barrier langs de lijn, met botsing */
const barrierVorm = (R, wie) => {
  const p = [],
    ix = [];
  for (const L of R) {
    const H = L.map(q => q.h ?? ground(q.x, q.z, q.y + 1.5).h);
    L.forEach((q, i) => {
      const n = p.length / 3;
      for (const [u, h] of BETON) p.push(q.x + q.nx * u, H[i] + h, q.z + q.nz * u);
      if (!i) return;
      const m = BETON.length,
        v = L[i - 1];
      for (let j = 0; j < m - 1; j++) ix.push(n - m + j, n - m + j + 1, n + j, n + j, n - m + j + 1, n + j + 1);
      addSeg([v.x, v.z, q.x, q.z, Math.min(H[i], H[i - 1]) - 0.3, Math.max(H[i], H[i - 1]) + 0.9], wie);
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  const los = g.toNonIndexed();
  los.computeVertexNormals();
  return los;
};
/** aan welke kant van een ingemeten rail ligt de weg? De golf wijst ernaartoe; tussen twee rijbanen aan allebei de kanten */
function kanten(L) {
  const m = [0, 0];
  for (const q of L)
    [1, -1].forEach((k, i) => {
      for (let u = 0.5; u < 5; u += 0.5) {
        const x = q.x + q.nx * k * u,
          z = q.z + q.nz * k * u;
        if (asfalt(cls(x, z)) || asfalt(clsTop(x, z))) return void (m[i] += 1 / u);
      }
    });
  const K = m[0] && m[1] && Math.min(...m) > Math.max(...m) * 0.4 ? [1, -1] : [m[0] > m[1] ? -1 : 1];
  return K.map(k => L.map(q => ({ ...q, k })));
}
/** hoogte van een ingemeten lijn: volgt over tachtig meter aan weerszijden of hij over het dek loopt of eronderdoor */
function hoogteLangs({ U, niveau, rand }, s0, s1) {
  const st = U.at(-1).s / (U.length - 1),
    a = Math.max(0, Math.floor((s0 - 80) / st)),
    b = Math.min(U.length - 1, Math.ceil((s1 + 80) / st)),
    H = volgHoogte(
      U.slice(a, b + 1).map(q => {
        // een rail staat op de rand van het dek: ook net ernaast kijken
        let d = null;
        for (const u of rand ? [0, 0.7, -0.7, 1.4, -1.4] : [0, 0.4, -0.4]) {
          const g = ground(q.x + q.nx * u, q.z + q.nz * u, 60);
          if (g.deck && (d === null || g.h > d)) d = g.h;
        }
        return { t: ground(q.x, q.z, -50).h, d };
      }),
      !!niveau,
      !!niveau || !asfalt(cls(U[a].x, U[a].z))
    ),
    // het raster van het dek is grof: even gladstrijken
    G5 = H.map((h, i) => {
      const L = H.slice(Math.max(0, i - 2), i + 3).filter(q => Math.abs(q - h) < 0.7);
      return L.reduce((x, y) => x + y, 0) / L.length;
    });
  /* een kort gat tussen twee hoge stukken is een viaduct waarvan de kaart het dek niet kent: daar loopt de weg gewoon door */ const r =
      Math.ceil(45 / st),
    dal = G5.map((h, i) => {
      if (G5.length < 3) return h;
      let l = -99,
        q = -99;
      for (let d = 0; d <= r; d++) {
        if (i - d >= 0) l = Math.max(l, G5[i - d]);
        if (i + d < G5.length) q = Math.max(q, G5[i + d]);
      }
      const m = Math.min(l, q);
      return m - h > 1.6 ? m : h;
    });
  return s => {
    const f = Math.max(0, Math.min(G5.length - 1.001, s / st - a)),
      i = Math.floor(f),
      op = L => (L.length < 2 ? L[0] : L[i] + (L[i + 1] - L[i]) * (f - i));
    return [op(dal), op(dal) - op(G5) > 0.8];
  };
}
/** alleen de stukken die op een tegel liggen, met hun hoogte h */
function opKaart({ punten: L, lijn }) {
  const h = hoogteLangs(lijn, L[0].s, L.at(-1).s),
    U = [[]];
  for (const q of L) {
    if (tegelOp(q.x, q.z)) {
      const [y, brug] = h(q.s);
      U.at(-1).push({ ...q, h: y, brug });
    } else if (U.at(-1).length) U.push([]);
  }
  return U.filter(l => l.length > 1);
}
/** het verkeer rijdt midden op de rijstrook die getekend is: zet per punt van de weg neer hoe ver rechts die ligt */
function zetStrook(e, rij) {
  if (!e.o || !rij.length) return;
  const M = (e.gemeten ||= []);
  let s = 0,
    j = 0;
  e.p.forEach((q, i) => {
    if (i) s += Math.hypot(q[0] - e.p[i - 1][0], q[2] - e.p[i - 1][2]);
    while (j < rij.length - 1 && Math.abs(rij[j + 1][0] - s) <= Math.abs(rij[j][0] - s)) j++;
    if (Math.abs(rij[j][0] - s) < 8) M[i] = rij[j][1];
  });
  // waar niets te meten viel (een afslag) de dichtstbijzijnde meting, maar nooit buiten de weg
  e.strook = e.p.map((q, i) => {
    if (M[i] !== undefined) return M[i];
    for (let d = 1; d < e.p.length; d++) {
      const u = M[i - d] ?? M[i + d];
      if (u !== undefined) return Math.max(-q[3], Math.min(q[3], u));
    }
    return 0;
  });
}
function* bouw(k, v) {
  const strepen = [],
    rails = [],
    bezet = new Set();
  const M = echt.get(k),
    dek = [],
    barriers = [];
  if (M) {
    for (const s of M.strepen)
      for (const L of opKaart(s)) {
        strepen.push({ ...s, punten: L });
      }
    // het wegdek volgt de hele lijn, ook tussen de losse streepjes door
    for (const lijn of new Set(M.strepen.map(s => s.lijn))) {
      const U = lijn.U,
        hier = i => U[i] && vakVan(U[i].x, U[i].z) === k;
      let stuk = [];
      for (let i = 0; i <= U.length; i++) {
        if (hier(i) || hier(i - 1)) stuk.push(U[i] || U[i - 1]);
        if (!hier(i) && stuk.length) {
          if (stuk.length > 1) for (const L of opKaart({ punten: stuk, lijn })) dek.push(...buitenDek(L));
          stuk = [];
        }
      }
    }
    yield;
    if (staat.get(k) !== v) return;
    for (const s of M.rails) for (const L of opKaart(s)) rails.push(...kanten(L.map(opDek)));
    for (const s of M.barriers) barriers.push(...opKaart(s).map(L => L.map(opDek)));
    yield;
    if (staat.get(k) !== v) return;
  }
  for (const { e, van, tot } of wegen.get(k) || []) {
    const hoog = e.p.some(q => clsTop(q[0], q[2]) && ground(q[0], q[2], q[1] + 1.5).deck);
    const U = rijbaan(e.p, {
      van,
      tot,
      isWeg: (x, z) => asfalt(cls(x, z)) || (hoog && asfalt(clsTop(x, z))),
      isBerm: (x, z) => !clsTop(x, z) && GROEN.has(cls(x, z)),
      snel: e.k === 0,
      een: !!e.o,
      rechts: ZIJ > 0,
    });
    zetStrook(e, U.rij);
    for (const s of U.strepen) {
      if (s.deel) {
        // liggen twee wegen op hetzelfde asfalt, dan tekent alleen de eerste de deelstrepen
        const q = s.punten[0],
          h = Math.round(q.x / 6) * 100003 + Math.round(q.z / 6);
        if (bezet.has(h)) continue;
        bezet.add(h);
      }
      strepen.push(s);
    }
    rails.push(...U.rails);
    yield;
    if (staat.get(k) !== v) return;
  }
  const zet = (g, m, schaduw) => {
    const o = new T.Mesh(g, m);
    o.matrixAutoUpdate = false;
    o.receiveShadow = true;
    o.castShadow = schaduw;
    scene.add(o);
    v.o.push(o);
  };
  if (dek.length) zet(dekVorm(dek), dekMat(), true);
  if (strepen.length || M?.vlakken.length) zet(streepVorm(strepen, M?.vlakken), wit, false);
  yield;
  if (staat.get(k) !== v) return;
  if (rails.length) zet(railVorm(rails, 'rail' + k), staal, true);
  if (barriers.length) zet(barrierVorm(barriers, 'rail' + k), beton, true);
}
function weg(k) {
  for (const o of staat.get(k).o) {
    scene.remove(o);
    o.geometry.dispose();
  }
  wegSeg('rail' + k);
  staat.delete(k);
}
/** maakt de materialen; na het wegennet aanroepen */
export function buildBelijning(s) {
  scene = s;
  verdeel();
  snelwegKlaar.then(d => {
    if (!d) return;
    neemOp(d);
    for (const k of [...staat.keys()]) weg(k);
    verdeel();
  });
  wit = patch(
    new T.MeshStandardMaterial({
      color: new T.Color(LAND.snelwegen?.streep || '#d9dad6'),
      roughness: 0.6,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    {
      key: 'streep',
      fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);',
      // van ver wordt een streep nooit smaller dan een beeldpunt, maar wel lichter: dan flikkert hij niet weg
      vHead: 'attribute vec3 aZ; varying vec2 vZ;',
      vBegin: 'float zd=length(position-uCam); float zb=max(aZ.z,zd*uPx.y*.75); vZ=vec2(aZ.z/zb,zd); transformed.xz+=aZ.xy*zb; transformed.y+=zd*.0006;', // prettier-ignore
      fHead: 'varying vec2 vZ;',
      fColor: 'float zs=smoothstep(.22,.60,vn(vW.xz*7.)*.6+vn(vW.xz*23.)*.4); diffuseColor.rgb*=mix(1.,.74+.26*zs,smoothstep(60.,10.,vZ.y)); diffuseColor.a=min(1.,vZ.x*1.25)*(1.-uSnow*.8);', // prettier-ignore
    }
  );
  staal = patch(
    new T.MeshStandardMaterial({
      color: new T.Color(LAND.snelwegen?.vangrail || '#8b9094'),
      roughness: 0.42,
      metalness: 0.6,
      side: T.DoubleSide,
    }),
    {
      key: 'vangrail',
      fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);',
    }
  );
  beton = patch(
    new T.MeshStandardMaterial({
      color: new T.Color(LAND.snelwegen?.barrier || '#9c9a93'),
      roughness: 0.9,
      side: T.DoubleSide,
    }),
    {
      key: 'barrier',
      fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);',
      fColor: 'diffuseColor.rgb*=.82+.3*vn(vW.xz*.7+vW.y*2.)*(.6+.4*vn(vW.xz*9.));',
    }
  );
}
/** houdt de vakken rond de speler bij */
export function updateBelijning(dt, x, z) {
  if (!scene || (klok -= dt) > 0) return;
  klok = 0.5;
  const ver = G.q?.simpel ? 260 : 520,
    n = Math.ceil(ver / VAK),
    ci = Math.floor(x / VAK),
    cj = Math.floor(z / VAK);
  for (const [k, v] of staat) if (Math.hypot(v.x - x, v.z - z) > ver + VAK * 1.6) weg(k);
  for (let i = ci - n; i <= ci + n; i++)
    for (let j = cj - n; j <= cj + n; j++) {
      const k = sleutel(i, j),
        mx = (i + 0.5) * VAK,
        mz = (j + 0.5) * VAK;
      if (staat.has(k) || !(wegen.has(k) || echt.has(k)) || Math.hypot(mx - x, mz - z) > ver) continue;
      /* pas als ook de randen geladen zijn: een halve weg meet verkeerd */ const r = VAK / 2 + 36;
      const op = ([a, b]) =>
        tegelOp(mx + a, mz + b) || !bestaat.has(tk(Math.floor((mx + a) / TEGEL), Math.floor(-(mz + b) / TEGEL)));
      if (![[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]].every(op)) continue; // prettier-ignore
      const v = { x: mx, z: mz, o: [] };
      staat.set(k, v);
      taak(bouw(k, v), null, { x: mx, z: mz });
    }
}

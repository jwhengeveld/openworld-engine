// Straatmeubilair op de echte plekken uit de BGT; hekken, hagen, naamborden en de lantaarn-lichtkaart.
import { STAD, wijkvak } from '../kern/stad.js';
import * as T from 'three';
import { G, U, patch, Hash, hash2, cls, ground, elk, elkOok, plekkenBij, bordNr, addSeg, Veel } from '../kern/core.js';
import { GB, Scatter, propMat, bikeGeo } from '../bouw/geo.js';
import { opTegel, afTegel, opGat } from './world.js';
import { opVak } from './vakken.js';
export const poles = new Hash(10);
/** de speelrekken: wat er staat, zodat een spel er een kan overnemen */
export const speel = { sc: null };
/** zet straatmeubilair, lantaarns, hekken, naamborden en spoor in de stad */
export async function buildProps(scene, W) {
  opGat.push((x0, x1, z0, z1) => {
    const L = [];
    poles.near((x0 + x1) / 2, (z0 + z1) / 2, 180, o => {
      if (o.x >= x0 && o.x < x1 && o.z >= z0 && o.z < z1) L.push(o);
    });
    for (const o of L) poles.del(o);
    return () => {
      for (const o of L) poles.add(o);
    };
  }); // wie een paal niet ziet, botst er ook niet tegen
  const paal = o => {
      poles.add(o);
      return () => poles.del(o);
    },
    ding = (sc, q) => {
      sc.add(q);
      return () => sc.weg(q);
    },
    put = (n, g, o) => {
      const sc = new Scatter(scene, g, [], o);
      elkOok(n, (x, y, z, h) => ding(sc, [x, y, z, h, 1]));
    },
    pole = (n, r) => elkOok(n, (x, y, z) => paal({ x, z, y, r }));
  opVak.push((v, P) => {
    G.lampVuil = 1;
    return plekkenBij(P, (v.a * 131 + v.b) * 5000);
  });
  // lantaarns op de echte BGT-plekken, per buurt en wegtype: Nieuwegeins bordeauxrood, woonerf-paddenstoel, antraciet en historische sierlantaarn (Vreeswijk/Jutphaas)
  const mast = (kleur, h = 5.9, u = 0.75) => {
    const g = new GB().col(kleur).mat(0.46, 0.35);
    g.at(0, 0.55, 0).cyl(0.075, 0.086, 1.1, 10);
    g.at(0, 1.1 + (h - 1.3) / 2, 0).cyl(0.04, 0.062, h - 1.3, 8);
    g.bar(0, h - 0.32, 0, u * 0.38, h - 0.05, 0, 0.028, 6).bar(u * 0.38, h - 0.05, 0, u, h, 0, 0.026, 6);
    g.col([0.14, 0.15, 0.16]).mat(0.42, 0.5);
    g.at(u + 0.23, h, 0, 0, 0, 0.04).box(0.6, 0.072, 0.22);
    g.col([1, 0.82, 0.54]).mat(0.3, 0, 1);
    g.at(u + 0.25, h - 0.042, 0, 0, 0, 0.04).box(0.44, 0.012, 0.16);
    return g.build();
  };
  const erfMast = () => {
    const g = new GB().col([0.185, 0.026, 0.032]).mat(0.48, 0.3);
    g.at(0, 1.85, 0).cyl(0.042, 0.062, 3.7, 9);
    g.col([0.18, 0.17, 0.16]).mat(0.45, 0.4).at(0, 3.86, 0).cyl(0.1, 0.34, 0.18, 14);
    g.col([1, 0.8, 0.5]).mat(0.25, 0, 1).at(0, 3.73, 0).cyl(0.18, 0.14, 0.12, 12);
    return g.build();
  };
  const sierMast = () => {
    const g = new GB().col([0.02, 0.052, 0.032]).mat(0.45, 0.45);
    g.at(0, 0.38, 0).cyl(0.09, 0.12, 0.76, 10);
    g.at(0, 2.15, 0).cyl(0.045, 0.072, 2.9, 10);
    g.at(0, 0.78, 0).cyl(0.11, 0.09, 0.09, 10).at(0, 3.62, 0).cyl(0.09, 0.05, 0.12, 10);
    g.col([1, 0.8, 0.48]).mat(0.2, 0, 1).at(0, 3.92, 0).cyl(0.17, 0.12, 0.38, 6);
    g.col([0.02, 0.052, 0.032])
      .mat(0.42, 0.5)
      .at(0, 4.22, 0)
      .cyl(0.03, 0.26, 0.24, 6)
      .at(0, 4.38, 0)
      .cyl(0.015, 0.03, 0.12, 6);
    return g.build();
  };
  /** een ding dat om kan: het staat op zijn plek en in de lijst van palen */
  const breek = (sc, soort, q, r) => {
    const o = {
      x: q[0],
      z: q[2],
      y: q[1],
      r,
      breek: { soort, sc, item: q, h: q[3] || 0, kleur: q[5] || null, licht: null },
    };
    sc.add(q);
    poles.add(o);
    return o;
  };
  const wegBreek = o => () => {
    o.breek.sc.weg(o.breek.item);
    poles.del(o);
    if (o.breek.licht) dooft(o.breek.licht);
  };
  const Lrood = new Scatter(scene, mast([0.185, 0.026, 0.032], 6.0, 0.78), [], { R: 260, cap: 520 }),
    Lgrijs = new Scatter(scene, mast([0.048, 0.052, 0.058], 5.8, 0.66), [], { R: 240, cap: 260 }),
    Lerf = new Scatter(scene, erfMast(), [], { R: 180, cap: 200 }),
    Lsier = new Scatter(scene, sierMast(), [], { R: 170, cap: 110 });
  elkOok('lamp', (x, y, z, h, i) => {
    const c = cls(x, z);
    // welke mast er staat hangt van de wijk af: stad.json, lampen
    const w = c === 1 ? '' : wijkvak(STAD.lampen, x, z);
    let sc = Lrood;
    if (w === 'sier') sc = Lsier;
    else if (w === 'erf' && (c === 2 || c === 5 || c === 7 || c === 14) && hash2(i, 13) < 0.58) sc = Lerf;
    else if (!STAD.lampen || (w === 'grijs' && hash2(i, 17) < 0.85) || (c !== 1 && hash2(i, 23) < 0.24)) sc = Lgrijs; // het bordeauxrood is van Nieuwegein: een stad zonder eigen indeling krijgt antracietgrijs
    const o = breek(sc, 'lamp', [x, y, z, h, 1], 0.1);
    o.breek.licht = glans(x + Math.cos(h) * 0.9, z - Math.sin(h) * 0.9, 0);
    return wegBreek(o);
  });
  let b = new GB().col([0.1, 0.1, 0.11]).mat(0.6, 0.2);
  b.at(0, 0.45, 0).cyl(0.055, 0.06, 0.9, 10);
  b.col([0.75, 0.74, 0.7]).mat(0.5);
  b.at(0, 0.74, 0).cyl(0.061, 0.061, 0.1, 10);
  b.col([0.45, 0.03, 0.02]);
  b.at(0, 0.84, 0).cyl(0.061, 0.061, 0.06, 10);
  {
    const sc = new Scatter(scene, b.build(), [], { R: 110, cap: 350, shadow: false });
    elkOok('paaltje', (x, y, z, h) => wegBreek(breek(sc, 'paaltje', [x, y, z, h, 1], 0.08)));
  }
  b = new GB().col([0.62, 0.63, 0.64]).mat(0.4, 0.5);
  b.at(0, 4, 0).cyl(0.03, 0.055, 8, 8);
  put('vlag', b.build(), { R: 250, cap: 70 });
  b = new GB().col([0.3, 0.31, 0.32]).mat(0.45, 0.5);
  b.at(0, 1.75, 0).cyl(0.055, 0.065, 3.5, 12);
  b.at(0, 0.12, 0).cyl(0.12, 0.13, 0.24, 12);
  b.col([0.7, 0.7, 0.68]).mat(0.5);
  b.at(0.02, 2.95, 0).box(0.012, 1.16, 0.54);
  b.col([0.012, 0.012, 0.013]).mat(0.6);
  b.at(0.03, 2.95, 0).box(0.012, 1.1, 0.48);
  b.at(0.1, 2.95, 0).box(0.15, 0.94, 0.3);
  for (const y of [3.22, 2.95, 2.68]) {
    b.col([0.015, 0.015, 0.016]).mat(0.5);
    b.at(0.27, y, 0, 0, 0, Math.PI / 2 - 0.12).add(
      new T.CylinderGeometry(0.125, 0.125, 0.22, 18, 1, true, -0.4 - Math.PI / 2 - Math.PI / 2, Math.PI + 0.8)
    );
  }
  [
    [[0.1, 0.008, 0.006], 3.22],
    [[0.1, 0.055, 0.004], 2.95],
    [[0.006, 0.07, 0.025], 2.68],
  ].forEach(([c, y]) => {
    b.col(c).mat(0.18, 0, 0);
    b.at(0.178, y, 0, 0, 0, -Math.PI / 2).cyl(0.112, 0.112, 0.012, 20);
  });
  b.col([0.75, 0.52, 0.02]).mat(0.4);
  b.at(0.08, 1.08, 0).box(0.07, 0.17, 0.1);
  b.col([0.02, 0.02, 0.02]);
  b.at(0.12, 1.08, 0, 0, 0, Math.PI / 2).cyl(0.028, 0.028, 0.012, 12);
  {
    const sc = new Scatter(scene, b.build(), [], { R: 200, cap: 90 });
    elkOok('verkeerslicht', (x, y, z, h) => wegBreek(breek(sc, 'verkeerslicht', [x, y, z, h, 1], 0.1)));
  }
  // bank
  b = new GB().col([0.16, 0.1, 0.06]).mat(0.75);
  for (let k = 0; k < 4; k++) b.at(-0.18 + k * 0.12, 0.46, 0).box(0.1, 0.035, 1.75);
  for (let k = 0; k < 3; k++) b.at(-0.27 - k * 0.025, 0.6 + k * 0.12, 0, 0, 0, 0.2).box(0.03, 0.1, 1.75);
  b.col([0.05, 0.05, 0.055]).mat(0.5, 0.4);
  for (const z of [-0.7, 0.7]) {
    b.at(-0.02, 0.23, z).box(0.42, 0.05, 0.05);
    b.at(0.14, 0.23, z).box(0.05, 0.46, 0.05);
    b.at(-0.24, 0.42, z, 0, 0, 0.2).box(0.045, 0.9, 0.05);
  }
  put('bank', b.build(), { R: 130, cap: 110 });
  elkOok('bank', (x, y, z, h) => {
    const L = [-0.55, 0.55].map(s => paal({ x: x - Math.sin(h) * s, z: z - Math.cos(h) * s, y, r: 0.42 }));
    return () => L.forEach(f => f());
  });
  // abri
  b = new GB().col([0.12, 0.13, 0.14]).mat(0.35, 0.6);
  b.at(0, 2.45, 0).box(1.6, 0.1, 4.1);
  for (const [x, z] of [
    [-0.7, -1.95],
    [-0.7, 1.95],
    [-0.7, 0],
    [0.65, -1.95],
    [0.65, 1.95],
  ])
    b.at(x, 1.2, z).box(0.06, 2.4, 0.06);
  b.col([0.035, 0.05, 0.055]).mat(0.04, 0.1);
  b.at(-0.7, 1.25, 0).box(0.012, 2, 3.8);
  b.at(0, 1.25, -1.95).box(1.25, 2, 0.012);
  b.col([0.75, 0.75, 0.72]).mat(0.3, 0, 3);
  b.at(0, 1.3, 1.95).box(1.2, 1.75, 0.11);
  b.col([0.22, 0.16, 0.1]).mat(0.7);
  b.at(-0.45, 0.48, -0.2).box(0.35, 0.05, 2.4);
  put('abri', b.build(), { R: 220, cap: 40 });
  elkOok('abri', (x, y, z, h) => {
    const bx = x - Math.cos(h) * 0.35,
      bz = z + Math.sin(h) * 0.35;
    const L = [-1.35, 0, 1.35].map(s => paal({ x: bx - Math.sin(h) * s, z: bz - Math.cos(h) * s, y, r: 0.45 }));
    return () => L.forEach(f => f());
  });
  b = new GB().col([1, 1, 1]).mat(0.5, 0.2);
  b.at(0, 0.5, 0).cyl(0.21, 0.19, 0.86, 14);
  b.col([0.04, 0.04, 0.045]).mat(0.5, 0.3);
  b.at(0, 0.97, 0).cyl(0.13, 0.22, 0.11, 14);
  {
    const sc = new Scatter(scene, b.build(), [], { R: 115, cap: 70, kleur: true, shadow: false });
    elkOok('prullenbak', (x, y, z, h, i) => {
      const wc = wijkvak(STAD.bakken, x, z),
        kl = wc || hash2(i, 31) < 0.35 ? [0.24, 0.016, 0.065] : [0.09, 0.13, 0.1];
      return wegBreek(breek(sc, 'prullenbak', [x, y, z, h, 1, kl], 0.22));
    });
  }
  b = new GB().col([0.62, 0.24, 0.02]).mat(0.4);
  b.at(0, 0.8, 0).box(0.5, 1.05, 0.9);
  b.col([0.05, 0.05, 0.05]);
  b.at(0, 0.15, 0).box(0.4, 0.3, 0.7);
  b.at(0.255, 1.1, 0).box(0.01, 0.06, 0.5);
  put('brievenbus', b.build(), { R: 160, cap: 12 });
  pole('brievenbus', 0.45);
  b = new GB().col([0.2, 0.24, 0.22]).mat(0.6, 0.1);
  b.at(0, 0.55, 0).box(0.35, 1.1, 0.8);
  b.col([0.15, 0.18, 0.16]);
  b.at(0, 1.13, 0).box(0.42, 0.06, 0.88);
  put('kast', b.build(), { R: 120, cap: 90 });
  pole('kast', 0.4);
  b = new GB().col([0.11, 0.12, 0.13]).mat(0.55, 0.35);
  b.at(0, 0.04, 0).box(1.55, 0.08, 1.55);
  b.col([0.08, 0.09, 0.1]).mat(0.45, 0.4);
  b.at(0, 0.62, 0).rbox(0.72, 1.12, 0.68, 0.05);
  b.col([0.52, 0.54, 0.55]).mat(0.32, 0.75);
  b.at(0.34, 0.82, 0, 0, 0, -0.18).rbox(0.12, 0.36, 0.46, 0.03);
  b.col([0.04, 0.28, 0.08]).mat(0.4);
  b.at(0, 1.19, 0).box(0.68, 0.05, 0.64);
  put('container', b.build(), { R: 160, cap: 40 });
  pole('container', 0.8);
  b = new GB().col([0.28, 0.3, 0.3]).mat(0.5, 0.5);
  b.at(0, 3.6, 0).cyl(0.09, 0.14, 7.2, 10);
  b.bar(0, 6.4, 0, 3, 6.6, 0, 0.035, 6).bar(0, 7, 0, 3, 6.6, 0, 0.02, 5);
  b.col([0.25, 0.1, 0.06]).mat(0.4);
  b.at(0.3, 6.43, 0, 0, 0, 1.5).cyl(0.06, 0.06, 0.25, 8);
  put('mast', b.build(), { R: 420, cap: 104 });
  pole('mast', 0.15);
  // speeltoestel en kunst
  b = new GB().col([0.45, 0.04, 0.03]).mat(0.45);
  for (const [x, z] of [
    [-1.2, -0.6],
    [-1.2, 0.6],
    [1.2, -0.6],
    [1.2, 0.6],
  ])
    b.bar(x, 0, z, x * 0.95, 2.1, z * 0.1, 0.045, 8);
  b.bar(-1.15, 2.1, 0, 1.15, 2.1, 0, 0.05, 8);
  b.col([0.5, 0.5, 0.5]).mat(0.4, 0.8);
  for (const x of [-0.8, -0.4, 0.4, 0.8]) b.bar(x, 2.1, 0, x, 0.55, 0, 0.01, 4);
  b.col([0.03, 0.03, 0.03]).mat(0.8);
  b.at(-0.6, 0.53, 0).box(0.45, 0.04, 0.2);
  b.at(0.6, 0.53, 0).box(0.45, 0.04, 0.2);
  {
    speel.sc = new Scatter(scene, b.build(), [], { R: 160, cap: 60 });
    elkOok('speel', (x, y, z, h, i) => {
      if (i % 3) return;
      const a = ding(speel.sc, [x, y, z, h, 1]),
        w = paal({ x, z, y, r: 1.1 });
      return () => {
        a();
        w();
      };
    });
  }
  b = new GB().col([0.18, 0.3, 0.28]).mat(0.35, 0.8);
  b.at(0, 0.4, 0).box(0.9, 0.8, 0.9);
  b.at(0, 1.7, 0, 0.4, 0.3, 0.2).add(new T.TorusKnotGeometry(0.42, 0.12, 80, 8));
  put('kunst', b.build(), { R: 200, cap: 26 });
  pole('kunst', 0.6);
  // fietsenrek met geparkeerde fietsen
  b = new GB().col([0.5, 0.51, 0.52]).mat(0.35, 0.8);
  b.bar(-0.35, 0, 0, -0.35, 0.75, 0, 0.024, 8)
    .bar(0.35, 0, 0, 0.35, 0.75, 0, 0.024, 8)
    .bar(-0.35, 0.75, 0, 0.35, 0.75, 0, 0.024, 8);
  put('fietsenrek', b.build(), { R: 110, cap: 260 });
  pole('fietsenrek', 0.48);
  const BC = [
    [0.03, 0.03, 0.035],
    [0.03, 0.03, 0.035],
    [0.05, 0.06, 0.08],
    [0.3, 0.31, 0.32],
    [0.03, 0.08, 0.2],
    [0.28, 0.03, 0.03],
    [0.04, 0.14, 0.1],
    [0.55, 0.56, 0.56],
  ];
  const bmat = patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'bikep',
    vHead: 'attribute vec3 aRM; varying vec3 vRM;',
    vBegin: 'vRM=aRM;',
    fHead: 'varying vec3 vRM;',
    fRough: 'roughnessFactor=vRM.x;',
    fEmis: 'metalnessFactor=vRM.y; totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);',
  });
  const fietsen = (G.bikeScatter = new Scatter(scene, bikeGeo(false), [], { R: 80, cap: 240, mat: bmat, kleur: true }));
  elkOok('fietsenrek', (x, y, z, h, i) => {
    const L = [];
    for (const s of [-1, 1])
      if (hash2(i, s + 9) < 0.52)
        L.push(
          ding(fietsen, [
            x - Math.sin(h) * 0.16 * s,
            y,
            z - Math.cos(h) * 0.16 * s,
            h + (hash2(i, s) < 0.5 ? Math.PI : 0) + (hash2(i, s + 3) - 0.5) * 0.1,
            1,
            BC[(hash2(i, s + 20) * BC.length) | 0],
          ])
        );
    return () => L.forEach(f => f());
  });
  hekken(scene);
  naamborden(scene, W.bordnamen);
  spoor(scene, W.rails);
  lampen();
}
/** lichtkaart: een venster van 640 m rond de speler met de gloed van lantaarns en winkels, 1 m per beeldpunt */
const LN = 640;
let lc,
  lg,
  lt,
  vlek,
  lx = 1e9,
  lz = 1e9;
const lcel = new Map(),
  LC = 80;
const vlekje = (r, st) => {
  const c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const g = c.getContext('2d'),
    q = g.createRadialGradient(r, r, 0, r, r, r);
  for (const [a, b] of st) q.addColorStop(a, `rgba(255,255,255,${b.toFixed(3)})`);
  g.fillStyle = q;
  g.fillRect(0, 0, 2 * r, 2 * r);
  return c;
};
/** een lichtvlek op de lichtkaart, k = sterkte van een etalage (0 = lantaarn) */
function glans(x, z, k) {
  const e = [x, z, k, 0],
    c = Math.floor(x / LC) * 1000 + Math.floor(z / LC),
    l = lcel.get(c);
  l ? l.push(e) : lcel.set(c, [e]);
  return e;
}
function dooft(e) {
  const l = lcel.get(Math.floor(e[0] / LC) * 1000 + Math.floor(e[1] / LC)),
    i = l ? l.indexOf(e) : -1;
  if (i >= 0) l.splice(i, 1);
}
function lampen() {
  lc = document.createElement('canvas');
  lc.width = lc.height = LN;
  lg = lc.getContext('2d');
  vlek = vlekje(
    16,
    Array.from({ length: 9 }, (_, k) => [k / 8, (0.62 / Math.pow(1 + ((k * 2) / 5.2) ** 2, 1.7)) * (1 - (k / 8) ** 3)])
  );
  const w = vlekje(10, [
    [0, 1],
    [0.4, 0.4],
    [1, 0],
  ]);
  for (const [x, y, k] of G.glow || []) glans(x, -y, k);
  lt = new T.CanvasTexture(lc);
  lt.flipY = false;
  lt.colorSpace = T.NoColorSpace;
  lt.generateMipmaps = false;
  lt.minFilter = T.LinearFilter;
  U.uLampMap.value = lt;
  G.lampVlek = w;
}
function lampVenster(x, z) {
  if (!G.lampVuil && Math.abs(x - lx) < 60 && Math.abs(z - lz) < 60) return;
  G.lampVuil = 0;
  lx = Math.round(x);
  lz = Math.round(z);
  lg.globalCompositeOperation = 'source-over';
  lg.fillStyle = '#000';
  lg.fillRect(0, 0, LN, LN);
  lg.globalCompositeOperation = 'lighter';
  const h = LN / 2,
    q = G.lampVlek;
  for (let i = Math.floor((lx - h - 16) / LC); i <= Math.floor((lx + h + 16) / LC); i++)
    for (let j = Math.floor((lz - h - 16) / LC); j <= Math.floor((lz + h + 16) / LC); j++)
      for (const [a, b, k, uit] of lcel.get(i * 1000 + j) || []) {
        if (uit) continue;
        const u = a - lx + h,
          v = b - lz + h;
        if (k) {
          lg.globalAlpha = k * 0.5;
          lg.drawImage(q, u - 10, v - 10);
          lg.globalAlpha = 1;
        } else lg.drawImage(vlek, u - 16, v - 16);
      }
  lt.needsUpdate = true;
  U.uLampR.value.set(lx, lz, LN, 0);
}
/** verschuift lampen, borden en spoor mee met de plek x, z */
export function updateProps(x, z) {
  lampVenster(x, z);
  bordVenster(x, z);
  spoorVenster(x, z);
}

// ---- hekken en hagen, per tegel; de geometrie komt kant en klaar uit de hulpdraad (tegel.js)
function hekken(scene) {
  // 0 hek 1 muur 2 geluidsscherm 3 haag 4 schutting 5 leuning
  const m = patch(new T.MeshStandardMaterial({ side: T.DoubleSide }), {
    key: 'fence',
    vHead: 'attribute vec4 aF; varying vec4 vF;',
    vBegin: 'vF=aF;',
    fHead: 'varying vec4 vF;',
    fColor: /* glsl */ `${HEKGAT} float u=vF.x,v=vF.y,h=vF.z; int k=int(vF.w+.5); vec3 c=vec3(.3); float rr=.7; float d=length(vW-cameraPosition);
 if(k==0){ float b=abs(fract(u/.115)-.5)*.115; bool on=b>.0475||abs(v-h+.03)<.025||abs(v-.14)<.02||abs(fract(u/2.5)-.5)*2.5>1.225; if(d>45.){ if(h21(floor(gl_FragCoord.xy))>.34)discard; } else if(!on)discard; c=vec3(.045,.07,.055); rr=.45; }
 else if(k==1){ vec2 q=vec2(u/.22,v/.06); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float j=step(.05,f.x)*step(.17,f.y); c=mix(vec3(.33,.31,.28),vec3(.24,.115,.075)*(.75+.5*h21(floor(q))),j); if(v>h-.07)c=vec3(.36,.35,.33); }
 else if(k==2){ c=vec3(.16,.20,.17)*(.8+.3*step(.5,fract(v/.5))); if(abs(fract(u/3.)-.5)*3.>1.42)c=vec3(.3); }
 else if(k==3){ float n=vn(vec2(u*11.,v*11.))*.6+vn(vec2(u*27.,v*27.))*.4; if(v>h-.12+.12*vn(vec2(u*8.,1.)))discard; c=mix(vec3(.018,.035,.010),vec3(.085,.135,.030),n)*(.55+.55*v/h); c*=mix(vec3(.55,.62,.40),vec3(1.),smoothstep(24.,33.,d)); rr=1.; }
 else if(k==4){ float p=fract(v/.15),fs=h21(floor(vW.xz/19.)+.5); c=(fs<.38?vec3(.20,.118,.066):fs<.66?vec3(.165,.15,.13):fs<.86?vec3(.15,.13,.082):vec3(.042,.040,.040))*mix(.76,1.22,h21(vec2(floor(v/.15),floor(u/2.))))*(.78+.4*vn(vec2(u*1.5,v*40.))); c*=smoothstep(0.,.10,p); if(abs(fract(u/1.95)-.5)*1.95>.925)c=vec3(.21,.205,.19); }
 else { float b=abs(fract(u/.13)-.5)*.13; bool on=b>.055||v>h-.05||abs(v-.1)<.02; if(d>70.){ if(h21(floor(gl_FragCoord.xy))>.35)discard; } else if(!on)discard; c=vec3(.33,.35,.36); rr=.4; }
 diffuseColor.rgb=c*mix(1.,.7,uWet);`,
    fRough: 'roughnessFactor=rr;',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);',
  });
  opTegel.push(t => {
    if (!t.hek) return;
    const F = t.hek;
    for (let i = 0; i < F.length; i += 8) {
      const s = [
        F[i],
        F[i + 1],
        F[i + 3],
        F[i + 4],
        Math.min(F[i + 2], F[i + 5]) - 0.3,
        Math.max(F[i + 2], F[i + 5]) + F[i + 6],
      ];
      if (F[i + 7] === 3) s.zacht = true;
      s.stof = [/* hek */ 'paal', 'steen', 'steen', , /* schutting */ 'hout', 'paal'][F[i + 7]];
      /* door een haag rijd je heen */ addSeg(s, t.k);
    }
    const G2 = t.hekG,
      g = new T.BufferGeometry();
    if (!G2.ix.length) return;
    g.setAttribute('position', new T.BufferAttribute(G2.p, 3));
    g.setAttribute('normal', new T.BufferAttribute(G2.n, 3));
    g.setAttribute('aF', new T.BufferAttribute(G2.f, 4));
    g.setIndex(new T.BufferAttribute(G2.ix, 1));
    g.computeBoundingSphere();
    const q = (t.hekM = new T.Mesh(g, m));
    q.castShadow = q.receiveShadow = true;
    q.matrixAutoUpdate = false;
    scene.add(q);
  });
  afTegel.push(t => {
    if (t.hekM) {
      scene.remove(t.hekM);
      t.hekM.geometry.dispose();
    }
  });
}
// ---- blauwe straatnaamborden met de echte namen: 64 vakken op een vel, steeds voor de dichtstbijzijnde straten
/** openingen in schuttingen en hekken, uit stad.json: [x0, x1, z0, z1, hoogte] */ const HEKGAT = (
  STAD.gaten?.hekopening || []
)
  .map(
    g =>
      `if(vW.x>float(${g[0]})&&vW.x<float(${g[1]})&&vW.z>float(${g[2]})&&vW.z<float(${g[3]})&&vW.y<float(${g[4]}))discard;`
  )
  .join('');
const VK = 64,
  BW = 512,
  BH = 64;
let bc,
  bg,
  bt,
  bm,
  bpaal,
  bnam,
  bord = [],
  bx = 1e9,
  bz = 1e9;
const vak = new Map(),
  vrij = [];
function naamborden(scene, namen) {
  bnam = namen;
  const nr = bordNr();
  elk('naam', (x, y, z, h, i) => bord.push([x, y, z, h, nr[i]]));
  bc = document.createElement('canvas');
  bc.width = BW * 4;
  bc.height = BH * 16;
  bg = bc.getContext('2d');
  bg.textBaseline = 'middle';
  bg.textAlign = 'center';
  bt = new T.CanvasTexture(bc);
  bt.colorSpace = T.SRGBColorSpace;
  bt.flipY = false;
  bt.anisotropy = 8;
  for (let i = VK - 1; i >= 0; i--) vrij.push(i);
  const g = new T.BufferGeometry(),
    p = [],
    n = [],
    u = [],
    ix = [];
  for (const s of [1, -1]) {
    const o = p.length / 3;
    for (const [a, b, c, d] of [
      [-1, -1, 0, 1],
      [1, -1, 1, 1],
      [1, 1, 1, 0],
      [-1, 1, 0, 0],
    ]) {
      p.push(0.034 * s, 2.35 + b * 0.058, -a * 0.46 * s);
      n.push(s, 0, 0);
      u.push(c, d);
    }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  bm = new Veel(
    g,
    patch(new T.MeshStandardMaterial({ roughness: 0.35, side: T.DoubleSide }), {
      key: 'naam',
      uniforms: { tV: { value: bt } },
      vHead: 'varying vec2 vB;',
      vBegin: 'float k=instanceMatrix[0].w; vB=(uv+vec2(mod(k,4.),floor(k/4.)))/vec2(4.,16.);',
      fHead: 'uniform sampler2D tV;',
      fColor: 'diffuseColor.rgb*=texture2D(tV,vB).rgb;',
      fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);',
    }),
    200
  );
  bm.castShadow = false;
  scene.add(bm);
  const b = new GB().col([0.42, 0.43, 0.44]).mat(0.4, 0.6);
  b.at(0, 1.2, 0).cyl(0.024, 0.024, 2.4, 8);
  const naamGeo = b.build();
  bpaal = new Veel(naamGeo, propMat(), 200);
  scene.add(bpaal);
  const paal = q => ({
    x: q[0],
    z: q[2],
    y: q[1],
    r: 0.08,
    breek: { soort: 'naam', item: q, h: q[3], paalGeo: naamGeo },
  });
  for (const q of bord) poles.add(paal(q));
  const op = new Map(namen.map((n, i) => [n, i]));
  opVak.push((v, P) => {
    if (!P.heeft('i_naam')) return;
    const Q = P.punten('i_naam'),
      N = bordNr(P),
      L = [];
    for (let i = 0; i < N.length; i++) {
      const n = P.h.bordnamen[N[i]];
      if (!op.has(n)) op.set(n, bnam.push(n) - 1);
      L.push(paal([Q[i * 4], Q[i * 4 + 2], Q[i * 4 + 1], Q[i * 4 + 3], op.get(n)]));
    }
    for (const o of L) {
      poles.add(o);
      bord.push(o.breek.item);
    }
    G.bordVuil = 1;
    return () => {
      const W = new Set(L.map(o => o.breek.item));
      bord = bord.filter(q => !W.has(q));
      for (const o of L) poles.del(o);
    };
  });
}
function bordVenster(x, z) {
  if (!G.bordVuil && Math.hypot(x - bx, z - bz) < 25) return;
  G.bordVuil = 0;
  bx = x;
  bz = z;
  let L = [];
  for (const q of bord) {
    if (q.uit) continue;
    const d = Math.hypot(q[0] - x, q[2] - z);
    if (d < 170) L.push([d, q]);
  }
  L.sort((a, b) => a[0] - b[0]);
  const nodig = new Set();
  for (const [, q] of L) if (nodig.size < VK) nodig.add(q[4]);
  for (const [n, k] of vak)
    if (!nodig.has(n) && vrij.length < 8) {
      vak.delete(n);
      vrij.push(k);
    }
  let nieuw = false;
  for (const n of nodig) {
    if (vak.has(n)) continue;
    if (!vrij.length)
      for (const [m, k] of vak)
        if (!nodig.has(m)) {
          vak.delete(m);
          vrij.push(k);
          break;
        }
    const k = vrij.pop();
    if (k === undefined) break;
    vak.set(n, k);
    nieuw = true;
    const X = (k % 4) * BW,
      Y = ((k / 4) | 0) * BH,
      g = bg,
      t = bnam[n];
    g.fillStyle = '#0b3a8c';
    g.fillRect(X, Y, BW, BH);
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.strokeRect(X + 5, Y + 5, BW - 10, BH - 10);
    g.fillStyle = '#fff';
    let s = 38;
    do {
      g.font = `600 ${s}px Overpass, "Arial Narrow", Arial, sans-serif`;
      s -= 2;
    } while (g.measureText(t).width > BW - 40);
    g.fillText(t, X + BW / 2, Y + BH / 2 + 2);
  }
  if (nieuw) bt.needsUpdate = true;
  let i = 0;
  for (const [, q] of L) {
    const k = vak.get(q[4]);
    if (k === undefined || i >= 200) continue;
    bm.zet(i, q[0], q[1], q[2], q[3]);
    bm.A[i * 16 + 3] = k;
    bpaal.zet(i, q[0], q[1], q[2], 0);
    i++;
  }
  bm.klaar(i);
  bpaal.klaar(i);
}
// ---- rails, dwarsliggers en bovenleiding langs het echte spoor
let ligger,
  ligP = [],
  sx = 1e9,
  sz = 1e9;
function spoor(scene, rails) {
  const m = patch(
      new T.MeshStandardMaterial({ color: 0x6d625a, metalness: 0.75, roughness: 0.35, side: T.DoubleSide }),
      {
        key: 'rail',
        fColor:
          'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.055,.035),step(normalize((vec4(normal,0.)*viewMatrix).xyz).y,.5)); ',
        fRough:
          'float zij=step(normalize((vec4(normal,0.)*viewMatrix).xyz).y,.5); roughnessFactor=mix(.28,.9,zij); metalnessFactor=1.-zij;',
      }
    ),
    draad = new T.LineBasicMaterial({ color: 0x15171a });
  const bed = patch(new T.MeshStandardMaterial({ color: 0x3a332c, roughness: 1, side: T.DoubleSide }), {
    key: 'spoorbed',
    fColor: 'vec2 kv=floor(vW.xz*14.); diffuseColor.rgb*=.6+.8*fract(sin(dot(kv,vec2(12.9898,78.233)))*43758.5453); ',
  });
  let P = [],
    N = [],
    I = [],
    D = [],
    V = [],
    VI = [],
    len = 0; // V = doorlopend bed onder het getekende grind, voor de tunnels zonder vloer
  const af = () => {
    if (!P.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setIndex(I);
    const q = new T.Mesh(g, m);
    q.receiveShadow = true;
    q.matrixAutoUpdate = false;
    scene.add(q);
    const l = new T.BufferGeometry();
    l.setAttribute('position', new T.Float32BufferAttribute(D, 3));
    const w = new T.LineSegments(l, draad);
    w.matrixAutoUpdate = false;
    scene.add(w);
    const e = new T.BufferGeometry();
    e.setAttribute('position', new T.Float32BufferAttribute(V, 3));
    e.setAttribute(
      'normal',
      new T.Float32BufferAttribute(
        V.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3
      )
    );
    e.setIndex(VI);
    const v = new T.Mesh(e, bed);
    v.receiveShadow = true;
    v.matrixAutoUpdate = false;
    scene.add(v);
    if (G.q.simpel) {
      q.detail = 0.12;
      w.detail = 0.06;
      v.detail = 1.5;
    }
    (G.spoor ||= []).push(q, w);
    (G.spoorbed ||= []).push(v);
    V = [];
    VI = [];
    P = [];
    N = [];
    I = [];
    D = [];
    len = 0;
  };
  for (const t of rails) {
    let rest = 0;
    for (let i = 0; i + 5 < t.length; i += 3) {
      const A = [t[i], t[i + 2], -t[i + 1]],
        B = [t[i + 3], t[i + 5], -t[i + 4]],
        dx = B[0] - A[0],
        dz = B[2] - A[2],
        L = Math.hypot(dx, dz);
      if (L > 12 || L < 0.01) continue;
      const ax = -dz / L,
        az = dx / L,
        h = Math.atan2(-dz, dx);
      for (const off of [-0.7175, 0.7175]) {
        const o = P.length / 3,
          w = 0.035;
        for (const Q of [A, B])
          for (const [s, y] of [
            [-w, -0.12],
            [-w, 0.08],
            [w, 0.08],
            [w, -0.12],
          ]) {
            P.push(Q[0] + ax * (off + s), Q[1] + y, Q[2] + az * (off + s));
            N.push(y > 0 ? 0 : ax * Math.sign(s), y > 0 ? 1 : 0, y > 0 ? 0 : az * Math.sign(s));
          }
        for (let k = 0; k < 3; k++) I.push(o + k, o + k + 1, o + 4 + k, o + k + 1, o + 5 + k, o + 4 + k);
      }
      {
        const o = V.length / 3;
        for (const Q of [A, B]) for (const s of [-2.3, 2.3]) V.push(Q[0] + ax * s, Q[1] - 0.17, Q[2] + az * s);
        VI.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
      D.push(A[0], A[1] + 5.6, A[2], B[0], B[1] + 5.6, B[2], A[0], A[1] + 6.7, A[2], B[0], B[1] + 6.7, B[2]);
      if (i % 9 === 0) D.push(A[0], A[1] + 5.6, A[2], A[0], A[1] + 6.7, A[2]);
      for (; rest < L; rest += 0.62)
        ligP.push([A[0] + (dx * rest) / L, A[1] + ((B[1] - A[1]) * rest) / L - 0.05, A[2] + (dz * rest) / L, h]);
      rest -= L;
      len += L;
      if (len > 260) af();
    }
    af();
  }
  const b = new GB().col([0.165, 0.155, 0.14]).mat(0.95);
  b.at(0, -0.02, 0).box(0.24, 0.12, 2.4);
  b.col([0.1, 0.09, 0.085]).mat(0.6, 0.5);
  for (const z of [-0.86, -0.575, 0.575, 0.86]) b.at(0, 0.05, z).box(0.14, 0.03, 0.06);
  ligger = new Veel(b.build(), propMat(), 900);
  ligger.castShadow = false;
  scene.add(ligger);
  opTegel.push(() => {
    sx = 1e9;
  }); // nieuwe tegel: klasse en brugdek zijn nu pas bekend
}
function spoorVenster(x, z) {
  if (Math.hypot(x - sx, z - sz) < 18) return;
  sx = x;
  sz = z;
  let i = 0;
  const R = 110;
  for (const q of ligP) {
    const a = q[0] - x,
      b = q[2] - z;
    if (a * a + b * b > R * R || i >= 900) continue;
    const v = ground(q[0], q[2], q[1] + 0.8);
    if (v.c !== 19) continue;
    ligger.zet(i++, q[0], Math.min(q[1], v.h - 0.012), q[2], q[3]);
  }
  ligger.klaar(i);
}

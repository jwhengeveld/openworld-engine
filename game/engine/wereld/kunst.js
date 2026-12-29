// Beelden en gedenktekens uit data/kunst.json (Wikidata): een sokkel met een eenvoudige vorm en de naam op een plaatje. De vorm
// zegt alleen wat voor soort ding er staat; hoe het er echt uitziet weten we niet.
import * as T from 'three';
import { heeftLaag } from '../kern/stad.js';
import { ground, collide, tegelOp, json, patch, TG } from '../kern/core.js';
import { opTegel, afTegel } from './world.js';
import { GB, Scatter } from '../bouw/geo.js';
import { poles } from './props.js';
const DATA = heeftLaag('kunst') ? json('kunst').catch(() => null) : null;
const BREED = 320,
  HOOG = 80,
  KOL = 4;

/** 0 = beeld (figuur), 1 = zuil of steen, 2 = vorm, 3 = fontein, 4 = poort of boog */
const soort = s =>
  /poort\b|poortgebouw|\bgate\b|boog\b|\barch\b/i.test(s)
    ? 4
    : /statue|bust|beeld|buste|standbeeld/i.test(s)
      ? 0
      : /memorial|monument|gedenk|steen|zuil/i.test(s)
        ? 1
        : /fountain|fontein/i.test(s)
          ? 3
          : 2;
function vormen() {
  const steen = b => b.col([0.34, 0.32, 0.29]).mat(0.85),
    brons = b => b.col([0.07, 0.095, 0.075]).mat(0.42, 0.7),
    sokkel = (b, h = 0.9) => {
      steen(b);
      b.at(0, 0.07, 0).box(1.05, 0.14, 1.05);
      b.at(0, 0.14 + h / 2, 0).box(0.72, h, 0.72);
      b.at(0, h + 0.19, 0).box(0.86, 0.1, 0.86);
    };
  const f = new GB();
  sokkel(f);
  brons(f);
  f.at(0, 1.62, 0).cyl(0.14, 0.28, 0.95, 9);
  f.at(0, 2.2, 0).sph(0.15, 10, 8);
  f.at(0, 1.86, 0, Math.PI / 2).cyl(0.06, 0.06, 0.66, 6);
  const z = new GB();
  sokkel(z, 0.3);
  steen(z);
  z.at(0, 1.3, 0).box(0.56, 1.7, 0.26);
  z.at(0, 2.15, 0, Math.PI / 2).cyl(0.28, 0.28, 0.26, 16);
  const v = new GB();
  sokkel(v, 0.7);
  brons(v);
  v.at(0, 1.66, 0).tor(0.45, 0.11, 8, 28);
  v.at(0.12, 1.74, 0).sph(0.17, 12, 8);
  const w = new GB();
  steen(w);
  w.at(0, 0.2, 0).cyl(1.5, 1.55, 0.4, 24, true);
  w.at(0, 0.4, 0, Math.PI / 2).tor(1.5, 0.09, 6, 32);
  w.col([0.03, 0.09, 0.11]).mat(0.05);
  w.at(0, 0.28, 0).cyl(1.46, 1.46, 0.04, 24);
  steen(w);
  w.at(0, 0.6, 0).cyl(0.14, 0.22, 0.9, 10);
  w.at(0, 1.1, 0).cyl(0.55, 0.2, 0.16, 16);
  /* twee pijlers met een boog erboven */ const g = new GB();
  steen(g);
  for (const x of [-1.1, 1.1]) {
    g.at(x, 1.2, 0).box(0.5, 2.4, 0.6);
    g.at(x, 2.45, 0).box(0.62, 0.14, 0.72);
  }
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * Math.PI;
    g.at(Math.cos(a) * 1.1, 2.5 + Math.sin(a) * 1.1, 0, 0, 0, a + Math.PI / 2).box(0.44, 0.42, 0.6);
  }
  return [f, z, v, w, g].map(b => b.build());
}

/** plaatst beelden en gedenktekens met naamplaatjes uit de kunstgegevens */
export async function buildKunst(scene) {
  const D = DATA && (await DATA);
  if (!D?.punten?.length) return;
  const L = D.punten
    .slice(0, 200)
    .map(([x, z, naam, s, , , jaar]) => ({ x, z, naam: String(naam || ''), jaar: +jaar || 0, s: soort(String(s)) }));
  // alle naamplaatjes op een textuur
  const rijen = Math.ceil(L.length / KOL),
    c = document.createElement('canvas');
  c.width = BREED * KOL;
  c.height = HOOG * rijen;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  L.forEach((q, i) => {
    const X = (i % KOL) * BREED,
      Y = ((i / KOL) | 0) * HOOG;
    g.fillStyle = '#2b2a27';
    g.fillRect(X, Y, BREED, HOOG);
    g.strokeStyle = '#b39a62';
    g.lineWidth = 3;
    g.strokeRect(X + 5, Y + 5, BREED - 10, HOOG - 10);
    g.fillStyle = '#f1e7cc';
    const regels = [''];
    for (const w of q.naam.split(' ')) {
      const l = regels[regels.length - 1],
        n = l ? l + ' ' + w : w;
      g.font = '700 27px Overpass, Arial';
      if (g.measureText(n).width > BREED - 26 && l) regels.push(w);
      else regels[regels.length - 1] = n;
    }
    if (q.jaar) regels.push(String(q.jaar));
    const R = regels.slice(0, 3),
      h = R.length > 2 ? 22 : 30;
    g.font = `700 ${R.length > 2 ? 21 : 27}px Overpass, Arial`;
    R.forEach((t, k) => g.fillText(t, X + BREED / 2, Y + HOOG / 2 + (k - (R.length - 1) / 2) * h, BREED - 22));
  });
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  const mat = patch(new T.MeshStandardMaterial({ map: tex, roughness: 0.5 }), {
    key: 'kunstnaam',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*(uNight*.2+lampLight(vW,1.));',
  });
  const sc = vormen().map(geo => new Scatter(scene, geo, [], { R: 240, cap: 40 })),
    staat = new Map();
  const maak = t => {
    if (staat.has(t.k)) return;
    const p = [],
      n = [],
      u = [],
      ix = [],
      vast = [];
    L.forEach((q, i) => {
      if (tegelOp(q.x, q.z) !== t) return;
      const y = ground(q.x, q.z).h;
      if (collide({ x: q.x, z: q.z }, 0.7, y)) return; /* in een gevel of gebouw: daar zien we het niet */
      sc[q.s].add([q.x, y, q.z, 0]);
      for (const dx of q.s === 4 ? [-1.1, 1.1] : [0]) {
        const o = { x: q.x + dx, z: q.z, y, r: q.s === 3 ? 1.55 : q.s === 4 ? 0.4 : 0.55 };
        poles.add(o);
        vast.push(o);
      } /* onder een poort loop je door */
      const uit = q.s === 3 ? 1.57 : q.s === 4 ? 0.31 : 0.366,
        hy = q.s === 1 ? 0.3 : q.s === 3 ? 0.24 : q.s === 4 ? 1.5 : 0.62,
        b = q.s === 4 ? 0.24 : 0.34,
        px = q.s === 4 ? q.x - 1.1 : q.x /* bij een poort hangt de naam op een pijler */,
        h = (b * HOOG) / BREED,
        u0 = (i % KOL) / KOL,
        v0 = ((i / KOL) | 0) / rijen,
        u1 = u0 + 1 / KOL,
        v1 = v0 + 1 / rijen;
      for (const kant of [1, -1]) {
        const m = p.length / 3,
          z = q.z + kant * (q.s === 1 ? 0.531 : uit);
        for (const [dx, dy] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          p.push(px + dx * b * kant, y + hy + dy * h, z);
          n.push(0, 0, kant);
        }
        u.push(u0, v1, u1, v1, u1, v0, u0, v0);
        ix.push(m, m + 1, m + 2, m, m + 2, m + 3);
      }
    });
    if (!ix.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    geo.setIndex(ix);
    const mesh = new T.Mesh(geo, mat);
    mesh.detail = 0.62;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    staat.set(t.k, { mesh, vast });
  };
  opTegel.push(maak);
  afTegel.push(t => {
    const s = staat.get(t.k);
    if (!s) return;
    scene.remove(s.mesh);
    s.mesh.geometry.dispose();
    for (const o of s.vast) poles.del(o);
    staat.delete(t.k);
    for (const v of sc) v.wis(t);
  });
  for (const t of TG.values()) maak(t); // wat al geladen was
}

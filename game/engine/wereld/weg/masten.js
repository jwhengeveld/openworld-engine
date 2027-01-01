// Langs de ingemeten snelweg: de hoge lichtmasten met hun licht op de weg, en de groene hectometerbordjes.
import * as T from 'three';
import { G, TEGEL, TG, tk, ground, cls } from '../../kern/core.js';
import { LAND } from '../../kern/land.js';
import { GB, Scatter, propMat } from '../../bouw/geo.js';
import { opTegel } from '../world.js';
import { snelwegKlaar } from './snelweg.js';
import { rijbanen } from './gemeten.js';

/** hoogtes waarin een mast gemaakt wordt, in meters */
const MAAT = [10, 12, 15, 18],
  asfalt = c => c === 1 || c === 26;
const mastVorm = (h, armen) => {
  const g = new GB().col([0.5, 0.52, 0.53]).mat(0.5, 0.55),
    u = 1.6;
  g.at(0, 0.5, 0).cyl(0.13, 0.15, 1, 10);
  g.at(0, h / 2 + 0.4, 0).cyl(0.055, 0.12, h - 0.8, 10);
  for (const k of armen > 1 ? [1, -1] : [1]) {
    g.col([0.5, 0.52, 0.53]).mat(0.5, 0.55);
    g.bar(0, h - 0.3, 0, k * u * 0.5, h - 0.04, 0, 0.045, 6).bar(k * u * 0.5, h - 0.04, 0, k * u, h, 0, 0.04, 6);
    g.col([0.2, 0.21, 0.22]).mat(0.45, 0.5);
    g.at(k * (u + 0.35), h, 0).box(0.85, 0.09, 0.32);
    g.col([1, 0.93, 0.8]).mat(0.3, 0, 1);
    g.at(k * (u + 0.35), h - 0.052, 0).box(0.7, 0.014, 0.24);
  }
  return g.build();
};
/** wat er per tegel op hoogte gezet moet worden zodra die tegel er is: eerder is de grond een schatting */
const wacht = new Map(),
  hoogte = (x, z, niveau) => ground(x, z, niveau ? 60 : -50).h,
  opHoogte = (x, z, f) => {
    const k = tk(Math.floor(x / TEGEL), Math.floor(-z / TEGEL)),
      l = wacht.get(k);
    l ? l.push(f) : wacht.set(k, [f]);
  };
/** het dichtstbijzijnde punt van een rijbaan, met de rijrichting */
const bijBaan = (P, x, z, ver) => {
  let best = null,
    bd = ver * ver;
  for (const q of P) {
    const d = (q.x - x) ** 2 + (q.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best;
};
function bordjes(scene, H, P) {
  const N = 32,
    B = 64,
    c = document.createElement('canvas'),
    k = c.getContext('2d'),
    rij = Math.ceil(H.length / N);
  c.width = N * B;
  c.height = rij * B;
  k.textAlign = 'center';
  k.textBaseline = 'middle';
  const p = [],
    n = [],
    uv = [],
    ix = [],
    b = new GB(),
    L = [];
  H.forEach(([weg, km, letter, rechts, opRail, niveau, X, Z], i) => {
    const x = X / 100,
      z = Z / 100,
      q = bijBaan(P, x, z, 45);
    if (!q) return;
    const u = (i % N) * B,
      v = ((i / N) | 0) * B;
    k.fillStyle = LAND.snelwegen?.hectoLetter || '#fff';
    k.fillRect(u, v, B, B);
    k.fillStyle = LAND.snelwegen?.hectoVlak || '#006b43';
    k.fillRect(u + 2, v + 2, B - 4, B - 4);
    k.fillStyle = LAND.snelwegen?.hectoLetter || '#fff';
    k.font = '600 17px Arial, sans-serif';
    k.fillText(`${LAND.snelwegen?.hectoPrefix || ''}${weg} ${rechts ? 'Re' : 'Li'}`, u + B / 2, v + 16, B - 8);
    k.font = '700 23px Arial, sans-serif';
    k.fillText(km.replace('.', ',') + (letter ? ' ' + letter : ''), u + B / 2, v + 43, B - 8);
    const y = hoogte(x, z, niveau),
      h = y + (opRail ? 1.05 : 1.15),
      o = p.length / 3,
      rx = -q.dz,
      rz = q.dx;
    // naar het verkeer toe
    for (const [a, e] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      // prettier-ignore
      p.push(x + rx * a * 0.24 - q.dx * 0.03, h + e * 0.48, z + rz * a * 0.24 - q.dz * 0.03);
      n.push(-q.dx, 0, -q.dz);
      uv.push((u + (a > 0 ? B : 0)) / c.width, (v + (e ? 0 : B)) / c.height);
    }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    const hoek = Math.atan2(-rz, rx),
      van = b.p.length / 3;
    b.col([0.42, 0.43, 0.44]).mat(0.5, 0.5);
    b.at(x, (y + h + 0.4) / 2, z, 0, hoek, 0).box(0.05, h + 0.4 - y, 0.03);
    b.at(x, h + 0.24, z, 0, hoek, 0).box(0.48, 0.48, 0.02);
    L.push({ x, z, niveau, y, o, van, tot: b.p.length / 3 });
  });
  if (!L.length) return;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8;
  const palen = b.build();
  for (const q of L)
    opHoogte(q.x, q.z, () => {
      const d = hoogte(q.x, q.z, q.niveau) - q.y;
      if (Math.abs(d) < 0.02) return;
      q.y += d;
      for (const [a, i, j] of [
        [g.attributes.position, q.o, q.o + 4],
        [palen.attributes.position, q.van, q.tot],
      ]) {
        // prettier-ignore
        for (let k = i; k < j; k++) a.setY(k, a.getY(k) + d);
        a.needsUpdate = true;
      }
    });
  for (const [v, mat] of [
    [g, new T.MeshStandardMaterial({ map: t, roughness: 0.6 })],
    [palen, propMat()],
  ]) {
    // prettier-ignore
    const o = new T.Mesh(v, mat);
    o.matrixAutoUpdate = o.frustumCulled = false;
    scene.add(o);
  }
}
/** zet de masten en bordjes neer; poles = de lijst met palen, glans(x, z, k) maakt een lichtvlek op de weg */
export async function bouwMasten(scene, poles, glans) {
  const d = await snelwegKlaar;
  if (!d) return;
  const S = new Map(),
    P = rijbanen(d.banen || []).flatMap(b => b.p);
  for (const [dm, armen, niveau, X, Z] of d.masten) {
    const x = X / 100,
      z = Z / 100;
    // staat hier al een lantaarn uit de basiskaart, dan is het dezelfde
    let al = false;
    poles.near(x, z, 4, o => {
      if (Math.hypot(o.x - x, o.z - z) < 3) al = true;
    });
    const q = !al && bijBaan(P, x, z, 45);
    if (!q) continue;
    const m = MAAT.reduce((a, b) => (Math.abs(b - dm / 10) < Math.abs(a - dm / 10) ? b : a)),
      s = m + (armen > 1 ? 'b' : 'a');
    if (!S.has(s)) S.set(s, new Scatter(scene, mastVorm(m, armen), [], { R: 420, cap: 160 }));
    // de arm steekt haaks op de weg uit, naar het asfalt toe
    let k = (q.x - x) * -q.dz + (q.z - z) * q.dx > 0 ? 1 : -1;
    if (!asfalt(cls(x - q.dz * k * 5, z + q.dx * k * 5)) && asfalt(cls(x + q.dz * k * 5, z - q.dx * k * 5))) k = -k;
    const h = Math.atan2(-q.dx * k, -q.dz * k);
    const sc = S.get(s),
      ding = sc.add([x, hoogte(x, z, niveau), z, h, 1]),
      paal = { x, z, y: ding[1], r: 0.15 };
    poles.add(paal);
    opHoogte(x, z, () => {
      paal.y = ding[1] = hoogte(x, z, niveau);
      sc.x = 1e9;
    });
    for (const a of armen > 1 ? [1, -1] : [1]) glans(x - q.dz * k * 3 * a, z + q.dx * k * 3 * a, -1);
  }
  G.lampVuil = 1;
  if (!G.q?.simpel && P.length) bordjes(scene, d.hecto, P);
  const zet = t => (wacht.get(tk(t.ix, t.iy)) || []).forEach(f => f());
  opTegel.push(zet);
  for (const t of TG.values()) zet(t);
}

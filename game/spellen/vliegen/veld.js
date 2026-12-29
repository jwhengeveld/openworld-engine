// De grasbaan voor de landingsopdracht: in elke stad zelf gezocht (vlak, open gras met een vrije aanvliegroute),
// met strepen, pylonen, een windzak en vier poortjes die de daallijn aangeven.
import * as T from 'three';
import { ground, cls, terrain, rand, CLS, GEB } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { laadKaart, top } from '../vleugelpak/hoogte.js';

/** daallijn: meters hoogte per meter afstand tot het richtpunt, dat RICHT meter na de drempel ligt */
export const HELLING = 0.11,
  RICHT = 40,
  BREED = 9;
const GRAS = new Set([CLS.grass, CLS.grasspave, CLS.sport, CLS.none]);
const hoogte = (x, z) => top(x, z) - terrain(x, z);

/** punt in baanmaten: langs = meters voorbij de drempel, zij = meters rechts van de middenlijn */
export const inBaan = (v, x, z) => {
  const dx = x - v.x,
    dz = z - v.z;
  return { langs: dx * v.fx + dz * v.fz, zij: -dx * v.fz + dz * v.fx };
};
/** het omgekeerde */
export const opBaan = (v, langs, zij = 0) => [v.x + v.fx * langs - v.fz * zij, v.z + v.fz * langs + v.fx * zij];

/** keurt een baan van L meter vanaf (x, z) in richting h; lager is beter, null als het niet kan */
function keur(x, z, h, L, ruw) {
  const fx = Math.cos(h),
    fz = -Math.sin(h);
  let lo = 1e9,
    hi = -1e9,
    straf = 0;
  for (let a = 0; a <= L; a += 8)
    for (const b of [0, -BREED, BREED]) {
      const px = x + fx * a - fz * b,
        pz = z + fz * a + fx * b,
        k = cls(px, pz);
      if (k === CLS.water || k === CLS.building || rand(px, pz) < 20) return null;
      if (!GRAS.has(k) && (straf += 1) > ruw) return null;
      if (hoogte(px, pz) > 1) return null;
      const g = terrain(px, pz);
      lo = Math.min(lo, g);
      hi = Math.max(hi, g);
      if (hi - lo > 2.5) return null;
    }
  // aanvliegen: niets steekt door de daallijn; doorstarten: ook achter de baan moet je nog weg kunnen
  for (let d = 12; d <= 420; d += 12)
    for (const b of [0, -7, 7])
      if (
        hoogte(x + fx * (RICHT - d) - fz * b, z + fz * (RICHT - d) + fx * b) > Math.max(1, (d - RICHT) * HELLING * 0.75)
      )
        return null;
  for (let d = 15; d <= 150; d += 15) if (hoogte(x + fx * (L + d), z + fz * (L + d)) > 1 + d * 0.2) return null;
  return straf + (hi - lo);
}

let zoek = null;
/** de beste baan dicht bij het begin van de vlucht; één keer zoeken, daarna bewaard. null als de stad geen open veld heeft */
export function zoekVeld() {
  return (zoek ||= (async () => {
    await laadKaart();
    const [sx, , sz] = STAD.vliegstart || [0, 0, 0],
      R = Math.hypot(GEB.w, GEB.h) / 2 + Math.hypot(sx, sz);
    for (const [L, ruw] of [
      [240, 3],
      [180, 6],
      [130, 10],
      [90, 20],
    ]) {
      let beste = null,
        t = performance.now();
      for (let r = 0; r <= R; r += 30) {
        for (let a = 0, n = Math.max(1, Math.round((6.283 * r) / 30)); a < n; a++) {
          const x = sx + Math.cos((a / n) * 6.283) * r,
            z = sz + Math.sin((a / n) * 6.283) * r;
          if (
            x < GEB.x ||
            x > GEB.x + GEB.w ||
            z < GEB.z ||
            z > GEB.z + GEB.h ||
            !GRAS.has(cls(x, z)) ||
            hoogte(x, z) > 1
          )
            continue;
          for (let k = 0; k < 16; k++) {
            const h = (k * Math.PI) / 8,
              fx = Math.cos(h),
              fz = -Math.sin(h),
              x0 = x - (fx * L) / 2,
              z0 = z - (fz * L) / 2,
              q = keur(x0, z0, h, L, ruw);
            if (q !== null && (!beste || q < beste.q)) beste = { q, x: x0, z: z0, h, fx, fz, L };
          }
        }
        if (beste) break; // dichtbij gaat voor
        if (performance.now() - t > 12) {
          await new Promise(f => setTimeout(f));
          t = performance.now();
        }
      }
      if (beste) {
        const [tx, tz] = opBaan(beste, RICHT);
        beste.y = terrain(tx, tz);
        return beste;
      }
    }
    return null;
  })().catch(e => {
    zoek = null;
    console.warn('grasbaan zoeken lukte niet', e);
    return null;
  }));
}

let groep = null,
  strepen = null,
  pylonen = null,
  poorten = [],
  zak = null,
  gelegd = null;
/** alles één keer bouwen (geen nieuwe materialen tijdens het vliegen) */
export function bouwVeld(scene) {
  if (groep) return;
  groep = new T.Group();
  groep.visible = false;
  scene.add(groep);
  const wit = new T.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8 }),
    oranje = new T.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.7 }),
    paal = new T.MeshStandardMaterial({ color: 0x555a60, roughness: 0.6 });
  strepen = new T.InstancedMesh(new T.BoxGeometry(1, 0.06, 1), wit, 40);
  pylonen = new T.InstancedMesh(new T.ConeGeometry(0.55, 1.3, 10), oranje, 64);
  for (const m of [strepen, pylonen]) {
    m.frustumCulled = false;
    groep.add(m);
  }
  const lat = (w, h, x, y, z) => {
    const m = new T.Mesh(new T.BoxGeometry(0.35, h, w), wit);
    m.position.set(x, y, z);
    return m;
  };
  poorten = [400, 300, 200, 100].map(d => {
    const g = new T.Group();
    g.userData.d = d;
    g.add(lat(14, 0.35, 0, 4, 0), lat(14, 0.35, 0, -4, 0), lat(0.35, 8, 0, 0, -7), lat(0.35, 8, 0, 0, 7));
    groep.add(g);
    return g;
  });
  zak = new T.Group();
  const mast = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 6, 8), paal);
  mast.position.y = 3;
  const doek = new T.Mesh(new T.CylinderGeometry(0.22, 0.7, 3.2, 10, 1, true), oranje);
  doek.material.side = T.DoubleSide;
  doek.rotation.z = Math.PI / 2;
  doek.position.x = -1.6;
  const arm = new T.Group();
  arm.position.y = 6;
  arm.add(doek);
  zak.add(mast, arm);
  zak.userData.arm = arm;
  groep.add(zak);
}
const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  P = new T.Vector3(),
  S = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0);
function leg(v) {
  if (gelegd === v) return;
  gelegd = v;
  let n = 0,
    k = 0;
  Q.setFromAxisAngle(UP, v.h);
  const vlak = (langs, zij, l, b) => {
    const [x, z] = opBaan(v, langs, zij);
    strepen.setMatrixAt(n++, M.compose(P.set(x, ground(x, z, terrain(x, z) + 2).h + 0.08, z), Q, S.set(l, 1, b)));
  };
  for (const eind of [2, v.L - 8]) for (const b of [-6, -3, 3, 6]) vlak(eind + 3, b, 6, 1.4); // drempels
  for (let a = 20; a < v.L - 20 && n < 36; a += 14) vlak(a, 0, 7, 0.6); // middenlijn
  vlak(RICHT, -4.5, 9, 2.4);
  vlak(RICHT, 4.5, 9, 2.4); // richtpunt
  for (let a = 0; a <= v.L + 0.1 && k < 63; a += v.L / Math.round(v.L / 20))
    for (const b of [-BREED - 2, BREED + 2]) {
      const [x, z] = opBaan(v, a, b);
      pylonen.setMatrixAt(k++, M.compose(P.set(x, terrain(x, z) + 0.65, z), Q, S.set(1, 1, 1)));
    }
  strepen.count = n;
  pylonen.count = k;
  strepen.instanceMatrix.needsUpdate = pylonen.instanceMatrix.needsUpdate = true;
  for (const g of poorten) {
    const [x, z] = opBaan(v, RICHT - g.userData.d);
    g.position.set(x, v.y + g.userData.d * HELLING, z);
    g.rotation.y = v.h;
  }
  const [zx, zz] = opBaan(v, RICHT, BREED + 8);
  zak.position.set(zx, terrain(zx, zz), zz);
}
/** v = null haalt alles weg; wind = [wx, wz] in m/s */
export function toonVeld(v, wind = [0, 0], t = 0, poortjes = true) {
  if (!groep) return;
  groep.visible = !!v;
  if (!v) return;
  leg(v);
  for (const g of poorten) g.visible = poortjes;
  const s = Math.hypot(...wind);
  zak.userData.arm.rotation.set(
    0,
    s > 0.1 ? Math.atan2(wind[1], -wind[0]) : v.h,
    s > 0.1 ? Math.max(0, 1 - s / 8) * 1.1 + Math.sin(t * 7) * 0.05 : 1.25,
    'YZX'
  ); // doek aan -x van de arm, met de wind mee
}

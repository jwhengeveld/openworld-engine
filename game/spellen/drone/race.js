// Poortjesrace met de drone: tien poortjes in een lus om het begin van de stad, op hoogtes die uit de hoogtekaart volgen,
// zodat er nooit een huis in de weg staat. De tijd loopt vanaf het eerste poortje.
import * as T from 'three';
import { terrain, rand, GEB } from '../../engine/kern/core.js';
import { STAD, eigenSleutel } from '../../engine/kern/stad.js';
import { laadKaart, top } from '../vleugelpak/hoogte.js';
import { treeHash, boomHoogte } from '../../engine/wereld/nature.js';
import { stroomKlaar } from '../../engine/wereld/world.js';
import { vakKlaar } from '../../engine/wereld/vakken.js';

export const N = 10,
  STRAAL = 4.6;
const KEY = eigenSleutel('ng-drone-race', 'drone-race'),
  [BX, BZ] = STAD.start || STAD.startWeg || [0, 0];
export const raceRecord = () => {
  try {
    return +localStorage.getItem(KEY) || 0;
  } catch {
    return 0;
  }
};
export const bewaarRecord = t => {
  try {
    localStorage.setItem(KEY, t.toFixed(2));
  } catch {}
};

/** het hoogste punt binnen r meter */
const dak = (x, z, r = 6) => {
  let h = top(x, z);
  for (let i = 0; i < 8; i++) h = Math.max(h, top(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r));
  return h;
};
let baan = null;
/** [{ x, y, z, tx, tz }]: tx/tz is de vliegrichting door het poortje */
export async function raceBaan() {
  if (baan) return baan;
  await laadKaart();
  await vakKlaar(BX, BZ);
  await Promise.race([stroomKlaar(BX, BZ), new Promise(r => setTimeout(r, 8000))]); // ook de bomen staan er dan
  // van een paar lussen de laagste nemen: dat vliegt het leukst, tussen de huizen door
  let beste = null;
  for (const R of [110, 150, 200])
    for (const [ox, oz] of [
      [0, 0],
      [R * 0.8, 0],
      [-R * 0.8, 0],
      [0, R * 0.8],
      [0, -R * 0.8],
    ]) {
      const L = [];
      let som = 0,
        ok = true;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * 6.283,
          r = R * (1 + 0.28 * Math.sin(a * 3)),
          x = BX + ox + Math.cos(a) * r,
          z = BZ + oz + Math.sin(a) * r;
        if (x < GEB.x + 30 || x > GEB.x + GEB.w - 30 || z < GEB.z + 30 || z > GEB.z + GEB.h - 30 || rand(x, z) < 20) {
          ok = false;
          break;
        }
        const g = terrain(x, z),
          y = Math.max(g + 6 + (i % 3) * 3, dak(x, z, 8) + 4.5);
        L.push({ x, y, z });
        som += y - g;
      }
      if (ok && (!beste || som < beste.som)) beste = { L, som };
    }
  if (!beste) return null;
  // geen poortje in een boomkruin
  for (const p of beste.L)
    treeHash.near(p.x, p.z, 12, b => {
      if (!b.kapot && b.h > 2.5 && Math.hypot(b.x - p.x, b.z - p.z) < STRAAL + (b.kr ?? b.h * 0.34))
        p.y = Math.max(p.y, boomHoogte(b.i) + b.h + STRAAL * 0.7);
    });
  // tussen twee poortjes moet je er recht op af kunnen: steekt er iets door de lijn, dan gaan ze allebei omhoog
  const L = beste.L;
  for (let keer = 0; keer < 3; keer++)
    for (let i = 0; i < N; i++) {
      const a = L[i],
        b = L[(i + 1) % N],
        n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4);
      let op = 0;
      for (let k = 1; k < n; k++) {
        const q = k / n;
        op = Math.max(op, dak(a.x + (b.x - a.x) * q, a.z + (b.z - a.z) * q, 2.5) + 2 - (a.y + (b.y - a.y) * q));
      }
      a.y += op;
      b.y += op;
    }
  L.forEach((p, i) => {
    const a = L[(i + N - 1) % N],
      b = L[(i + 1) % N],
      l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p.tx = (b.x - a.x) / l;
    p.tz = (b.z - a.z) / l;
  });
  return (baan = L);
}

let groep = null,
  ringen = [],
  oranje = null,
  wit = null;
/** de poortjes en hun twee kleuren één keer bouwen */
export function bouwRace(scene) {
  if (groep) return;
  groep = new T.Group();
  groep.visible = false;
  scene.add(groep);
  oranje = new T.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 0.7, roughness: 0.4 });
  wit = new T.MeshStandardMaterial({ color: 0xe8ebee, roughness: 0.5 });
  const vorm = new T.TorusGeometry(STRAAL, 0.22, 8, 40);
  ringen = Array.from({ length: N }, () => {
    const m = new T.Mesh(vorm, wit);
    groep.add(m);
    return m;
  });
}
/** alleen de volgende drie staan er: de eerste oranje */
export function toonRace(L, i = 0) {
  if (!groep) return;
  groep.visible = !!L;
  if (!L) return;
  ringen.forEach((m, k) => {
    const d = k - i,
      p = L[k];
    m.visible = d >= 0 && d < 3;
    m.position.set(p.x, p.y, p.z);
    m.rotation.y = Math.atan2(p.tx, p.tz);
    m.material = d === 0 ? oranje : wit;
  });
}

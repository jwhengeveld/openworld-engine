// Alles wat beweegt in de stad: de lijsten met auto's, fietsers en mensen, en de stap per beeld die ze laat komen, bewegen en verdwijnen.
import { Hash, G, pak, hash2, clamp } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { drukteBij, winkelDrukte } from './drukte.js';
import { season } from '../beeld/sky.js';
import { laadMensen, zetSpreekt } from './mensen.js';
import { WAGENS, kies, laadVloot } from './wagens.js';
import { opGat } from '../wereld/world.js';
import { opVak, inVakken } from '../wereld/vakken.js';
import { updateLife } from './life.js';
import { updateTrams } from '../ov/tram.js';
import { updateTreinen } from '../ov/trein.js';
import { updateLights, netBij } from '../wereld/net.js';
import { updateBussen } from '../ov/bussen.js';
import { live, wegDruk } from '../kern/live.js';
import { verf, makeCar, uitDeBaan, loose, slide } from './autos.js';
import { bouwLampen, bubbles } from './tekenen.js';
import { CNT, vulAan } from './aanvoer.js';
import { rebuildPedGrid, walk } from './voetgangers.js';
import { drive } from './verkeer.js';
import { ride } from './fietsers.js';
import { updateSnelweg } from './snelverkeer.js';
export { maakAgent, makeCar, bump } from './autos.js';
export { outfit } from './kleding.js';
export { spoorBij } from './verkeer.js';
export { FEETB, loopVerder } from './voetgangers.js';
export { carOff, ruimVerkeer } from './aanvoer.js';
export { drawActors, bubbles, say, drawHuman } from './tekenen.js';

export const cars = new Hash(12),
  moving = [],
  people = [],
  riders = [];
G.rijdend = moving;
/** zet bij de start de geparkeerde auto's, het verkeer, de mensen en de lampen klaar */
export async function buildActors(scene, W, L) {
  opGat.push((x0, x1, z0, z1) => {
    const L = [];
    cars.near((x0 + x1) / 2, (z0 + z1) / 2, 180, c => {
      if (c.state === 'park' && c.x >= x0 && c.x < x1 && c.z >= z0 && c.z < z1) L.push(c);
    });
    for (const c of L) cars.del(c);
    return () => {
      for (const c of L) cars.add(c);
    };
  }); // geparkeerde auto's boven een ontbrekende tegel
  const n = {},
    zet = (F, i, k) => {
      const type = kies(hash2(k, 1));
      return makeCar({
        type,
        x: F[i],
        z: F[i + 1],
        y: F[i + 2],
        h: F[i + 3],
        id: hash2(k, 7),
        col: verf(type, hash2(k, 3)),
        home: true,
      });
    },
    F = (await pak('parked')).punten('auto'),
    geparkeerd = [];
  for (let i = 0; i < F.length; i += 4) {
    const c = zet(F, i, i / 4);
    n[c.type] = (n[c.type] || 0) + 1;
    geparkeerd.push(c);
  }
  for (const t in WAGENS) n[t] = inVakken ? 260 : Math.min(260, (n[t] || 0) + 34);
  opVak.push(function* (v, P) {
    yield* netBij(P);
    if (!P.heeft('auto')) return;
    const Q = P.punten('auto'),
      L = [];
    for (let i = 0; i < Q.length; i += 4) {
      const c = zet(Q, i, (v.a * 131 + v.b) * 5000 + i / 4);
      if (uitDeBaan(c)) {
        cars.add(c);
        L.push(c);
      }
      if (i % 200 === 0) yield;
    }
    return () => {
      for (const c of L) if (c.state === 'park' && !c.driven) cars.del(c); // wie ermee wegreed houdt hem
    };
  });
  n.oma = 90;
  n.cross = 60;
  n.race = 40;
  n.vespa = 40;
  await laadVloot(scene, TYPES, n);
  for (const c of geparkeerd) if (uitDeBaan(c)) cars.add(c);
  await laadMensen(scene, () => season.name);
  zetSpreekt(h => bubbles.some(b => b.h === h));
  bouwLampen(scene, L);
}
/** waar de camera staat (cx, cz) en welke kant hij op kijkt (fx, fz) */
export let cx = 0,
  cz = 0,
  fx = 0,
  fz = 1;
/** laat per beeld verkeer, fietsers, mensen, bussen, trams en treinen verschijnen, bewegen en verdwijnen */
export function updateActors(dt, cam, pl) {
  cx = cam.position.x;
  cz = cam.position.z;
  const e = cam.matrixWorld.elements,
    l = Math.hypot(e[8], e[10]) || 1;
  fx = -e[8] / l;
  fz = -e[10] / l;
  const N = CNT[G.qn],
    cr = (G.crowd ?? 1) * drukteBij(cx, cz),
    night = G.night > 0.6 ? 0.45 : 1,
    wet = G.rain > 0.4 ? 0.55 : 1;
  rebuildPedGrid();
  vulAan(dt, N, cr * (live.aan ? clamp(wegDruk(), 0.12, 1.3) : night), wet, winkelDrukte(cx, cz));
  for (let i = moving.length - 1; i >= 0; i--) drive(moving[i], dt, i, pl);
  updateSnelweg(dt, pl);
  for (let i = riders.length - 1; i >= 0; i--) ride(riders[i], dt, i, pl);
  for (let i = people.length - 1; i >= 0; i--) walk(people[i], dt, i, pl);
  for (const c of loose) slide(c, dt);
  for (let i = loose.length - 1; i >= 0; i--) if (loose[i].rest) loose.splice(i, 1);
  updateLights(dt);
  updateBussen(dt, cx, cz);
  updateTrams(dt, pl);
  updateTreinen(dt, pl);
  updateLife(dt);
}

// Hoe druk het is: nieuwe auto's, fietsers en mensen net buiten beeld laten beginnen en verre laten verdwijnen.
import { G, rand, lerp } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { dress, carKit } from './life.js';
import { Route, nearSegs, CARS } from '../wereld/net.js';
import { cx, cz, fx, fz, cars, moving, people, riders } from './actors.js';
import { outfit } from './kleding.js';
import { makeCar } from './autos.js';
import { fietsOk } from './fietsers.js';
import { FEETB } from './voetgangers.js';
import { wissel, groot } from './verkeer.js';
import { ruimSnelweg } from './snelverkeer.js';

export const CNT = { laag: [30, 60, 16], middel: [56, 125, 34], hoog: [84, 200, 52], ultra: [110, 260, 68] };
function spawnRoute(kinds, off, corner, rMin, rMax, weight, opt = {}) {
  for (let t = 0; t < 14; t++) {
    const a = Math.random() * 6.283,
      r = lerp(rMin, rMax, Math.random()),
      x = cx + Math.cos(a) * r,
      z = cz + Math.sin(a) * r;
    if (rand(x, z) < -40) continue;
    if (r < (G.vr || 0)) continue;
    const vis = ((x - cx) * fx + (z - cz) * fz) / r > 0.35;
    if (vis && r < (opt.far || 150)) continue;
    const c = [];
    nearSegs(x, z, 30, (e, k) => {
      if (kinds(e.k, e) && e.L > 6) c.push([e, k]);
    });
    if (!c.length) continue;
    const [e, k] = c[(Math.random() * c.length) | 0];
    if (weight && Math.random() > weight(e)) continue;
    const d = e.o && opt.oneway !== false ? 1 : Math.random() < 0.5 ? 1 : -1,
      R = new Route(kinds, off, corner);
    R.weight = weight;
    R.oneway = opt.oneway;
    if (opt.turn === false) R.turn = false;
    R.e0k = e.k;
    R.start(e, d, d > 0 ? k / (e.p.length - 1) : 1 - (k + 1) / (e.p.length - 1));
    R.s = R.s0;
    const q = R.at(R.s, {});
    const dd = Math.hypot(q.x - cx, q.z - cz);
    if (dd < rMin * 0.7) continue;
    return R;
  }
  return null;
}
/** afstand van de rijstrook tot de wegas, afhankelijk van wegsoort en eenrichting */
export const carOff = e => (e.o ? (e.k <= 2 ? 0 : 0.1) : e.k <= 2 ? 1.75 : e.k === 6 ? 0.9 : 1.4);

/** al het rijdende en lopende verkeer van de straat, bijvoorbeeld voor een race */
export function ruimVerkeer() {
  for (const c of moving) {
    if (c.rit) c.rit.car = null;
    cars.del(c);
  }
  moving.length = riders.length = people.length = 0;
  ruimSnelweg();
}
let spawnT = 0,
  first = true;
function spawnSome(N, k, wet, winkel) {
  const rm = first ? 25 : 95;
  if (moving.length < N[0] * k) {
    const R = spawnRoute(CARS, carOff, 7, rm, 260, e => (e.k <= 3 ? 1 : e.k <= 5 ? 0.55 : 0.1), {
      turn: false,
      far: first ? 60 : 170,
    });
    if (R) {
      const q = R.at(R.s),
        pr = Math.random(),
        prof = pr < 0.2 ? 0 : pr > 0.85 ? 2 : 1,
        c = makeCar({
          ...(R.e0k <= 4 ? wissel() : {}),
          state: 'ai',
          R,
          v: q.v * 0.7,
          x: q.x,
          y: q.y,
          z: q.z,
          h: Math.atan2(-q.dz, q.dx),
          look: 0,
          wait: 0,
          stuck: 0,
          wacht: 0,
          headway: prof === 0 ? 0.88 : prof === 2 ? 1.72 : 1.24,
          pace: (prof === 0 ? 1.06 : prof === 2 ? 0.86 : 0.96) + (Math.random() - 0.5) * 0.1,
        });
      carKit(c);
      c.wb = TYPES[c.type].big ? 2.8 : 1.3;
      if (TYPES[c.type].big) R.weight = groot;
      if (c.nood) c.pace = 1.25;
      let ok = true;
      cars.near(c.x, c.z, 16, o => {
        if (Math.hypot(o.x - c.x, o.z - c.z) < (TYPES[c.type].big || TYPES[o.type].big ? 14 : 9)) ok = false;
      });
      if (ok) {
        cars.add(c);
        moving.push(c);
      }
    }
  }
  if (people.length < N[1] * k * wet * winkel * (1 - 0.7 * (G.halIn || 0))) {
    const side = 0.4 + Math.random() * 1.2,
      R = spawnRoute(
        FEETB,
        e => (e.k === 4 || e.k === 5 ? 3.9 + side * 0.4 : (side - 1) * 0.8 + 0.5),
        1.5,
        first ? 12 : winkel > 1.4 ? 24 : 45,
        winkel > 1.4 ? 110 : 150,
        e => (e.k === 9 ? 1 : e.k === 4 || e.k === 5 ? 0.35 : 0.7),
        { oneway: false, far: first ? 20 : winkel > 1.4 ? 65 : 90 }
      );
    if (R) {
      const q = R.at(R.s),
        f = outfit();
      people.push(
        dress({
          R,
          x: q.x,
          y: q.y,
          z: q.z,
          h: 0,
          ph: Math.random() * 6,
          v: 0,
          sp: 1.05 + Math.random() * 0.6,
          jog: Math.random() < 0.05,
          dx: 0,
          dz: 0,
          pose: 0,
          ...f,
        })
      );
    }
  }
  if (riders.length < N[2] * k * wet) {
    const R = spawnRoute(
      fietsOk,
      e => (e.k === 7 ? 0.75 : e.o ? 1.2 : 2.3),
      3,
      first ? 30 : 80,
      220,
      e => (e.k === 7 ? 1 : 0.35),
      { oneway: false, far: first ? 40 : 130 }
    );
    if (R) {
      const q = R.at(R.s);
      const lad = Math.random(),
        sc = lad < 0.22,
        bak = !sc && lad < 0.35,
        redRun = !sc && Math.random() < 0.045;
      riders.push({
        sc,
        bak,
        redRun,
        side: 0,
        bx: sc && lad < 0.12,
        hat: lad > 0.82,
        kc: [
          [0.1, 0.45, 0.22],
          [0.95, 0.4, 0.05],
          [0.05, 0.35, 0.6],
        ][(Math.random() * 3) | 0],
        R,
        x: q.x,
        y: q.y,
        z: q.z,
        h: Math.atan2(-q.dz, q.dx),
        v: 4,
        sp: sc ? 7.2 + Math.random() * 2.5 : bak ? 3.4 + Math.random() * 1.1 : 3.9 + Math.random() * 2,
        dist: Math.random() * 9,
        lean: 0,
        dx: 0,
        dz: 0,
        bc: [
          [0.03, 0.03, 0.035],
          [0.05, 0.06, 0.08],
          [0.3, 0.31, 0.32],
          [0.03, 0.08, 0.2],
          [0.28, 0.03, 0.03],
          [0.04, 0.14, 0.1],
        ][(Math.random() * 6) | 0],
        ...outfit(),
      });
    }
  }
}
/** een paar keer per seconde aanvullen; de allereerste keer meteen de hele straat vol */
export function vulAan(dt, N, k, wet, winkel = 1) {
  spawnT -= dt;
  if (spawnT >= 0) return;
  spawnT = 0.12;
  for (let i = 0; i < (first ? 170 : 3); i++) spawnSome(N, k, wet, winkel);
  first = false;
}
/** geeft aan of iets ver genoeg of achter je is om te verwijderen */
export const gone = (o, r) => {
  const d = Math.hypot(o.x - cx, o.z - cz);
  return d > r || (d > r * 0.55 && ((o.x - cx) * fx + (o.z - cz) * fz) / d < -0.1 && Math.random() < 0.004);
};

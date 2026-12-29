// Hoe fietsers rijden.
import { ZIJ } from '../kern/stad.js';
import { ground, lerp, tegelOp, CLS, G, clamp, angDiff } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { trams } from '../ov/tram.js';
import { overwegDicht } from '../ov/trein.js';
import { BIKES, lights, signal } from '../wereld/net.js';
import { cars, riders } from './actors.js';
import { opWeg, O, O2 } from './verkeer.js';
import { nearPeds, dodge } from './voetgangers.js';
import { gone } from './aanvoer.js';

/** ligt dit pad meer dan 3 m in open water, zonder brug eronder? (de route duikt daar tot op het water). null: de tegel is nog niet geladen, later nog eens */
function natPad(e) {
  let l = 0;
  for (let i = 1; i < e.p.length; i++) {
    const a = e.p[i - 1],
      b = e.p[i],
      L = Math.hypot(b[0] - a[0], b[2] - a[2]),
      n = Math.ceil(L / 1.5) || 1;
    for (let j = 0; j < n; j++) {
      const f = (j + 0.5) / n,
        x = lerp(a[0], b[0], f),
        z = lerp(a[2], b[2], f);
      if (!tegelOp(x, z)) return null;
      const g = ground(x, z, lerp(a[1], b[1], f) + 1.5);
      if (g.c === CLS.water && !g.deck) l += L / n;
    }
  }
  return l > 3;
}
/** zegt of pad e niet over water loopt, en onthoudt de uitkomst */
export const droogPad = e => {
  if (e.nat === undefined) {
    const n = natPad(e);
    if (n === null) return true;
    e.nat = n;
  }
  return !e.nat;
};
/** zegt of fietsers soort k mogen gebruiken en pad e droog is */
export const fietsOk = (k, e) => BIKES(k) && droogPad(e);
// fietsers (naar bertt/slop-utrecht en rolandsmeenk/ede-in-3d, MIT): stoppen voor rood, al rijdt een enkeling door als er niets aankomt; rechts langs stilstaande auto's als daar ruimte is; en de bel voor wie in de weg loopt
/** laat fietser b een beeld verder rijden, met remmen voor verkeer, en ruimt hem op */
export function ride(b, dt, i, pl) {
  const R = b.R;
  if (gone(b, 250) || R.end) {
    riders.splice(i, 1);
    return;
  }
  R.extend();
  R.trim(R.s);
  const q = R.at(R.s, O);
  let vt = Math.min(b.sp, R.at(R.s + 3, O2).v * 1.4);
  if (((i + G.frame) & 3) === 0) {
    b.stop = false;
    const a = R.at(R.s + 3.2, O2),
      ax = a.x + b.dx,
      az = a.z + b.dz;
    let carAhead = false;
    const adx = a.dx,
      adz = a.dz;
    cars.near(ax, az, 3, o => {
      if (o.state !== 'park' && Math.hypot(o.x - ax, o.z - az) < 2.1) {
        carAhead = true;
        if (Math.abs(o.v || 0) > 1.2) b.stop = true;
      }
    });
    if (carAhead && !b.stop) {
      const tx = ax - adz * 1.15 * ZIJ,
        tz = az + adx * 1.15 * ZIJ;
      let vrij = true;
      cars.near(tx, tz, 8, o => {
        const dx = o.x - tx,
          dz = o.z - tz,
          co = Math.cos(o.h),
          si = -Math.sin(o.h);
        if (Math.abs(dx * co + dz * si) < TYPES[o.type].L / 2 + 0.6 && Math.abs(dz * co - dx * si) < 1.3) vrij = false;
      });
      if (vrij) b.langs = G.time + 1.6;
      else if (!(b.langs > G.time)) b.stop = true;
    }
    if (pl && pl.mode !== 'tram' && Math.hypot(pl.x - ax, pl.z - az) < 1.7) {
      b.stop = true;
      if (!b.bel || G.time - b.bel > 6) {
        b.bel = G.time;
        G.bell?.(b);
      }
    }
    if (!b.stop)
      nearPeds(ax, az, 2.2, p => {
        if (Math.hypot(p.x - ax, p.z - az) < 1.5 && (!b.bel || G.time - b.bel > 8)) {
          b.bel = G.time;
          G.bell?.(b);
        }
      });
    if (!b.stop)
      lights.hash.near(b.x, b.z, 26, l => {
        const dx = l.x - b.x,
          dz = l.z - b.z,
          f = dx * q.dx + dz * q.dz,
          la = Math.abs(dx * q.dz - dz * q.dx);
        if (la > l.r + 3.5 || f < 0) return;
        const stop = f - l.r - 1.2;
        if (stop > -0.5 && stop < 9 && signal(l, q.dx, q.dz) < 2) {
          if (b.redRun && !carAhead) {
            let clear = true;
            cars.near(l.x, l.z, 18, o => {
              if (o.state !== 'park' && Math.abs(o.v || 0) > 2.5) clear = false;
            });
            if (!clear) b.stop = true;
          } else b.stop = true;
        }
      });
    for (const t of trams) for (const m of t.m) if (Math.hypot(m.x - ax, m.z - az) < 4.2) b.stop = true;
    if (overwegDicht(ax, az, b.x, b.z)) b.stop = true;
  }
  b.side = lerp(b.side, b.langs > G.time ? -1.15 * ZIJ : 0, Math.min(1, dt * 3));
  if (b.stop) vt = 0;
  b.v += clamp(vt - b.v, -5 * dt, 1.4 * dt);
  R.s += b.v * dt;
  b.dist += b.v * dt;
  const f = R.at(R.s + 0.5, O2),
    X = f.x,
    Z = f.z,
    Y = f.y,
    r = R.at(R.s - 0.5, O2),
    h = Math.atan2(-(Z - r.z), X - r.x),
    dh = angDiff(b.h, h);
  b.h += dh * Math.min(1, dt * 8);
  b.lean = lerp(b.lean, clamp(-dh * b.v * 0.35, -0.25, 0.25), Math.min(1, dt * 4));
  dodge(b, dt, pl, 1);
  const sx = -Math.sin(b.h) * b.side,
    sz = -Math.cos(b.h) * b.side;
  b.x = (X + r.x) / 2 + b.dx + sx;
  b.z = (Z + r.z) / 2 + b.dz + sz;
  const y = opWeg(b.x, b.z, Y);
  b.y = Math.abs(b.y - y) > 0.8 ? y : lerp(b.y, y, Math.min(1, dt * 12));
}

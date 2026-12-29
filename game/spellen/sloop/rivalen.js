// Sloopderby: vier tegenstanders die je opzoeken en rammen. Een paar goede klappen en ze vallen rokend stil; dan komt er een nieuwe.
// De botsing zelf (duwen, deuken, scherven) doet de engine; hier staat alleen hoe ze rijden en wanneer ze op zijn.
import { G, ground, collide, clamp, lerp, angDiff, CLS } from '../../engine/kern/core.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { poles } from '../../engine/wereld/props.js';
import { slaOm } from '../../engine/effect/sloop.js';
import { puff } from '../../engine/effect/fx.js';
import { pl } from '../../engine/speler/player.js';

export const rivalen = [];
const SOORT = [
  ['mini21', [0.04, 0.42, 0.16]],
  ['tt', [0.86, 0.62, 0.04]],
  ['merc', [0.04, 0.1, 0.34]],
  ['mustang', [0.45, 0.47, 0.5]],
];
/** zoveel schade (de vier kanten opgeteld, zie botsen.js) en de wagen doet niets meer: drie of vier stevige klappen */
const HEEL = 0.9;
let beurt = 0;

const water = (x, z, y) => {
  const g = ground(x, z, y + 1);
  return g.c === CLS.water && !g.deck;
};
/** een plek op de weg, ergens tussen min en max meter van de speler en niet bovenop een ander */
function plek(min, max, achter) {
  for (let t = 0; t < 40; t++) {
    const a = achter && t < 20 ? Math.PI - pl.h + (Math.random() - 0.5) * 2.4 : Math.random() * 6.283,
      d = min + Math.random() * (max - min);
    const q = nearest(pl.x + Math.cos(a) * d, pl.z + Math.sin(a) * d, CARS, 30);
    if (
      q &&
      Math.hypot(q.x - pl.x, q.z - pl.z) > min * 0.7 &&
      rivalen.every(r => Math.hypot(r.c.x - q.x, r.c.z - q.z) > 9) &&
      !water(q.x, q.z, q.y ?? pl.y)
    )
      return q;
  }
  return null;
}
function zet(r, q) {
  const c = r.c;
  c.x = q.x;
  c.z = q.z;
  c.h = Math.cos(q.h) * (pl.x - q.x) - Math.sin(q.h) * (pl.z - q.z) < 0 ? q.h + Math.PI : q.h;
  c.y = ground(q.x, q.z, (q.y ?? pl.y) + 1).h;
  c.v = c.vx = c.vz = 0;
  r.vast = r.achteruit = r.terug = 0;
}
function nieuw(min, max) {
  const q = plek(min, max, true);
  if (!q) return false;
  const [type, col] = SOORT[beurt++ % SOORT.length],
    c = makeCar({ type, col, x: q.x, z: q.z, y: q.y || 0, h: q.h, state: 'racer', v: 0 });
  const r = { c, was: 0, uit: 0, vast: 0, achteruit: 0, terug: 0, kant: beurt % 2 ? 1 : -1, ox: 0, oz: 0, rookT: 0 };
  c.sderby = r;
  rivalen.push(r);
  cars.add(c);
  zet(r, q);
  return true;
}
/** na afloop: iedereen staat (anders telt de botsing nog met hun laatste snelheid) */
export function stilRivalen() {
  for (const { c } of rivalen) c.v = c.vx = c.vz = c.bvx = c.bvz = c.stun = 0;
}
export function ruimRivalen() {
  for (const r of rivalen) cars.del(r.c);
  rivalen.length = 0;
}
export function zetRivalen() {
  ruimRivalen();
  beurt = 0;
  for (let i = 0; i < SOORT.length; i++) nieuw(28, 90);
}

/** één beeld. opGang: de klok loopt. meld(soort, hoeveel): 'ram' bij schade, 'wrak' als er een stilvalt */
export function stapRivalen(dt, opGang, meld) {
  let levend = 0;
  for (const r of rivalen) {
    const c = r.c,
      schade = c.sch ? c.sch[0] + c.sch[1] + c.sch[2] + c.sch[3] : 0;
    if (schade > r.was + 0.01) {
      const d = schade - r.was;
      r.was = schade;
      // alleen wat van jou komt telt: een klap terwijl je er zelf bij bent
      if (!r.uit && Math.hypot(c.x - pl.x, c.z - pl.z) < 9) {
        meld('ram', d);
        r.terug = 1.4 + Math.random();
        if (schade >= HEEL) {
          r.uit = 9;
          meld('wrak', 1);
        }
      }
    }
    if (!r.uit) levend++;
    const dx = pl.x - c.x,
      dz = pl.z - c.z,
      ver = Math.hypot(dx, dz);
    // half kapot: af en toe een wolkje, zo zie je wie bijna op is
    if (!r.uit && schade > HEEL * 0.5 && (r.rookT -= dt) < 0 && ver < 90) {
      r.rookT = 0.28;
      puff(
        0,
        c.x + Math.cos(c.h) * 1.4,
        c.y + 1,
        c.z - Math.sin(c.h) * 1.4,
        0,
        1.2,
        0,
        0.3,
        1.1,
        [0.75, 0.75, 0.76],
        0.35
      );
    }
    if (r.uit) {
      r.uit = Math.max(0.01, r.uit - dt);
      if ((r.rookT -= dt) < 0 && ver < 120) {
        r.rookT = 0.09;
        puff(
          1,
          c.x + Math.cos(c.h) * 1.4,
          c.y + 1,
          c.z - Math.sin(c.h) * 1.4,
          (Math.random() - 0.5) * 0.8,
          1.6,
          (Math.random() - 0.5) * 0.8,
          0.45,
          1.8,
          [0.12, 0.12, 0.13],
          0.55
        );
      }
    }
    if (c.stun > 0) {
      c.stun -= dt;
      c.vx += c.bvx || 0;
      c.vz += c.bvz || 0;
      c.h += (c.bspin || 0) * dt;
      c.bspin *= Math.exp(-dt * 4);
      const f = Math.exp(-dt * 2.5);
      c.vx *= f;
      c.vz *= f;
      c.v = c.vx * Math.cos(c.h) - c.vz * Math.sin(c.h);
    } else {
      let wil = 0,
        vaart = 0;
      if (!r.uit && opGang) {
        /* op de achterflank mikken: dan draai je weg (idee uit kjregan120/demolition-derby) */ const bij =
            ver > 6 && ver < 30 ? 1.8 : 0,
          hx = Math.cos(pl.h),
          hz = -Math.sin(pl.h);
        wil = Math.atan2(-(dz - hz * bij + hx * r.kant * bij * 0.5), dx - hx * bij - hz * r.kant * bij * 0.5);
        vaart = ver > 45 ? 14 : 11;
        if (r.terug > 0) {
          r.terug -= dt;
          wil += Math.PI - r.kant * 0.7;
          vaart = 9;
        }
        if (r.achteruit > 0) {
          r.achteruit -= dt;
          vaart = -5;
          wil = c.h - r.kant * 2;
        }
      }
      c.v += clamp(vaart - c.v, -12 * dt, 6 * dt);
      if (vaart) c.h += clamp(angDiff(c.h, wil), -2.2 * dt, 2.2 * dt) * clamp(Math.abs(c.v) / 4, 0.25, 1);
      c.steer = lerp(c.steer || 0, vaart ? clamp(angDiff(c.h, wil), -0.5, 0.5) : 0, Math.min(1, dt * 6));
      c.vx = Math.cos(c.h) * c.v;
      c.vz = -Math.sin(c.h) * c.v;
    }
    c.bvx = c.bvz = 0;
    const x0 = c.x,
      z0 = c.z;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    const muur = collide(c, 1.05, c.y + 0.1, 1.3, undefined, true);
    if (water(c.x, c.z, c.y)) {
      c.x = x0;
      c.z = z0;
      c.v = -c.v * 0.3;
      c.vx = c.vz = 0;
      if (!r.achteruit || r.achteruit <= 0) r.achteruit = 1.2;
    }
    poles.near(c.x, c.z, 2, o => {
      if (!o.kapot && o.breek && Math.abs(c.v) > 4 && Math.hypot(c.x - o.x, c.z - o.z) < 1.1)
        slaOm(o, c.vx, c.vz, c.x, c.z, false);
    });
    c.y = lerp(c.y, ground(c.x, c.z, c.y + 1).h, Math.min(1, dt * 14));
    c.dist = (c.dist || 0) + Math.abs(c.v) * dt;
    cars.move(c);
    // vast tegen een muur of hek: achteruit en een andere kant op
    if (!r.uit && opGang && r.achteruit <= 0 && r.terug <= 0) {
      r.vast = muur || Math.hypot(c.x - x0, c.z - z0) < 1.2 * dt ? r.vast + dt : Math.max(0, r.vast - dt);
      if (r.vast > 1.1) {
        r.vast = 0;
        r.achteruit = 1.3;
        r.kant = -r.kant;
      }
    }
  }
  for (let i = 0; i < rivalen.length; i++)
    for (let j = i + 1; j < rivalen.length; j++) {
      const p = rivalen[i].c,
        q = rivalen[j].c,
        dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 3 && d > 0.01 && Math.abs(p.y - q.y) < 2) {
        const f = ((3 - d) * 0.5) / d;
        p.x -= dx * f;
        p.z -= dz * f;
        q.x += dx * f;
        q.z += dz * f;
      }
    }
  // ver achtergeraakt of lang genoeg wrak geweest: weg ermee en ergens anders een verse
  for (let i = rivalen.length - 1; i >= 0; i--) {
    const r = rivalen[i],
      ver = Math.hypot(r.c.x - pl.x, r.c.z - pl.z);
    if (ver > 150) {
      if (r.uit) {
        cars.del(r.c);
        rivalen.splice(i, 1);
      } else {
        const q = plek(45, 90, true);
        if (q) zet(r, q);
      }
    }
  }
  if (levend < SOORT.length && opGang) {
    if (rivalen.length > 6) {
      const k = rivalen.findIndex(r => r.uit && Math.hypot(r.c.x - pl.x, r.c.z - pl.z) > 30);
      if (k >= 0) {
        cars.del(rivalen[k].c);
        rivalen.splice(k, 1);
      }
    }
    if (rivalen.length <= 6) nieuw(50, 100);
  }
}

// Te voet: lopen, springen, zwemmen, roltrappen en door een winkeldeur.
import { roep } from '../kern/haken.js';
import { CLS, G, ground, overdekt, clamp, lerp, angDiff } from '../kern/core.js';
import { cars } from '../leven/actors.js';
import { input } from '../kern/input.js';
import { sfx } from '../geluid/audio.js';
import { inside, inCollide } from '../wereld/shops.js';
import { splash } from '../effect/fx.js';
import { glasliftStap } from '../wereld/glaslift.js';
import { pl } from './player.js';
import { schud } from './camera.js';
import { loopRichting, optrek, HURK } from './kijkstand.js';
import { solids, carCircles } from './vast.js';
import { edge } from './autorijden.js';

/** waar als ondergrond g water is en geen brugdek */
export const isWater = g => !g.deck && g.c === CLS.water;

/** wie een hele roltrap tegen de richting in loopt, heeft iets verdiend */
function roltrap(r, a, dt) {
  if (a > -0.3) return;
  pl.tegen = (pl.tegen || 0) + Math.max(0, -a * 0.45 - Math.hypot(r[0], r[1])) * dt;
  if (pl.tegen > 6 && !pl.tegenD) {
    pl.tegenD = 1;
    G.ev?.('roltrap');
  }
}
/** de kant die vooruit is: zelf rondkijken in 3D geldt meteen, in de andere beeldstijlen die van het beeld */
const kijkHoek = () => (G.w3 > 0.999 ? pl.yaw : (G.viewYaw ?? pl.yaw));
/** laat de speler te voet één stap zetten: lopen, zwemmen, lift of winkel */
export function walkStep(dt) {
  G.droog = inside.on || overdekt(pl.x, pl.z, pl.y + 0.5);
  pl.duik = pl.fp && input.duik && !pl.swim && pl.air < 0.1;
  if (pl.lift === 'g') {
    glasliftStap(dt, pl);
    return;
  }
  if (pl.lift) {
    roep('meerijden', dt, pl);
    return;
  }
  if (inside.on) {
    const m = Math.hypot(input.x, input.y),
      sp = (pl.duik ? HURK.tempo : input.run ? 4.3 : 2.3) * Math.min(1, m),
      r = loopRichting(input.x, input.y, kijkHoek()),
      k = optrek(dt, pl.fp, !m);
    pl.vx += (r.x * sp - pl.vx) * k;
    pl.vz += (r.z * sp - pl.vz) * k;
    pl.x += pl.vx * dt;
    pl.z += pl.vz * dt;
    inCollide(pl);
    for (const n of inside.npc) {
      const dx = pl.x - n.x,
        dz = pl.z - n.z,
        d = Math.hypot(dx, dz);
      if (d < 0.55 && d > 0.01) {
        pl.x = n.x + (dx / d) * 0.55;
        pl.z = n.z + (dz / d) * 0.55;
      }
    }
    const v = Math.hypot(pl.vx, pl.vz);
    pl.v = v;
    pl.vis = lerp(pl.vis, v, k);
    if (pl.fp) pl.h = pl.yaw + Math.PI / 2;
    else if (v > 0.2) pl.h += angDiff(pl.h, Math.atan2(-pl.vz, pl.vx)) * k;
    const op = pl.ph;
    pl.ph += pl.vis * dt * 4;
    if (Math.floor(op / Math.PI) !== Math.floor(pl.ph / Math.PI) && v > 0.3) sfx.step(5, v);
    return;
  }
  const mx = input.x,
    my = input.y,
    m = Math.min(1, Math.hypot(mx, my)),
    run = input.run && !(G.mikM?.() > 0.3);
  const g0 = ground(pl.x, pl.z, pl.y + 0.6),
    water = isWater(g0),
    wasSwim = !!pl.swim;
  if (water) pl.wSurf = g0.h;
  const wSurf = water ? g0.h : (pl.wSurf ?? pl.y + 1.0);
  pl.swim = water && pl.y < g0.h - 0.35;
  if (pl.swim && !wasSwim) {
    sfx.splash();
    splash(pl.x, g0.h + 0.05, pl.z, 26);
  }
  const sp = (pl.swim ? (run ? 4.8 : 2.9) : pl.duik ? HURK.tempo : run ? (pl.boost > 0 ? 8.4 : 6.8) : 2.6) * m;
  const r = loopRichting(mx, my, kijkHoek()),
    k = pl.air > 0.1 ? 1 - Math.exp(-dt * 1.5) : pl.swim ? 1 - Math.exp(-dt * 6.5) : optrek(dt, pl.fp, m < 0.01);
  pl.vx += (r.x * sp - pl.vx) * k;
  pl.vz += (r.z * sp - pl.vz) * k;
  let ux = pl.vx,
    uz = pl.vz;
  const rl = pl.air < 0.1 && Array.isArray(g0.rol) && g0.rol;
  if (rl) {
    const R = Math.hypot(rl[0], rl[1]),
      a = (ux * rl[0] + uz * rl[1]) / R,
      m = a < 0 ? 0.55 : 0.3;
    ux += rl[0] * (1 - (m * a) / R);
    uz += rl[1] * (1 - (m * a) / R);
    roltrap(rl, a, dt);
  } else pl.tegen = 0; // op een roltrap: meeschuiven, en tegen de richting in gaat het traag
  const n = Math.ceil((Math.hypot(ux, uz) * dt) / 0.2) || 1;
  let climbed = false;
  for (let i = 0; i < n; i++) {
    const ox = pl.x,
      oz = pl.z,
      p = { x: pl.x + (ux * dt) / n, z: pl.z + (uz * dt) / n };
    const g = ground(p.x, p.z, pl.y + 0.6);
    const maxStep = (pl.swim || water) && !isWater(g) ? Math.max(pl.y + 0.62, wSurf + 1.65) : pl.y + 0.62;
    if (g.h > maxStep && !isWater(g)) {
      const a = ground(p.x, oz, pl.y + 0.6),
        b = ground(ox, p.z, pl.y + 0.6);
      if (a.h <= maxStep) p.z = oz;
      else if (b.h <= maxStep) p.x = ox;
      else {
        p.x = ox;
        p.z = oz;
      }
    } else if (pl.swim && !isWater(g) && g.h <= wSurf + 1.65) {
      pl.y = Math.max(pl.y, g.h + 0.02);
      pl.vy = 1.8;
      pl.swim = false;
      climbed = true;
    }
    pl.deckNow = g.deck && pl.y > g.h - 0.8;
    solids(p, 0.32, pl.y, 1.7);
    cars.near(p.x, p.z, 4, c => {
      if (Math.abs(c.y - pl.y) > 1.6) return;
      carCircles(c, (a, b, dun) => {
        const dx = p.x - a,
          dz = p.z - b,
          d = Math.hypot(dx, dz);
        if (d < 1.2 - dun && d > 0.01) {
          p.x = a + (dx / d) * (1.2 - dun);
          p.z = b + (dz / d) * (1.2 - dun);
        }
      });
    });
    pl.x = p.x;
    pl.z = p.z;
  }
  if (climbed) sfx.splash();
  edge();
  const g = ground(pl.x, pl.z, pl.y + 0.6);
  let gh = g.h;
  if (isWater(g)) gh = g.h - 1.08 + Math.sin(G.time * 3.0) * 0.035;
  if (input.jump && pl.swim) {
    input.jump = false;
    const fx = Math.hypot(ux, uz) > 0.2 ? ux / Math.hypot(ux, uz) : Math.cos(pl.h);
    const fz = Math.hypot(ux, uz) > 0.2 ? uz / Math.hypot(ux, uz) : -Math.sin(pl.h);
    const ax = pl.x + fx * 1.2,
      az = pl.z + fz * 1.2,
      ah = ground(ax, az, wSurf + 2.4);
    if (!isWater(ah) && ah.h <= wSurf + 2.1) {
      pl.x = ax;
      pl.z = az;
      pl.y = ah.h + 0.05;
      pl.vy = 2.4;
      pl.swim = false;
      sfx.splash();
      splash(pl.x, wSurf + 0.05, pl.z, 18);
    } else {
      pl.vy = 2.6;
      sfx.swim();
      splash(pl.x, wSurf + 0.04, pl.z, 10);
    }
  } else if (input.jump && pl.air < 0.1 && !pl.swim && !pl.duik) {
    pl.vy = 4.3;
    pl.air = 0.2;
    input.jump = false;
  }
  pl.vy -= 11 * (G.grav || 1) * dt;
  pl.y += pl.vy * dt;
  if (pl.y <= gh) {
    if (pl.vy < -1.5) pl.land = clamp(-pl.vy / 8, 0.15, 1);
    if (pl.vy < -9) {
      schud(0.5);
      sfx.hit(0.4);
    } else if (pl.vy < -4 && !isWater(g)) sfx.landing?.(clamp(-pl.vy / 9, 0.3, 0.9));
    if (isWater(g) && pl.vy < -1.0) {
      sfx.splash();
      splash(pl.x, g.h + 0.05, pl.z, 22);
    }
    pl.y = gh;
    pl.vy = 0;
    pl.air = 0;
  } else if (pl.vy <= 0 && pl.y - gh < 0.45 && pl.air < 0.15) {
    pl.y = gh;
    pl.vy = 0;
  } else pl.air += dt;
  if (isWater(g)) pl.y = Math.max(pl.y, gh);
  const v = Math.hypot(pl.vx, pl.vz);
  pl.v = v;
  pl.vis = lerp(pl.vis, pl.air > 0.15 ? 0.2 : v, 1 - Math.exp(-dt * 12));
  if (pl.fp) pl.h = pl.yaw + Math.PI / 2;
  else if (G.mikRicht?.()) pl.h += angDiff(pl.h, pl.yaw + Math.PI / 2) * (1 - Math.exp(-dt * 16));
  else if (v > 0.2) pl.h += angDiff(pl.h, Math.atan2(-pl.vz, pl.vx)) * (1 - Math.exp(-dt * 10));
  const op = pl.ph;
  pl.ph += pl.vis * dt * (v > 2.6 ? 2.35 : 4.0);
  if (Math.floor(op / Math.PI) !== Math.floor(pl.ph / Math.PI) && pl.air < 0.1 && v > 0.3)
    pl.swim ? sfx.swim() : sfx.step(g.c, v);
  if (pl.swim && v > 0.35) {
    pl.swimFxT = (pl.swimFxT || 0) - dt;
    if (pl.swimFxT <= 0) {
      pl.swimFxT = 0.2;
      splash(pl.x, g.h + 0.04, pl.z, 5);
    }
  }
  pl.gc = g.c;
}

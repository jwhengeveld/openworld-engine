// Autorijden en fietsen: motor, versnellingen, grip, botsen en schade.
import { roep } from '../kern/haken.js';
import { getal } from '../kern/taal/taal.js';
import { regels } from '../kern/spelregels.js';
import { rand, terug, G, ground, tegelOp, gatOp, clamp, lerp, smooth, haag } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { deuk, massa, stoot, draai } from './botsen.js';
import { stapRijden, stapRealistisch, veerCarrosserie, landKlop, stapSlipstream } from './rijden.js';
import { cars, bump } from '../leven/actors.js';
import { trams } from '../ov/tram.js';
import { nearest, CARS } from '../wereld/net.js';
import { input } from '../kern/input.js';
import { knopOf } from '../kern/invoer/acties.js';
import { sfx } from '../geluid/audio.js';
import { botsKlap } from '../geluid/botsklank.js';
import { ui } from '../kern/melding.js';
import { splash, sparks, puff } from '../effect/fx.js';
import { STAD, wijkvak } from '../kern/stad.js';
import { saveJumpRecord } from '../samen/records.js';
import { pl } from './player.js';
import { schuin } from '../leven/motorrijder.js';
import { handling } from './rijgedrag.js';
import { schud, camOpnieuw } from './camera.js';
import { isWater } from './lopen.js';
import { solids, carCircles } from './vast.js';
import { leave } from './doen.js';
import { t as tekst } from '../taal/index.js';

/** houdt de speler aan de rand van de stad tegen en meldt dat */
export function edge() {
  const n = rand(pl.x, pl.z) < 0 && terug(pl);
  if (n) {
    const vn = pl.vx * n.x + pl.vz * n.z;
    if (vn > 0) {
      pl.vx -= vn * n.x;
      pl.vz -= vn * n.z;
      pl.v *= 0.9;
    }
    ui.toast(wijkvak(STAD.rand, pl.x, pl.z) || tekst('rijden.rand', { stad: STAD.naam }), 'rand');
  }
}

/** laat de auto van de speler één stap rijden met versnellingen, grip en botsingen */
export function carStep(dt) {
  // fietsmodel + 6-bak, AWD/RWD/FWD, veer-demper ophanging & live handling-tuner (Sketchbook/Fable_GTA-stijl)
  const c = pl.car,
    t = TYPES[c.type],
    van = t.k === 'van' || t.big,
    motor = t.k === 'motor',
    smal = motor ? 0.42 : 0.9 /* hoe ver je van een muur blijft */,
    sport = motor || ['mustang', 'tt', 'merc', 'tesla', 'mini21', 'etron'].includes(c.type),
    co = Math.cos(pl.h),
    si = -Math.sin(pl.h);
  let vf = pl.vx * co + pl.vz * si,
    vs = -pl.vx * si + pl.vz * co;
  if (pl.teWater) {
    vf *= Math.exp(-dt * 2.4);
    vs *= Math.exp(-dt * 2.4);
  }
  const g = ground(pl.x, pl.z, pl.y + 0.8),
    off = [10, 11, 12, 13, 23, 16].includes(g.c),
    wet = G.wet;
  const th = G.ovDoorsLocked || pl.teWater ? 0 : input.y,
    hb = G.ovDoorsLocked ? true : input.hb;
  const hd = handling,
    drv = hd.drive || 'awd',
    vast = G.ovDoorsLocked && Math.abs(vf) < 0.5 ? [pl.x, pl.z, pl.h] : null; // deuren open: de bus staat op de rem en schuift niet weg als er iemand tegenaan rijdt
  const bus = G.busDienst && c.type === 'bus';
  pl.remB = th < 0 && vf > 0.6 ? Math.min(1, (pl.remB || 0) + dt * 1.1) : 0;
  const wantsNitro = !bus && input.run && th > 0 && pl.nitro > 0.04 && !off;
  if (wantsNitro && !pl.nitroOn) pl.nitroTik = 1;
  else pl.nitroTik = Math.max(0, (pl.nitroTik || 0) - dt * 3.5);
  pl.nitroOn = wantsNitro;
  if (pl.lekBand > 0) pl.lekBand = Math.max(0, pl.lekBand - dt);
  if (wantsNitro) {
    pl.nitro = regels.nitroVol ? 1 : Math.max(0, pl.nitro - dt * 0.32);
    schud(0.08);
    G.rumble?.(0.15, 0.35, 90);
  } else
    pl.nitro = Math.min(
      1,
      pl.nitro + dt * (regels.nitroTempo + (pl.fly ? 0.35 : 0) + ((pl.skid || 0) > 0.35 && Math.abs(vf) > 8 ? 0.26 : 0))
    );
  // Slipstream achter andere voertuigen
  stapSlipstream(pl, G.rijdend, dt);
  // 6-traps automatische versnellingsbak + RPM
  const prevG = pl.gear,
    spAbs = Math.abs(vf);
  if (vf < -0.4) {
    pl.gear = 'R';
    pl.rpm = clamp(0.24 + spAbs / 12, 0.2, 1);
  } else {
    const tops = [8, 15, 23, 32, 41, 56].map(x => x * hd.topSpeed * (sport ? 1.08 : 1));
    let gi = 0;
    while (gi < 5 && spAbs > tops[gi] * 0.92) gi++;
    const gNum = gi + 1,
      lo = gi ? tops[gi - 1] * 0.55 : 0,
      hi = tops[gi];
    pl.gear = gNum;
    pl.rpm = clamp(0.18 + ((spAbs - lo) / Math.max(2, hi - lo)) * 0.78 + (th > 0 ? 0.08 : -0.04), 0.16, 1);
    if (typeof prevG === 'number' && gNum > prevG && th > 0.3 && spAbs > 10) {
      pl.shiftPop = 1;
      if (wantsNitro || sport) {
        sfx.shift?.();
        sfx.knetter?.();
      }
    } else if (th < 0.05 && (pl.prevThr || 0) > 0.45 && spAbs > 16 && sport) {
      sfx.knetter?.();
    }
  }
  pl.prevThr = th;
  const sl = ground(pl.x + co, pl.z + si, pl.y + 1).h - ground(pl.x - co, pl.z - si, pl.y + 1).h;
  const gebruikReal = hd.model === 'realistisch' || hd.naam === 'Realistisch';
  const dyn = (gebruikReal ? stapRealistisch : stapRijden)(pl, t, hd, { th, x: input.x, hb }, dt, {
    vf,
    vs,
    off,
    wet,
    snow: G.snow || 0,
    slope: sl,
    bus,
    van,
    sport,
    motor,
    wantsNitro,
  });
  vf = dyn.vf;
  vs = dyn.vs;
  pl.steer = dyn.steer;
  pl.yr = dyn.yr;
  const a = dyn.accel;
  pl.h += pl.yr * dt;
  const c2 = Math.cos(pl.h),
    s2 = -Math.sin(pl.h);
  pl.vx = c2 * vf - s2 * vs;
  pl.vz = s2 * vf + c2 * vs;
  pl.skid = dyn.skid;
  if (
    Math.abs(vf) > 9 &&
    !tegelOp(pl.x + pl.vx * 1.6, pl.z + pl.vz * 1.6) &&
    !gatOp(pl.x + pl.vx * 1.6, pl.z + pl.vz * 1.6) &&
    rand(pl.x, pl.z) > 60
  ) {
    const k = Math.exp(-dt * 1.6);
    pl.vx *= k;
    pl.vz *= k;
  }
  if (pl.dash > 0) pl.dash -= dt;
  /* zitten we vast in een ander voertuig en geeft de speler gas: na twee tellen mag je erdoorheen loskomen */ if (
    pl.tegen &&
    input.y &&
    Math.abs(pl.v) < 1.3
  ) {
    if ((pl.klem = (pl.klem || 0) + dt) > 2) {
      pl.tegen.los = G.time + 5;
      pl.klem = 1.7;
    }
  } else pl.klem = Math.max(0, (pl.klem || 0) - dt);
  pl.tegen = null;
  const n = Math.ceil((Math.hypot(pl.vx, pl.vz) * dt) / 0.4) || 1,
    out = {},
    bx = pl.x,
    bz = pl.z;
  for (let i = 0; i < n; i++) {
    pl.x += (pl.vx * dt) / n;
    pl.z += (pl.vz * dt) / n;
    const L = t.L * 0.34,
      cc = Math.cos(pl.h),
      ss = -Math.sin(pl.h);
    pl.deckNow = ground(pl.x, pl.z, pl.y + 0.8).deck;
    for (const k of t.L > 8 ? [t.L / 2 - 0.95, 0.95 - t.L / 2, t.L * 0.21, t.L * -0.21, 0] : [L, -L, 0]) {
      const p = { x: pl.x + cc * k, z: pl.z + ss * k },
        ox = p.x,
        oz = p.z;
      if (solids(p, smal, pl.y + 0.1, 1.2, out, { vx: pl.vx, vz: pl.vz })) {
        const dx = p.x - ox,
          dz = p.z - oz;
        pl.x += dx;
        pl.z += dz;
        const vn = pl.vx * out.x + pl.vz * out.z;
        if (vn < 0) {
          pl.vx -= 1.25 * vn * out.x;
          pl.vz -= 1.25 * vn * out.z;
          pl.vx *= 0.96;
          pl.vz *= 0.96;
          pl.yr += (cc * out.z - ss * out.x) * Math.sign(k) * vn * -0.05 * -1;
          if (vn < -3 && !(c.klapT > G.time)) {
            c.klapT = G.time + 0.3;
            deuk(c, p.x - out.x * smal, p.z - out.z * smal, -vn);
            if (vn < -7) G.raakAuto?.(c, (-vn - 6) * 7);
          }
          crash(-vn, true);
        }
      }
      cars.near(p.x, p.z, 8, o => {
        if (o === c || o.los > G.time || Math.abs(o.y - pl.y) > 1.8) return;
        carCircles(o, (a, b, dun) => {
          const dx = pl.x + cc * k - a,
            dz = pl.z + ss * k - b,
            d = Math.hypot(dx, dz);
          if (d < 0.88 + smal - dun && d > 0.01) {
            if (d < 1.6 || t.big || TYPES[o.type].big) pl.tegen = o;
            const nx = dx / d,
              nz = dz / d;
            pl.x += nx * (0.88 + smal - dun - d) * 0.7;
            pl.z += nz * (0.88 + smal - dun - d) * 0.7;
            const ovx = o.state === 'ai' ? Math.cos(o.h) * o.v : o.vx,
              ovz = o.state === 'ai' ? -Math.sin(o.h) * o.v : o.vz,
              rn = (pl.vx - ovx) * nx + (pl.vz - ovz) * nz;
            if (rn < -0.4) {
              const j = stoot(c.type, o.type, rn),
                px = a + nx * d * 0.5,
                pz = b + nz * d * 0.5,
                ma = massa(c.type),
                mo = massa(o.type);
              pl.vx += (nx * j) / ma;
              pl.vz += (nz * j) / ma;
              if (rn < -2) pl.yr += draai(c.type, pl.x, pl.z, px, pz, nx, nz, j) * 0.45;
              bump(o, (-nx * j) / mo, (-nz * j) / mo, draai(o.type, o.x, o.z, px, pz, -nx, -nz, j));
              if (rn < -3 && !(o.klapT > G.time)) {
                o.klapT = G.time + 0.35;
                deuk(o, px, pz, -rn);
                deuk(c, px, pz, -rn * Math.min(1, mo / ma));
                if (rn < -5) {
                  G.raakAuto?.(o, (-rn - 4) * 13);
                  G.raakAuto?.(c, (-rn - 5) * 6);
                }
              }
              crash(-rn, true);
            }
          }
        });
      });
      for (const tr of trams)
        for (const m of tr.m)
          if (Math.hypot(m.x - p.x, m.z - p.z) < 7) {
            const lx = (p.x - m.x) * Math.cos(m.h) - (p.z - m.z) * Math.sin(m.h),
              lz = (p.x - m.x) * Math.sin(m.h) + (p.z - m.z) * Math.cos(m.h);
            if (Math.abs(lx) < 3.6 && Math.abs(lz) < 2.2) {
              const d = (2.2 - Math.abs(lz)) * Math.sign(lz || 1);
              pl.x += Math.sin(m.h) * d;
              pl.z += Math.cos(m.h) * d;
              pl.vx = pl.vx * 0.6 + Math.sin(m.h) * Math.sign(lz) * 1;
              pl.vz = pl.vz * 0.6 + Math.cos(m.h) * Math.sign(lz) * 1;
              crash(5);
            }
          }
    }
  }
  {
    /* tegen een muur duwen is geen rijden: de snelheid is wat je echt aflegt */ const echt =
        Math.hypot(pl.x - bx, pl.z - bz) / Math.max(dt, 0.001),
      w = Math.hypot(pl.vx, pl.vz);
    if (echt < w * 0.6 - 0.3) {
      const f = (echt + 0.3) / w;
      pl.vx *= f;
      pl.vz *= f;
      vf *= f;
    }
    pl.muur = Math.abs(input.y) > 0.3 && echt < 0.8 && !pl.fly ? (pl.muur || 0) + dt : 0;
  }
  if (vast) {
    pl.x = vast[0];
    pl.z = vast[1];
    pl.h = vast[2];
    pl.vx = pl.vz = pl.yr = 0;
  }
  edge();
  const cc = Math.cos(pl.h),
    ss = -Math.sin(pl.h),
    A = t.ax[0],
    gf = ground(pl.x + cc * A, pl.z + ss * A, pl.y + 0.9),
    gr = ground(pl.x - cc * A, pl.z - ss * A, pl.y + 0.9),
    gl = ground(pl.x - ss * 0.75, pl.z + cc * 0.75, pl.y + 0.9),
    gt = ground(pl.x + ss * 0.75, pl.z - cc * 0.75, pl.y + 0.9);
  const nat = isWater(gf) && isWater(gr),
    /* in de sloot ligt hij tot zijn ramen in het water en deint een beetje */ y =
      Math.max((gf.h + gr.h) / 2, -99) - (nat ? 0.62 - Math.sin(G.time * 1.7) * 0.03 : 0),
    bmp = off ? Math.sin(pl.x * 2.3) * Math.sin(pl.z * 2.9) * 0.025 * Math.min(1, Math.abs(vf) / 5) : 0;
  if (pl.y - y > 0.35 || pl.fly) {
    if (!pl.fly) {
      pl.fly = [pl.x, pl.z];
      pl.vy = Math.max(0, pl.vg || 0) * 1.25;
      if (pl.vy > 3.5) G.slowMo?.(0.46, 0.7);
    }
    pl.vy -= 12 * (G.grav || 1) * dt;
    pl.y = Math.max(y, pl.y + pl.vy * dt);
    if (pl.y <= y) {
      const jumpD = Math.hypot(pl.x - pl.fly[0], pl.z - pl.fly[1]);
      G.ev?.('sprong', jumpD);
      if (jumpD > 8 && saveJumpRecord(jumpD)) ui.toast(tekst('rijden.sprong', { m: getal(jumpD, 1) }), 'jrec');
      if (jumpD > 14) G.slowMo?.(0.48, 0.55);
      pl.fly = null;
      landKlop(pl, pl.vy);
      if (pl.vy < -3) {
        schud(0.35);
        sfx.hit(0.3);
        G.rumble?.(0.55, 0.4, 150);
      }
    }
  } else {
    pl.vg = lerp(pl.vg || 0, clamp((y - (pl.y0 ?? y)) / Math.max(dt, 0.004), -9, 9), 0.45);
    pl.vy = 0;
    pl.y = lerp(pl.y, y + bmp, 1 - Math.exp(-dt * 18));
  }
  // veer-demper ophanging (verticale stuiter + duik/rol naar handling.suspension)
  const sk = hd.suspension;
  const veer = veerCarrosserie(pl, a, pl.yr * vf, bmp, dt, sk);
  pl.y0 = pl.fly ? undefined : y;
  if (G.spin > 0) pl.h += dt * 5;
  const kk = 1 - Math.exp(-dt * 9);
  c.pitch = lerp(c.pitch, clamp(Math.atan2(gf.h - gr.h, 2 * A), -0.4, 0.4) + veer.pitch, kk);
  if (motor) {
    /* hij hangt in de bocht, en met nitro komt het voorwiel even los */
    c.roll = lerp(c.roll, pl.fly ? 0 : schuin(pl.yr, vf), 1 - Math.exp(-dt * 7));
    pl.wheelie = lerp(pl.wheelie || 0, pl.nitroOn && !pl.fly && vf > 3 && vf < 30 ? 0.34 : 0, 1 - Math.exp(-dt * 4));
    c.pitch += pl.wheelie * kk;
  } else c.roll = lerp(c.roll, clamp(Math.atan2(gl.h - gt.h, 1.5), -0.35, 0.35) + veer.roll, kk);
  if (nat && !pl.teWater) {
    sfx.splash();
    splash(pl.x, pl.y, pl.z, 60);
    G.ev?.('nat');
  }
  /* in een race of met een volle bus gaat hij vanzelf terug de weg op; anders blijft hij liggen tot de speler zelf kiest: terugzetten of uitstappen */
  const vanzelf = nat && !!(G.terugOpLijn?.() || G.busDienst);
  if (nat && !vanzelf && !pl.teWater)
    ui.toast(tekst(G.mobile ? 'rijden.inWaterTik' : 'rijden.inWater', { k: knopOf('K'), e: knopOf('E') }), 'water');
  pl.teWater = nat && !vanzelf;
  if (vanzelf) {
    ui.toast(tekst('rijden.uitWater'));
    const q = nearest(pl.lx ?? pl.x, pl.lz ?? pl.z, CARS, 200) || { x: 60, z: 20, h: 0 };
    pl.x = q.x;
    pl.z = q.z;
    pl.h = q.h;
    {
      const r = G.routeNu?.(),
        n = r?.find(p => Math.hypot(p[0] - q.x, p[1] - q.z) > 9);
      if (n && (n[0] - q.x) * Math.cos(q.h) - (n[1] - q.z) * Math.sin(q.h) < 0) pl.h += Math.PI;
    }
    pl.vx = pl.vz = 0;
    pl.y = ground(q.x, q.z, 1e9).h;
    camOpnieuw();
  } else if ([1, 2, 7].includes(g.c) && Math.random() < 0.05) {
    pl.lx = pl.x;
    pl.lz = pl.z;
  }
  pl.v = vf;
  pl.off = off;
  pl.gc = g.c;
  pl.thr = th > 0 ? th : 0;
  c.x = pl.x;
  c.y = pl.y + veer.heave + (motor ? Math.max(0, Math.sin(pl.wheelie || 0)) * -t.ax[1] : 0);
  c.z = pl.z;
  c.h = pl.h;
  c.steer = pl.steer;
  c.dist += vf * dt;
  c.brake = (th < 0 && vf > 0.5) || hb;
  c.v = Math.abs(vf);
  cars.move(c);
  G.stats.km += (Math.abs(vf) * dt) / 1000;
}
/** verwerkt een botsing met snelheid v: geluid, schudden, trillen en eventueel vonken */
export function crash(v, vonk) {
  if (v < 1.2 || pl.dash > 0) return;
  pl.dash = 0.25;
  botsKlap(v);
  schud(clamp(v / 18, 0.05, 0.9));
  G.rumble?.(clamp(v / 14, 0.2, 1), clamp(v / 10, 0.15, 0.9), 180);
  if (v > 3 && !vonk)
    sparks(pl.x + Math.cos(pl.h) * 1.8, pl.y + 0.6, pl.z - Math.sin(pl.h) * 1.8, Math.min(26, (v * 2) | 0));
  roep('botsing', v);
}

/** laat de fiets van de speler één stap rijden, trager naast de weg */
export function bikeStep(dt) {
  const co = Math.cos(pl.h),
    si = -Math.sin(pl.h),
    g = ground(pl.x, pl.z, pl.y + 0.7),
    off = [10, 11, 12, 16, 23].includes(g.c),
    top = (input.run ? 10.5 : 6.6) * (off ? 0.55 : 1);
  let v = pl.v;
  if (input.y > 0) v += clamp(top - v, -3, 2.6) * dt * 1.1;
  else if (input.y < 0) v -= (v > 0.2 ? 7 : 1.2) * dt;
  else v -= clamp(v, -1, 1) * 0.7 * dt;
  const sl = ground(pl.x + co, pl.z + si, pl.y + 0.8).h - ground(pl.x - co, pl.z - si, pl.y + 0.8).h;
  v -= clamp(sl / 2, -0.2, 0.2) * 6 * dt;
  v = clamp(v, -1.2, 14);
  const ms = lerp(0.75, 0.14, smooth(1, 9, Math.abs(v)));
  pl.steer = lerp(pl.steer, -input.x * ms, 1 - Math.exp(-dt * 6));
  pl.h += (v / 1.1) * Math.tan(pl.steer) * dt;
  pl.lean = lerp(pl.lean, clamp((((v * v) / 1.1) * Math.tan(pl.steer)) / 9.8, -0.5, 0.5) * -0.9, 1 - Math.exp(-dt * 6));
  pl.vx = Math.cos(pl.h) * v;
  pl.vz = -Math.sin(pl.h) * v;
  const n = Math.ceil((Math.abs(v) * dt) / 0.25) || 1;
  for (let i = 0; i < n; i++) {
    const p = { x: pl.x + (pl.vx * dt) / n, z: pl.z + (pl.vz * dt) / n },
      out = {},
      ox = p.x,
      oz = p.z;
    const gg = ground(p.x, p.z, pl.y + 0.7);
    pl.deckNow = gg.deck;
    if (gg.h > pl.y + 0.55) {
      v *= 0.2;
      break;
    }
    let hit = solids(p, 0.42, pl.y, 1.5, out, undefined, true);
    cars.near(p.x, p.z, 4, c => {
      if (Math.abs(c.y - pl.y) > 1.6) return;
      carCircles(c, (a, b, dun) => {
        const dx = p.x - a,
          dz = p.z - b,
          d = Math.hypot(dx, dz);
        if (d < 1.3 - dun && d > 0.01) {
          p.x = a + (dx / d) * (1.3 - dun);
          p.z = b + (dz / d) * (1.3 - dun);
          hit = true;
        }
      });
    });
    if (hit) {
      const mv = (Math.hypot(p.x - pl.x, p.z - pl.z) * n) / dt;
      if (Math.abs(v) - mv > 1.5) crash(Math.abs(v) - mv);
      v = Math.sign(v) * Math.min(Math.abs(v), mv + 0.3);
    }
    pl.x = p.x;
    pl.z = p.z;
  }
  edge();
  const g2 = ground(pl.x, pl.z, pl.y + 0.7);
  if (isWater(g2)) {
    leave(true);
    sfx.splash();
    ui.toast(tekst('rijden.plons'));
    return;
  }
  pl.y = pl.y - g2.h > 0.4 ? Math.max(g2.h, pl.y - 6 * dt) : lerp(pl.y, g2.h, 1 - Math.exp(-dt * 16));
  pl.v = v;
  pl.dist += v * dt;
  pl.gc = g2.c;
  G.stats.fiets += (Math.abs(v) * dt) / 1000;
}

/** door een haag rijden: blaadjes, geritsel en een beetje vaart eraf, geen klap */
export function doorHaag(dt) {
  const fiets = pl.mode === 'bike',
    sp = fiets ? Math.abs(pl.v) : Math.hypot(pl.vx, pl.vz);
  if (sp < 0.6) return;
  const k = Math.exp(-dt * (fiets ? 2.4 : 0.9)),
    R = () => Math.random() - 0.5;
  if (fiets) pl.v *= k;
  else {
    pl.vx *= k;
    pl.vz *= k;
  }
  if (!(pl.haagT > G.time)) {
    pl.haagT = G.time + 0.17;
    sfx.ritsel?.(clamp(sp / 12, 0.3, 1));
    G.rumble?.(0.12, 0.1, 60);
  }
  const co = Math.cos(pl.h),
    si = -Math.sin(pl.h),
    m = Math.min(sp, 14) * 0.3;
  for (let i = 0; i < 2; i++)
    puff(
      4,
      haag.x + R() * 1.3,
      pl.y + 0.25 + Math.random() * 0.9,
      haag.z + R() * 1.3,
      co * m + R() * 2.4,
      1 + Math.random() * 1.8,
      si * m + R() * 2.4,
      0.07,
      1.1 + Math.random() * 0.7,
      [0.1, 0.21, 0.05],
      0.95
    );
}

// Wat losse voorwerpen in beweging zet: de voeten van de speler, auto's en fietsen, en elkaar.
import { G, clamp } from '../../kern/core.js';
import { roep } from '../../kern/haken.js';
import { TYPES } from '../../bouw/geo.js';
import { scherven } from '../../effect/knal.js';
import { sfx } from '../../geluid/audio.js';
import { cars, people } from '../actors.js';
import { raster, wakker, wek, verdwijn } from './lijst.js';
import { bots, steun, straal } from './natuurkunde.js';
import { klink } from './klank.js';

/** onthoudt waar een trap of worp begon, zodat na het neerkomen de afstand bekend is */
export const begin = (o, hoe) => (o.vlucht = { x: o.x, z: o.z, t: G.time, hoe });

/** een trap in richting (dx, dz); k = kracht, 1 is een volle trap */
export function schop(o, dx, dz, k = 1) {
  const s = o.s,
    v = s.trap * k * (0.92 + Math.random() * 0.16),
    scheef = (Math.random() - 0.5) * 0.12;
  wek(o);
  begin(o, 'schop');
  o.gereed = G.time + 0.45;
  o.vx = (dx - dz * scheef) * v;
  o.vz = (dz + dx * scheef) * v;
  o.vy = v * s.op * (0.8 + Math.random() * 0.4);
  tuimel(o, dx, dz, s.kg > 8 ? 6.5 + k * 1.5 : 4 + v * 0.7);
  klink(o, 0.4 + 0.5 * k);
  roep('spul', s.id, 'schop', o, v);
}
/** laat een voorwerp over de kop gaan in de richting waarin het geraakt is */
export function tuimel(o, dx, dz, w) {
  if (o.s.tol) o.w[1] = o.s.tol * (Math.random() < 0.5 ? -1 : 1);
  else {
    o.w[0] = dz * w;
    o.w[1] = o.s.vorm === 'bol' ? 0 : (Math.random() - 0.5) * w * 0.6;
    o.w[2] = -dx * w;
  }
}
/** gaat het stuk van een klap van v meter per seconde? */
export function kapot(o, v) {
  const b = o.s.breekt;
  if (!b || v < b || o.weg) return false;
  scherven(o.x, o.y, o.z, o.s.scherf?.n || 7, {
    kleur: o.kleur || o.s.scherf?.kleur || [0.5, 0.4, 0.3],
    maat: o.s.scherf?.maat || 0.09,
    plat: 0.5,
    v: 2.6,
    op: 2.4,
    vx: o.vx * 0.3,
    vz: o.vz * 0.3,
    duur: 7,
  });
  if (o.s.id && o.s.klank === 'lucht') sfx.plof?.();
  else klink(o, 1);
  roep('spul', o.s.id, 'stuk', o, v);
  verdwijn(o);
  return true;
}

/** de speler te voet: lopen duwt, rennen schopt; wat zwaar is houdt ook tegen */
export function voeten(pl, dt) {
  const v = Math.hypot(pl.vx, pl.vz);
  raster.near(pl.x, pl.z, 1.6, o => {
    if (o.weg || o.vast || o.gereed > G.time || o.s.muurvast) return;
    const r = straal(o.s),
      dx = o.x - pl.x,
      dz = o.z - pl.z,
      d = Math.hypot(dx, dz),
      hh = steun(o);
    if (d > r + 0.3 || o.y - hh > pl.y + 1.3 || o.y + hh < pl.y + 0.02) return;
    const nx = d > 1e-3 ? dx / d : 1,
      nz = d > 1e-3 ? dz / d : 0,
      naar = pl.vx * nx + pl.vz * nz;
    if (naar < 0.25) return;
    if (v > 4.4 && naar > v * 0.35) {
      const kx = (pl.vx / v) * 0.75 + nx * 0.25,
        kz = (pl.vz / v) * 0.75 + nz * 0.25,
        l = Math.hypot(kx, kz) || 1;
      schop(o, kx / l, kz / l, v / 6.8);
      if (o.s.kg > 8) {
        pl.vx *= 0.45;
        pl.vz *= 0.45;
        G.rumble?.(0.35, 0.3, 90);
      }
      return;
    }
    const zwaar = clamp(o.s.kg / 40, 0, 0.7),
      doel = naar * (o.s.vorm === 'bol' ? 1.35 : 1.05) * (1 - zwaar * 0.6),
      nu = o.vx * nx + o.vz * nz,
      diep = r + 0.3 - d;
    wek(o);
    if (nu < doel) {
      o.vx += nx * (doel - nu);
      o.vz += nz * (doel - nu);
      if (!(o.duwT > G.time)) {
        o.duwT = G.time + 0.7;
        klink(o, 0.12);
      }
    }
    if (o.s.kg > 5) {
      pl.x -= nx * diep * 0.6;
      pl.z -= nz * diep * 0.6;
      const f = Math.exp(-zwaar * 7 * dt);
      pl.vx *= f;
      pl.vz *= f;
    }
  });
}

/** een voertuig (midden, richting, halve lengte en breedte, hoogte) tegen voorwerp o; geeft true bij contact */
function wagen(o, x, y, z, h, hl, hb, hoog, vx, vz, speler) {
  const hh = steun(o);
  if (o.y - hh > y + hoog || o.y + hh < y) return false;
  const co = Math.cos(h),
    si = Math.sin(h),
    dx = o.x - x,
    dz = o.z - z,
    r = straal(o.s) * 0.9,
    lx = dx * co - dz * si,
    lz = dx * si + dz * co,
    px = hl + r - Math.abs(lx),
    pz = hb + r - Math.abs(lz);
  if (px <= 0 || pz <= 0) return false;
  const v = Math.hypot(vx, vz),
    kop = v > 2 ? px < v * 0.12 + 0.6 || px < pz : px < pz,
    kx = kop ? Math.sign(lx) || 1 : 0,
    kz = kop ? 0 : Math.sign(lz) || 1,
    nx = kx * co + kz * si,
    nz = -kx * si + kz * co;
  o.x += nx * (kop ? px : pz);
  o.z += nz * (kop ? px : pz);
  wek(o);
  const vn = (vx - o.vx) * nx + (vz - o.vz) * nz;
  if (vn < 0.15) return true;
  const f = 1 / (1 + o.s.kg / 250),
    zij = (Math.random() - 0.5) * vn * 0.35;
  o.vx = vx * f * 0.55 + nx * vn * f * 0.6 - nz * zij;
  o.vz = vz * f * 0.55 + nz * vn * f * 0.6 + nx * zij;
  o.vy = Math.max(o.vy, Math.min(6, vn * (0.16 + o.s.op * 0.25)));
  tuimel(o, nx, nz, Math.min(14, 2 + vn));
  if (o.gereed > G.time || (vn < 1.5 && o.vlucht)) return true;
  o.gereed = G.time + 0.8; // wie iets voor zich uit schuift, raakt het niet elk beeld opnieuw
  begin(o, 'wagen');
  if (!kapot(o, vn)) {
    klink(o, 0.25 + vn / 14);
    roep('spul', o.s.id, 'raak', o, vn, speler);
  }
  return true;
}
/** de auto of fiets van de speler, en het andere verkeer als er iets op straat ligt */
export function wielen(pl) {
  if (pl.mode === 'car' && pl.car) {
    const t = TYPES[pl.car.type];
    raster.near(pl.x, pl.z, t.L / 2 + 1.5, o => {
      if (o.weg || o.vast || o.s.muurvast) return;
      if (wagen(o, pl.x, pl.y, pl.z, pl.h, t.L / 2, t.w, t.H, pl.vx, pl.vz, true) && o.s.kg > 8) {
        const k = 1 - Math.min(0.06, (o.s.kg / 1300) * 1.2);
        pl.vx *= k;
        pl.vz *= k;
        G.rumble?.(0.2, 0.25, 70);
      }
    });
  } else if (pl.mode === 'bike')
    raster.near(pl.x, pl.z, 2, o => {
      if (!o.weg && !o.vast && !o.s.muurvast)
        wagen(o, pl.x, pl.y, pl.z, pl.h, 0.85, 0.16, 1.6, Math.cos(pl.h) * pl.v, -Math.sin(pl.h) * pl.v, true);
    });
}
/** het andere verkeer: alleen tegen wat niet meer op zijn eigen plek ligt */
export function verkeer(lijst) {
  for (const o of lijst) {
    if (o.weg || o.vast) continue;
    cars.near(o.x, o.z, 7, c => {
      if (c.driven || c.hide) return;
      const t = TYPES[c.type],
        v = c.state === 'ai' || c.state === 'cop' ? c.v || 0 : 0;
      if (o.slaapt && v < 0.3) return;
      wagen(
        o,
        c.x,
        c.y,
        c.z,
        c.h,
        t.L / 2,
        t.w,
        t.H,
        v ? Math.cos(c.h) * v : c.vx || 0,
        v ? -Math.sin(c.h) * v : c.vz || 0,
        false
      );
    });
  }
}
/** wat rondvliegt raakt ander spul, en mensen: die doet het niets, maar ze kijken wel op */
export function onderling() {
  for (const o of wakker) {
    if (o.weg || o.vast || o.slaapt) continue;
    if (Math.hypot(o.vx, o.vz) < 0.4) continue;
    raster.near(o.x, o.z, 1.7, q => {
      if (q === o || q.weg || q.vast || q.s.muurvast) return;
      const v = bots(o, q);
      if (v > 0.3) {
        wek(q);
        if (v > 1) {
          klink(q, v / 9);
          if (o.vlucht && !q.vlucht) roep('spul', q.s.id, 'geraakt', q, v, o);
          if (!q.vlucht) begin(q, 'geraakt');
          kapot(q, v);
        }
      }
    });
    const v = Math.hypot(o.vx, o.vz);
    if (v < 1.5 || o.mensT > G.time) continue;
    for (const p of people) {
      const dx = o.x - p.x,
        dz = o.z - p.z,
        R = 0.28 + straal(o.s);
      if (dx > R || dx < -R || dz > R || dz < -R || o.y < p.y || o.y > p.y + 1.8) continue;
      const d = Math.hypot(dx, dz) || 1,
        vn = (o.vx * dx + o.vz * dz) / d;
      if (d > R || vn >= 0) continue;
      o.vx -= (1.3 * vn * dx) / d;
      o.vz -= (1.3 * vn * dz) / d;
      o.vx *= 0.6;
      o.vz *= 0.6;
      o.mensT = G.time + 1;
      klink(o, 0.2);
      roep('spul', o.s.id, 'mens', o, v, p);
      break;
    }
  }
}

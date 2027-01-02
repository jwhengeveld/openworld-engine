// Botsingen tussen voertuigen: zwaar duwt licht weg, de klap grijpt aan waar de auto's elkaar raken, en het blik blijft gedeukt.
// De stoot (terugvering .35, draaimoment om het raakpunt) komt uit "Midnight Grid" (MIT, (c) 2026 mikenevermiss), het doorstoten van losse auto's naar "slop-newyork" (MIT, (c) 2026 Mr.doob).
import { G, ground, collide, clamp, lerp } from '../kern/core.js';
import { roep } from '../kern/haken.js';
import { TYPES } from '../bouw/geo.js';
import { sparks, puff } from '../effect/fx.js';
import { scherven, hoor } from '../effect/knal.js';
import { sfx } from '../geluid/audio.js';

const LICHT = { isetta: 380, motor: 290 } /* de motor met zijn rijder */,
  breed = t => Math.max(0.7, t.w);
/** gewicht in kilo, geschat uit de maten */
export const massa = type => {
  const t = TYPES[type];
  return (t.kg ||= LICHT[type] || t.L * breed(t) * 2 * (t.big ? 380 : 185));
};
const traag = type => {
  const t = TYPES[type];
  return (t.k2 ||= (1.6 * (t.L * t.L + 4 * breed(t) * breed(t))) / 12);
};

/** grootte van de stoot (kg m/s) bij naderingssnelheid vn < 0 langs de normaal */
export const stoot = (ta, tb, vn, e = 0.35) => (-(1 + e) * vn) / (1 / massa(ta) + 1 / massa(tb));
/** draaisnelheid die een stoot j langs (nx, nz) op raakpunt (px, pz) aan een auto op (x, z) geeft */
export const draai = (type, x, z, px, pz, nx, nz, j) =>
  clamp((((pz - z) * nx - (px - x) * nz) * j) / (massa(type) * traag(type)), -3.2, 3.2);

/** blikschade op de plek van de klap: voor, achter, rechts, links (0..1), met wat er dan af vliegt */
export function deuk(c, px, pz, v) {
  const t = TYPES[c.type];
  if (!t || v < 2.5) return;
  const co = Math.cos(c.h),
    si = Math.sin(c.h),
    dx = px - c.x,
    dz = pz - c.z,
    lx = dx * co - dz * si,
    lz = dx * si + dz * co,
    voor = Math.abs(lx) / (t.L / 2) >= (Math.abs(lz) / breed(t)) * 0.8,
    z = voor ? (lx > 0 ? 0 : 1) : lz > 0 ? 2 : 3;
  const s = (c.sch ||= [0, 0, 0, 0]),
    was = s[z];
  s[z] = Math.min(1, was + (v - 2.5) * 0.042);
  if (c !== G.pl.car && s[z] - was > 0.04) roep('deuk', c, s[z] - was);
  const y = c.y + 0.6,
    ver = Math.hypot(c.x - G.eye.x, c.z - G.eye.z);
  if (ver > 90) return;
  sparks(px, y, pz, Math.min(24, (v * 1.6) | 0));
  if (v > 6)
    scherven(px, y, pz, Math.min(7, (v * 0.4) | 0), {
      kleur: c.col || [0.3, 0.3, 0.3],
      maat: 0.17,
      plat: 0.25,
      v: 2 + v * 0.22,
      op: 2.2,
      vx: (c.vx || 0) * 0.4,
      vz: (c.vz || 0) * 0.4,
    });
  if ((voor && was < 0.4 && s[z] >= 0.4) || v > 11) {
    scherven(px, y + 0.2, pz, 9, { kleur: [0.62, 0.74, 0.78], maat: 0.055, v: 3.4, op: 2.8, duur: 6 });
    sfx.glas?.(clamp(v / 14, 0.3, 0.9) / (1 + ver / 25));
  }
  if (v > 9)
    for (let i = 0; i < 4; i++)
      puff(1, px, y, pz, (Math.random() - 0.5) * 2, 0.8, (Math.random() - 0.5) * 2, 0.4, 1.1, [0.5, 0.5, 0.5], 0.22);
}
/** haalt de deuken en schade van auto c weg */
export const repareer = c => {
  if (c) {
    c.sch = null;
    c.schade = 0;
  }
};

/** geluid van een klap die niet van de speler zelf is */
function klapVer(x, z, v) {
  const h = hoor(x, z);
  if (h.d < 110) sfx.klapVer?.(clamp(v / 14, 0.1, 1) / (1 + h.d / 16), v, h);
}

/** een losse of de lucht in geslagen auto: uitglijden, tollen, over de kop, en de volgende auto weer aanstoten */
export function glij(c, dt, cars, bump) {
  if (c.driven) {
    c.rest = true;
    c.vy = c.rv = 0;
    return;
  }
  const t = TYPES[c.type],
    lucht = !!c.vy || c.hoog > 0.02;
  if (!lucht) {
    const v = Math.hypot(c.vx, c.vz),
      k = Math.max(0, v - 7 * dt) / (v || 1);
    c.vx *= k;
    c.vz *= k;
    c.spin *= Math.exp(-dt * 3);
  }
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.h += c.spin * dt;
  const ox = c.x,
    oz = c.z,
    v = Math.hypot(c.vx, c.vz);
  if (collide(c, 0.95, c.y, 1.3, undefined, true) && v > 3) {
    const nx = c.x - ox,
      nz = c.z - oz,
      l = Math.hypot(nx, nz) || 1,
      vn = (c.vx * nx + c.vz * nz) / l;
    if (vn < -1) {
      c.vx -= (1.25 * vn * nx) / l;
      c.vz -= (1.25 * vn * nz) / l;
      if (vn < -3.5 && !(c.muurT > G.time)) {
        c.muurT = G.time + 0.3;
        deuk(c, c.x - (nx / l) * 1.6, c.z - (nz / l) * 1.6, -vn);
        klapVer(c.x, c.z, -vn);
      }
    }
  }
  if (v > 1.2)
    cars.near(c.x, c.z, 6, o => {
      if (o === c || o.driven || o.hide || Math.abs(o.y - c.y) > 1.6 || o.state === 'cop' || o.state === 'racer')
        return;
      const dx = c.x - o.x,
        dz = c.z - o.z,
        d = Math.hypot(dx, dz),
        r = (Math.min(t.L, 5) + Math.min(TYPES[o.type].L, 5)) * 0.27;
      if (d > r || d < 0.05) return;
      const nx = dx / d,
        nz = dz / d,
        ai = o.state === 'ai',
        vn =
          (c.vx - (ai ? Math.cos(o.h) * o.v : o.vx || 0)) * nx + (c.vz - (ai ? -Math.sin(o.h) * o.v : o.vz || 0)) * nz;
      c.x += nx * (r - d) * 0.5;
      c.z += nz * (r - d) * 0.5;
      if (vn > -1.2) return;
      const j = stoot(c.type, o.type, vn),
        mc = massa(c.type),
        mo = massa(o.type),
        px = o.x + nx * d * 0.5,
        pz = o.z + nz * d * 0.5;
      c.vx += (nx * j) / mc;
      c.vz += (nz * j) / mc;
      c.spin += draai(c.type, c.x, c.z, px, pz, nx, nz, j);
      bump(o, (-nx * j) / mo, (-nz * j) / mo, draai(o.type, o.x, o.z, px, pz, -nx, -nz, j));
      if (vn < -3) {
        deuk(c, px, pz, -vn * 0.8);
        deuk(o, px, pz, -vn * 0.8);
        klapVer(px, pz, -vn);
        if (vn < -6) G.raakAuto?.(o, (-vn - 5) * 11);
      }
    });
  const g = ground(c.x, c.z, c.y + 1).h;
  if (lucht) {
    c.vy -= 16 * dt;
    c.hoog = Math.max(0, (c.hoog || 0) + c.vy * dt);
    c.roll += (c.rv || 0) * dt;
    c.pitch = (c.pitch || 0) + (c.pv || 0) * dt;
    if (c.hoog <= 0) {
      const val = -c.vy;
      c.pv = 0;
      if (val > 3) {
        c.vy = val * 0.24;
        c.rv *= 0.5;
        c.vx *= 0.7;
        c.vz *= 0.7;
        klapVer(c.x, c.z, val);
        sparks(c.x, g + 0.3, c.z, 12);
        if (c.sch) for (let i = 0; i < 4; i++) c.sch[i] = Math.min(1, c.sch[i] + 0.12);
      } else c.vy = c.rv = 0;
    }
    c.yb = g;
  }
  if (!c.vy) {
    const st = c.uitgebrand ? Math.PI : 2 * Math.PI,
      doel = Math.round((c.roll || 0) / st) * st;
    c.roll = lerp(c.roll || 0, doel, Math.min(1, dt * 7));
    c.pitch = lerp(c.pitch || 0, 0, Math.min(1, dt * 7));
    if (Math.abs(c.roll - doel) < 0.01) c.roll = doel % (2 * Math.PI);
  }
  /* ligt hij op zijn kant of dak, dan moet hij zoveel hoger */ const lift =
      Math.abs(Math.sin(c.roll || 0)) * breed(t) + Math.max(0, -Math.cos(c.roll || 0)) * t.H,
    y = g + lift + (c.hoog || 0);
  c.y = c.vy || lift > 0.02 ? y : lerp(c.y, y, Math.min(1, dt * 10));
  cars.move(c);
  if (v < 0.05 && !c.vy && Math.abs(c.spin) < 0.05 && Math.abs(Math.sin(c.roll || 0)) < 0.02) {
    c.rest = true;
    c.vx = c.vz = 0;
    c.v = 0;
    if (c.state === 'wreck') c.state = 'park';
  }
}
/** auto omhoog blazen */
export function lanceer(c, op, tol = 0) {
  if (c.driven) return;
  c.vy = Math.max(c.vy || 0, op);
  c.rv = tol;
  c.pv = (Math.random() - 0.5) * op * 0.12;
  c.hoog = Math.max(0.03, c.hoog || 0);
}

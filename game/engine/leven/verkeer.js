// Hoe het verkeer rijdt: volgen, remmen, voorrang, stoplichten, overwegen, en loskomen als het vastloopt.
import { STAD, ZIJ } from '../kern/stad.js';
import { clamp, lerp, ground, CLS, G, collide, angDiff } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { trams } from '../ov/tram.js';
import { overwegDicht } from '../ov/trein.js';
import { lights, signal } from '../wereld/net.js';
import { busTempo } from '../ov/bussen.js';
import { live, wegTempo } from '../kern/live.js';
import { cars, cx, cz, fx, fz, moving, riders } from './actors.js';
import { nearPeds } from './voetgangers.js';
import { gone } from './aanvoer.js';
import { say } from './tekenen.js';

// ---------- spelen met route-volgers
// te voet bij het spoor: een pad dat in de lengte over de rails loopt doet niet mee, en op de rails blijft niemand stilstaan
let SPOOR = null;
const spoorVak = (x, z) => (Math.floor(x / 12) + 4096) * 8192 + Math.floor(z / 12) + 4096;
/** het stuk rails binnen r meter van (x, z) op hoogte y, of null */
export function spoorBij(x, y, z, r) {
  if (!SPOOR) {
    if (!trams.length) return null;
    SPOOR = new Map();
    for (const p of new Set(trams.map(t => t.p)))
      for (let i = 1; i < p.length; i++) {
        const s = [p[i - 1], p[i]],
          [a, b] = s,
          n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 8) || 1;
        for (let j = 0; j <= n; j++) {
          const k = spoorVak(lerp(a.x, b.x, j / n), lerp(a.z, b.z, j / n));
          let L = SPOOR.get(k);
          if (!L) SPOOR.set(k, (L = new Set()));
          L.add(s);
        }
      }
  }
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (const s of SPOOR.get(spoorVak(x + i * 12, z + j * 12)) || []) {
        const [a, b] = s,
          vx = b.x - a.x,
          vz = b.z - a.z,
          u = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1), 0, 1);
        if (Math.abs(y - a.y) < 2 && Math.hypot(a.x + vx * u - x, a.z + vz * u - z) < r) return s;
      }
  return null;
}
/** loopt de stoep of het pad van deze weg meer dan 1,5 m in de lengte over de rails? (een oversteek, tot zo'n 50 graden schuin, mag) */
export function langsSpoor(e) {
  const off = e.k === 4 || e.k === 5 ? [4.1, -4.1] : [0];
  return off.some(o => {
    let l = 0;
    for (let i = 1; i < e.p.length; i++) {
      const a = e.p[i - 1],
        b = e.p[i],
        dx = b[0] - a[0],
        dz = b[2] - a[2],
        L = Math.hypot(dx, dz) || 1,
        n = Math.ceil(L);
      for (let j = 0; j < n; j++) {
        const f = (j + 0.5) / n,
          s = spoorBij(a[0] + dx * f - (dz / L) * o, a[1] + (b[1] - a[1]) * f, a[2] + dz * f + (dx / L) * o, 1.4);
        if (s) {
          const vx = s[1].x - s[0].x,
            vz = s[1].z - s[0].z;
          if (Math.abs(dx * vx + dz * vz) > 0.6 * L * Math.hypot(vx, vz)) l += L / n;
        }
      }
    }
    return l > 1.5;
  });
}
// ---------- water zonder brug
/** de hoogte onder een voertuig of voetganger: ligt daar open water terwijl de route hoger gaat (een brug die niet gebouwd is), dan houdt hij de hoogte van de route */
export const opWeg = (x, z, y) => {
  const g = ground(x, z, y + 1);
  return g.c === CLS.water && !g.deck && y > g.h ? y : g.h;
};
/** waar als er een rijdende tram op punt x, z afkomt of er staat */
export const tramKomt = (x, z) =>
  trams.some(t => {
    if (t.uit || t.v < 0.3) return false;
    const m = t.m[0],
      dx = x - m.x,
      dz = z - m.z,
      c = Math.cos(m.h),
      s = -Math.sin(m.h),
      voor = dx * c + dz * s;
    return voor > -35 && voor < 10 + t.v * 7 && Math.abs(dz * c - dx * s) < 6;
  });
export const O = {},
  O2 = {};
export const BUSC = [
    [0.8, 0.42, 0.004],
    [0.8, 0.42, 0.004],
    [0.75, 0.75, 0.73],
  ],
  TRC = [
    [0.55, 0.04, 0.03],
    [0.03, 0.12, 0.4],
    [0.05, 0.3, 0.14],
    [0.72, 0.72, 0.7],
    [0.05, 0.05, 0.055],
    [0.75, 0.3, 0.02],
  ],
  /** kiest een toevallig onderdeel uit lijst a */
  pk = a => a[(Math.random() * a.length) | 0],
  /** loot een bijzonder voertuig zoals bus of vrachtwagen, anders niets bijzonders */
  wissel = () => {
    const r = Math.random();
    return r < 0.055
      ? !STAD.ov || (live.aan && live.haltes.length) // zonder ov geen lijnbussen in het verkeer
        ? {}
        : { type: 'bus', col: pk(BUSC) }
      : r < 0.105
        ? { type: 'hgv', col: pk(TRC) }
        : r < 0.108
          ? { type: 'cola' }
          : r < 0.113
            ? { type: 'brand', nood: 1, col: [0.45, 0.008, 0.008] }
            : r < 0.125
              ? { type: 'sprinter', nood: 1, bel: 8, col: [0.86, 0.58, 0.01], kit: 'balk' }
              : r < 0.14 && G.politieEnabled !== false
                ? { type: 'gran', nood: Math.random() < 0.4 ? 1 : 0, bel: 9, col: [0.9, 0.91, 0.92], kit: 'balk' }
                : {};
  };
/** gewicht voor het kiezen van een wegstuk op basis van wegklasse e.k */
export const groot = e => (e.k <= 4 ? 1 : e.k === 5 ? 0.1 : 0.002);
/** hoe hard je afremt voor wat er g meter voor je rijdt met snelheid lv: vaste rust van s0 meter plus T tellen volgafstand, en extra als je erop inloopt (het Intelligent Driver Model) */
const volgRem = (v, g, lv, T, s0) => {
  const s = s0 + Math.max(0, v * T + (v * (v - lv)) / 5.6);
  return 2.4 * (s / Math.max(0.4, g)) ** 2;
};
/** een auto die al een tijd stilstaat: achter een ander wachten we gewoon, om iets wat stilstaat rijden we heen, en alleen als dat niet kan (of buiten beeld) glipt hij erlangs */
function losraken(c, R, Lh) {
  const o = c.wie,
    dx = c.x - cx,
    dz = c.z - cz,
    d = Math.hypot(dx, dz),
    zicht = d < 45 || (d < 130 && (dx * fx + dz * fz) / d > 0.2);
  if (o && zicht) {
    if (o.state === 'ai' && Math.cos(o.h - c.h) > 0.5) return;
    if (o.state !== 'ai' || o.v < 0.2)
      for (const k of [2.7 * ZIJ, -2.4 * ZIJ]) {
        let vrij = true;
        for (let s = 1; s < 15 && vrij; s += 2.5) {
          const a = R.at(R.s + Lh + s, O2),
            x = a.x + a.dz * k,
            z = a.z - a.dx * k;
          if (collide({ x, z }, 0.8, c.y)) vrij = false;
          else
            cars.near(x, z, 4, q => {
              if (q !== c && Math.hypot(q.x - x, q.z - z) < 2.3) vrij = false;
            });
        }
        if (vrij) {
          c.uitK = k;
          c.uitS = R.s + Lh * 2 + 11;
          c.gap = 99;
          c.look = 0;
          return;
        }
      }
    if (o.state !== 'ai') return;
  }
  c.ign = 3;
  c.gap = 99;
}
/** laat voertuig c één stap rijden, of verwijdert het als het klaar is */
export function drive(c, dt, i, pl) {
  const R = c.R;
  if (
    !R ||
    gone(c, 300) ||
    (R.end && R.s > R.p[R.p.length - 1].s - (c.rit ? 6 : 4) && Math.hypot(c.x - cx, c.z - cz) > 60)
  ) {
    if (c.rit) c.rit.car = null;
    cars.del(c);
    moving.splice(i, 1);
    return;
  }
  R.extend();
  R.trim(R.s);
  const q = R.at(R.s, O),
    Lh = TYPES[c.type].L / 2;
  const tempo = c.pace * (c.tempo ?? 1); /* bijsturen.js */
  let vt = q.v * tempo;
  {
    const a = R.at(R.s + 6 + c.v * 0.9, O2);
    vt = Math.min(vt, a.v * tempo + 1.5);
  }
  if (c.rit) vt = busTempo(c, vt, dt);
  else if (live.aan && q.q.k === 0) {
    /* snelweg: de snelheid die daar nu gemeten wordt */ if (!(c.wtT > G.time)) {
      c.wtT = G.time + 4;
      const m = wegTempo(c.x, c.z);
      c.wt = m === null ? 1 : clamp(m / 17, 0.12, 1.5);
    }
    vt *= c.wt;
  }
  // vooruitkijken langs het eigen pad
  c.look -= dt;
  if (c.look < 0) {
    c.look = 0.1;
    {
      const a = R.at(R.s + 5, O2),
        ax = a.dx,
        az = a.dz,
        b = R.at(R.s + 17, O2),
        t = ax * b.dz - az * b.dx;
      c.lt = t > 0.34 ? 2 : t < -0.34 ? 1 : 0;
    }
    c.gap = 99;
    c.wie = null;
    const reach = 7 + c.v * 1.9;
    for (let d = 3; d < reach; d += 2.6) {
      const a = R.at(R.s + Lh + d, O2),
        w = 1.75;
      if (c.uitK) {
        a.x += a.dz * c.uitK;
        a.z -= a.dx * c.uitK;
      }
      let hit = false,
        lv = 0,
        wie = null;
      cars.near(a.x, a.z, 7.5, o => {
        if (o === c || (o.state === 'park' && o.home)) return;
        const dx = o.x - a.x,
          dz = o.z - a.z,
          co = Math.cos(o.h),
          si = -Math.sin(o.h);
        /* rijdt hij half naast of achter mij dezelfde kant op, dan laat hij mij voor */ if (
          o.state === 'ai' &&
          Math.cos(o.h - c.h) > 0.5
        ) {
          const f = (o.x - c.x) * Math.cos(c.h) - (o.z - c.z) * Math.sin(c.h);
          if (f < 0.4 && (f < -0.4 || o.id > c.id)) return;
        }
        const u = dx * co + dz * si,
          v = -dx * si + dz * co,
          oL = TYPES[o.type].L / 2;
        if (Math.abs(u) < oL + 0.7 && Math.abs(v) < w) {
          hit = true;
          wie = o;
          lv = Math.max(
            0,
            (o.vx === undefined || o.state === 'ai' ? Math.cos(o.h) * (o.v || 0) : o.vx) * a.dx +
              (o.vz === undefined || o.state === 'ai' ? -Math.sin(o.h) * (o.v || 0) : o.vz) * a.dz
          );
          if (o.driven) c.pl = true;
        }
      });
      if (!hit && c.ign <= 0) {
        nearPeds(a.x, a.z, 1.8, h => {
          if (Math.abs(h.x - a.x) < 1.6 && Math.abs(h.z - a.z) < 1.6) hit = true;
        });
        for (const h of riders) if (Math.abs(h.x - a.x) < 1.7 && Math.abs(h.z - a.z) < 1.7) hit = true;
      }
      if (!hit && pl && pl.mode !== 'car' && pl.mode !== 'tram' && Math.hypot(pl.x - a.x, pl.z - a.z) < 1.9) {
        hit = true;
        c.pl = true;
      }
      for (const t of trams) for (const m of t.m) if (Math.hypot(m.x - a.x, m.z - a.z) < 4) hit = true;
      if (overwegDicht(a.x, a.z, c.x, c.z)) hit = true;
      if (hit) {
        /* rijdt hij dezelfde kant op, dan de echte ruimte tussen de bumpers */ c.gap =
          wie && Math.cos(wie.h - c.h) > 0.8
            ? Math.max(0, Math.hypot(wie.x - c.x, wie.z - c.z) - Lh - TYPES[wie.type].L / 2)
            : d - 2.6;
        c.lv = lv;
        c.wie = wie;
        break;
      }
    }
    // rood licht, en bij groen het kruispunt pas op als je er ook weer af kunt
    let licht = false;
    c.wk = q.q.k;
    c.red = 99;
    lights.hash.near(c.x, c.z, 60, l => {
      const dx = l.x - c.x,
        dz = l.z - c.z,
        f = dx * q.dx + dz * q.dz,
        la = Math.abs(dx * q.dz - dz * q.dx);
      if (la > l.r + 3 || f < -l.r) return;
      licht = true;
      if (f < 0) return;
      const stop = f - l.r - Lh - 1;
      if (stop < -1.5 || stop > 34) return;
      if (signal(l, q.dx, q.dz) < 2) {
        if (stop > (c.v * c.v) / 12 - 1) c.red = Math.min(c.red, Math.max(0, stop));
        return;
      }
      if (stop <= 0 || stop >= 12 || c.gap <= 40) return;
      const na = l.r + TYPES[c.type].L + 2;
      let ruimte = true;
      cars.near(l.x + q.dx * na, l.z + q.dz * na, 4.5, o => {
        if (o !== c && o.state === 'ai' && (o.v || 0) < 1.2 && Math.cos(o.h - c.h) > 0.5) ruimte = false;
      });
      if (!ruimte) c.red = Math.min(c.red, stop);
    });
    // zonder verkeerslicht niet tegelijk het kruispunt op: snijden onze lijnen en zijn we er op ongeveer hetzelfde moment, dan wacht er precies één (de kleinere weg, anders wie later is)
    if (!licht && !c.nood && !(c.ign > 0))
      cars.near(c.x, c.z, 30, o => {
        if (o === c || o.state !== 'ai' || (o.v || 0) < 1 || (o.wk > c.wk && !(c.v < 0.5)) || Math.abs(o.y - c.y) > 2)
          return;
        const ox = Math.cos(o.h),
          oz = -Math.sin(o.h),
          det = q.dx * oz - q.dz * ox;
        if (Math.abs(det) < 0.55) return;
        const rx = o.x - c.x,
          rz = o.z - c.z,
          s1 = (rx * oz - rz * ox) / det,
          s2 = (rx * q.dz - rz * q.dx) / det,
          stop = s1 - Lh - TYPES[o.type].w - 1.2;
        if (stop < -0.5 || s1 > 8 + c.v * 2.5 || s2 < -TYPES[o.type].L / 2 - 1 || s2 > 4 + o.v * 3) return;
        const t1 = s1 / Math.max(c.v, 3),
          t2 = s2 / o.v;
        if (Math.abs(t1 - t2) > 1.8 || (o.wk === c.wk && !(t2 < t1 - 0.4 || (t2 <= t1 + 0.4 && o.id > c.id)))) return;
        if (stop > (c.v * c.v) / 14 - 1) c.red = Math.min(c.red, Math.max(0, stop));
      });
    // zonder verkeerslicht: wie van rechts komt (links bij linksrijden) gaat voor, behalve als jij op de grotere weg rijdt. Na vier tellen wachten rijd je toch door, anders staat alles vast
    if (!licht && c.wk > 0 && !c.nood && !(G.time < c.vrij)) {
      const px = c.x + q.dx * (Lh + 7),
        pz = c.z + q.dz * (Lh + 7);
      let rechts = false;
      cars.near(px, pz, 14, o => {
        if (rechts || o === c || o.state !== 'ai' || (o.v || 0) < 2.2 || o.wk > c.wk || Math.abs(o.y - c.y) > 2) return;
        const ox = Math.cos(o.h),
          oz = -Math.sin(o.h),
          dx = o.x - px,
          dz = o.z - pz,
          side = (dz * q.dx - dx * q.dz) * ZIJ;
        rechts =
          Math.abs(q.dx * oz - q.dz * ox) > 0.55 &&
          side > 2.5 &&
          side < 13 &&
          dx * ox + dz * oz < -1.5 &&
          Math.abs(dx * oz - dz * ox) < 6;
      });
      if (!rechts) c.wacht = 0;
      else {
        if (!c.wacht) c.wachtS = R.s + 3.2;
        c.wacht = (c.wacht || 0) + 0.1;
        if (c.wacht > 4) {
          c.wacht = 0;
          c.vrij = G.time + 5;
        } else c.red = Math.min(c.red, Math.max(0, c.wachtS - R.s));
      }
    }
  }
  let rem = 0;
  if (c.gap < 90) {
    c.gap = Math.max(0, c.gap - (c.v - (c.lv || 0)) * dt);
    rem = volgRem(c.v, c.gap, c.lv || 0, c.headway || 1.24, 1.6 + (c.id % 1));
  }
  if (c.red < 90) {
    c.red = Math.max(0, c.red - c.v * dt);
    rem = Math.max(rem, volgRem(c.v, c.red + 1, 0, 0.5, 1));
  }
  // staat een auto buiten beeld heel lang stil zonder rood licht, dan mag hij weg (naar BrandeisPatrick/web-engine, MIT). In beeld verdwijnt er nooit een
  if (c.v < 0.3 && c.red > 90 && !c.pl && !c.rit) {
    c.stuck = (c.stuck || 0) + dt;
    if (c.stuck > 20) {
      const dx = c.x - cx,
        dz = c.z - cz,
        d = Math.hypot(dx, dz);
      if (d > 160 || (d > 45 && (dx * fx + dz * fz) / d < -0.1)) {
        cars.del(c);
        moving.splice(i, 1);
        return;
      }
    }
  } else c.stuck = 0;
  if (c.v < 0.3 && (c.gap ?? 99) < 5 && (c.red ?? 99) > 90) {
    c.wait += dt;
    if (c.wait > 5 + c.id * 4 && !c.pl && !(G.busDienst && Math.hypot(pl.x - c.x, pl.z - c.z) < 32)) {
      c.wait = 0;
      losraken(c, R, Lh);
    }
    if (c.pl && c.wait > 2.5) {
      G.honk?.(c);
      if (Math.random() < 0.5)
        say(
          c,
          pk([
            'Rijd eens door, joh!',
            'Hallo, het is groen in mijn hoofd!',
            'Mooie parkeerplek, midden op de weg!',
            'Mijn oma fietst harder!',
          ]),
          2.8
        );
      c.wait = -4;
    }
  } else c.pl = false;
  if (c.ign > 0) {
    c.ign -= dt;
    vt = Math.max(vt, 2);
    if (c.gap < 40) c.gap = 99;
    rem = c.red < 90 ? rem : 0;
  } else c.ign = 0;
  const a = clamp(clamp((vt - c.v) * 1.6, -5, 1.7 + (c.id % 1) * 0.7) - rem, -8, 2.4);
  c.v = Math.max(0, c.v + a * dt);
  c.brake = a < -0.8 || c.v < 0.2;
  R.s += c.v * dt;
  c.dist += c.v * dt;
  const wb = c.wb || 1.3,
    f = R.at(R.s + wb, O2),
    fy = f.y;
  const fxx = f.x,
    fzz = f.z,
    r = R.at(R.s - wb, O2);
  const h = Math.atan2(-(fzz - r.z), fxx - r.x),
    dh = angDiff(c.h, h);
  if (Math.abs(dh) < 1.2) c.steer = lerp(c.steer, clamp((dh * 6) / Math.max(1, c.v * dt * 20), -0.5, 0.5), 0.15);
  c.h += dh * Math.min(1, dt * 12);
  c.x = (fxx + r.x) / 2;
  c.z = (fzz + r.z) / 2;
  {
    /* om een stilstaande auto heen */ const wil = c.uitK && R.s < c.uitS ? c.uitK : 0;
    if (!wil) c.uitK = 0;
    const v = c.uit || 0;
    if (v !== wil) {
      const st = c.v * dt * 0.4;
      c.uit = Math.abs(wil - v) <= st ? wil : v + Math.sign(wil - v) * st;
      c.h += Math.sign(wil - v) * ZIJ * Math.min(0.3, c.v * 0.1) * Math.min(1, dt * 12);
    }
    if (c.uit) {
      c.x += f.dz * c.uit;
      c.z -= f.dx * c.uit;
    }
  }
  const g1 = opWeg(fxx, fzz, fy),
    g2 = opWeg(r.x, r.z, r.y),
    y = (g1 + g2) / 2;
  c.y = c.y ? lerp(c.y, y, Math.min(1, dt * 14)) : y;
  if (Math.abs(c.y - y) > 1) c.y = y;
  c.pitch = Math.atan2(g1 - g2, wb * 2) - a * 0.006;
  c.roll = 0;
  cars.move(c);
}

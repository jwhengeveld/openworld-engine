// De echte lijnbussen: elke bus op straat rijdt een rit die op dit moment ook echt rijdt, over zijn eigen route en langs zijn eigen haltes.
import { clamp, lerp } from '../kern/core.js';
import { t as zeg } from '../taal/index.js';
import { live, stand, punt, totVertrek, bijLive } from '../kern/live.js';
import { Route, nearest, CARS, voorrang } from '../wereld/net.js';
import { cars, moving, makeCar, carOff } from '../leven/actors.js';
import { carKit } from '../leven/life.js';
import { pl } from '../speler/player.js';
import { ui } from '../kern/melding.js';
import { busLijn } from '../leven/wagens.js';
const VM = [17, 14, 13, 9.5, 8, 5, 5];
/** Route langs de lijn uit de dienstregeling, op de rijbaan gelegd. Elk punt weet ook hoeveel meter het in de dienstregeling is (d) */
export class LijnRoute extends Route {
  constructor(r, d) {
    super(CARS, carOff, 7);
    this.r = r;
    this.D = Math.max(r.p.s[0], d - 16);
    this.eind = r.p.s[r.p.s.length - 1];
    this.ox = this.oz = 0;
    for (let i = 0; i < 5; i++) this.stap(i === 0);
    this.s = this.s0 = Math.min(16, d - this.p[0].d);
    this.oneway = true;
    this.e = this.p[0].e;
    this.extend();
  }
  stap(eerst) {
    if (this.end) return;
    const q = punt(this.r.p, this.D, {}),
      n = nearest(q.x, q.z, CARS, 14);
    let dx = Math.cos(q.h),
      dz = -Math.sin(q.h),
      x = q.x,
      z = q.z,
      y = n ? n.y : (this.p.at(-1)?.y ?? 0),
      k = n ? n.e.k : 5,
      e = n?.e || this.p.at(-1)?.e,
      tx = 0,
      tz = 0;
    if (n) {
      const c = Math.cos(n.h) * dx - Math.sin(n.h) * dz;
      if (Math.abs(c) > 0.8 && !(n.e.o && c < 0)) {
        const g = Math.sign(c),
          hx = Math.cos(n.h) * g,
          hz = -Math.sin(n.h) * g,
          o = carOff(n.e);
        tx = n.x - hz * o - x;
        tz = n.z + hx * o - z;
      } else if (this.p.length) {
        tx = this.ox;
        tz = this.oz;
      }
    }
    const f = eerst ? 1 : 0.4;
    this.ox = lerp(this.ox, tx, f);
    this.oz = lerp(this.oz, tz, f);
    x += this.ox;
    z += this.oz;
    const l = this.p.at(-1),
      D = this.D;
    this.D += 5;
    if (this.D > this.eind) {
      this.D = this.eind;
      if (D >= this.eind) {
        this.end = true;
        return;
      }
    }
    if (l) {
      const m = Math.hypot(x - l.x, z - l.z);
      if (m < 0.4) return;
      dx = (x - l.x) / m;
      dz = (z - l.z) / m;
      const v = this.p.length > 1 ? Math.acos(clamp(dx * l.dx + dz * l.dz, -1, 1)) : 0;
      l.v = Math.min(l.v, Math.max(2.6, Math.sqrt((2.2 * m) / Math.max(v, 0.001))));
      this.p.push({ x, y, z, dx, dz, k, e, end: -1, s: l.s + m, d: D, v: VM[k] ?? 6 });
    } else this.p.push({ x, y, z, dx, dz, k, e, end: -1, s: 0, d: D, v: VM[k] ?? 6 });
  }
  extend() {
    let n = 0;
    while (!this.end && this.p.at(-1).s - (this.s ?? this.s0) < 75 && n++ < 60) this.stap();
  }
  /** meters in de dienstregeling op plek s */
  meter(s) {
    const i = clamp(this.idx, 0, this.p.length - 2),
      a = this.p[i],
      b = this.p[i + 1];
    return a.d + (b.d - a.d) * clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
  }
}
export const KL = {
  'U-OV': [0.8, 0.42, 0.004],
  Qbuzz: [0.1, 0.28, 0.12],
  'Bravo (Arriva)': [0.2, 0.05, 0.28],
  RRReis: [0.42, 0.02, 0.2],
};
/** een rit zonder klok: hij rijdt gewoon zijn lijn, in het tempo van de weg (losbus.js, en wie blijft zitten als de stand Nu uitgaat) */
export const losRit = (p, d) => ({ p, d, los: true, tempo: 9, v: 0 });
/** hoe hard de bus nu mag: het tempo van de echte rit, met stops bij de echte haltes. c.mee: de speler zit erin (busreis.js) */
export function busTempo(c, vt, dt) {
  const r = c.rit,
    R = c.R,
    p = r.p;
  if (!live.aan && !r.los) {
    c.rit = null;
    r.car = null;
    return vt;
  }
  if (!r.los) stand(r);
  const D = R.meter(R.s),
    e = r.los ? 0 : r.d - D;
  if (r.los) Object.assign(r, { d: D, x: c.x, z: c.z });
  c.D = D;
  if (R.end && R.s > R.p.at(-1).s - 5) return 0;
  if (c.halt >= 0) {
    const w = r.los ? 0 : totVertrek(r, c.halt);
    c.deur -= dt;
    c.sta = (c.sta || 0) + dt;
    /* met de speler aan boord wacht hij niet minutenlang op de klok */ if (
      c.deur > 0 ||
      (w > 0.5 && w < 300 && c.halt < p.d.length - 1 && !(c.mee && c.sta > 20))
    )
      return 0;
    c.gehad = c.halt;
    c.halt = -1;
  }
  let v = r.los ? vt : clamp(r.tempo + e * 0.25, e < -25 ? 1 : 4, vt * (e > 40 ? 1.35 : 1.1)),
    m = c.gehad + 1;
  if (c.mee) v = Math.max(v, vt * 0.85);
  while (m < p.d.length && p.d[m] < D - 9) m++;
  if (m < p.d.length && p.h[m] >= 0 && !(c.mee && c.mee.voorbij(m, p.d[m] - D))) {
    const s = p.d[m] - D;
    if (s < 0.9) {
      c.halt = m;
      c.sta = 0;
      c.deur = e > 60 ? 4 : 8;
      return 0;
    }
    v = Math.min(v, Math.sqrt(2.4 * Math.max(0, s)) + 0.25);
  }
  if ((c.vr = (c.vr || 0) - dt) < 0) {
    c.vr = 0.5;
    voorrang(c.x, c.z, Math.cos(c.h), -Math.sin(c.h), 80);
  }
  return v;
}
let t = 0,
  verst = false;
/** koppelt de echte busritten van dit moment aan bussen op straat, een paar keer per seconde */
export function updateBussen(dt, cx, cz) {
  if (!live.aan) return;
  if ((t -= dt) > 0) return;
  t = 0.4;
  for (const r of live.ritten) {
    if (r.p.L[2] !== 'bus' || r.op || r.uit) continue;
    const c = r.car;
    if (c) {
      if (c.rit !== r || c.R?.r !== r || pl.car === c) {
        r.car = null;
        if (c.rit === r) c.rit = null;
        if (pl.car === c && !c.gemeld) {
          c.gemeld = true;
          c.van = r;
          /* deze rit rijdt nu de speler */ ui.toast(
            zeg('ov.echteBus', { lijn: r.p.L[1], naar: r.p.naar, bus: r.wagen ? ` (bus ${r.wagen})` : '' })
          );
        }
      } else if (!c.mee && Math.abs(r.d - (c.D ?? r.d)) > 500 && Math.hypot(c.x - cx, c.z - cz) > 200) weg(c);
      continue;
    }
    if ((pl.car && pl.car.van === r) || r.over) continue;
    const d = Math.hypot(r.x - cx, r.z - cz);
    if (d > 285 || r.d < r.p.d[0] - 1 || (live.klaar && verst && d < 105 && !r.stil)) continue;
    const R = new LijnRoute(r, r.d),
      q = R.at(R.s, {});
    if (R.p.length < 3) continue;
    let ok = true;
    cars.near(q.x, q.z, 16, o => {
      if (o.state !== 'park' && Math.hypot(o.x - q.x, o.z - q.z) < 13) ok = false;
    });
    if (!ok) continue;
    zetBus(r, R, q);
  }
  verst = live.klaar;
}
/** zet een bus op straat voor rit r, op plek q van zijn route R */
export function zetBus(r, R, q = R.at(R.s, {})) {
  const c = makeCar({
    type: 'bus',
    col: KL[r.p.L[3]] || KL['U-OV'],
    state: 'ai',
    R,
    v: r.tempo,
    x: q.x,
    y: q.y,
    z: q.z,
    h: Math.atan2(-q.dz, q.dx),
    look: 0,
    wait: 0,
    pace: 1,
    rit: r,
    halt: -1,
    gehad: -1,
    deur: 0,
  });
  c.id = busLijn(`${r.p.L[1]}  ${r.p.naar}`);
  while (c.gehad + 1 < r.p.d.length && r.p.d[c.gehad + 1] < r.d - 2) c.gehad++;
  carKit(c);
  c.wb = 2.8;
  cars.add(c);
  moving.push(c);
  r.car = c;
  return c;
}
/** maakt de bus los van de klok: hij rijdt zijn lijn af, en de echte rit krijgt geen tweede bus */
export function losVanKlok(c) {
  const r = c.rit;
  if (!r || r.los) return;
  r.car = null;
  r.over = true;
  c.rit = c.R.r = losRit(r.p, c.D ?? r.d);
  c.rit.car = c;
}
const weg = c => {
  const i = moving.indexOf(c);
  if (i >= 0) {
    moving.splice(i, 1);
    cars.del(c);
  }
  if (c.rit) c.rit.car = null;
};
bijLive(aan => {
  verst = false;
  if (!aan)
    for (const c of [...moving])
      if (c.rit) {
        if (c.mee) {
          losVanKlok(c);
          continue;
        }
        if (c.rit.los) continue;
        c.rit = null;
        if (Math.hypot(c.x - pl.x, c.z - pl.z) > 60) weg(c);
      }
});

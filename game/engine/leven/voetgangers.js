// Hoe mensen lopen: om elkaar heen, opzij voor de speler, en verder als ze ergens uitstappen.
import { plafond, G, clamp, lerp, angDiff, collide } from '../kern/core.js';
import { trams } from '../ov/tram.js';
import { overwegDicht } from '../ov/trein.js';
import { FEET, Route, nearSegs } from '../wereld/net.js';
import { langsSpoor, spoorBij, opWeg, tramKomt, O2, pk } from './verkeer.js';
import { droogPad } from './fietsers.js';
import { people, cx, cz, cars } from './actors.js';
import { gone } from './aanvoer.js';
import { say } from './tekenen.js';
import { t as tekst } from '../taal/index.js';

/** voetgangers buiten blijven buiten (binnen lopen de bezoekers uit gasten.js), droog en niet in de lengte over het spoor */
export const FEETB = (k, e) =>
  FEET(k) &&
  !(e.dak ??= e.p.some(q => q[1] > 1.9 && plafond(q[0], q[2], q[1] + 0.2) !== null)) &&
  !(trams.length && (e.spoor ??= langsSpoor(e))) &&
  droogPad(e);
// ---- raster van 5 m om snel de voetgangers in de buurt te vinden (naar mrdoob/slop-newyork, MIT). Het onthoudt de mensen zelf en niet hun plek in de lijst: die schuift op als er iemand verdwijnt
const PG_N = 128,
  PG_CELL = 5,
  PG_HALF = (PG_N * PG_CELL) / 2;
const pedHead = new Int32Array(PG_N * PG_N);
let pedNext = new Int32Array(512),
  pedOX = 0,
  pedOZ = 0;
const pedWie = [];
/** deelt alle mensen rond de speler opnieuw in vakjes in voor snel zoeken */
export function rebuildPedGrid() {
  pedHead.fill(-1);
  pedOX = cx - PG_HALF;
  pedOZ = cz - PG_HALF;
  if (people.length > pedNext.length) pedNext = new Int32Array(people.length + 128);
  pedWie.length = people.length;
  for (let i = 0; i < people.length; i++) {
    const p = (pedWie[i] = people[i]),
      gx = Math.floor((p.x - pedOX) / PG_CELL),
      gz = Math.floor((p.z - pedOZ) / PG_CELL);
    if (gx < 0 || gz < 0 || gx >= PG_N || gz >= PG_N) {
      pedNext[i] = -1;
      continue;
    }
    const k = gz * PG_N + gx;
    pedNext[i] = pedHead[k];
    pedHead[k] = i;
  }
}
/** roept f aan voor mensen in de vakjes binnen straal r van x, z */
export function nearPeds(x, z, r, f) {
  const x0 = Math.max(0, Math.floor((x - r - pedOX) / PG_CELL)),
    x1 = Math.min(PG_N - 1, Math.floor((x + r - pedOX) / PG_CELL));
  const z0 = Math.max(0, Math.floor((z - r - pedOZ) / PG_CELL)),
    z1 = Math.min(PG_N - 1, Math.floor((z + r - pedOZ) / PG_CELL));
  for (let gz = z0; gz <= z1; gz++)
    for (let gx = x0; gx <= x1; gx++) {
      for (let i = pedHead[gz * PG_N + gx]; i >= 0; i = pedNext[i]) f(pedWie[i]);
    }
}
/** laat een mens uitwijken en schrikken voor de speler en ander verkeer */
export function dodge(h, dt, pl, r) {
  let tx = 0,
    tz = 0;
  const push = (ox, oz, vx, vz, R) => {
    const dx = h.x - ox,
      dz = h.z - oz,
      d = Math.hypot(dx, dz);
    if (d < R && d > 0.01) {
      const s = Math.hypot(vx, vz);
      let nx = dx / d,
        nz = dz / d;
      if (s > 2) {
        const sd = Math.sign(dx * -vz + dz * vx) || 1;
        nx = (-vz / s) * sd;
        nz = (vx / s) * sd;
      }
      const k = (R - d) / R;
      tx += nx * k;
      tz += nz * k;
      if (s > 4 && !(h.scare > 0)) G.ev?.('schrik', h);
      h.scare = Math.max(h.scare || 0, s > 4 ? 1.2 : 0);
    }
  };
  if (pl) {
    push(
      pl.x,
      pl.z,
      pl.vx,
      pl.vz,
      pl.mode === 'car' ? 3.2 + Math.hypot(pl.vx, pl.vz) * 0.55 : pl.mode === 'bike' ? 2.6 : 1.1
    );
    if (pl.mode === 'car' && Math.hypot(pl.vx, pl.vz) > 4)
      push(pl.x + pl.vx * 1.5, pl.z + pl.vz * 1.5, pl.vx, pl.vz, 3.8);
  }
  if (!(h.scare > 0)) {
    // tijdig een stap opzij voor een ander of voor iets wat in de weg staat, gezien vanuit je eigen looprichting
    const ux = Math.cos(h.h),
      uz = -Math.sin(h.h),
      opzij = (ox, oz, R, ver) => {
        const dx = h.x - ox,
          dz = h.z - oz,
          voor = -(dx * ux + dz * uz),
          dwars = dz * ux - dx * uz;
        if (voor < -0.3 || voor > ver || Math.abs(dwars) > R) return;
        const k = (dwars < 0 ? -1 : 1) * (1 - Math.abs(dwars) / R) * (1 - Math.max(0, voor) / (ver + 0.5));
        tx -= uz * k;
        tz += ux * k;
      };
    if (h.R)
      nearPeds(h.x, h.z, 2.0, o => {
        if (o !== h && Math.abs(o.x - h.x) < 1.8 && Math.abs(o.z - h.z) < 1.8 && Math.abs(o.y - h.y) < 1.5)
          opzij(o.x, o.z, 0.65, 1.5);
      });
    for (const [x, z, r] of G.hindernis || [])
      if (Math.abs(x - h.x) < 5 && Math.abs(z - h.z) < 5) opzij(x, z, r + 0.4, r + 2.2);
  }
  const sp = h.scare > 0 ? 6 : 2.2;
  h.scare = Math.max(0, (h.scare || 0) - dt);
  h.dx += tx * sp * dt * 2;
  h.dz += tz * sp * dt * 2;
  if (!tx && !tz) {
    const k = Math.exp(-dt * 0.7);
    h.dx *= k;
    h.dz *= k;
  }
  const m = Math.hypot(h.dx, h.dz),
    lim = Math.max(3.2, h.ruim || 0);
  if (h.ruim) h.ruim = m > 3.2 ? m : 0;
  if (m > lim) {
    h.dx *= lim / m;
    h.dz *= lim / m;
  }
  return tx || tz;
}
/** laat een mens langs zijn route lopen, wachten of wegrennen, en verwijdert verre */
export function walk(h, dt, i, pl) {
  const R = h.R;
  if (gone(h, 175) || R.end) {
    people.splice(i, 1);
    return;
  }
  R.extend();
  R.trim(R.s);
  let vt = h.jog ? 3 : h.sp;
  if (G.rain > 0.4) vt *= 1.25;
  const bang = h.paniek > 0;
  if (bang) {
    h.paniek -= dt;
    vt = h.duik ? 0 : 4.9;
    if (h.paniek <= 0 && h.duik) {
      h.duik = 0;
      h.act = h.act0;
    }
  }
  if (((i + G.frame) & 3) === 0) {
    h.stop = false;
    const a = R.at(R.s + 1.8, O2),
      ax = a.x + h.dx,
      az = a.z + h.dz;
    cars.near(ax, az, 5, o => {
      if (o.state === 'park') {
        if (Math.hypot(o.x - ax, o.z - az) < 1.7) {
          h.dx += (h.x - o.x) * 0.02;
          h.dz += (h.z - o.z) * 0.02;
        }
        return;
      }
      if (Math.hypot(o.x - ax, o.z - az) < 3.2 && Math.abs(o.v) > 0.5) h.stop = true;
    });
    for (const t of trams) if (t.v > 0.5) for (const m of t.m) if (Math.hypot(m.x - ax, m.z - az) < 4.5) h.stop = true;
    /* op de rails loop je door; komt er een tram, dan wacht je ervoor */ if (spoorBij(h.x, h.y, h.z, 1.7))
      h.stop = false;
    else if (!h.stop && spoorBij(ax, h.y, az, 1.7) && tramKomt(ax, az)) h.stop = true;
    if (overwegDicht(ax, az, h.x, h.z)) h.stop = true;
  }
  if (h.stop && !(h.scare > 0) && !bang) vt = 0;
  h.v += clamp(vt - h.v, -(bang ? 14 : 4) * dt, (bang ? 9 : 3) * dt);
  R.s += h.v * dt;
  const q = R.at(R.s, O2);
  const ox = h.x,
    oz = h.z,
    dg = dodge(h, dt, pl, 0.8);
  h.x = q.x + h.dx;
  h.z = q.z + h.dz;
  const p = h;
  if (((i + G.frame) & 1) === 0 && collide(p, 0.28, h.y)) {
    h.dx = p.x - q.x;
    h.dz = p.z - q.z;
  }
  const mx = h.x - ox,
    mz = h.z - oz,
    sp = Math.hypot(mx, mz) / Math.max(dt, 0.001);
  h.vis = lerp(h.vis || 0, Math.min(sp, 6), 0.2);
  if (sp > 0.15) h.h += angDiff(h.h, Math.atan2(-mz, mx)) * Math.min(1, dt * 7);
  h.ph += h.vis * dt * (h.vis > 2.5 ? 2.9 : 4.1);
  const y = opWeg(h.x, h.z, q.y);
  h.y = Math.abs(h.y - y) > 0.8 ? y : lerp(h.y, y, Math.min(1, dt * 14));
}
/** de bestuurder stapt op tijd uit een auto die in brand vliegt */
G.uitstap = c => {
  const s = Math.sin(c.h),
    k = Math.cos(c.h),
    h = {
      ...c.drv,
      x: c.x - s * 1.5,
      z: c.z - k * 1.5,
      y: c.y,
      h: c.h,
      ph: 0,
      v: 3,
      sp: 1.3,
      dx: 0,
      dz: 0,
      pose: 0,
      mn: null,
    };
  if (loopVerder(h, -s, -k)) {
    h.paniek = 9;
    h.duik = 0;
    say(h, pk(tekst.lijst('leven.mijnauto')), 2.6);
  }
};
/** schoten en klappen: wie wegloopt gaat rennen, wie ernaartoe loopt duikt ineen */
G.schrikMensen = (x, z, r) => {
  for (const h of people) {
    const dx = h.x - x,
      dz = h.z - z,
      d = Math.hypot(dx, dz);
    if (d > r || !h.R) continue;
    if (!(h.paniek > 0)) {
      const toe = Math.cos(h.h) * dx - Math.sin(h.h) * dz < 0;
      h.duik = toe && d > 2 ? 1 : 0;
      if (h.duik) {
        h.act0 = h.act;
        h.act = 'hurk';
      }
      if (d < 16) G.ev?.('schrik', h);
    }
    h.paniek = 5 + Math.random() * 4;
  }
};
/** wie uit een overdekte winkelstraat komt, loopt buiten gewoon verder: zoek de dichtstbijzijnde stoep in de looprichting (vx, vz) */
export function loopVerder(h, vx, vz) {
  let b = null,
    bd = 9;
  nearSegs(h.x, h.z, 22, (e, k) => {
    if (!FEETB(e.k, e) || e.L < 6) return;
    const a = e.p[k],
      c = e.p[k + 1],
      dx = c[0] - a[0],
      dz = c[2] - a[2],
      l = dx * dx + dz * dz || 1,
      t = clamp(((h.x - a[0]) * dx + (h.z - a[2]) * dz) / l, 0, 1),
      d = Math.hypot(a[0] + dx * t - h.x, a[2] + dz * t - h.z);
    if (d < bd) {
      bd = d;
      b = [e, k + t, dx * vx + dz * vz >= 0 ? 1 : -1];
    }
  });
  if (!b) return false;
  const [e, u, d] = b,
    R = new Route(FEETB, ((h.x * 7) % 1) * 1.4 - 0.3, 1.5);
  R.oneway = false;
  const f = u / (e.p.length - 1);
  R.start(e, d, d > 0 ? f : 1 - f);
  R.s = R.s0;
  const q = R.at(R.s, {});
  h.R = R;
  h.dx = h.x - q.x;
  h.dz = h.z - q.z;
  h.ruim = Math.hypot(h.dx, h.dz) + 0.1;
  h.v = h.vis || 1;
  h.jog = false;
  h.pose = 0;
  h.act = null;
  people.push(h);
  return true;
}

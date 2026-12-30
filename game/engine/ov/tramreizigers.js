// Reizigers van de tram: wachten op het perron, in- en uitstappen, en weglopen zonder op het spoor te komen.
import { clamp, ground, CLS, lerp, angDiff } from '../kern/core.js';
import { outfit, people, FEETB } from '../leven/actors.js';
import { Route, nearSegs } from '../wereld/net.js';
import { pl } from '../speler/player.js';
import { LEN, PERRON, MODS, U0, FL, DOORS, SEATS } from './tramvorm.js';
import { R4, trams, pick } from './tram.js';
import { HEEN, side, bijRails, overSpoor, tp, tracks } from './rijlijn.js';
import { verWeg, slotHalte } from './tramdienst.js';

export let movers = [];
/** maakt een toevallige reiziger met kleding en beweegfase */
export const guest = () => ({ ...outfit(), ph: Math.random() * 6, stil: Math.random() });
/** zet een wachtende reiziger op een toevallige plek op perron p */
export function addWaiter(p, direct) {
  if (p.eind) return;
  const u = R4(p.a + 6, p.b - 4),
    w = p.kant * R4(p.w0 + 0.7, Math.min(p.w1 - 0.4, p.w0 + 3)),
    o = side(p.t, u, w);
  if (bijRails(o.x, o.z, 1.4)) return;
  /* een smal perron: het andere spoor ligt er vlak naast */ const c = (p.a + p.b) / 2 + LEN / 2,
    h = {
      ...guest(),
      x: o.x,
      y: o.y + PERRON,
      z: o.z,
      h: o.h + p.kant * R4(1.2, 2.2),
      v: 0,
      pose: 0,
      d: u - Math.min(c, p.b - 1.5),
      w,
      lijn: !p.r && Math.random() < 0.5 && p.t.k === 0 && u < HEEN ? (Math.random() * 2) | 0 : null,
    };
  p.w.push(h);
  if (!direct && Math.hypot(p.x - pl.x, p.z - pl.z) < 260) {
    const a = side(p.t, Math.random() < 0.5 ? p.b + 2 : p.a - 2, (p.kant * (p.w0 + p.w1)) / 2);
    if (overSpoor(a.x, a.z, h.x, h.z)) return;
    h.path = [[h.x, h.z]];
    h.th = h.h;
    h.x = a.x;
    h.z = a.z;
    movers.push(h);
  }
}
/** staat of komt er geen tram op het stuk dat je gaat oversteken? */
const veilig = (x0, z0, x1, z1) => {
  const vx = x1 - x0,
    vz = z1 - z0,
    l = vx * vx + vz * vz || 1;
  return trams.every(t => {
    if (t.uit || Math.hypot(t.m[3].x - x0, t.m[3].z - z0) > 280) return true;
    const voor = t.v > 0.3 ? Math.max(30, t.v * 10) : 7;
    for (let s = t.s - LEN - (t.terug ? 15 : 0); s < t.s + voor; s += 2) {
      const [x, , z] = tp(t, s),
        u = clamp(((x - x0) * vx + (z - z0) * vz) / l, 0, 1);
      if (Math.hypot(x0 + vx * u - x, z0 + vz * u - z) < 1.9) return false;
    }
    return true;
  });
};
/** rekent plek u langs de tram en w opzij om naar een wereldpositie */
export const inTram = (t, u, w, o = {}) => {
  let i = 0;
  while (i < 6 && u > U0[i] + MODS[i]) i++;
  const m = t.m[i],
    x = MODS[i] / 2 - (u - U0[i]),
    c = Math.cos(m.h),
    s = -Math.sin(m.h);
  o.x = m.x + c * x - s * w;
  o.z = m.z + s * x + c * w;
  o.y = m.y + FL + Math.sin(m.pitch) * x;
  o.h = m.h;
  return o;
};
/** wereldpositie bij deur k van tram t, w meter opzij */
export const doorPos = (t, k, w = 1.9) => inTram(t, DOORS[k], w);
/** opent de deuren bij halte st, laat reizigers uitstappen en geeft de stopafwijking */
export function openDoors(t, st) {
  t.at = st;
  t.opening = true;
  t.kant = st.kant;
  const err = Math.abs(t.s - st.s),
    ver = verWeg(t);
  let out = 0;
  const slot = st.eind || (t.rit && slotHalte(t.rit, st));
  t.pax.forEach((h, i) => {
    if (!h || h.me || (!slot && Math.random() > 0.32)) return;
    t.pax[i] = null;
    out++;
    if (ver) return;
    const K = st.kant,
      q = SEATS[i],
      a = inTram(t, q.u, 0),
      k = nearDoor(q.u, t, st),
      d0 = doorPos(t, k, 0),
      d1 = doorPos(t, k, K * (2.4 + Math.random())),
      w = K * (st.w0 + 1 + Math.random()),
      om = Math.random() < 0.5,
      E = [om ? st.b + 2 : st.a - 2, om ? st.a - 2 : st.b + 2, clamp(t.s - DOORS[k], st.a + 2, st.b - 2)].map(s =>
        side(tracks[st.k], s, w)
      ),
      e = E.find(q => droog(d1.x, d1.z, q.x, q.z, a.y) && !overSpoor(d1.x, d1.z, q.x, q.z)) || d1;
    Object.assign(h, inTram(t, q.u, q.z), {
      pose: 0,
      v: 0,
      st,
      spoor: st.k,
      over: false,
      n: 0,
      tram: t,
      wait: t.drv ? Math.random() * 0.8 : Math.random() * 3 + 1,
      vlot: t.drv,
      path: [
        [a.x, a.z],
        [d0.x, d0.z],
        [d1.x, d1.z, 1],
        [e.x, e.z],
      ],
      end: 'weg',
    });
    movers.push(h);
  });
  t.outN = out;
  t.inN = 0;
  if (!slot && !t.leeg) instap(t, st, ver);
  return err;
}
/** wie op het perron staat en deze lijn moet hebben stapt in */
export function instap(t, st, ver) {
  const w = st.P.w;
  for (let j = w.length - 1; j >= 0; j--) {
    const h = w[j];
    if (h.path || (h.lijn != null && h.lijn !== t.k >> 1)) continue;
    const free = t.pax.map((p, i) => (p ? -1 : i)).filter(i => i >= 0);
    if (!free.length) break;
    w.splice(j, 1);
    const i = pick(free),
      q = SEATS[i],
      u = t.s - st.s - h.d,
      k = nearDoor(clamp(u, 0, LEN), t, st),
      d1 = doorPos(t, k, st.kant * 2.3),
      d0 = doorPos(t, k, 0),
      a = inTram(t, q.u, 0),
      z = inTram(t, q.u, q.z);
    t.inN++;
    if (ver) {
      t.pax[i] = h;
      continue;
    }
    t.pax[i] = { ...h, res: true };
    Object.assign(h, {
      path: [
        [d1.x, d1.z],
        [d0.x, d0.z, 2],
        [a.x, a.z],
        [z.x, z.z],
      ],
      wait: t.drv ? 0.2 + Math.random() * 1.6 : 2.5 + Math.random() * 4,
      vlot: t.drv,
      end: 'zit',
      slot: i,
      tram: t,
    });
    movers.push(h);
  }
}
/** de dichtstbijzijnde deur; met een halte erbij alleen deuren die echt langs het perron staan */
export const nearDoor = (u, t, st) => {
    let b = -1;
    DOORS.forEach((d, i) => {
      if (st && (t.s - d < st.a + 0.8 || t.s - d > st.b - 0.8)) return;
      if (b < 0 || Math.abs(d - u) < Math.abs(DOORS[b] - u)) b = i;
    });
    return b < 0 ? nearDoor(u) : b;
  },
  /** kun je hier rechtdoor lopen zonder in het water te stappen? */ droog = (x0, z0, x1, z1, y) => {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.7);
    for (let i = 0; i <= n; i++) {
      const g = ground(lerp(x0, x1, i / n), lerp(z0, z1, i / n), y + 0.8);
      if (g.c === CLS.water && !g.deck) return false;
    }
    return true;
  },
  /** de deuren gaan nu dicht: wie al in de deur is zit meteen, wie nog op het perron loopt wacht op de volgende, en wie eruit wil staat buiten */
  sluitAan = t => {
    for (let i = movers.length - 1; i >= 0; i--) {
      const h = movers[i];
      if (h.tram !== t) continue;
      if (h.end === 'zit') {
        movers.splice(i, 1);
        const binnen = h.path.length < 4;
        t.pax[h.slot] = binnen ? h : null;
        if (!binnen) {
          t.inN = Math.max(0, t.inN - 1);
          t.at?.P.w.push(h);
        }
        Object.assign(h, { path: null, end: null, tram: null, wait: 0, v: 0, vis: 0, pose: 0 });
      } else {
        while (h.path.length > 1 && h.path[0][2] !== 1) h.path.shift();
        [h.x, h.z] = h.path[0];
        if (h.path.length > 1) h.path.shift();
        h.y = ground(h.x, h.z, h.y + 0.7).h;
        h.tram = null;
        h.wait = 0;
      }
    }
  },
  /** waar zolang er nog reizigers van of naar tram t lopen */
  busy = t => movers.some(h => h.tram === t),
  /** sterkte van 0 tot 1 naar de afstand van de speler tot de tram */
  vol = t => {
    const d = Math.min(...t.m.map(m => Math.hypot(m.x - pl.x, m.z - pl.z)));
    return clamp(1 - d / 45, 0, 1) ** 2;
  };
/** laat lopende reizigers een stap zetten en wachten tot het spoor veilig is */
export function moveFolk(dt) {
  for (let i = movers.length - 1; i >= 0; i--) {
    const h = movers[i];
    if (h.wait > 0) {
      if (h.tram && h.tram.open < 0.9) continue;
      h.wait -= dt;
      continue;
    }
    const q = h.path[0],
      dx = q[0] - h.x,
      dz = q[1] - h.z,
      d = Math.hypot(dx, dz),
      /* rijdt de speler, dan lopen ze door */ v = h.tram && h.vlot ? 2.3 : 1.35;
    if (!h.tram && h.been !== q) {
      if (overSpoor(h.x, h.z, q[0], q[1]) && !veilig(h.x, h.z, q[0], q[1])) {
        h.pose = 0;
        h.v = h.vis = 0;
        h.h += angDiff(h.h, Math.atan2(-dz, dx)) * Math.min(1, dt * 4);
        h.wait = 0.3;
        continue;
      }
      h.been = q;
    }
    h.pose = 0;
    h.v = h.vis = lerp(h.v || 0, v, Math.min(1, dt * 6));
    if (d < 0.12 + v * dt) {
      if (q[2] === 1) h.tram = null;
      h.path.shift();
      if (!h.path.length) {
        movers.splice(i, 1);
        h.path = null;
        h.v = h.vis = 0;
        if (h.end === 'zit') {
          h.tram.pax[h.slot] = h;
          h.tram = null;
        } else if (h.end === 'weg') {
          wander(h);
        } else {
          h.pose = 0;
          h.h = h.th ?? h.h;
        }
        h.end = null;
      }
      continue;
    }
    h.x += (dx / d) * v * dt;
    h.z += (dz / d) * v * dt;
    h.h += angDiff(h.h, Math.atan2(-dz, dx)) * Math.min(1, dt * 8);
    h.ph += v * dt * 4.1;
    if (!(h.tram && (h.end !== 'zit' || h.path.length < 4))) {
      const g = ground(h.x, h.z, h.y + 0.7).h;
      h.y = lerp(h.y, g, Math.min(1, dt * 12));
    } else {
      const m = h.tram.m[0];
      h.y = lerp(h.y, m.y + FL, Math.min(1, dt * 6));
    }
  }
}
function wander(h) {
  const c = [];
  nearSegs(h.x, h.z, 25, (e, k) => {
    if (FEETB(e.k, e) && e.L > 6) c.push([e, k]);
  });
  /* niet de paden over de rails */ let R, q;
  for (let n = 0; n < 8 && c.length; n++) {
    const [e, k] = pick(c),
      d = Math.random() < 0.5 ? 1 : -1;
    R = new Route(FEETB, () => 0.6, 1.5);
    R.oneway = false;
    R.start(e, d, d > 0 ? k / (e.p.length - 1) : 1 - (k + 1) / (e.p.length - 1));
    R.s = R.s0;
    q = R.at(R.s, {});
    if (droog(h.x, h.z, q.x, q.z, h.y) && !overSpoor(h.x, h.z, q.x, q.z)) break;
    q = null;
  }
  if (!q) return steekOver(h);
  if (Math.hypot(q.x - h.x, q.z - h.z) > 3.2) {
    if (Math.hypot(h.x - pl.x, h.z - pl.z) > 60) return;
    h.path = [[q.x, q.z]];
    h.end = 'weg';
    h.n = (h.n || 0) + 1;
    if (h.n < 3) movers.push(h);
    return;
  }
  Object.assign(h, { R, dx: h.x - q.x, dz: h.z - q.z, sp: 1.2 + Math.random() * 0.4, pose: 0, tram: null });
  people.push(h);
}
/** geen weg aan deze kant: langs het perron naar achter de halte, daar recht oversteken (moveFolk wacht tot er niets aankomt) */
function steekOver(h) {
  const st = h.st;
  if (!st || h.over) return;
  h.over = true;
  const c = tracks[h.spoor],
    K = st.kant,
    A = side(c, st.a - 3, K * Math.max(2.4, st.w0 + 0.9));
  let B = side(c, st.a - 3, -K * 6);
  for (let w = 9; w <= 15 && bijRails(B.x, B.z, 1.8); w += 3) B = side(c, st.a - 3, -K * w);
  if (overSpoor(h.x, h.z, A.x, A.z) || !droog(A.x, A.z, B.x, B.z, h.y)) return;
  h.path = [
    [A.x, A.z],
    [B.x, B.z],
  ];
  h.end = 'weg';
  movers.push(h);
}

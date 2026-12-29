// Lokale splitscreen voor 1 t/m 4 spelers op één scherm (toetsenbord + tot 4 controllers).
import * as T from 'three';
import * as S from 'three/tsl';
import { G, ground, clamp, angDiff } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { cars, makeCar, bump } from '../../engine/leven/actors.js';
import { massa, stoot, draai, deuk } from '../../engine/speler/botsen.js';
import { TYPES } from '../../engine/bouw/geo.js';
import { trams } from '../../engine/ov/tram.js';
import { pl, enterCar, raakVast, place } from '../../engine/speler/player.js';
import { nearest, nearSegs, CARS } from '../../engine/wereld/net.js';
import { stroomKlaar } from '../../engine/wereld/world.js';
import { CLS } from '../../engine/kern/core.js';
import { input, readSplitInput } from '../../engine/kern/input.js';
import { vanSpeler } from '../../engine/kern/invoer/pad.js';
import { plekVan } from '../../engine/kern/invoer/padtabel.js';
import { knopbeeld } from '../../engine/kern/invoer/knopbeeld.js';
import { sparks, puff } from '../../engine/effect/fx.js';
import { sfx } from '../../engine/geluid/audio.js';
import { speel } from '../../engine/geluid/klank.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { PLACES } from '../game.js';
import { KMU } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';

const P_META = [
  {
    label: 'P1',
    color: '#ef4444',
    col: [0.82, 0.05, 0.05],
    type: 'mustang',
    get keys() {
      return [
        [tekst('tik.rijden'), 'W A S D'],
        [tekst('tik.driften'), tekst('tik.spatie')],
        [tekst('tik.turbo'), 'F'],
      ];
    },
  },
  {
    label: 'P2',
    color: '#3b82f6',
    col: [0.05, 0.28, 0.88],
    type: 'tt',
    get keys() {
      return [
        [tekst('tik.rijden'), '← ↑ ↓ →'],
        [tekst('tik.driften'), '/'],
        [tekst('tik.turbo'), 'Enter'],
      ];
    },
  },
  {
    label: 'P3',
    color: '#22c55e',
    col: [0.06, 0.68, 0.22],
    type: 'merc',
    get keys() {
      return [
        [tekst('tik.rijden'), 'I J K L'],
        [tekst('tik.driften'), 'N'],
        [tekst('tik.turbo'), 'U'],
      ];
    },
  },
  {
    label: 'P4',
    color: '#eab308',
    col: [0.92, 0.72, 0.04],
    type: 'mini21',
    get keys() {
      return [
        [tekst('tik.rijden'), '8 4 5 6'],
        [tekst('tik.driften'), '0'],
        [tekst('tik.turbo'), '+'],
      ];
    },
  },
];

export const splitState = {
  count: 1,
  players: [],
  cams: [],
  zicht: 0,
  scherpte: 0, // 0 = vanzelf; anders om te meten
};

let scene = null,
  splitBeeld = null;
const maat = new T.Vector2();
let badges = [],
  hemBadge = null;
let hudEl = null,
  vakken = [],
  kaart = null;

function makeBadgeSprite(label, hex) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = hex;
  g.beginPath();
  g.roundRect(14, 10, 132, 60, 26);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.font = '900 40px system-ui, -apple-system, sans-serif';
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 80, 42);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sp = new T.Sprite(mat);
  sp.scale.set(1.5, 0.75, 1);
  sp.renderOrder = 20;
  return sp;
}

function clearExtra() {
  if (zuinigVoor !== null) {
    G.zuinig = zuinigVoor;
    zuinigVoor = null;
  }
  for (const p of splitState.players) {
    if (p.idx > 0 && p.car) cars.del(p.car);
  }
  for (const b of badges) {
    scene?.remove(b);
    b.material?.map?.dispose?.();
    b.material?.dispose?.();
  }
  badges = [];
  hemBadge = null;
  vakken = [];
  kaart = null;
  if (hudEl) hudEl.innerHTML = '';
  splitState.players = [];
}

export function buildSplitScreen(sc) {
  scene = sc;
  hudEl = document.getElementById('split-hud');
  G.splitCount = 1;
  G.splitRender = renderSplit;
}

export function setSplitPlayers(count = 1, opts = {}) {
  const n = clamp(count | 0, 1, 4);
  if (tik.uit) sluitUitslag();
  clearExtra();
  tik.tijd = [];
  tik.uit = null;
  tik.laadt = false;
  splitState.count = n;
  G.splitCount = n;
  document.body.classList.toggle('split', n >= 2);
  if (hudEl) hudEl.hidden = n < 2;
  G.kijkers = null;

  if (n <= 1) {
    splitState.cams = [];
    if (pl.car && opts.ensureP1Car) {
      /* keep */
    }
    return splitState.players;
  }

  // Zorg dat P1 een auto heeft
  const bx = opts.x ?? pl.x,
    bz = opts.z ?? pl.z,
    bh = opts.h ?? pl.h;
  const by = ground(bx, bz, 2.5).h;
  if (pl.mode !== 'car' || !pl.car) {
    const c1 = makeCar({
      type: P_META[0].type,
      col: P_META[0].col,
      x: bx,
      z: bz,
      y: by,
      h: bh,
      state: 'park',
      gestolen: true,
    });
    cars.add(c1);
    enterCar(c1);
    pl.fp = false;
  } else {
    pl.car.x = bx;
    pl.car.z = bz;
    pl.car.y = by;
    pl.car.h = bh;
    pl.x = bx;
    pl.z = bz;
    pl.y = by;
    pl.h = bh;
    pl.v = 0;
    pl.vx = 0;
    pl.vz = 0;
  }
  if (opts.paintP1 !== false) pl.car.col = P_META[0].col;

  const cams = [];
  const players = [];
  const cos = Math.cos(bh),
    sin = -Math.sin(bh);
  const rx = -sin,
    rz = cos;

  for (let i = 0; i < n; i++) {
    const meta = P_META[i];
    const cam = new T.PerspectiveCamera(64, 16 / 9, 0.25, 4200);
    cams.push(cam);

    const side = i % 2 === 0 ? -1.8 : 1.8;
    const back = Math.floor(i / 2) * 5.2;
    const sx = opts.slots?.[i]?.x ?? bx - cos * back + rx * side;
    const sz = opts.slots?.[i]?.z ?? bz - sin * back + rz * side;
    const sh = opts.slots?.[i]?.h ?? bh;
    const sy = ground(sx, sz, 2.5).h;

    let car;
    if (i === 0) {
      car = pl.car;
      car.driven = true;
      car.x = sx;
      car.z = sz;
      car.y = sy;
      car.h = sh;
      pl.x = sx;
      pl.z = sz;
      pl.y = sy;
      pl.h = sh;
      pl.v = 0;
      pl.vx = 0;
      pl.vz = 0;
      cars.move(car);
    } else {
      car = makeCar({ type: meta.type, col: meta.col, x: sx, z: sz, y: sy, h: sh, state: 'park', gestolen: true });
      car.driven = true;
      cars.add(car);
    }

    const badge = makeBadgeSprite(meta.label, meta.color);
    badge.scale.set(1.05, 0.52, 1);
    badge.position.set(sx, sy + 2.95, sz);
    scene?.add(badge);
    badges.push(badge);

    players.push({
      idx: i,
      label: meta.label,
      color: meta.color,
      keys: meta.keys,
      car,
      x: sx,
      y: sy,
      z: sz,
      h: sh,
      vx: 0,
      vz: 0,
      v: 0,
      steer: 0,
      driftT: 0,
      driftDir: 0,
      boostT: 0,
      spinT: 0,
      starT: 0,
      shrinkT: 0,
      cam,
      badge,
      wasItem: false,
      wasDrift: false,
    });
  }

  hemBadge = makeBadgeSprite(tekst('tik.hem'), '#e0a100');
  hemBadge.scale.set(1.3, 0.65, 1);
  hemBadge.visible = false;
  scene?.add(hemBadge);
  badges.push(hemBadge);
  tik.veld = { x: bx, z: bz };
  tekenKaart();
  splitState.players = players;
  splitState.cams = cams;
  G.kijkers = cams.slice(1).map(c => c.position);
  return players;
}

/** alleen de kijkers: n camera's zonder auto's, voor een modus die zelf rijdt */
export function zetKijkers(n) {
  clearExtra();
  splitState.count = n;
  G.splitCount = n;
  document.body.classList.toggle('split', n >= 2);
  if (hudEl) hudEl.hidden = true;
  splitState.cams = n < 2 ? [] : Array.from({ length: n }, () => new T.PerspectiveCamera(64, 16 / 9, 0.25, 4200));
  G.kijkers = n < 2 ? null : splitState.cams.slice(1).map(c => c.position);
}

export function stopSplitScreen() {
  if (G.gameMode === 'split' || pl.nitro === 0) pl.nitro = 1;
  setSplitPlayers(1);
}

export const getSplitPlayers = () => splitState.players;

/** speler 2 tot 4 vooruit: muren, bomen en palen, en net als speler 1 het gewone verkeer en de trams. Geeft de snelheid vooruit terug */
function rij(p, vf, inp, dt) {
  const c = p.car,
    t = TYPES[c.type],
    n = Math.ceil((Math.hypot(p.vx, p.vz) * dt) / 0.5) || 1,
    L = t.L * 0.34;
  let muur = false,
    klap = 0,
    tegen = null;
  p.tol = (p.tol || 0) * Math.exp(-dt * 3);
  p.h += p.tol * dt;
  for (let i = 0; i < n; i++) {
    p.x += (p.vx * dt) / n;
    p.z += (p.vz * dt) / n;
    const tmp = { x: p.x, z: p.z };
    if (raakVast(tmp, 1.25, p.y, 1.6)) muur = true;
    p.x = tmp.x;
    p.z = tmp.z;
    if (stil(p.idx)) continue;
    const co = Math.cos(p.h),
      si = -Math.sin(p.h);
    for (const k of [L, -L, 0]) {
      // de auto's van de spelers zelf (driven) botsen verderop onderling
      cars.near(p.x + co * k, p.z + si * k, 8, o => {
        if (o.driven || o.hide || o.los > G.time || Math.abs(o.y - p.y) > 1.8) return;
        const T_ = TYPES[o.type],
          oc = Math.cos(o.h),
          os = -Math.sin(o.h);
        for (const f of T_.L > 8 ? [-0.44, -0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33, 0.44] : [-0.33, 0, 0.33]) {
          const a = o.x + oc * T_.L * f,
            b = o.z + os * T_.L * f,
            dx = p.x + co * k - a,
            dz = p.z + si * k - b,
            d = Math.hypot(dx, dz);
          if (d >= 1.78 || d <= 0.01) continue;
          if (d < 1.6 || t.big || T_.big) tegen = o;
          const nx = dx / d,
            nz = dz / d;
          p.x += nx * (1.78 - d) * 0.7;
          p.z += nz * (1.78 - d) * 0.7;
          const ai = o.state === 'ai',
            rn = (p.vx - (ai ? oc * o.v : o.vx || 0)) * nx + (p.vz - (ai ? os * o.v : o.vz || 0)) * nz;
          if (rn >= -0.4) continue;
          const j = stoot(c.type, o.type, rn),
            px = a + nx * d * 0.5,
            pz = b + nz * d * 0.5,
            ma = massa(c.type),
            mo = massa(o.type);
          p.vx += (nx * j) / ma;
          p.vz += (nz * j) / ma;
          if (rn < -2) p.tol += draai(c.type, p.x, p.z, px, pz, nx, nz, j) * 0.45;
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
          klap = Math.max(klap, -rn);
        }
      });
      for (const tr of trams)
        for (const m of tr.m) {
          const x = p.x + co * k,
            z = p.z + si * k;
          if (Math.hypot(m.x - x, m.z - z) >= 7 || Math.abs((m.y ?? p.y) - p.y) > 2.5) continue;
          const lx = (x - m.x) * Math.cos(m.h) - (z - m.z) * Math.sin(m.h),
            lz = (x - m.x) * Math.sin(m.h) + (z - m.z) * Math.cos(m.h);
          if (Math.abs(lx) < 3.6 && Math.abs(lz) < 2.2) {
            const d = (2.2 - Math.abs(lz)) * Math.sign(lz || 1);
            p.x += Math.sin(m.h) * d;
            p.z += Math.cos(m.h) * d;
            p.vx = p.vx * 0.6 + Math.sin(m.h) * Math.sign(lz);
            p.vz = p.vz * 0.6 + Math.cos(m.h) * Math.sign(lz);
            klap = Math.max(klap, 5);
          }
        }
    }
  }
  if (muur) {
    p.vx *= 0.62;
    p.vz *= 0.62;
  }
  // klem in een ander voertuig en toch gas: na twee tellen mag je erdoorheen loskomen
  if (tegen && inp.y && Math.abs(vf) < 1.3) {
    if ((p.klem = (p.klem || 0) + dt) > 2) {
      tegen.los = G.time + 5;
      p.klem = 1.7;
    }
  } else p.klem = Math.max(0, (p.klem || 0) - dt);
  if (klap > 1.2 && !(p.klapT > G.time)) {
    p.klapT = G.time + 0.25;
    sfx.hit(clamp(klap / 14, 0.1, 1));
  }
  if (klap > 0.4) vf = p.vx * Math.cos(p.h) - p.vz * Math.sin(p.h); // de stoot telt ook voor de teller
  p.y = ground(p.x, p.z, p.y + 2.5).h;
  return vf;
}

/** vast tegen een gevel of in het water: na een paar tellen sta je weer op de weg */
function redden(p, gas, dt) {
  if (stil(p.idx)) gas = 0;
  const g = ground(p.x, p.z, p.y + 1),
    nat = p.idx > 0 && !g.deck && g.c === CLS.water;
  p.vast = nat || (Math.abs(gas) > 0.3 && Math.abs(p.v) < 1.6) ? (p.vast || 0) + dt : 0;
  // ook wie heen en weer steekt zonder weg te komen (6 s gas binnen 5 m) krijgt hulp
  if (!p.anker || Math.hypot(p.x - p.anker.x, p.z - p.anker.z) > 5) p.anker = { x: p.x, z: p.z, t: 0 };
  else if (Math.abs(gas) > 0.3) p.anker.t += dt;
  if (p.vast < (nat ? 0.5 : 3) && p.anker.t < 6) return;
  p.vast = 0;
  p.anker = null;
  const q = nearest(p.x, p.z, CARS, 200);
  if (!q) return;
  if (G.time - (p.gered ?? -99) < 20) q.h += Math.PI;
  p.gered = G.time; // meteen weer vast: dan met de neus de andere kant op
  const o = p.idx ? p : pl;
  Object.assign(o, { x: q.x, z: q.z, h: q.h, y: ground(q.x, q.z, 1e9).h, v: 0, vx: 0, vz: 0 });
  p.x = q.x;
  p.z = q.z;
  p.h = q.h;
  p.cam.userData.init = false;
  if (nat) sfx.splash?.();
}
export function updateSplitScreen(dt) {
  const n = splitState.count;
  if (n < 2 || tik.laadt) return;

  // Synchroniseer P1 met globale speler pl
  const p0 = splitState.players[0];
  if (p0) {
    if (stil(0)) {
      p0.vast0 ||= { x: pl.x, z: pl.z, h: pl.h };
      Object.assign(pl, p0.vast0, { v: 0, vx: 0, vz: 0 });
      if (pl.car) Object.assign(pl.car, p0.vast0, { v: 0 });
    } else p0.vast0 = null;
    p0.x = pl.x;
    p0.y = pl.y;
    p0.z = pl.z;
    p0.h = pl.h;
    p0.vx = pl.vx;
    p0.vz = pl.vz;
    p0.v = pl.v;
    p0.steer = pl.steer;
    p0.car = pl.car;
    redden(p0, input.y, dt);
    if (p0.badge) p0.badge.position.set(p0.x, p0.y + 2.55, p0.z);
    updateFollowCam(p0, p0.cam, dt);
  }

  if (G.gameMode === 'split') {
    pl.nitro = 0;
    /* de gewone nitro had alleen speler 1: hier krijgt iedereen dezelfde turbo */ for (const p of splitState.players)
      turbo(p, dt);
  }

  // Update extra lokale spelers P2..P4 met arcade rijfysica + drift mini-turbo
  for (let i = 1; i < n; i++) {
    const p = splitState.players[i];
    if (!p) continue;
    const inp = readSplitInput(i);
    if (stil(i)) {
      inp.x = inp.y = 0;
      inp.drift = false;
      p.vx = p.vz = 0;
      p.boostT = p.driftT = 0;
      p.wasDrift = false;
    }
    redden(p, inp.y, dt);
    if (p.spinT > 0) p.spinT = Math.max(0, p.spinT - dt);
    if (p.boostT > 0) p.boostT = Math.max(0, p.boostT - dt);
    if (p.starT > 0) p.starT = Math.max(0, p.starT - dt);
    if (p.shrinkT > 0) p.shrinkT = Math.max(0, p.shrinkT - dt);

    const co = Math.cos(p.h),
      si = -Math.sin(p.h);
    let vf = p.vx * co + p.vz * si;
    let vs = -p.vx * si + p.vz * co;

    const topMul =
      (p.boostT > 0 ? 1.48 : 1.0) *
      (p.starT > 0 ? 1.32 : 1.0) *
      (p.shrinkT > 0 ? 0.62 : 1.0) *
      (p.spinT > 0 ? 0.35 : 1.0);
    const maxV = 42 * topMul;
    // optrekken als de auto van speler 1 (zo'n 100 km/u in 3,5 tel), anders is tikken niet eerlijk
    const acc =
      (p.boostT > 0 ? 22 : 10 * (1 - Math.min(0.6, Math.abs(vf) / 70))) *
      (p.starT > 0 ? 1.25 : 1.0) *
      (p.shrinkT > 0 ? 0.68 : 1.0);

    if (inp.y > 0.05) vf += acc * inp.y * dt;
    else if (inp.y < -0.05) vf += (vf > 1 ? 30 : 14) * inp.y * dt;
    else vf *= Math.exp(-1.9 * dt);

    if (p.boostT > 0 && vf < maxV * 0.85) vf = Math.min(maxV, vf + 26 * dt);
    vf = clamp(vf, -14, maxV);

    // Drift mini-turbo
    const drifting = inp.drift && Math.abs(vf) > 8 && Math.abs(inp.x) > 0.1 && p.spinT <= 0;
    if (drifting) {
      if (!p.driftDir) p.driftDir = Math.sign(inp.x);
      p.driftT += dt;
      vs *= Math.exp(-2.1 * dt);
      const spCol = p.driftT > 2.0 ? [0.75, 0.25, 1.0] : p.driftT > 1.2 ? [1.0, 0.45, 0.08] : [0.25, 0.72, 1.0];
      if (Math.random() < 0.55) {
        puff(1, p.x - co * 1.6, p.y + 0.22, p.z - si * 1.6, -co * 2, 0.8, -si * 2, 0.32, 0.26, spCol, 0.85);
      }
    } else {
      if (p.wasDrift && p.driftT > 0.55) {
        const dur = p.driftT > 2.0 ? 1.55 : p.driftT > 1.2 ? 1.05 : 0.65;
        p.boostT = Math.max(p.boostT, dur);
        sparks(p.x - co * 1.6, p.y + 0.35, p.z - si * 1.6, 10);
      }
      p.driftT = 0;
      p.driftDir = 0;
      vs *= Math.exp(-7.5 * dt);
    }
    p.wasDrift = drifting;

    const turnRate = (drifting ? 2.55 : 2.15) * clamp(Math.abs(vf) / 10, 0.25, 1.0) * (vf >= 0 ? 1 : -1);
    p.steer = -inp.x * 0.42;
    if (p.spinT > 0) p.h += dt * 7.2;
    else p.h -= inp.x * turnRate * dt;

    const nco = Math.cos(p.h),
      nsi = -Math.sin(p.h);
    p.vx = nco * vf - nsi * vs;
    p.vz = nsi * vf + nco * vs;

    vf = rij(p, vf, inp, dt);
    p.v = vf;

    if (p.car) {
      p.car.x = p.x;
      p.car.y = p.y;
      p.car.z = p.z;
      p.car.h = p.h;
      p.car.steer = p.steer;
      p.car.v = p.v;
      p.car.dist = (p.car.dist || 0) + Math.abs(p.v) * dt;
      p.car.brake = inp.y < -0.1 && vf > 2;
      cars.move(p.car);
    }
    if (p.badge) p.badge.position.set(p.x, p.y + 2.55, p.z);
    updateFollowCam(p, p.cam, dt);
  }

  // Kart-tegen-kart botsing
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = splitState.players[i],
        b = splitState.players[j];
      const dx = b.x - a.x,
        dz = b.z - a.z,
        d = Math.hypot(dx, dz);
      if (d > 0.01 && d < 2.65) {
        const push = (2.65 - d) * 0.5,
          nx = dx / d,
          nz = dz / d;
        if (i === 0) {
          pl.x -= nx * push;
          pl.z -= nz * push;
          pl.vx -= nx * 3;
          pl.vz -= nz * 3;
        } else {
          a.x -= nx * push;
          a.z -= nz * push;
          a.vx -= nx * 3;
          a.vz -= nz * 3;
        }
        b.x += nx * push;
        b.z += nz * push;
        b.vx += nx * 3;
        b.vz += nz * 3;
      }
    }
  }

  if (G.gameMode === 'split') tikStap(dt);
}

// ---- turbo: voor iedereen even, met de voorwerptoets. Wie 'm is, heeft hem eerder weer
const TURBO_WACHT = 7,
  TURBO_DUUR = 1.3;
function turbo(p, dt) {
  if (tik.tijd.length !== splitState.count || tik.t < 0 || tik.uit) {
    p.wacht = p.turbo = 0;
    return;
  }
  p.wacht = Math.max(0, (p.wacht || 0) - dt * (tik.hem === p.idx ? 1.5 : 1));
  const r = readSplitInput(p.idx);
  if ((r.item || r.boost) && !p.wacht && !stil(p.idx)) {
    p.wacht = TURBO_WACHT;
    p.turbo = TURBO_DUUR;
    speel('turbo', 0.6, { wis: 0 });
  }
  if (!(p.turbo > 0)) return;
  p.turbo -= dt;
  const o = p.idx ? p : pl,
    co = Math.cos(o.h),
    si = -Math.sin(o.h);
  if (p.idx) p.boostT = Math.max(p.boostT, 0.05);
  else if (pl.v < 56) {
    pl.vx += co * 15 * dt;
    pl.vz += si * 15 * dt;
  }
  puff(2, o.x - co * 2.2, o.y + 0.45, o.z - si * 2.2, -co * 3, 0.4, -si * 3, 0.1, 0.25, [6, 2.4, 0.5], 1);
}

// ---- tikkertje: wie 'm is tikt een ander door ertegenaan te rijden. Wie aan het eind het kortst hem was, wint
export const tik = {
  t: 0,
  hem: 0,
  vrij: 0,
  tijd: [],
  uit: null,
  duur: 120,
  veld: { x: 0, z: 0 },
  laadt: false,
  meld: -9,
};
/** straal van het speelveld: verder weg is de stad niet voor iedereen geladen en raak je elkaar kwijt */ const VELD = 170,
  WACHT = 3,
  TIK = 3.4;
/** stilstaan: tijdens het aftellen en na afloop iedereen, en wie net getikt is telt even mee */
const stil = i =>
  G.gameMode === 'split' &&
  tik.tijd.length > 0 &&
  (tik.t < 0 || !!tik.uit || tik.laadt || (tik.vrij > 0 && i === tik.hem));
const klok = t => `${(t / 60) | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function tikStap(dt) {
  const L = splitState.players,
    n = L.length;
  if (n < 2) return;
  if (tik.tijd.length !== n)
    Object.assign(tik, {
      t: -3,
      hem: (Math.random() * n) | 0,
      vrij: 0,
      tijd: Array(n).fill(0),
      uit: null,
      meld: -9,
      getikt: false,
    });
  if (tik.uit) {
    hemBadge.visible = false;
    return;
  }
  const was = tik.t;
  tik.t += dt;
  if (tik.t < 0) {
    if (Math.ceil(-tik.t) !== Math.ceil(-was)) speel('tel', 0.8);
  } else {
    if (was < 0) {
      speel('start');
      tik.vrij = WACHT;
    }
    tik.vrij = Math.max(0, tik.vrij - dt);
    if (!tik.vrij) tik.tijd[tik.hem] += dt;
    const h = L[tik.hem];
    if (!tik.vrij)
      for (const p of L)
        if (p !== h && Math.hypot(p.x - h.x, p.z - h.z) < TIK) {
          tik.hem = p.idx;
          tik.vrij = WACHT;
          tik.meld = tik.t;
          tik.getikt = true;
          p.boostT = 0;
          sparks((p.x + h.x) / 2, p.y + 1, (p.z + h.z) / 2, 40);
          speel('botshard', 0.7);
          speel('ronde', 0.9);
          if (!p.idx || !h.idx) G.shake?.(0.5);
          break;
        }
    const rest = tik.duur - tik.t;
    if (rest < 10 && rest > 0 && Math.ceil(rest) !== Math.ceil(tik.duur - was)) speel('tel', 0.6);
    binnenVeld();
    if (tik.t >= tik.duur) einde();
  }
  const h = L[tik.hem];
  hemBadge.visible = !tik.uit;
  hemBadge.position.set(h.x, h.y + 2.9, h.z);
  for (const p of L) p.badge.visible = p !== h || !!tik.uit;
}
/** wie het speelveld uit rijdt, staat weer op de weg aan de rand, met de neus naar binnen */
function binnenVeld() {
  for (const p of splitState.players) {
    const dx = p.x - tik.veld.x,
      dz = p.z - tik.veld.z,
      d = Math.hypot(dx, dz);
    if (d < VELD) continue;
    const q = nearest(tik.veld.x + (dx / d) * VELD * 0.8, tik.veld.z + (dz / d) * VELD * 0.8, CARS, 120);
    if (!q || Math.hypot(q.x - tik.veld.x, q.z - tik.veld.z) >= VELD - 5) continue;
    const h = Math.cos(q.h) * -dx - Math.sin(q.h) * -dz < 0 ? q.h + Math.PI : q.h;
    zet(p, q.x, q.z, h);
    p.terug = tik.t;
    speel('fout', 0.6);
  }
}
function zet(p, x, z, h) {
  const y = ground(x, z, 1e9).h;
  Object.assign(p.idx ? p : pl, { x, z, h, y, v: 0, vx: 0, vz: 0 });
  Object.assign(p, { x, z, h, y, anker: null });
  if (!p.idx) pl.yaw = h - Math.PI / 2;
  p.cam.userData.init = false;
}
function einde() {
  const orde = tik.tijd.map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]);
  tik.uit = orde.map(q => q[1]);
  speel('gewonnen');
  const gelijk = orde.length > 1 && orde[1][0] - orde[0][0] < 1,
    n = splitState.count;
  toonUitslag({
    kop: gelijk ? tekst('tik.gelijkspel') : tekst('tik.wint', { wie: P_META[orde[0][1]].label }),
    baan: tekst('tik.minuten', { n: tik.duur / 60 }),
    tekst: tekst('tik.wieHetKortst'),
    rijen: orde.map(([t, i], k) => ({
      naam: tekst('tik.speler', { nr: i + 1 }),
      kleur: P_META[i].col,
      tijd: tekst('tik.hem2', { tijd: klok(t) }),
      ik: !k,
    })),
    knoppen: [
      [tekst('tik.nogEenRonde'), () => setSplitPlayers(n, { ...tik.veld, h: pl.h })],
      [tekst('spel.ergensAnders'), ergensAnders],
      [tekst('spel.naarDeKartbaan'), () => G.naarSpel('kart', { spelers: n })],
      [tekst('tik.rondlopen'), () => G.switchMode('vrij')],
    ],
  });
}
/** een nieuw speelveld rond een bekende plek van de stad, niet vlak bij het vorige */
export function ergensAnders() {
  const L = PLACES.map(p => nearest(p[2], p[3], CARS, 80)).filter(
    q => q && Math.hypot(q.x - tik.veld.x, q.z - tik.veld.z) > 300
  );
  const q = L[(Math.random() * L.length) | 0];
  const n = splitState.count;
  sluitUitslag();
  if (!q) return setSplitPlayers(n, { ...tik.veld, h: pl.h });
  const oud = pl.car;
  tik.laadt = true;
  place(q.x, q.z, q.h);
  if (oud) cars.del(oud);
  stroomKlaar(q.x, q.z).then(() => {
    if (tik.laadt && G.gameMode === 'split' && splitState.count === n) setSplitPlayers(n, { x: q.x, z: q.z, h: q.h });
  });
}

// ---- wat er in de vakken staat: wie je bent, hoe lang je hem al was, een pijl en de klok
const zetTekst = (v, naam, html) => {
  if (v[naam + 'T'] !== html) {
    v[naam + 'T'] = html;
    v[naam].innerHTML = html;
  }
};
/** pijl en tekst bovenin, met een grote melding bij aftellen en bij een tik */
function tikHud(p) {
  const L = splitState.players,
    ik = tik.hem === p.idx,
    hem = `P${tik.hem + 1}`;
  if (tik.tijd.length !== L.length || tik.uit) return '';
  if (tik.t < 0)
    return `<div class="sp-meld${ik ? ' hem' : ''}"><b>${Math.ceil(-tik.t)}</b><span>${ik ? tekst('tik.jijBentHem') : tekst('tik.isHemRijd', { wie: hem })}</span></div>`;
  let o = L[tik.hem];
  if (ik) {
    let bd = 1e9;
    for (const q of L) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (q !== p && d < bd) {
        bd = d;
        o = q;
      }
    }
  }
  const a = Math.atan2(-(o.z - p.z), o.x - p.x) - p.h,
    rest = tik.duur - tik.t;
  const meld =
    tik.t - tik.meld < 2.2 && tik.getikt
      ? `<div class="sp-meld${ik ? ' hem' : ''}"><b>${ik ? tekst('tik.getikt') : tekst('tik.isHem', { wie: hem })}</b><span>${ik ? tekst('tik.jijBentHem') : tekst('tik.rijdWeg')}</span></div>`
      : '';
  const rand = Math.hypot(p.x - tik.veld.x, p.z - tik.veld.z) > VELD - 30,
    let_ = tik.t - (p.terug ?? -9) < 2.5 ? tekst('tik.terugInHet') : rand ? tekst('tik.randVanHet') : '';
  return `<div class="sp-tik${ik ? ' hem' : ''}"><i style="transform:rotate(${(-a * 57.3).toFixed(0)}deg)"></i><b>${ik ? (tik.vrij ? tekst('tik.wacht', { s: Math.ceil(tik.vrij) }) : tekst('tik.tikWie', { wie: `P${o.idx + 1}` })) : tekst('tik.rijdWeg')}</b><span style="color:${o.color}">P${o.idx + 1}</span><span>${Math.round(Math.hypot(o.x - p.x, o.z - p.z))} m</span></div><div class="sp-tijd${rest < 10 ? ' laat' : ''}">${klok(Math.ceil(rest))}</div>${meld}${let_ ? `<div class="sp-let">${let_}</div>` : ''}`;
}

function updateFollowCam(p, cam, dt) {
  const dist = 7.4 + clamp(Math.abs(p.v) * 0.08, 0, 2.8);
  const co = Math.cos(p.h),
    si = -Math.sin(p.h);
  const tx = p.x - co * dist,
    tz = p.z - si * dist,
    ty = p.y + 3.45;
  const k = 1 - Math.exp(-dt * 9);
  if (!cam.userData.init) {
    cam.position.set(tx, ty, tz);
    cam.userData.init = true;
  } else {
    cam.position.x += (tx - cam.position.x) * k;
    cam.position.y += (ty - cam.position.y) * k;
    cam.position.z += (tz - cam.position.z) * k;
  }
  cam.lookAt(p.x + co * 6, p.y + 1.15, p.z + si * 6);
}

/** per aantal spelers: kijkafstand, tot hoe ver kleine dingen getekend worden (m), scherpte van het beeld, zuinigheid (minder bomen, struiken en schaduwverversing) en of het gras mee mag */
export const STAND = {
  2: { zicht: 650, klein: 260, scherpte: 1, zuinig: 2, gras: true },
  3: { zicht: 450, klein: 170, scherpte: 0.9, zuinig: 3, gras: false },
  4: { zicht: 420, klein: 140, scherpte: 0.85, zuinig: 3, gras: false },
};
let zuinigVoor = null;
/** losse dingen van een paar meter tot zo'n vijftig meter: in een klein vak zie je die van ver toch niet. Het gras staat alleen rond speler 1 */
const lijst = [],
  bol = new T.Vector3();
function kleineDingen(scene, gras) {
  lijst.length = 0;
  scene.traverseVisible(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const g = o.geometry;
    if (g.attributes.aG) {
      if (!gras) lijst.push({ o, x: 1e9, z: 0, r: 0 });
      return;
    }
    if (!o.frustumCulled || g.isInstancedBufferGeometry) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const b = g.boundingSphere;
    if (!b || !(b.radius < 60)) return;
    bol.copy(b.center).applyMatrix4(o.matrixWorld);
    lijst.push({ o, x: bol.x, z: bol.z, r: b.radius });
  });
  return lijst;
}
/** Multi-viewport WebGPU/WebGL renderfunctie aangeroepen vanuit render.js teken(R). */
function renderSplit(R) {
  const n = splitState.count;
  if (n < 2 || (tik.uit && G.gameMode === 'split')) return false; // bij de uitslag één gewoon beeld achter de lijst
  const r = R.r,
    W = innerWidth,
    H = innerHeight;
  const prevTM = r.toneMapping,
    prevExp = r.toneMappingExposure,
    prevAC = r.autoClear;

  const topY = 0,
    botY = Math.floor(H / 2); // in een tekendoel ligt y = 0 boven
  // Bereken viewports afgestemd op WebGPU (y=0 boven) vs WebGL (y=0 onder) zodat P1 altijd linksboven/boven staat
  const rects =
    n === 2
      ? [
          [0, topY, W, Math.ceil(H / 2), splitState.cams[0]], // boven = P1
          [0, botY, W, Math.floor(H / 2), splitState.cams[1]], // onder = P2
        ]
      : [
          [0, topY, Math.floor(W / 2), Math.ceil(H / 2), splitState.cams[0]], // linksboven = P1
          [Math.floor(W / 2), topY, Math.ceil(W / 2), Math.ceil(H / 2), splitState.cams[1]], // rechtsboven = P2
          [0, botY, Math.floor(W / 2), Math.floor(H / 2), splitState.cams[2]], // linksonder = P3
          [Math.floor(W / 2), botY, Math.ceil(W / 2), Math.floor(H / 2), n === 4 ? splitState.cams[3] : null], // rechtsonder = P4; met drie spelers staat daar de kaart, die kost niets
        ];

  // Teken in hetzelfde doel als het gewone beeld: dan zijn alle materialen al klaar en begint gedeeld scherm zonder stilstand
  const ps = R.pass,
    rt = ps.renderTarget,
    mrt = ps.getMRT(),
    rt0 = r.getRenderTarget(),
    m0 = r.getMRT();
  // meer vakken, kleiner beeld per vak: dan minder ver kijken, kleine dingen eerder weglaten en iets lagere scherpte
  zuinigVoor ??= G.zuinig | 0;
  G.zuinig = Math.max(zuinigVoor, STAND[n].zuinig);
  const stand = STAND[n],
    s = splitState.scherpte || stand.scherpte,
    zicht = splitState.zicht || stand.zicht,
    klein = stand.klein;
  r.getDrawingBufferSize(maat);
  ps.setSize(Math.round(maat.x * s), Math.round(maat.y * s)); // het gewone beeld zet dit zelf weer terug
  splitBeeld ||= Object.assign(
    new T.RenderPipeline(
      r,
      S.Fn(() => {
        // zelfde kleur en contrast als het gewone beeld
        const c = S.renderOutput(S.texture(ps.getTexture('output')), T.AgXToneMapping, T.SRGBColorSpace).rgb.toVar(),
          l = S.luminance(c),
          g = S.max(S.vec3(0), S.mix(S.vec3(l), c, S.smoothstep(0.05, 0.45, l).mul(0.22).add(1.12))).toVar();
        return S.vec4(S.mix(g, g.mul(g).mul(S.vec3(3).sub(g.mul(2))), 0.62).mul(S.vec3(1.02, 1, 0.975)), 1);
      })()
    ),
    { outputColorTransform: false }
  );
  const kx = rt.width / W,
    ky = rt.height / H; // naar de echte maat van het doel: die volgt het scherm niet altijd (lagere scherpte op een trage tablet), en dan vielen de vakken deels zwart
  r.setRenderTarget(rt);
  r.setMRT(mrt);
  r.autoClear = false;
  rt.scissorTest = false;
  rt.viewport.set(0, 0, rt.width, rt.height);
  r.clear();
  rt.scissorTest = true; // de vakken overlappen niet: één keer wissen is genoeg

  const bij = kleineDingen(R.scene, stand.gras),
    weg = [],
    wm = R.scene.matrixWorldAutoUpdate;
  // Hide own badge while rendering own viewport so it never blocks camera
  for (const [vx, vy, vw, vh, cam] of rects) {
    if (!cam || vw <= 0 || vh <= 0) continue;
    const owner = splitState.players.find(p => p.cam === cam);
    const zag = owner?.badge?.visible;
    if (zag) owner.badge.visible = false;
    if (hemBadge && G.gameMode === 'split') hemBadge.visible = cam.position.distanceTo(hemBadge.position) > 10; // vlak voor de lens zit het bordje in de weg
    cam.aspect = vw / vh;
    cam.far = zicht;
    cam.updateProjectionMatrix();
    rt.viewport.set(Math.round(vx * kx), Math.round(vy * ky), Math.round(vw * kx), Math.round(vh * ky));
    rt.scissor.copy(rt.viewport);
    for (const q of bij)
      if (Math.hypot(q.x - cam.position.x, q.z - cam.position.z) - q.r > klein) {
        q.o.visible = false;
        weg.push(q.o);
      }
    r.render(R.scene, cam);
    R.scene.matrixWorldAutoUpdate = false; // de stand van alles is na het eerste vak bekend
    for (const o of weg) o.visible = true;
    weg.length = 0;
    if (zag) owner.badge.visible = true;
  }
  R.scene.matrixWorldAutoUpdate = wm;

  rt.scissorTest = false;
  rt.viewport.set(0, 0, rt.width, rt.height);
  rt.scissor.copy(rt.viewport);
  r.setMRT(m0);
  r.setRenderTarget(rt0);
  r.autoClear = prevAC;
  r.toneMappingExposure = 0.88;
  splitBeeld.render();
  r.toneMapping = prevTM;
  r.toneMappingExposure = prevExp;
  return true;
}

export function splitHudUpdate() {
  if (!hudEl) hudEl = document.getElementById('split-hud');
  if (!hudEl) return;
  const n = splitState.count;
  if (n < 2 || tik.uit) {
    hudEl.hidden = true;
    return;
  }
  hudEl.hidden = false;
  if (!vakken.length) bouwHud(n);
  const geenInvoer = i => document.body.classList.contains('touch') && !vanSpeler(i);
  for (const v of vakken) {
    const p = splitState.players[v.i];
    if (!p) continue;
    v.el.classList.toggle('hem', tik.tijd.length === n && tik.hem === p.idx);
    zetTekst(
      v,
      'mij',
      tik.tijd.length === n
        ? tekst('tik.hem2', { tijd: klok(tik.tijd[p.idx]) }) +
            (tik.t >= 0 && !p.wacht ? `<em>${tekst('tik.turboKlaar')}</em>` : '')
        : ''
    );
    zetTekst(v, 'mid', tikHud(p));
    zetTekst(v, 'vaart', `${Math.round(Math.abs(p.v || 0) * 3.6)}`);
    zetTekst(
      v,
      'toets',
      p.idx && geenInvoer(p.idx)
        ? tekst('tik.sluitEenController')
        : vanSpeler(p.idx)
          ? padUitleg(vanSpeler(p.idx))
          : p.keys
              .map(
                ([t, k]) =>
                  `${t} ${k
                    .split(' ')
                    .map(x => `<kbd data-vast>${x}</kbd>`)
                    .join('')}`
              )
              .join(' ')
    );
  }
  if (kaart) stipKaart();
}
/** de knoppen van de controller van deze speler */
const padUitleg = p =>
  [
    [tekst('tik.gas'), 'ja'],
    [tekst('tik.driften'), 'R'],
    [tekst('tik.turbo'), 'L'],
  ]
    .map(([t, q]) => {
      const k = knopbeeld(plekVan(q, p.soort), p);
      k.dataset.vast = '';
      return `${t} ${k.outerHTML}`;
    })
    .join(' ');
function bouwHud(n) {
  hudEl.className = n === 2 ? 'split-2' : 'split-4';
  hudEl.innerHTML =
    splitState.players
      .map(
        p =>
          `<div class="sp-pane"><div class="sp-top"><span class="sp-badge" style="background:${p.color}">${p.label}</span><span class="sp-mij"></span></div><div></div><div class="sp-bot"><span class="sp-keys"></span><div class="sp-spd"><b></b><small>${KMU()}</small></div></div></div>`
      )
      .join('') + (n === 3 ? '<div class="sp-pane sp-kaart"><canvas></canvas></div>' : '');
  vakken = splitState.players.map((p, i) => {
    const el = hudEl.children[i];
    return {
      i,
      el,
      mij: el.querySelector('.sp-mij'),
      mid: el.children[1],
      vaart: el.querySelector('.sp-spd b'),
      toets: el.querySelector('.sp-keys'),
    };
  });
  kaart = n === 3 ? { c: hudEl.querySelector('canvas'), weg: null } : null;
  tekenKaart();
}
/** met drie spelers: in het vierde vak een kaart van het speelveld; de wegen tekenen we één keer */
const KAART = 600;
function tekenKaart() {
  if (!kaart) return;
  const c = document.createElement('canvas');
  c.width = c.height = KAART;
  const g = c.getContext('2d'),
    k = KAART / 2 / (VELD + 12),
    v = tik.veld;
  g.translate(KAART / 2, KAART / 2);
  g.scale(k, k);
  g.translate(-v.x, -v.z);
  g.lineCap = 'round';
  g.strokeStyle = '#8d99a3';
  g.lineWidth = 7;
  g.beginPath();
  nearSegs(v.x, v.z, VELD + 60, (e, i) => {
    if (!CARS(e.k, e)) return;
    g.moveTo(e.p[i][0], e.p[i][2]);
    g.lineTo(e.p[i + 1][0], e.p[i + 1][2]);
  });
  g.stroke();
  g.strokeStyle = '#fff';
  g.lineWidth = 2.5;
  g.setLineDash([9, 7]);
  g.beginPath();
  g.arc(v.x, v.z, VELD, 0, 7);
  g.stroke();
  kaart.weg = c;
  kaart.c.width = kaart.c.height = KAART;
}
function stipKaart() {
  if (!kaart.weg) return;
  const g = kaart.c.getContext('2d'),
    k = KAART / 2 / (VELD + 12),
    v = tik.veld;
  g.clearRect(0, 0, KAART, KAART);
  g.drawImage(kaart.weg, 0, 0);
  for (const p of splitState.players) {
    const x = KAART / 2 + (p.x - v.x) * k,
      y = KAART / 2 + (p.z - v.z) * k,
      hem = tik.hem === p.idx;
    g.save();
    g.translate(x, y);
    if (hem) {
      g.strokeStyle = '#ffd21f';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(0, 0, 25, 0, 7);
      g.stroke();
    }
    g.rotate(-p.h);
    g.fillStyle = p.color;
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(19, 0);
    g.lineTo(-12, -13);
    g.lineTo(-12, 13);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }
}
G.splitVaart = i => Math.abs((i ? splitState.players[i]?.v : pl.v) || 0);
/** iemand met een controller stapt in: dezelfde plek, een speler erbij */
haak('spelerErbij', n => {
  if (G.gameMode === 'split') setSplitPlayers(n, { x: pl.x, z: pl.z, h: pl.h });
});

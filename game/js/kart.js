// Nieuwegein Kart GP (Mario Kart stijl): 5 circuits, ?-itemblokken, 7 power-ups, boostpads, munten & 3-traps drift-turbo voor 1–4 spelers.
import * as T from 'three';
import { G, ground, clamp, angDiff } from './core.js';
import { cars, makeCar } from './actors.js';
import { navigate, nearest, CARS } from './net.js';
import { pl, enterCar } from './player.js';
import { splitState, setSplitPlayers, updateSplitScreen, splitHudUpdate } from './splitscreen.js';
import { readSplitInput } from './input.js';
import { triggerExplosion } from './combat.js';
import { setWeather, setSeason } from './sky.js';
import { zetLive } from './live.js';
import { addMoney } from './game.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';
import { puff, sparks } from './fx.js';

export const KART_TRACKS = [
  {
    id: 'cityplaza', naam: 'Cityplaza GP', laps: 2, hour: 13.5, wx: 'helder', sz: 'zomer',
    wp: [[-38, -174], [90, 20], [180, 100], [20, 280], [-320, 180], [-390, -140], [-38, -174]],
  },
  {
    id: 'vreeswijk', naam: 'Vreeswijk Sluis Cup', laps: 2, hour: 17.8, wx: 'helder', sz: 'zomer',
    wp: [[60, 120], [100, 620], [240, 1200], [460, 1800], [640, 2120], [380, 2060], [140, 1480], [60, 120]],
  },
  {
    id: 'oudegein', naam: 'Park Oudegein Rally', laps: 2, hour: 14.5, wx: 'wolken', sz: 'lente',
    wp: [[120, 880], [260, 1340], [-120, 1520], [-420, 1260], [-380, 840], [120, 880]],
  },
  {
    id: 'galecop', naam: 'Galecop Neon Circuit', laps: 2, hour: 23.25, wx: 'helder', sz: 'zomer',
    wp: [[-540, -1480], [-420, -1960], [-200, -2520], [240, -2420], [120, -1720], [-540, -1480]],
  },
  {
    id: 'lekdijk', naam: 'Lekdijk Rainbow Run', laps: 2, hour: 19.4, wx: 'helder', sz: 'herfst',
    wp: [[480, 120], [920, -60], [1360, -320], [1680, -180], [1480, 420], [960, 560], [480, 120]],
  },
];

export const KART_ITEMS = {
  paddo: { id: 'paddo', icon: '🍄', naam: 'Turbo-Paddo' },
  banaan: { id: 'banaan', icon: '🍌', naam: 'Banaan' },
  groen: { id: 'groen', icon: '🐢', naam: 'Groen Schild' },
  rood: { id: 'rood', icon: '🔴', naam: 'Rood Schild' },
  ster: { id: 'ster', icon: '⭐', naam: 'Superster' },
  bliksem: { id: 'bliksem', icon: '⚡', naam: 'Bliksem' },
  bom: { id: 'bom', icon: '💣', naam: 'Bob-omb' },
};
const ITEM_KEYS = Object.keys(KART_ITEMS);

export const kartState = {
  active: false,
  trackId: 'cityplaza',
  trackName: 'Cityplaza GP',
  countdown: 0,
  elapsed: 0,
  finished: false,
  laps: 2,
  racers: [],
  itemBoxesCount: 0,
  padsCount: 0,
  coinsCount: 0,
  podium: [],
};

let scene = null, trackGrp = null, itemTex = null, p1Car = null;
let pts = [], cumLen = [], totalLen = 1;
let itemBoxes = [], boostPads = [], coins = [], hazards = [], projectiles = [], arches = [];
let starLight = null;
let p0DriftT = 0, p0WasDrift = false, p0WasItem = false, p0BoostT = 0, p0SpinT = 0, p0StarT = 0, p0ShrinkT = 0;

function makeQuestionTex() {
  if (itemTex) return itemTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 256, 256);
  gr.addColorStop(0, '#ff4fd8'); gr.addColorStop(0.35, '#ffd400'); gr.addColorStop(0.7, '#22e3ff'); gr.addColorStop(1, '#7c3aed');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 18; g.strokeRect(12, 12, 232, 232);
  g.font = '900 176px system-ui, Arial, sans-serif';
  g.fillStyle = '#0b1424'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('?', 134, 140);
  g.fillStyle = '#ffffff'; g.fillText('?', 128, 134);
  itemTex = new T.CanvasTexture(c);
  itemTex.colorSpace = T.SRGBColorSpace;
  return itemTex;
}

export function buildKart(sc) {
  scene = sc;
  trackGrp = new T.Group();
  trackGrp.visible = false;
  scene.add(trackGrp);
  starLight = new T.PointLight(0xffe044, 0, 22, 1.4);
  scene.add(starLight);
}

function clearTrackObjects() {
  while (trackGrp.children.length) trackGrp.remove(trackGrp.children[0]);
  itemBoxes = []; boostPads = []; coins = []; arches = [];
  for (const h of hazards) scene.remove(h.mesh);
  hazards = [];
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles = [];
}

function clearAiRacers() {
  for (const r of kartState.racers) {
    if (r.isAi && r.car) cars.del(r.car);
  }
  kartState.racers = [];
}

function buildRoutePoints(def) {
  const out = [];
  for (let i = 0; i < def.wp.length - 1; i++) {
    const seg = navigate(def.wp[i][0], def.wp[i][1], def.wp[i + 1][0], def.wp[i + 1][1], CARS);
    if (seg && seg.length > 1) {
      for (const q of seg) {
        const prev = out[out.length - 1];
        if (!prev || Math.hypot(q[0] - prev[0], q[1] - prev[1]) > 3) out.push([q[0], q[1]]);
      }
    } else {
      const a = def.wp[i], b = def.wp[i + 1];
      for (let k = 0; k < 20; k++) {
        const f = k / 20;
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
    }
  }
  if (out.length < 12) return def.wp.slice();
  return out;
}

function buildTrackProps(def) {
  clearTrackObjects();
  pts = buildRoutePoints(def);
  cumLen = [0];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cumLen.push(acc);
  }
  totalLen = Math.max(200, acc);

  const boxGeo = new T.BoxGeometry(1.45, 1.45, 1.45);
  const boxMat = new T.MeshStandardMaterial({ map: makeQuestionTex(), emissive: 0x222233, emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.25 });
  const padGeo = new T.PlaneGeometry(3.4, 6.2).rotateX(-Math.PI / 2);
  const padMat = new T.MeshBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.85, side: T.DoubleSide });
  const padStripeMat = new T.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.9, side: T.DoubleSide });
  const coinGeo = new T.CylinderGeometry(0.45, 0.45, 0.14, 14).rotateX(Math.PI / 2);
  const coinMat = new T.MeshStandardMaterial({ color: 0xffcc11, emissive: 0xff8800, emissiveIntensity: 0.55, metalness: 0.85, roughness: 0.18 });
  const pylonGeo = new T.CylinderGeometry(0.32, 0.42, 8.2, 8);
  const archBarGeo = new T.BoxGeometry(0.45, 0.85, 13.5);
  const startMat = new T.MeshBasicMaterial({ color: 0xffffff });
  const gateMat = new T.MeshBasicMaterial({ color: 0xf59e0b });

  // Start/Finish boog (breder zodat splitscreen-camera's er vrij doorheen kijken)
  const p0 = pts[0], p1 = pts[1] || pts[0];
  const h0 = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]);
  const y0 = ground(p0[0], p0[1], 2.5).h;
  const startArch = new T.Group();
  for (const s of [-8.8, 8.8]) {
    const py = new T.Mesh(pylonGeo, new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 }));
    py.position.set(0, 4.1, s); startArch.add(py);
  }
  const bar = new T.Mesh(new T.BoxGeometry(0.45, 0.85, 18.2), startMat);
  bar.position.set(0, 8.0, 0); startArch.add(bar);
  // Geblokte startstreep
  const strip = new T.Mesh(new T.PlaneGeometry(11.5, 2.2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55 }));
  strip.position.y = 0.14; startArch.add(strip);
  startArch.position.set(p0[0] + Math.cos(h0) * 14, y0, p0[1] - Math.sin(h0) * 14);
  startArch.rotation.y = h0;
  trackGrp.add(startArch);
  arches.push(startArch);

  // Tussenpoorten, Turbo Boost Pads, ? Item-rijen, en Gouden Munten
  const nBoxes = 5;
  for (let r = 1; r <= nBoxes; r++) {
    const idx = Math.floor((r / (nBoxes + 1)) * (pts.length - 1));
    const q = pts[idx], qn = pts[Math.min(pts.length - 1, idx + 1)];
    const h = Math.atan2(-(qn[1] - q[1]), qn[0] - q[0]);
    const y = ground(q[0], q[1], 2.5).h;
    const rx = -Math.sin(h), rz = Math.cos(h);

    // 3 ?-itemblokken naast elkaar
    for (const off of [-2.4, 0, 2.4]) {
      const m = new T.Mesh(boxGeo, boxMat);
      const bx = q[0] + rx * off, bz = q[1] + rz * off;
      m.position.set(bx, y + 1.55, bz);
      trackGrp.add(m);
      itemBoxes.push({ mesh: m, x: bx, y: y + 1.55, z: bz, resp: 0 });
    }

    // Subtiele routepoort
    const gArch = new T.Group();
    const gb = new T.Mesh(new T.BoxGeometry(0.35, 0.55, 11.5), gateMat);
    gb.position.set(0, 7.6, 0);
    gArch.add(gb);
    gArch.position.set(q[0], y, q[1]);
    gArch.rotation.y = h;
    trackGrp.add(gArch);
    arches.push(gArch);
  }

  // 8 Turbo Boost Pads
  for (let k = 0; k < 8; k++) {
    const idx = Math.floor(((k + 0.5) / 8) * (pts.length - 1));
    const q = pts[idx], qn = pts[Math.min(pts.length - 1, idx + 1)];
    const h = Math.atan2(-(qn[1] - q[1]), qn[0] - q[0]);
    const y = ground(q[0], q[1], 2.5).h;
    const pg = new T.Group();
    const pA = new T.Mesh(padGeo, padMat); pA.position.y = 0.16;
    const pB = new T.Mesh(new T.PlaneGeometry(2.6, 1.4).rotateX(-Math.PI / 2), padStripeMat); pB.position.set(0, 0.18, 0);
    pg.add(pA, pB);
    pg.position.set(q[0], y, q[1]);
    pg.rotation.y = h + Math.PI / 2;
    trackGrp.add(pg);
    boostPads.push({ x: q[0], z: q[1], y, h });
  }

  // 16 Gouden Munten
  for (let k = 0; k < 16; k++) {
    const idx = Math.floor(((k + 0.25) / 16) * (pts.length - 1));
    const q = pts[idx], qn = pts[Math.min(pts.length - 1, idx + 1)];
    const h = Math.atan2(-(qn[1] - q[1]), qn[0] - q[0]);
    const y = ground(q[0], q[1], 2.5).h;
    const off = ((k % 3) - 1) * 1.9;
    const cx = q[0] - Math.sin(h) * off, cz = q[1] + Math.cos(h) * off;
    const cm = new T.Mesh(coinGeo, coinMat);
    cm.position.set(cx, y + 1.0, cz);
    trackGrp.add(cm);
    coins.push({ mesh: cm, x: cx, z: cz, resp: 0 });
  }

  // Eén directe starter-rij ?-blokken 26 m vóór de start voor instant actie!
  if (pts.length > 3) {
    const bx = p0[0] + Math.cos(h0) * 26, bz = p0[1] - Math.sin(h0) * 26;
    const by = ground(bx, bz, 2.5).h;
    const rx = -Math.sin(h0), rz = Math.cos(h0);
    for (const off of [-2.4, 0, 2.4]) {
      const m = new T.Mesh(boxGeo, boxMat);
      m.position.set(bx + rx * off, by + 1.55, bz + rz * off);
      trackGrp.add(m);
      itemBoxes.push({ mesh: m, x: bx + rx * off, y: by + 1.55, z: bz + rz * off, resp: 0 });
    }
  }

  kartState.itemBoxesCount = itemBoxes.length;
  kartState.padsCount = boostPads.length;
  kartState.coinsCount = coins.length;
  trackGrp.visible = true;
}

export function startKart(trackId = 'cityplaza', playerCount = splitState.count || 1) {
  const def = KART_TRACKS.find(t => t.id === trackId) || KART_TRACKS[0];
  stopKart(true);

  zetLive(false);
  G.hour = def.hour;
  setWeather(def.wx, true);
  setSeason(def.sz, true);

  kartState.active = true;
  kartState.trackId = def.id;
  kartState.trackName = def.naam;
  kartState.laps = def.laps;
  kartState.countdown = 3.1;
  kartState.elapsed = 0;
  kartState.finished = false;
  kartState.podium = [];
  p0DriftT = p0BoostT = p0SpinT = p0StarT = p0ShrinkT = 0;
  p0WasDrift = p0WasItem = false;

  buildTrackProps(def);

  const p0 = pts[0], p1 = pts[1] || pts[0];
  const h0 = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]);
  const nHuman = clamp(playerCount | 0, 1, 4);

  const slots = [];
  const co = Math.cos(h0), si = -Math.sin(h0), rx = -si, rz = co;
  for (let i = 0; i < 6; i++) {
    const side = (i % 2 === 0 ? -1.9 : 1.9);
    const back = Math.floor(i / 2) * 5.6;
    slots.push({ x: p0[0] - co * back + rx * side, z: p0[1] - si * back + rz * side, h: h0 });
  }

  if (nHuman >= 2) {
    setSplitPlayers(nHuman, { x: p0[0], z: p0[1], h: h0, slots });
    p1Car = pl.car;
  } else {
    setSplitPlayers(1);
    const y0 = ground(slots[0].x, slots[0].z, 2.5).h;
    const c1 = makeCar({ type: 'mustang', col: [.82, .05, .05], x: slots[0].x, z: slots[0].z, y: y0, h: h0, state: 'park', gestolen: true });
    cars.add(c1);
    enterCar(c1);
    p1Car = c1;
    pl.fp = false;
    pl.x = slots[0].x; pl.z = slots[0].z; pl.y = y0; pl.h = h0; pl.v = 0; pl.vx = 0; pl.vz = 0;
  }

  const racers = [];
  const AI_COLS = [[.95, .36, .04], [.55, .12, .85], [.06, .72, .78], [.94, .16, .52], [.88, .88, .92]];
  const AI_TYPES = ['tt', 'merc', 'tesla', 'mini21', 'etron'];
  for (let i = 0; i < 6; i++) {
    const isHuman = i < nHuman;
    let car = null;
    if (isHuman) {
      car = i === 0 ? pl.car : splitState.players[i]?.car;
    } else {
      const sl = slots[i];
      const sy = ground(sl.x, sl.z, 2.5).h;
      car = makeCar({ type: AI_TYPES[i % AI_TYPES.length], col: AI_COLS[i % AI_COLS.length], x: sl.x, z: sl.z, y: sy, h: h0, state: 'park', gestolen: true });
      cars.add(car);
    }
    racers.push({
      idx: i, isHuman, isAi: !isHuman,
      name: isHuman ? `P${i + 1}` : `AI ${i - nHuman + 1}`,
      car, x: slots[i].x, z: slots[i].z, y: ground(slots[i].x, slots[i].z, 2.5).h, h: h0,
      v: 0, lap: 1, ptIdx: 0, progress: 0, rank: i + 1,
      coins: 0, item: null, spinT: 0, boostT: 0, starT: 0, shrinkT: 0, aiItemT: 4 + Math.random() * 4,
      finished: false, finishTime: 0,
    });
  }
  kartState.racers = racers;
  ui.toast(`🏁 ${def.naam} (${nHuman}P) — 3, 2, 1, GO!`, 'kart');
}

export function stopKart(keepSplit = false) {
  kartState.active = false;
  if (trackGrp) trackGrp.visible = false;
  if (starLight) starLight.intensity = 0;
  clearTrackObjects();
  clearAiRacers();
  if (p1Car) {
    if (pl.car === p1Car) { p1Car.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; pl.pose = 0; }
    cars.del(p1Car); p1Car = null;
  }
  if (!keepSplit) setSplitPlayers(1);
}

function giveRandomItem(racer) {
  if (racer.item) return racer.item;
  // Rubberbanding: achterliggers krijgen vaker sterke power-ups!
  const pool = racer.rank <= 2
    ? ['banaan', 'groen', 'paddo', 'banaan', 'groen']
    : racer.rank <= 4
      ? ['paddo', 'groen', 'rood', 'bom', 'banaan']
      : ['ster', 'bliksem', 'rood', 'paddo', 'bom'];
  const id = pool[Math.random() * pool.length | 0];
  racer.item = KART_ITEMS[id];
  if (racer.isHuman && racer.idx === 0) {
    sfx.coin?.();
    ui.toast(`Item: ${racer.item.icon} ${racer.item.naam}! (F om te gebruiken)`, 'kart');
  }
  return racer.item;
}

export function kartUseItem(playerIdx = 0) {
  if (!kartState.active) return false;
  const r = kartState.racers[playerIdx];
  if (!r || !r.item) return false;
  const id = r.item.id;
  r.item = null;

  const co = Math.cos(r.h), si = -Math.sin(r.h);

  if (id === 'paddo') {
    r.boostT = Math.max(r.boostT, 1.85);
    if (playerIdx === 0) p0BoostT = Math.max(p0BoostT, 1.85);
    else if (r.isHuman && splitState.players[playerIdx]) splitState.players[playerIdx].boostT = Math.max(splitState.players[playerIdx].boostT, 1.85);
    sfx.turbo?.();
    sparks(r.x - co * 2, r.y + 0.5, r.z - si * 2, 18);
  } else if (id === 'banaan') {
    const bx = r.x - co * 3.1, bz = r.z - si * 3.1, by = ground(bx, bz, 2.5).h;
    const g = new T.Group();
    const m = new T.Mesh(new T.ConeGeometry(0.42, 0.72, 7), new T.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
    m.position.y = 0.36; g.add(m);
    g.position.set(bx, by, bz); scene.add(g);
    hazards.push({ mesh: g, x: bx, y: by, z: bz, owner: r.idx, life: 45 });
    sfx.plof?.();
  } else if (id === 'groen' || id === 'rood' || id === 'bom') {
    const col = id === 'groen' ? 0x22c55e : id === 'rood' ? 0xef4444 : 0x111827;
    const rad = id === 'bom' ? 0.42 : 0.48;
    const geo = id === 'bom' ? new T.SphereGeometry(rad, 12, 10) : new T.CylinderGeometry(rad, rad * 1.1, 0.34, 12);
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: col, emissive: id === 'bom' ? 0x330000 : col, emissiveIntensity: 0.45, roughness: 0.25 }));
    const sx = r.x + co * 2.9, sz = r.z + si * 2.9, sy = r.y + 0.55;
    m.position.set(sx, sy, sz); scene.add(m);
    const spd = id === 'bom' ? 28 : 44;
    projectiles.push({ kind: id, mesh: m, x: sx, y: sy, z: sz, vx: co * spd, vy: id === 'bom' ? 6.5 : 0, vz: si * spd, owner: r.idx, life: id === 'bom' ? 1.8 : 4.5 });
    sfx.shot?.();
  } else if (id === 'ster') {
    r.starT = 6.5;
    if (playerIdx === 0) p0StarT = 6.5;
    else if (r.isHuman && splitState.players[playerIdx]) splitState.players[playerIdx].starT = 6.5;
    sfx.win?.();
  } else if (id === 'bliksem') {
    sfx.boom?.();
    G.shake?.(0.6);
    const fl = document.getElementById('flash');
    if (fl) { fl.style.background = '#fef08a'; fl.style.opacity = '0.65'; setTimeout(() => { fl.style.opacity = '0'; }, 180); }
    for (const o of kartState.racers) {
      if (o.idx === r.idx || o.starT > 0) continue;
      o.shrinkT = 4.0;
      o.spinT = Math.max(o.spinT, 0.8);
      if (o.idx === 0) { p0ShrinkT = 4.0; p0SpinT = Math.max(p0SpinT, 0.8); }
      else if (o.isHuman && splitState.players[o.idx]) { splitState.players[o.idx].shrinkT = 4.0; splitState.players[o.idx].spinT = Math.max(splitState.players[o.idx].spinT, 0.8); }
    }
    ui.toast('⚡ BLIKSEM! Tegenstanders gekrompen!', 'kart');
  }
  return true;
}

export function grantKartItem(playerIdx, itemId) {
  const r = kartState.racers[playerIdx];
  if (!r || !KART_ITEMS[itemId]) return false;
  r.item = KART_ITEMS[itemId];
  return true;
}

function advanceProgress(r) {
  let best = r.ptIdx, bd = 1e9;
  for (let d = -3; d <= 12; d++) {
    const k = (r.ptIdx + d + pts.length) % pts.length;
    const dist = Math.hypot(pts[k][0] - r.x, pts[k][1] - r.z);
    if (dist < bd) { bd = dist; best = k; }
  }
  if (r.ptIdx > pts.length * 0.72 && best < pts.length * 0.25) {
    r.lap++;
    if (r.isHuman && r.lap <= kartState.laps) ui.toast(`${r.name}: Ronde ${r.lap}/${kartState.laps}!`, 'kart');
    if (r.lap > kartState.laps && !r.finished) {
      r.finished = true;
      r.finishTime = kartState.elapsed;
      kartState.podium.push({ name: r.name, rank: kartState.podium.length + 1, time: r.finishTime });
      if (r.isHuman && r.idx === 0) {
        kartState.finished = true;
        const prize = [150, 100, 60, 40, 25, 15][kartState.podium.length - 1] || 20;
        addMoney(prize);
        sfx.win?.();
        const cup = kartState.podium.length === 1 ? '🏆' : kartState.podium.length === 2 ? '🥈' : '🥉';
        ui.toast(`${cup} FINISH #${kartState.podium.length}! +€${prize}`, 'kartwin');
      }
    }
  }
  r.ptIdx = best;
  r.progress = (r.lap - 1) * totalLen + (cumLen[best] || 0);
}

export function updateKart(dt) {
  if (!kartState.active) return;

  if (kartState.countdown > 0) {
    kartState.countdown = Math.max(0, kartState.countdown - dt);
    pl.vx *= 0.85; pl.vz *= 0.85; pl.v = 0;
  } else {
    kartState.elapsed += dt;
  }

  // Draai ?-blokken en munten
  for (const b of itemBoxes) {
    if (b.resp > 0) { b.resp -= dt; b.mesh.visible = b.resp <= 0; }
    else { b.mesh.rotation.y += dt * 2.2; b.mesh.rotation.x += dt * 1.1; b.mesh.position.y = b.y + Math.sin(G.time * 3 + b.x) * 0.28; }
  }
  for (const c of coins) {
    if (c.resp > 0) { c.resp -= dt; c.mesh.visible = c.resp <= 0; }
    else { c.mesh.rotation.z += dt * 3.1; }
  }

  // Update P1 timers & drift mini-turbo
  const i0 = readSplitInput(0);
  if (p0SpinT > 0) { p0SpinT -= dt; pl.h += dt * 7.2; pl.vx *= 0.92; pl.vz *= 0.92; }
  if (p0BoostT > 0) {
    p0BoostT -= dt;
    const co = Math.cos(pl.h), si = -Math.sin(pl.h);
    pl.vx += co * 28 * dt; pl.vz += si * 28 * dt;
    pl.nitroOn = true;
    puff(2, pl.x - co * 2, pl.y + 0.4, pl.z - si * 2, -co * 3, 0.5, -si * 3, 0.45, 0.3, [1, 0.55, 0.08], 0.9);
  }
  if (p0StarT > 0) {
    p0StarT -= dt;
    if (starLight) { starLight.position.set(pl.x, pl.y + 1.8, pl.z); starLight.color.setHSL((G.time * 1.8) % 1, 1, 0.55); starLight.intensity = 28; }
    pl.vx *= 1 + 0.25 * dt; pl.vz *= 1 + 0.25 * dt;
  } else if (starLight) starLight.intensity = 0;
  if (p0ShrinkT > 0) { p0ShrinkT -= dt; pl.vx *= 0.975; pl.vz *= 0.975; }

  const p0Drift = i0.drift && Math.abs(pl.v) > 8 && Math.abs(i0.x) > 0.1;
  if (p0Drift) {
    p0DriftT += dt;
    const spCol = p0DriftT > 2.0 ? [0.75, 0.25, 1.0] : p0DriftT > 1.2 ? [1.0, 0.45, 0.08] : [0.25, 0.72, 1.0];
    if (Math.random() < 0.55) puff(1, pl.x, pl.y + 0.22, pl.z, 0, 0.7, 0, 0.32, 0.26, spCol, 0.85);
  } else {
    if (p0WasDrift && p0DriftT > 0.55) { p0BoostT = Math.max(p0BoostT, p0DriftT > 2.0 ? 1.55 : p0DriftT > 1.2 ? 1.05 : 0.65); sfx.turbo?.(); }
    p0DriftT = 0;
  }
  p0WasDrift = p0Drift;
  if (i0.item && !p0WasItem) kartUseItem(0);
  p0WasItem = i0.item;

  // Update alle 6 racers
  for (const r of kartState.racers) {
    if (r.spinT > 0) r.spinT = Math.max(0, r.spinT - dt);
    if (r.boostT > 0) r.boostT = Math.max(0, r.boostT - dt);
    if (r.starT > 0) r.starT = Math.max(0, r.starT - dt);
    if (r.shrinkT > 0) r.shrinkT = Math.max(0, r.shrinkT - dt);

    if (r.isHuman) {
      if (r.idx === 0) { r.x = pl.x; r.y = pl.y; r.z = pl.z; r.h = pl.h; r.v = pl.v; }
      else {
        const sp = splitState.players[r.idx];
        if (sp) {
          r.x = sp.x; r.y = sp.y; r.z = sp.z; r.h = sp.h; r.v = sp.v;
          const inp = readSplitInput(r.idx);
          if (inp.item && !sp.wasItem) kartUseItem(r.idx);
          sp.wasItem = inp.item;
        }
      }
    } else if (kartState.countdown <= 0) {
      // AI-racer volgt de route met subtiele rubberbanding
      const targetIdx = (r.ptIdx + 4) % pts.length;
      const tq = pts[targetIdx];
      const th = Math.atan2(-(tq[1] - r.z), tq[0] - r.x);
      r.h += angDiff(r.h, th) * Math.min(1, dt * 4.5);
      const leaderProg = Math.max(...kartState.racers.map(o => o.progress));
      const rubber = r.progress < leaderProg - 120 ? 1.12 : r.progress > leaderProg + 140 ? 0.88 : 1.0;
      const maxAi = 29 * rubber * (r.boostT > 0 ? 1.38 : 1.0) * (r.shrinkT > 0 ? 0.62 : 1.0) * (r.spinT > 0 ? 0.25 : 1.0);
      r.v += (maxAi - r.v) * Math.min(1, dt * 2.2);
      if (r.spinT > 0) r.h += dt * 7;
      r.x += Math.cos(r.h) * r.v * dt;
      r.z -= Math.sin(r.h) * r.v * dt;
      r.y = ground(r.x, r.z, r.y + 2.5).h;
      if (r.car) {
        r.car.x = r.x; r.car.y = r.y; r.car.z = r.z; r.car.h = r.h;
        r.car.v = r.v; r.car.dist = (r.car.dist || 0) + r.v * dt;
        cars.move(r.car);
      }
      if (r.item && (r.aiItemT -= dt) <= 0) { kartUseItem(r.idx); r.aiItemT = 4 + Math.random() * 5; }
    }

    advanceProgress(r);

    // Pickups: ?-blokken, munten, boost pads
    for (const b of itemBoxes) {
      if (b.resp <= 0 && Math.hypot(b.x - r.x, b.z - r.z) < 2.8) {
        b.resp = 5.0; b.mesh.visible = false;
        giveRandomItem(r);
      }
    }
    for (const c of coins) {
      if (c.resp <= 0 && Math.hypot(c.x - r.x, c.z - r.z) < 2.4) {
        c.resp = 9.0; c.mesh.visible = false;
        r.coins = Math.min(10, r.coins + 1);
        if (r.isHuman && r.idx === 0) sfx.coin?.();
      }
    }
    for (const bp of boostPads) {
      if (Math.hypot(bp.x - r.x, bp.z - r.z) < 3.4) {
        r.boostT = Math.max(r.boostT, 1.3);
        if (r.idx === 0) p0BoostT = Math.max(p0BoostT, 1.3);
        else if (r.isHuman && splitState.players[r.idx]) splitState.players[r.idx].boostT = Math.max(splitState.players[r.idx].boostT, 1.3);
      }
    }
  }

  // Ranking sorteren
  const sorted = [...kartState.racers].sort((a, b) => (b.finished ? 1e9 - b.finishTime : b.progress) - (a.finished ? 1e9 - a.finishTime : a.progress));
  sorted.forEach((r, idx) => { r.rank = idx + 1; });

  // Bananenschillen
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.life -= dt;
    let remove = h.life <= 0;
    if (!remove) {
      for (const r of kartState.racers) {
        if (r.idx === h.owner && h.life > 43.8) continue;
        if (Math.hypot(r.x - h.x, r.z - h.z) < 2.2) {
          if (r.starT <= 0) {
            r.spinT = 1.4;
            if (r.idx === 0) p0SpinT = 1.4;
            else if (r.isHuman && splitState.players[r.idx]) splitState.players[r.idx].spinT = 1.4;
            if (r.isHuman) ui.toast(`${r.name}: Uitgegleden op een banaan! 🍌`, 'kart');
          }
          remove = true; break;
        }
      }
    }
    if (remove) { scene.remove(h.mesh); hazards.splice(i, 1); }
  }

  // Schilden & Bob-ombs
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.life -= dt;
    if (pr.kind === 'rood') {
      const shooter = kartState.racers[pr.owner];
      const target = kartState.racers.find(o => o.rank === Math.max(1, (shooter?.rank || 2) - 1) && o.idx !== pr.owner);
      if (target) {
        const dx = target.x - pr.x, dz = target.z - pr.z, d = Math.hypot(dx, dz) || 1;
        pr.vx += ((dx / d) * 46 - pr.vx) * Math.min(1, dt * 6);
        pr.vz += ((dz / d) * 46 - pr.vz) * Math.min(1, dt * 6);
      }
    }
    if (pr.kind === 'bom') pr.vy -= 16 * dt;
    pr.x += pr.vx * dt; pr.z += pr.vz * dt;
    const gh = ground(pr.x, pr.z, pr.y + 2).h + 0.45;
    if (pr.kind === 'bom') {
      pr.y += pr.vy * dt;
      if (pr.y < gh) { pr.y = gh; pr.vy = Math.abs(pr.vy) * 0.48; }
    } else pr.y = gh;
    pr.mesh.position.set(pr.x, pr.y, pr.z);
    pr.mesh.rotation.y += dt * 10;

    let hit = pr.life <= 0;
    for (const r of kartState.racers) {
      if (r.idx === pr.owner && pr.life > (pr.kind === 'bom' ? 1.55 : 4.2)) continue;
      if (Math.hypot(r.x - pr.x, r.z - pr.z) < 2.4) {
        hit = true;
        if (r.starT <= 0 && pr.kind !== 'bom') {
          r.spinT = 1.6;
          if (r.idx === 0) p0SpinT = 1.6;
          else if (r.isHuman && splitState.players[r.idx]) splitState.players[r.idx].spinT = 1.6;
        }
        break;
      }
    }
    if (hit) {
      if (pr.kind === 'bom') {
        triggerExplosion(pr.x, pr.y, pr.z, 10, 0.9);
        for (const r of kartState.racers) {
          if (Math.hypot(r.x - pr.x, r.z - pr.z) < 10 && r.starT <= 0) {
            r.spinT = 1.6;
            if (r.idx === 0) p0SpinT = 1.6;
            else if (r.isHuman && splitState.players[r.idx]) splitState.players[r.idx].spinT = 1.6;
          }
        }
      } else sparks(pr.x, pr.y + 0.4, pr.z, 12);
      scene.remove(pr.mesh);
      projectiles.splice(i, 1);
    }
  }

  if (splitState.count >= 2) {
    updateSplitScreen(dt);
    splitHudUpdate(i => kartHudFor(i));
  }
}

export function kartHudFor(playerIdx = 0) {
  const r = kartState.racers[playerIdx];
  if (!r) return null;
  return {
    rank: r.rank,
    total: kartState.racers.length,
    lap: Math.min(r.lap, kartState.laps),
    laps: kartState.laps,
    coins: r.coins,
    item: r.item,
    driftT: playerIdx === 0 ? p0DriftT : (splitState.players[playerIdx]?.driftT || 0),
  };
}

export function kartMarkers() {
  if (!kartState.active) return [];
  return kartState.racers.filter(r => r.idx !== 0).map(r => ({
    x: r.x, z: r.z, r: 5.5,
    c: r.isHuman ? splitState.players[r.idx]?.color || '#3b82f6' : '#f59e0b',
    s: '#fff', tx: r.isHuman ? `P${r.idx + 1}` : '',
  }));
}

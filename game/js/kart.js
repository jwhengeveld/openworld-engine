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
  cornerSignsCount: 0,
  podium: [],
};

const KART_PALETTES = [
  { body: 0xe62222, stripe: 0xffffff, helmet: 0xdc2626, suit: 0x1d4ed8 }, // P1 Mario Red
  { body: 0x1d6bf3, stripe: 0x38bdf8, helmet: 0x2563eb, suit: 0x0f172a }, // P2 Cobalt Blue
  { body: 0x16a34a, stripe: 0xfef08a, helmet: 0x22c55e, suit: 0xffffff }, // P3 Yoshi Green
  { body: 0xeab308, stripe: 0x7c3aed, helmet: 0xfacc15, suit: 0x6d28d9 }, // P4 Wario Gold
  { body: 0xf97316, stripe: 0xffffff, helmet: 0xea580c, suit: 0x1e293b }, // AI 5 Coral Orange
  { body: 0x9333ea, stripe: 0xf472b6, helmet: 0x7e22ce, suit: 0x111827 }, // AI 6 Waluigi Purple
];

let scene = null, trackGrp = null, kartGrp = null, itemTex = null, p1Car = null;
let pts = [], cumLen = [], totalLen = 1;
let itemBoxes = [], boostPads = [], coins = [], hazards = [], projectiles = [], arches = [];
let starLight = null, guideArrow = null, roadArrowTex = null, padArrowTex = null;
let startLamps = [], leftSignTex = null, rightSignTex = null, startBannerTex = null;
let p0DriftT = 0, p0WasDrift = false, p0WasItem = false, p0BoostT = 0, p0SpinT = 0, p0StarT = 0, p0ShrinkT = 0;

function makeNumberDecalTex(num, accentHex) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#' + accentHex.toString(16).padStart(6, '0'); g.stroke();
  g.font = '900 72px system-ui, Arial, sans-serif';
  g.fillStyle = '#0f172a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(num), 64, 68);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeRoadArrowTex() {
  if (roadArrowTex) return roadArrowTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 512);
  // 2 grote gloeiende gele/gouden chevrons die vooruit wijzen (+Y op canvas = vooruit)
  for (const oy of [130, 386]) {
    g.save();
    g.shadowColor = '#facc15'; g.shadowBlur = 22;
    g.beginPath();
    g.moveTo(128, oy - 96);
    g.lineTo(234, oy + 26);
    g.lineTo(234, oy + 92);
    g.lineTo(128, oy - 28);
    g.lineTo(22, oy + 92);
    g.lineTo(22, oy + 26);
    g.closePath();
    const gr = g.createLinearGradient(0, oy - 96, 0, oy + 92);
    gr.addColorStop(0, 'rgba(255, 245, 110, 0.96)');
    gr.addColorStop(1, 'rgba(249, 115, 22, 0.88)');
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,0.92)'; g.stroke();
    g.restore();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = T.ClampToEdgeWrapping;
  t.wrapT = T.RepeatWrapping;
  roadArrowTex = t;
  return t;
}

function makeBoostPadTex() {
  if (padArrowTex) return padArrowTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#06284a'; g.fillRect(0, 0, 256, 512);
  g.strokeStyle = '#38bdf8'; g.lineWidth = 14; g.strokeRect(7, 7, 242, 498);
  const cols = ['#00f5ff', '#a3e635', '#facc15', '#fb923c'];
  for (let i = 0; i < 4; i++) {
    const oy = 66 + i * 124;
    g.beginPath();
    g.moveTo(128, oy - 48); g.lineTo(226, oy + 42); g.lineTo(192, oy + 58);
    g.lineTo(128, oy - 4); g.lineTo(64, oy + 58); g.lineTo(30, oy + 42);
    g.closePath();
    g.fillStyle = cols[i]; g.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = T.ClampToEdgeWrapping;
  t.wrapT = T.RepeatWrapping;
  padArrowTex = t;
  return t;
}

function makeCornerArrowTex(dir = 'right') {
  if (dir === 'left' && leftSignTex) return leftSignTex;
  if (dir === 'right' && rightSignTex) return rightSignTex;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  // Diep navy achtergrond met rode racing-randen & witte omlijning
  g.fillStyle = '#0b1d42'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#ef233c'; g.fillRect(0, 0, 512, 22); g.fillRect(0, 234, 512, 22);
  g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(8, 28, 496, 200);
  // 3 enorme neon-gele chevrons
  for (let i = 0; i < 3; i++) {
    const cx = 112 + i * 144;
    g.beginPath();
    if (dir === 'right') {
      g.moveTo(cx - 56, 52); g.lineTo(cx + 38, 128); g.lineTo(cx - 56, 204);
      g.lineTo(cx - 8, 204); g.lineTo(cx + 82, 128); g.lineTo(cx - 8, 52);
    } else {
      g.moveTo(cx + 56, 52); g.lineTo(cx - 38, 128); g.lineTo(cx + 56, 204);
      g.lineTo(cx + 8, 204); g.lineTo(cx - 82, 128); g.lineTo(cx + 8, 52);
    }
    g.closePath();
    g.fillStyle = i === 1 ? '#fff066' : '#facc15';
    g.fill();
    g.lineWidth = 5; g.strokeStyle = '#0f172a'; g.stroke();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (dir === 'left') leftSignTex = t; else rightSignTex = t;
  return t;
}

function makeStartBannerTex() {
  if (startBannerTex) return startBannerTex;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 192;
  const g = c.getContext('2d');
  // Geblokte vlag-randen
  const sq = 32;
  for (let y = 0; y < 192; y += sq) {
    for (let x = 0; x < 1024; x += sq) {
      g.fillStyle = ((x / sq + y / sq) & 1) ? '#0f172a' : '#ffffff';
      g.fillRect(x, y, sq, sq);
    }
  }
  // Rode/blauwe middenbalk
  g.fillStyle = '#0b3f9e'; g.fillRect(140, 22, 744, 148);
  g.strokeStyle = '#facc15'; g.lineWidth = 10; g.strokeRect(146, 28, 732, 136);
  g.font = '900 72px Overpass, system-ui, Arial, sans-serif';
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('START / FINISH', 512, 82);
  g.font = '800 32px Overpass, system-ui, Arial, sans-serif';
  g.fillStyle = '#facc15';
  g.fillText('NIEUWEGEIN  KART  GP', 512, 136);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  startBannerTex = t;
  return t;
}

/** Bouw een echte 3D open-wheel Go-Kart (+X vooruit, passend bij c.h: cos(h), -sin(h)). */
function createKartMesh(pal, number = 1) {
  const grp = new T.Group();
  const bodyMat = new T.MeshStandardMaterial({ color: pal.body, roughness: 0.24, metalness: 0.18 });
  const stripeMat = new T.MeshStandardMaterial({ color: pal.stripe, roughness: 0.28, metalness: 0.12 });
  const frameMat = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
  const rubberMat = new T.MeshStandardMaterial({ color: 0x141619, roughness: 0.88, metalness: 0.04 });
  const rimMat = new T.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.22, metalness: 0.85 });
  const chromeMat = new T.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.92 });
  const suitMat = new T.MeshStandardMaterial({ color: pal.suit, roughness: 0.55 });
  const helmetMat = new T.MeshStandardMaterial({ color: pal.helmet, roughness: 0.16, metalness: 0.22 });
  const visorMat = new T.MeshStandardMaterial({ color: 0x090f1a, roughness: 0.05, metalness: 0.78 });

  // Bodemplaat & buisframe
  const tray = new T.Mesh(new T.BoxGeometry(1.92, 0.12, 0.96), frameMat);
  tray.position.set(0.0, 0.20, 0); tray.castShadow = true; grp.add(tray);

  // Voorbumper
  const fBump = new T.Mesh(new T.BoxGeometry(0.18, 0.16, 1.38), frameMat);
  fBump.position.set(1.12, 0.23, 0); grp.add(fBump);

  // Achterbumper
  const rBump = new T.Mesh(new T.BoxGeometry(0.14, 0.18, 1.38), frameMat);
  rBump.position.set(-1.12, 0.25, 0); grp.add(rBump);

  // Gestroomlijnde neuskap (+X vooruit)
  const nose = new T.Mesh(new T.BoxGeometry(0.95, 0.24, 0.74), bodyMat);
  nose.position.set(0.68, 0.36, 0); nose.rotation.z = -0.18; nose.castShadow = true; grp.add(nose);
  const noseTip = new T.Mesh(new T.BoxGeometry(0.36, 0.16, 0.94), stripeMat);
  noseTip.position.set(1.02, 0.26, 0); grp.add(noseTip);

  // Ronde nummer-decal (1..6) op de neus
  const decal = new T.Mesh(new T.PlaneGeometry(0.46, 0.46), new T.MeshBasicMaterial({ map: makeNumberDecalTex(number, pal.body), transparent: true }));
  decal.rotation.x = -Math.PI / 2; decal.rotation.y = 0.18; decal.rotation.z = -Math.PI / 2;
  decal.position.set(0.74, 0.50, 0); grp.add(decal);

  // Sidepods links & rechts + racing stripes
  for (const s of [-1, 1]) {
    const pod = new T.Mesh(new T.BoxGeometry(1.12, 0.26, 0.30), bodyMat);
    pod.position.set(-0.02, 0.30, s * 0.56); pod.castShadow = true; grp.add(pod);
    const str = new T.Mesh(new T.BoxGeometry(1.04, 0.08, 0.32), stripeMat);
    str.position.set(-0.02, 0.37, s * 0.56); grp.add(str);
  }

  // Kuipstoel
  const seatBack = new T.Mesh(new T.BoxGeometry(0.14, 0.54, 0.62), frameMat);
  seatBack.position.set(-0.34, 0.50, 0); seatBack.rotation.z = 0.24; grp.add(seatBack);
  const seatBot = new T.Mesh(new T.BoxGeometry(0.48, 0.12, 0.58), frameMat);
  seatBot.position.set(-0.12, 0.28, 0); grp.add(seatBot);

  // Stuurkolom + draaiend stuurwiel
  const col = new T.Mesh(new T.CylinderGeometry(0.032, 0.038, 0.58, 8), frameMat);
  col.position.set(0.36, 0.52, 0); col.rotation.z = 0.62; grp.add(col);
  const steerWheel = new T.Group();
  steerWheel.position.set(0.18, 0.72, 0);
  steerWheel.rotation.y = Math.PI / 2;
  steerWheel.rotation.x = 0.55;
  const swRing = new T.Mesh(new T.TorusGeometry(0.17, 0.028, 8, 16), frameMat);
  const swBar = new T.Mesh(new T.BoxGeometry(0.30, 0.038, 0.03), stripeMat);
  steerWheel.add(swRing, swBar); grp.add(steerWheel);

  // Motorblok achter de stoel + dubbele uitlaat + boost-vlammen
  const eng = new T.Mesh(new T.BoxGeometry(0.46, 0.38, 0.50), rimMat);
  eng.position.set(-0.76, 0.42, 0); eng.castShadow = true; grp.add(eng);
  const flames = [];
  for (const s of [-0.18, 0.18]) {
    const pipe = new T.Mesh(new T.CylinderGeometry(0.055, 0.068, 0.56, 10), chromeMat);
    pipe.rotation.z = Math.PI / 2 - 0.34;
    pipe.position.set(-0.98, 0.52, s); grp.add(pipe);
    const fl = new T.Mesh(
      new T.ConeGeometry(0.13, 0.65, 8),
      new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })
    );
    fl.rotation.z = Math.PI / 2 + 0.28;
    fl.position.set(-1.46, 0.62, s);
    fl.visible = false;
    grp.add(fl); flames.push(fl);
  }

  // Achtervleugel + remlichtbalk
  for (const s of [-0.36, 0.36]) {
    const st = new T.Mesh(new T.BoxGeometry(0.12, 0.48, 0.07), frameMat);
    st.position.set(-0.96, 0.64, s); grp.add(st);
  }
  const wing = new T.Mesh(new T.BoxGeometry(0.34, 0.07, 1.38), bodyMat);
  wing.position.set(-1.04, 0.88, 0); wing.rotation.z = -0.18; wing.castShadow = true; grp.add(wing);
  const wingEnd = new T.Mesh(new T.BoxGeometry(0.38, 0.22, 0.06), stripeMat);
  for (const s of [-0.70, 0.70]) {
    const e = wingEnd.clone(); e.position.set(-1.04, 0.88, s); grp.add(e);
  }
  const tailLight = new T.Mesh(new T.BoxGeometry(0.05, 0.08, 0.58), new T.MeshBasicMaterial({ color: 0xff2233 }));
  tailLight.position.set(-1.17, 0.30, 0); grp.add(tailLight);

  // 4 dikke open-wheel slicks (as langs Z)
  const makeWheel = (rad, wid) => {
    const wg = new T.Group();
    const tire = new T.Mesh(new T.CylinderGeometry(rad, rad, wid, 18), rubberMat);
    tire.rotation.x = Math.PI / 2; tire.castShadow = true;
    const rim = new T.Mesh(new T.CylinderGeometry(rad * 0.54, rad * 0.54, wid + 0.03, 12), rimMat);
    rim.rotation.x = Math.PI / 2;
    const spoke = new T.Mesh(new T.BoxGeometry(rad * 0.92, rad * 0.18, wid + 0.05), bodyMat);
    wg.add(tire, rim, spoke);
    return wg;
  };
  const pivots = [], wheels = [];
  for (const s of [-1, 1]) {
    const pv = new T.Group();
    pv.position.set(0.76, 0.24, s * 0.68);
    const w = makeWheel(0.24, 0.28);
    pv.add(w); grp.add(pv);
    pivots.push(pv); wheels.push(w);
  }
  for (const s of [-1, 1]) {
    const w = makeWheel(0.30, 0.38);
    w.position.set(-0.72, 0.30, s * 0.74);
    grp.add(w); wheels.push(w);
  }

  // Zittende kart-coureur met helm & vizier (leunt mee in bochten!)
  const driverGrp = new T.Group();
  driverGrp.position.set(-0.14, 0.34, 0);
  const torso = new T.Mesh(new T.BoxGeometry(0.34, 0.48, 0.44), suitMat);
  torso.position.set(-0.04, 0.30, 0); torso.rotation.z = -0.14; torso.castShadow = true; driverGrp.add(torso);
  for (const s of [-0.26, 0.26]) {
    const arm = new T.Mesh(new T.BoxGeometry(0.46, 0.13, 0.13), suitMat);
    arm.position.set(0.18, 0.40, s * 0.76); arm.rotation.z = -0.15; arm.rotation.y = -s * 0.45; driverGrp.add(arm);
  }
  const helmet = new T.Mesh(new T.SphereGeometry(0.23, 18, 14), helmetMat);
  helmet.position.set(-0.02, 0.76, 0); helmet.castShadow = true; driverGrp.add(helmet);
  const hStripe = new T.Mesh(new T.BoxGeometry(0.40, 0.08, 0.12), stripeMat);
  hStripe.position.set(-0.02, 0.96, 0); driverGrp.add(hStripe);
  const visor = new T.Mesh(new T.BoxGeometry(0.20, 0.13, 0.36), visorMat);
  visor.position.set(0.14, 0.77, 0); driverGrp.add(visor);
  grp.add(driverGrp);

  return { grp, wheels, pivots, steerWheel, driverGrp, flames, bodyMats: [bodyMat, helmetMat] };
}

function makeGuideArrowMesh() {
  const g = new T.Group();
  const sh = new T.Shape();
  // Strakke horizontale pijl (+X vooruit, symmetrisch in XZ)
  sh.moveTo(0.75, 0);
  sh.lineTo(-0.05, 0.56);
  sh.lineTo(-0.05, 0.22);
  sh.lineTo(-0.68, 0.22);
  sh.lineTo(-0.68, -0.22);
  sh.lineTo(-0.05, -0.22);
  sh.lineTo(-0.05, -0.56);
  sh.closePath();
  const geo = new T.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  geo.rotateX(Math.PI / 2);
  geo.center();
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.85, roughness: 0.22, metalness: 0.15 }));
  g.add(m);
  g.scale.setScalar(0.82);
  g.visible = false;
  return g;
}

/** Herverdeel track-punten naar vaste ~step meter afstand voor vloeiende kerbs & pijlen. */
function resampleTrack(raw, step = 6) {
  if (raw.length < 3) return raw.slice();
  const closed = raw.slice();
  if (Math.hypot(closed[0][0] - closed[closed.length - 1][0], closed[0][1] - closed[closed.length - 1][1]) > 4) {
    closed.push([closed[0][0], closed[0][1]]);
  }
  const res = [[closed[0][0], closed[0][1]]];
  let carry = 0;
  for (let i = 0; i < closed.length - 1; i++) {
    const a = closed[i], b = closed[i + 1];
    const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segL < 0.1) continue;
    let d = step - carry;
    while (d <= segL) {
      const f = d / segL;
      res.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      d += step;
    }
    carry = segL - (d - step);
  }
  return res;
}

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
  kartGrp = new T.Group();
  kartGrp.visible = false;
  scene.add(kartGrp);
  guideArrow = makeGuideArrowMesh();
  scene.add(guideArrow);
  starLight = new T.PointLight(0xffe044, 0, 22, 1.4);
  scene.add(starLight);
}

function clearTrackObjects() {
  while (trackGrp.children.length) trackGrp.remove(trackGrp.children[0]);
  while (kartGrp.children.length) kartGrp.remove(kartGrp.children[0]);
  itemBoxes = []; boostPads = []; coins = []; arches = []; startLamps = [];
  for (const h of hazards) scene.remove(h.mesh);
  hazards = [];
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles = [];
}

function clearAiRacers() {
  for (const r of kartState.racers) {
    if (r.car) r.car.hide = false;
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
  pts = resampleTrack(buildRoutePoints(def), 6.0);
  G.kartTrackPts = pts;
  cumLen = [0];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cumLen.push(acc);
  }
  totalLen = Math.max(200, acc);

  // ---------- 1. Continue rood-witte race-kerbs (randen) + gloeiende midden-pijlbaan ----------
  const kerbPos = [], kerbCol = [], arrPos = [], arrUv = [], arrIdx = [];
  const halfW = 4.4, kerbW = 0.85, arrHalfW = 1.65;
  const N = pts.length;
  for (let i = 0; i < N; i++) {
    const p = pts[i], pPrev = pts[(i - 1 + N) % N], pNext = pts[(i + 1) % N];
    const tx = pNext[0] - pPrev[0], tz = pNext[1] - pPrev[1];
    const tl = Math.hypot(tx, tz) || 1;
    const nx = -tz / tl, nz = tx / tl;
    const y = ground(p[0], p[1], 2.5).h + 0.14;
    const p2 = pNext;
    const y2 = ground(p2[0], p2[1], 2.5).h + 0.14;
    const pNext2 = pts[(i + 2) % N];
    const tx2 = pNext2[0] - p[0], tz2 = pNext2[1] - p[1];
    const tl2 = Math.hypot(tx2, tz2) || 1;
    const nx2 = -tz2 / tl2, nz2 = tx2 / tl2;

    // Rode & witte kerbs aan beide kanten van het circuit
    const isRed = (i & 1) === 0;
    const cr = isRed ? 0.94 : 0.98, cg = isRed ? 0.14 : 0.98, cb = isRed ? 0.24 : 0.98;
    for (const s of [-1, 1]) {
      const rIn = s * halfW, rOut = s * (halfW + kerbW);
      const ax = p[0] + nx * rIn, az = p[1] + nz * rIn;
      const bx = p[0] + nx * rOut, bz = p[1] + nz * rOut;
      const cx = p2[0] + nx2 * rIn, cz = p2[1] + nz2 * rIn;
      const dx = p2[0] + nx2 * rOut, dz = p2[1] + nz2 * rOut;
      kerbPos.push(ax, y, az, bx, y, bz, cx, y2, cz, bx, y, bz, dx, y2, dz, cx, y2, cz);
      for (let k = 0; k < 6; k++) kerbCol.push(cr, cg, cb);
    }

    // Center forward-arrow ribbon
    const vBase = arrPos.length / 3;
    const uD = (cumLen[i] || 0) / 14.0;
    arrPos.push(p[0] - nx * arrHalfW, y + 0.03, p[1] - nz * arrHalfW);
    arrPos.push(p[0] + nx * arrHalfW, y + 0.03, p[1] + nz * arrHalfW);
    arrUv.push(0, uD, 1, uD);
    if (i < N - 1) {
      arrIdx.push(vBase, vBase + 1, vBase + 2, vBase + 1, vBase + 3, vBase + 2);
    }
  }
  const kerbGeo = new T.BufferGeometry();
  kerbGeo.setAttribute('position', new T.Float32BufferAttribute(kerbPos, 3));
  kerbGeo.setAttribute('color', new T.Float32BufferAttribute(kerbCol, 3));
  const kerbMesh = new T.Mesh(kerbGeo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  trackGrp.add(kerbMesh);

  const arrGeo = new T.BufferGeometry();
  arrGeo.setAttribute('position', new T.Float32BufferAttribute(arrPos, 3));
  arrGeo.setAttribute('uv', new T.Float32BufferAttribute(arrUv, 2));
  arrGeo.setIndex(arrIdx);
  const arrMat = new T.MeshBasicMaterial({ map: makeRoadArrowTex(), transparent: true, opacity: 0.90, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  trackGrp.add(new T.Mesh(arrGeo, arrMat));

  // ---------- 2. ENORME bochtenborden (>>> / <<<) aan de buitenbocht ----------
  const poleMat = new T.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.5 });
  const poleRedMat = new T.MeshStandardMaterial({ color: 0xef233c, roughness: 0.35 });
  const boardGeo = new T.PlaneGeometry(3.8, 1.9);
  const lMat = new T.MeshBasicMaterial({ map: makeCornerArrowTex('left'), side: T.DoubleSide });
  const rMat = new T.MeshBasicMaterial({ map: makeCornerArrowTex('right'), side: T.DoubleSide });
  let cornerCount = 0, lastSignIdx = -3;
  for (let i = 2; i < N - 2; i++) {
    const pA = pts[i - 2], pB = pts[i], pC = pts[i + 2];
    const h1 = Math.atan2(-(pB[1] - pA[1]), pB[0] - pA[0]);
    const h2 = Math.atan2(-(pC[1] - pB[1]), pC[0] - pB[0]);
    const turn = angDiff(h1, h2);
    if (Math.abs(turn) < 0.22 || i - lastSignIdx < 2) continue;
    lastSignIdx = i;
    // Buitenbocht: linksaf (turn > 0) => bord rechts plaatsen; rechtsaf (turn < 0) => bord links plaatsen
    const side = turn > 0 ? 1 : -1;
    const rx = -Math.sin(h1), rz = -Math.cos(h1);
    const sx = pB[0] + rx * side * 6.2, sz = pB[1] + rz * side * 6.2;
    const sy = ground(sx, sz, 2.5).h;
    const sg = new T.Group();
    sg.position.set(sx, sy, sz);
    // Richt het bord recht naar het naderende verkeer (h1 + PI)
    sg.rotation.y = Math.atan2(-Math.cos(h1), Math.sin(h1));
    for (const px of [-1.25, 1.25]) {
      const p1m = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 2.3, 8), poleMat);
      p1m.position.set(px, 1.15, -0.06); sg.add(p1m);
      const band = new T.Mesh(new T.CylinderGeometry(0.105, 0.105, 0.45, 8), poleRedMat);
      band.position.set(px, 1.2, -0.06); sg.add(band);
    }
    const face = new T.Mesh(boardGeo, turn > 0 ? lMat : rMat);
    face.position.set(0, 2.55, 0); sg.add(face);
    trackGrp.add(sg);
    cornerCount++;
  }
  kartState.cornerSignsCount = cornerCount;

  // ---------- 3. Start/Finish portaal + geblokte lijn + 3 startlampen ----------
  const boxGeo = new T.BoxGeometry(1.45, 1.45, 1.45);
  const boxMat = new T.MeshStandardMaterial({ map: makeQuestionTex(), emissive: 0x222233, emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.25 });
  const padGeo = new T.PlaneGeometry(3.6, 7.2).rotateX(-Math.PI / 2);
  const padMat = new T.MeshBasicMaterial({ map: makeBoostPadTex(), side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const coinGeo = new T.CylinderGeometry(0.45, 0.45, 0.14, 14).rotateX(Math.PI / 2);
  const coinMat = new T.MeshStandardMaterial({ color: 0xffcc11, emissive: 0xff8800, emissiveIntensity: 0.55, metalness: 0.85, roughness: 0.18 });
  const pylonGeo = new T.CylinderGeometry(0.32, 0.42, 8.6, 8);
  const gateMat = new T.MeshBasicMaterial({ color: 0xfacc15 });

  const p0 = pts[0], p1 = pts[1] || pts[0];
  const h0 = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]);
  const y0 = ground(p0[0], p0[1], 2.5).h;
  const startArch = new T.Group();
  for (const s of [-6.8, 6.8]) {
    const py = new T.Mesh(pylonGeo, new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 }));
    py.position.set(0, 4.3, s); startArch.add(py);
    const band = new T.Mesh(new T.CylinderGeometry(0.44, 0.44, 1.2, 8), new T.MeshBasicMaterial({ color: 0xef233c }));
    band.position.set(0, 1.8, s); startArch.add(band);
  }
  const bar = new T.Mesh(new T.BoxGeometry(0.55, 2.15, 14.4), new T.MeshBasicMaterial({ color: 0x0f172a }));
  bar.position.set(0, 7.6, 0); startArch.add(bar);
  const bannerF = new T.Mesh(new T.PlaneGeometry(14.0, 2.0), new T.MeshBasicMaterial({ map: makeStartBannerTex() }));
  bannerF.rotation.y = -Math.PI / 2; bannerF.position.set(-0.30, 7.6, 0); startArch.add(bannerF);
  const bannerB = bannerF.clone(); bannerB.rotation.y = Math.PI / 2; bannerB.position.x = 0.30; startArch.add(bannerB);
  // 3 Startlampen onder de banner
  startLamps = [];
  for (const sz of [-2.4, 0, 2.4]) {
    const lm = new T.Mesh(new T.SphereGeometry(0.48, 12, 10), new T.MeshBasicMaterial({ color: 0x334155 }));
    lm.position.set(-0.32, 6.05, sz); startArch.add(lm);
    startLamps.push(lm);
  }
  // Geblokte startstreep op het asfalt
  const chkC = document.createElement('canvas'); chkC.width = 256; chkC.height = 64;
  const cg = chkC.getContext('2d');
  for (let y = 0; y < 64; y += 32) for (let x = 0; x < 256; x += 32) { cg.fillStyle = ((x / 32 + y / 32) & 1) ? '#0f172a' : '#ffffff'; cg.fillRect(x, y, 32, 32); }
  const chkTex = new T.CanvasTexture(chkC); chkTex.colorSpace = T.SRGBColorSpace;
  const strip = new T.Mesh(new T.PlaneGeometry(10.0, 2.5).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new T.MeshBasicMaterial({ map: chkTex, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
  strip.position.y = 0.18; startArch.add(strip);
  startArch.position.set(p0[0] + Math.cos(h0) * 14, y0, p0[1] - Math.sin(h0) * 14);
  startArch.rotation.y = h0;
  trackGrp.add(startArch);
  arches.push(startArch);

  // Tussenpoorten met richtingpijl, ? Item-rijen, Boost Pads en Munten
  const nBoxes = 5;
  for (let r = 1; r <= nBoxes; r++) {
    const idx = Math.floor((r / (nBoxes + 1)) * (pts.length - 1));
    const q = pts[idx], qn = pts[Math.min(pts.length - 1, idx + 1)];
    const h = Math.atan2(-(qn[1] - q[1]), qn[0] - q[0]);
    const y = ground(q[0], q[1], 2.5).h;
    const rx = -Math.sin(h), rz = -Math.cos(h);

    for (const off of [-2.4, 0, 2.4]) {
      const m = new T.Mesh(boxGeo, boxMat);
      const bx = q[0] + rx * off, bz = q[1] + rz * off;
      m.position.set(bx, y + 1.55, bz);
      trackGrp.add(m);
      itemBoxes.push({ mesh: m, x: bx, y: y + 1.55, z: bz, resp: 0 });
    }

    const gArch = new T.Group();
    for (const s of [-5.8, 5.8]) {
      const py = new T.Mesh(new T.CylinderGeometry(0.24, 0.30, 7.6, 8), new T.MeshBasicMaterial({ color: 0x0ea5e9 }));
      py.position.set(0, 3.8, s); gArch.add(py);
    }
    const gb = new T.Mesh(new T.BoxGeometry(0.4, 1.0, 12.2), gateMat);
    gb.position.set(0, 7.6, 0); gArch.add(gb);
    const gf = new T.Mesh(new T.PlaneGeometry(5.6, 1.5), rMat);
    gf.rotation.y = -Math.PI / 2; gf.position.set(-0.24, 7.6, 0); gArch.add(gf);
    gArch.position.set(q[0], y, q[1]);
    gArch.rotation.y = h;
    trackGrp.add(gArch);
    arches.push(gArch);
  }

  // 8 Turbo Boost Pads met gloeiende chevrons
  for (let k = 0; k < 8; k++) {
    const idx = Math.floor(((k + 0.5) / 8) * (pts.length - 1));
    const q = pts[idx], qn = pts[Math.min(pts.length - 1, idx + 1)];
    const h = Math.atan2(-(qn[1] - q[1]), qn[0] - q[0]);
    const y = ground(q[0], q[1], 2.5).h;
    const pA = new T.Mesh(padGeo, padMat);
    pA.position.set(q[0], y + 0.19, q[1]);
    pA.rotation.y = h + Math.PI / 2;
    trackGrp.add(pA);
    boostPads.push({ x: q[0], z: q[1], y, h });
  }

  // 16 Gouden Munten
  for (let k = 0; k < 16; k++) {
    const idx = Math.floor(((k + 0.25) / 16) * (pts.length - 1));
    const q = pts[idx], qn = pts[Math.min(pts.length - 1, idx + 1)];
    const h = Math.atan2(-(qn[1] - q[1]), qn[0] - q[0]);
    const y = ground(q[0], q[1], 2.5).h;
    const off = ((k % 3) - 1) * 1.9;
    const cx = q[0] - Math.sin(h) * off, cz = q[1] - Math.cos(h) * off;
    const cm = new T.Mesh(coinGeo, coinMat);
    cm.position.set(cx, y + 1.0, cz);
    trackGrp.add(cm);
    coins.push({ mesh: cm, x: cx, z: cz, resp: 0 });
  }

  // Directe starter-rij ?-blokken 26 m vóór de start
  if (pts.length > 3) {
    const bx = p0[0] + Math.cos(h0) * 26, bz = p0[1] - Math.sin(h0) * 26;
    const by = ground(bx, bz, 2.5).h;
    const rx = -Math.sin(h0), rz = -Math.cos(h0);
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
  G.kartActive = true;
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
    const back = Math.floor(i / 2) * 5.2;
    slots.push({ x: p0[0] - co * back + rx * side, z: p0[1] - si * back + rz * side, h: h0 });
  }

  if (nHuman >= 2) {
    setSplitPlayers(nHuman, { x: p0[0], z: p0[1], h: h0, slots });
    p1Car = pl.car;
  } else {
    setSplitPlayers(1);
    const y0 = ground(slots[0].x, slots[0].z, 2.5).h;
    const c1 = makeCar({ type: 'mustang', col: [.82, .05, .05], x: slots[0].x, z: slots[0].z, y: y0, h: h0, state: 'park', gestolen: true });
    c1.hide = true;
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
    if (car) car.hide = true; // verberg gewone auto zodat echte 3D Go-Kart te zien is!
    const kartMesh = createKartMesh(KART_PALETTES[i % KART_PALETTES.length], i + 1);
    const ry = ground(slots[i].x, slots[i].z, 2.5).h;
    kartMesh.grp.position.set(slots[i].x, ry, slots[i].z);
    kartMesh.grp.rotation.y = h0;
    kartGrp.add(kartMesh.grp);
    racers.push({
      idx: i, isHuman, isAi: !isHuman,
      name: isHuman ? `P${i + 1}` : `AI ${i - nHuman + 1}`,
      car, kartMesh, x: slots[i].x, z: slots[i].z, y: ry, h: h0,
      v: 0, dist: 0, steer: 0, lap: 1, ptIdx: 0, progress: 0, rank: i + 1,
      coins: 0, item: null, spinT: 0, boostT: 0, starT: 0, shrinkT: 0, aiItemT: 4 + Math.random() * 4,
      finished: false, finishTime: 0,
    });
  }
  kartGrp.visible = true;
  kartState.racers = racers;
  ui.toast(`🏁 ${def.naam} (${nHuman}P) — 3, 2, 1, GO!`, 'kart');
}

export function stopKart(keepSplit = false) {
  kartState.active = false;
  G.kartActive = false;
  G.kartTrackPts = null;
  if (trackGrp) trackGrp.visible = false;
  if (kartGrp) kartGrp.visible = false;
  if (guideArrow) guideArrow.visible = false;
  if (starLight) starLight.intensity = 0;
  clearTrackObjects();
  clearAiRacers();
  if (p1Car) {
    p1Car.hide = false;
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

  // Animeer weg-pijlen en boost-pads vooruit
  if (roadArrowTex) roadArrowTex.offset.y -= dt * 0.9;
  if (padArrowTex) padArrowTex.offset.y -= dt * 2.2;
  // Update startlampen tijdens aftellen
  if (startLamps.length === 3) {
    const cd = kartState.countdown;
    for (let i = 0; i < 3; i++) {
      const m = startLamps[i].material;
      if (cd <= 0.01) m.color.setHex(0x22c55e);
      else if (cd <= 3 - i) m.color.setHex(cd <= 1.0 ? 0xfacc15 : 0xef4444);
      else m.color.setHex(0x334155);
    }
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
      if (r.idx === 0) { r.x = pl.x; r.y = pl.y; r.z = pl.z; r.h = pl.h; r.v = pl.v; r.steer = pl.steer || 0; r.dist = (r.dist || 0) + r.v * dt; }
      else {
        const sp = splitState.players[r.idx];
        if (sp) {
          r.x = sp.x; r.y = sp.y; r.z = sp.z; r.h = sp.h; r.v = sp.v; r.steer = sp.steer || 0; r.dist = (r.dist || 0) + r.v * dt;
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
      const dh = angDiff(r.h, th);
      r.steer = clamp(dh * 0.9, -0.5, 0.5);
      r.h += dh * Math.min(1, dt * 4.5);
      const leaderProg = Math.max(...kartState.racers.map(o => o.progress));
      const rubber = r.progress < leaderProg - 120 ? 1.12 : r.progress > leaderProg + 140 ? 0.88 : 1.0;
      const maxAi = 29 * rubber * (r.boostT > 0 ? 1.38 : 1.0) * (r.shrinkT > 0 ? 0.62 : 1.0) * (r.spinT > 0 ? 0.25 : 1.0);
      r.v += (maxAi - r.v) * Math.min(1, dt * 2.2);
      if (r.spinT > 0) r.h += dt * 7;
      r.x += Math.cos(r.h) * r.v * dt;
      r.z -= Math.sin(r.h) * r.v * dt;
      r.y = ground(r.x, r.z, r.y + 2.5).h;
      r.dist = (r.dist || 0) + r.v * dt;
      if (r.car) {
        r.car.x = r.x; r.car.y = r.y; r.car.z = r.z; r.car.h = r.h;
        r.car.v = r.v; r.car.dist = r.dist;
        cars.move(r.car);
      }
      if (r.item && (r.aiItemT -= dt) <= 0) { kartUseItem(r.idx); r.aiItemT = 4 + Math.random() * 5; }
    }

    // Synchroniseer 3D Go-Kart mesh + wielen + coureur + vlammen + ster/krimp effect
    if (r.kartMesh) {
      if (r.car) r.car.hide = true;
      const km = r.kartMesh, sc = r.shrinkT > 0 ? 0.58 : 1.0;
      km.grp.position.set(r.x, r.y, r.z);
      km.grp.rotation.set(-r.steer * 0.08, r.h, r.boostT > 0 ? 0.05 : 0, 'YXZ');
      km.grp.scale.setScalar(sc);
      for (const pv of km.pivots) pv.rotation.y = r.steer;
      for (let wi = 0; wi < km.wheels.length; wi++) {
        km.wheels[wi].rotation.z = -(r.dist || 0) / (wi < 2 ? 0.24 : 0.30);
      }
      km.steerWheel.rotation.z = r.steer * 1.8;
      km.driverGrp.rotation.x = -r.steer * 0.45;
      const driftOn = r.idx === 0 ? p0DriftT > 0.4 : (r.isHuman && (splitState.players[r.idx]?.driftT || 0) > 0.4);
      const showFlame = r.boostT > 0 || driftOn;
      for (const fl of km.flames) {
        fl.visible = showFlame;
        if (showFlame) {
          const dT = r.idx === 0 ? p0DriftT : (splitState.players[r.idx]?.driftT || 0);
          fl.material.color.setHex(r.boostT > 0 ? 0x38bdf8 : dT > 2.0 ? 0xc084fc : 0xfb923c);
          fl.scale.setScalar(0.85 + Math.sin(G.time * 40) * 0.22);
        }
      }
      if (r.starT > 0) {
        for (const bm of km.bodyMats) { bm.emissive.setHSL((G.time * 2.2) % 1, 1, 0.45); bm.emissiveIntensity = 0.85; }
      } else {
        for (const bm of km.bodyMats) { bm.emissiveIntensity = 0; }
      }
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

  // Zwevende 3D routepijl boven P1 in 1P Kart mode
  const r0 = kartState.racers[0];
  if (guideArrow && r0 && pts.length > 6 && splitState.count < 2) {
    guideArrow.visible = true;
    const ahead = pts[(r0.ptIdx + 7) % pts.length];
    guideArrow.position.set(r0.x, r0.y + 2.45 + Math.sin(G.time * 4.5) * 0.12, r0.z);
    guideArrow.rotation.y = Math.atan2(-(ahead[1] - r0.z), ahead[0] - r0.x);
  } else if (guideArrow) {
    guideArrow.visible = false;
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

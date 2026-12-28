// Lokale splitscreen voor 1 t/m 4 spelers op één scherm (toetsenbord + tot 4 controllers).
import * as T from 'three'; import * as S from 'three/tsl';
import { G, ground, clamp, angDiff } from '../../engine/kern/core.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { pl, enterCar, raakVast } from '../../engine/speler/player.js';
import { nearest, CARS } from '../../engine/wereld/net.js'; import { CLS } from '../../engine/kern/core.js';
import { input, readSplitInput } from '../../engine/kern/input.js';
import { sparks, puff } from '../../engine/effect/fx.js';
import { sfx } from '../../engine/geluid/audio.js';

const P_META = [
  { label: 'P1', color: '#ef4444', col: [.82, .05, .05], type: 'mustang', keys: [['Rijden', 'W A S D'], ['Driften', 'Spatie'], ['Voorwerp', 'F']] },
  { label: 'P2', color: '#3b82f6', col: [.05, .28, .88], type: 'tt', keys: [['Rijden', '← ↑ ↓ →'], ['Driften', '/'], ['Voorwerp', 'Enter']] },
  { label: 'P3', color: '#22c55e', col: [.06, .68, .22], type: 'merc', keys: [['Rijden', 'I J K L'], ['Driften', 'N'], ['Voorwerp', 'U']] },
  { label: 'P4', color: '#eab308', col: [.92, .72, .04], type: 'mini21', keys: [['Rijden', '8 4 5 6'], ['Driften', '0'], ['Voorwerp', '+']] },
];

export const splitState = {
  count: 1,
  players: [],
  cams: [],
  overviewCam: null,
};

let scene = null, splitBeeld = null; const maat = new T.Vector2();
let badges = [];
let overviewCam = null;
let hudEl = null;

function makeBadgeSprite(label, hex) {
  const c = document.createElement('canvas');
  c.width = 160; c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = hex;
  g.beginPath(); g.roundRect(14, 10, 132, 60, 26); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.stroke();
  g.font = '900 40px system-ui, -apple-system, sans-serif';
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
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
  for (const p of splitState.players) {
    if (p.idx > 0 && p.car) cars.del(p.car);
  }
  for (const b of badges) {
    scene?.remove(b);
    b.material?.map?.dispose?.();
    b.material?.dispose?.();
  }
  badges = [];
  splitState.players = [];
}

export function buildSplitScreen(sc) {
  scene = sc;
  hudEl = document.getElementById('split-hud');
  overviewCam = new T.PerspectiveCamera(58, 16 / 9, 1, 2200);
  splitState.overviewCam = overviewCam;
  G.splitCount = 1;
  G.splitRender = renderSplit;
}

export function setSplitPlayers(count = 1, opts = {}) {
  const n = clamp(count | 0, 1, 4);
  clearExtra();
  splitState.count = n;
  G.splitCount = n;
  document.body.classList.toggle('split', n >= 2);
  if (hudEl) hudEl.hidden = n < 2; G.kijkers = null;

  if (n <= 1) {
    splitState.cams = [];
    if (pl.car && opts.ensureP1Car) { /* keep */ }
    return splitState.players;
  }

  // Zorg dat P1 een auto heeft
  const bx = opts.x ?? pl.x, bz = opts.z ?? pl.z, bh = opts.h ?? pl.h;
  const by = ground(bx, bz, 2.5).h;
  if (pl.mode !== 'car' || !pl.car) {
    const c1 = makeCar({ type: P_META[0].type, col: P_META[0].col, x: bx, z: bz, y: by, h: bh, state: 'park', gestolen: true });
    cars.add(c1);
    enterCar(c1);
    pl.fp = false;
  } else {
    pl.car.x = bx; pl.car.z = bz; pl.car.y = by; pl.car.h = bh;
    pl.x = bx; pl.z = bz; pl.y = by; pl.h = bh; pl.v = 0; pl.vx = 0; pl.vz = 0;
  }
  if (opts.paintP1 !== false) pl.car.col = P_META[0].col;

  const cams = [];
  const players = [];
  const cos = Math.cos(bh), sin = -Math.sin(bh);
  const rx = -sin, rz = cos;

  for (let i = 0; i < n; i++) {
    const meta = P_META[i];
    const cam = new T.PerspectiveCamera(64, 16 / 9, 0.25, 4200);
    cams.push(cam);

    const side = (i % 2 === 0 ? -1.8 : 1.8);
    const back = Math.floor(i / 2) * 5.2;
    const sx = opts.slots?.[i]?.x ?? (bx - cos * back + rx * side);
    const sz = opts.slots?.[i]?.z ?? (bz - sin * back + rz * side);
    const sh = opts.slots?.[i]?.h ?? bh;
    const sy = ground(sx, sz, 2.5).h;

    let car;
    if (i === 0) {
      car = pl.car;
      car.x = sx; car.z = sz; car.y = sy; car.h = sh;
      pl.x = sx; pl.z = sz; pl.y = sy; pl.h = sh; pl.v = 0; pl.vx = 0; pl.vz = 0;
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
      x: sx, y: sy, z: sz, h: sh,
      vx: 0, vz: 0, v: 0, steer: 0,
      driftT: 0, driftDir: 0,
      boostT: 0, spinT: 0, starT: 0, shrinkT: 0,
      cam,
      badge,
      wasItem: false,
      wasDrift: false,
    });
  }

  splitState.players = players;
  splitState.cams = cams; G.kijkers = cams.slice(1).map(c => c.position);
  return players;
}

/** alleen de kijkers: n camera's zonder auto's, voor een modus die zelf rijdt */
export function zetKijkers(n) { clearExtra(); splitState.count = n; G.splitCount = n; document.body.classList.toggle('split', n >= 2); if (hudEl) hudEl.hidden = true; splitState.cams = n < 2 ? [] : Array.from({ length: n }, () => new T.PerspectiveCamera(64, 16 / 9, .25, 4200)); G.kijkers = n < 2 ? null : splitState.cams.slice(1).map(c => c.position); }

export function stopSplitScreen() {
  setSplitPlayers(1);
}

export const getSplitPlayers = () => splitState.players;

/** vast tegen een gevel of in het water: na een paar tellen sta je weer op de weg */
function redden(p, gas, dt) {
  const g = ground(p.x, p.z, p.y + 1), nat = p.idx > 0 && !g.deck && g.c === CLS.water; p.vast = nat || Math.abs(gas) > .3 && Math.abs(p.v) < 1.6 ? (p.vast || 0) + dt : 0; 
  // ook wie heen en weer steekt zonder weg te komen (6 s gas binnen 5 m) krijgt hulp
  if (!p.anker || Math.hypot(p.x - p.anker.x, p.z - p.anker.z) > 5) p.anker = { x: p.x, z: p.z, t: 0 }; else if (Math.abs(gas) > .3) p.anker.t += dt;
  if (p.vast < (nat ? .5 : 3) && p.anker.t < 6) return; p.vast = 0; p.anker = null;
  const q = nearest(p.x, p.z, CARS, 200); if (!q) return; if (G.time - (p.gered ?? -99) < 20) q.h += Math.PI; p.gered = G.time; // meteen weer vast: dan met de neus de andere kant op
  const o = p.idx ? p : pl; Object.assign(o, { x: q.x, z: q.z, h: q.h, y: ground(q.x, q.z, 1e9).h, v: 0, vx: 0, vz: 0 }); p.x = q.x; p.z = q.z; p.h = q.h; p.cam.userData.init = false; if (nat) sfx.splash?.();
}
export function updateSplitScreen(dt) {
  const n = splitState.count;
  if (n < 2) return;

  // Synchroniseer P1 met globale speler pl
  const p0 = splitState.players[0];
  if (p0) {
    p0.x = pl.x; p0.y = pl.y; p0.z = pl.z; p0.h = pl.h;
    p0.vx = pl.vx; p0.vz = pl.vz; p0.v = pl.v; p0.steer = pl.steer;
    p0.car = pl.car; redden(p0, input.y, dt);
    if (p0.badge) p0.badge.position.set(p0.x, p0.y + 2.55, p0.z);
    updateFollowCam(p0, p0.cam, dt);
  }

  // Update extra lokale spelers P2..P4 met arcade rijfysica + drift mini-turbo
  for (let i = 1; i < n; i++) {
    const p = splitState.players[i];
    if (!p) continue;
    const inp = readSplitInput(i); redden(p, inp.y, dt);
    if (p.spinT > 0) p.spinT = Math.max(0, p.spinT - dt);
    if (p.boostT > 0) p.boostT = Math.max(0, p.boostT - dt);
    if (p.starT > 0) p.starT = Math.max(0, p.starT - dt);
    if (p.shrinkT > 0) p.shrinkT = Math.max(0, p.shrinkT - dt);

    const co = Math.cos(p.h), si = -Math.sin(p.h);
    let vf = p.vx * co + p.vz * si;
    let vs = -p.vx * si + p.vz * co;

    const topMul = (p.boostT > 0 ? 1.48 : 1.0) * (p.starT > 0 ? 1.32 : 1.0) * (p.shrinkT > 0 ? 0.62 : 1.0) * (p.spinT > 0 ? 0.35 : 1.0);
    const maxV = 42 * topMul;
    const acc = (p.boostT > 0 ? 34 : 21) * (p.starT > 0 ? 1.25 : 1.0) * (p.shrinkT > 0 ? 0.68 : 1.0);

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
      p.driftT = 0; p.driftDir = 0;
      vs *= Math.exp(-7.5 * dt);
    }
    p.wasDrift = drifting;

    const turnRate = (drifting ? 2.55 : 2.15) * clamp(Math.abs(vf) / 10, 0.25, 1.0) * (vf >= 0 ? 1 : -1);
    p.steer = -inp.x * 0.42;
    if (p.spinT > 0) p.h += dt * 7.2;
    else p.h -= inp.x * turnRate * dt;

    const nco = Math.cos(p.h), nsi = -Math.sin(p.h);
    p.vx = nco * vf - nsi * vs;
    p.vz = nsi * vf + nco * vs;

    const tmp = { x: p.x + p.vx * dt, z: p.z + p.vz * dt };
    const hit = raakVast(tmp, 1.25, p.y, 1.6);
    if (hit) { p.vx *= 0.62; p.vz *= 0.62; }
    p.x = tmp.x; p.z = tmp.z;
    p.y = ground(p.x, p.z, p.y + 2.5).h;
    p.v = vf;

    if (p.car) {
      p.car.x = p.x; p.car.y = p.y; p.car.z = p.z; p.car.h = p.h;
      p.car.steer = p.steer; p.car.v = p.v; p.car.dist = (p.car.dist || 0) + Math.abs(p.v) * dt;
      p.car.brake = inp.y < -0.1 && vf > 2;
      cars.move(p.car);
    }
    if (p.badge) p.badge.position.set(p.x, p.y + 2.55, p.z);
    updateFollowCam(p, p.cam, dt);
  }

  // Kart-tegen-kart botsing
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = splitState.players[i], b = splitState.players[j];
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d > 0.01 && d < 2.65) {
        const push = (2.65 - d) * 0.5, nx = dx / d, nz = dz / d;
        if (i === 0) { pl.x -= nx * push; pl.z -= nz * push; pl.vx -= nx * 3; pl.vz -= nz * 3; }
        else { a.x -= nx * push; a.z -= nz * push; a.vx -= nx * 3; a.vz -= nz * 3; }
        b.x += nx * push; b.z += nz * push; b.vx += nx * 3; b.vz += nz * 3;
      }
    }
  }

  if (G.gameMode === 'split') tikStap(dt);
  // Live overview camera voor 3P kwadrant 4
  if (n === 3 && overviewCam && p0) {
    overviewCam.position.set(p0.x, p0.y + 115, p0.z + 55);
    overviewCam.lookAt(p0.x, p0.y, p0.z);
  }
}

// ---- tikkertje: raak een ander en hij is hem. Wie na drie minuten het kortst hem was, wint
const RONDE = 180; export const tik = { t: 0, hem: 0, vrij: 0, tijd: [], uit: null };
function tikStap(dt) {
  const L = splitState.players, n = L.length; if (n < 2) return;
  if (tik.tijd.length !== n) Object.assign(tik, { t: -4, hem: Math.random() * n | 0, vrij: 0, tijd: Array(n).fill(0), uit: null });
  tik.t += dt; if (tik.uit) { if (tik.t > 9) tik.tijd = []; return; }
  if (tik.t < 0) return; if (tik.t - dt < 0) sfx.countdown?.(true);
  tik.vrij = Math.max(0, tik.vrij - dt); if (!tik.vrij) tik.tijd[tik.hem] += dt;
  const h = L[tik.hem]; if (!tik.vrij) for (const p of L) if (p !== h && Math.hypot(p.x - h.x, p.z - h.z) < 3.4) { tik.hem = p.idx; tik.vrij = 3; sparks((p.x + h.x) / 2, p.y + 1, (p.z + h.z) / 2, 30); sfx.hit?.(.8); break; }
  if (tik.t >= RONDE) { const o = tik.tijd.map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]); tik.uit = o.map(q => q[1]); tik.t = 0; sfx.win?.(); }
}
/** wat er per speler in beeld staat: rol, resttijd en een pijl naar wie ertoe doet */
function tikHud(p) {
  const n = splitState.players.length, klok = t => `${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`; if (tik.tijd.length !== n) return '';
  if (tik.uit) { const i = tik.uit.indexOf(p.idx); return `<div class="sp-tik"><b>${i ? `${i + 1}e` : 'Gewonnen!'}</b><span>${Math.round(tik.tijd[p.idx])} tellen hem geweest</span></div>`; }
  if (tik.t < 0) return `<div class="sp-tik"><b>${Math.ceil(-tik.t)}</b><span>${tik.hem === p.idx ? 'Jij bent hem' : 'Rijd weg!'}</span></div>`;
  const ik = tik.hem === p.idx; let o = splitState.players[tik.hem]; if (ik) { let bd = 1e9; for (const q of splitState.players) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (q !== p && d < bd) { bd = d; o = q; } } }
  const a = Math.atan2(-(o.z - p.z), o.x - p.x) - p.h;
  return `<div class="sp-tik${ik ? ' hem' : ''}"><i style="transform:rotate(${(-a * 57.3).toFixed(0)}deg)"></i><b>${ik ? (tik.vrij ? `Wacht ${Math.ceil(tik.vrij)}` : 'Tik iemand') : 'Rijd weg!'}</b><span>${Math.round(Math.hypot(o.x - p.x, o.z - p.z))} m</span></div><div class="sp-tijd">${klok(RONDE - tik.t)}</div>`;
}

function updateFollowCam(p, cam, dt) {
  const dist = 7.4 + clamp(Math.abs(p.v) * 0.08, 0, 2.8);
  const co = Math.cos(p.h), si = -Math.sin(p.h);
  const tx = p.x - co * dist, tz = p.z - si * dist, ty = p.y + 3.45;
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

/** Multi-viewport WebGPU/WebGL renderfunctie aangeroepen vanuit render.js teken(R). */
function renderSplit(R) {
  const n = splitState.count;
  if (n < 2) return false;
  const r = R.r, W = innerWidth, H = innerHeight;
  const prevTM = r.toneMapping, prevExp = r.toneMappingExposure, prevAC = r.autoClear;

  const topY = 0, botY = Math.floor(H / 2); // in een tekendoel ligt y = 0 boven
  // Bereken viewports afgestemd op WebGPU (y=0 boven) vs WebGL (y=0 onder) zodat P1 altijd linksboven/boven staat
  const rects = n === 2
    ? [
        [0, topY, W, Math.ceil(H / 2), splitState.cams[0]], // boven = P1
        [0, botY, W, Math.floor(H / 2), splitState.cams[1]], // onder = P2
      ]
    : [
        [0, topY, Math.floor(W / 2), Math.ceil(H / 2), splitState.cams[0]],                 // linksboven = P1
        [Math.floor(W / 2), topY, Math.ceil(W / 2), Math.ceil(H / 2), splitState.cams[1]], // rechtsboven = P2
        [0, botY, Math.floor(W / 2), Math.floor(H / 2), splitState.cams[2]],                 // linksonder = P3
        [Math.floor(W / 2), botY, Math.ceil(W / 2), Math.floor(H / 2), n === 4 ? splitState.cams[3] : overviewCam], // rechtsonder = P4 of Overzicht
      ];

  // Teken in hetzelfde doel als het gewone beeld: dan zijn alle materialen al klaar en begint gedeeld scherm zonder stilstand
  const ps = R.pass, dpr = r.getPixelRatio(), rt = ps.renderTarget, mrt = ps.getMRT(), rt0 = r.getRenderTarget(), m0 = r.getMRT();
  r.getDrawingBufferSize(maat); ps.setSize(maat.x, maat.y);
  splitBeeld ||= Object.assign(new T.RenderPipeline(r, S.Fn(() => { // zelfde kleur en contrast als het gewone beeld
    const c = S.renderOutput(S.texture(ps.getTexture('output')), T.AgXToneMapping, T.SRGBColorSpace).rgb.toVar(), l = S.luminance(c), g = S.max(S.vec3(0), S.mix(S.vec3(l), c, S.smoothstep(.05, .45, l).mul(.22).add(1.12))).toVar();
    return S.vec4(S.mix(g, g.mul(g).mul(S.vec3(3).sub(g.mul(2))), .62).mul(S.vec3(1.02, 1, .975)), 1); })()), { outputColorTransform: false });
  r.setRenderTarget(rt); r.setMRT(mrt); r.autoClear = false; rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height); r.clear(); rt.scissorTest = true; // de vakken overlappen niet: één keer wissen is genoeg

  // Hide own badge while rendering own viewport so it never blocks camera
  for (const [vx, vy, vw, vh, cam] of rects) {
    if (!cam || vw <= 0 || vh <= 0) continue;
    const owner = splitState.players.find(p => p.cam === cam);
    if (owner?.badge) owner.badge.visible = false;
    cam.aspect = vw / vh;
    cam.updateProjectionMatrix();
    rt.viewport.set(vx * dpr, vy * dpr, vw * dpr, vh * dpr); rt.scissor.copy(rt.viewport);
    r.render(R.scene, cam);
    if (owner?.badge) owner.badge.visible = true;
  }

  rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height); rt.scissor.copy(rt.viewport); r.setMRT(m0); r.setRenderTarget(rt0); r.autoClear = prevAC;
  r.toneMappingExposure = .88; splitBeeld.render();
  r.toneMapping = prevTM;
  r.toneMappingExposure = prevExp;
  return true;
}

export function splitHudUpdate(kartInfoFn = null) {
  if (!hudEl) hudEl = document.getElementById('split-hud');
  if (!hudEl) return;
  const n = splitState.count;
  if (n < 2) { hudEl.hidden = true; return; }
  hudEl.hidden = false;
  hudEl.className = n === 2 ? 'split-2' : 'split-4';

  const slots = [];
  for (let i = 0; i < (n === 2 ? 2 : 4); i++) {
    const p = splitState.players[i];
    if (!p) {
      slots.push(`<div class="sp-pane sp-ov"><span class="sp-badge" style="background:#0ea5e9">LIVE OVERZICHT</span></div>`);
      continue;
    }
    const kmh = Math.round(Math.abs(p.v || 0) * 3.6);
    const ki = kartInfoFn ? kartInfoFn(i) : null;
    const itemBox = ki?.item ? `<div class="sp-item">${ki.item.icon}<small>${ki.item.naam}</small></div>` : `<div class="sp-item empty">?</div>`;
    const driftPct = clamp((ki?.driftT ?? p.driftT) / 2.1, 0, 1);
    const driftCol = (ki?.driftT ?? p.driftT) > 2.0 ? '#c084fc' : (ki?.driftT ?? p.driftT) > 1.2 ? '#fb923c' : '#38bdf8';
    slots.push(
      `<div class="sp-pane">` +
        `<div class="sp-top">` +
          `<span class="sp-badge" style="background:${p.color}">${p.label}</span>` +
          (ki ? `<span class="sp-rank">${ki.rank}e/${ki.total}</span><span class="sp-lap">R ${ki.lap}/${ki.laps}</span><span class="sp-coin">${ki.coins} munten</span>` : '') +
        `</div>` +
        (ki ? itemBox : G.gameMode === 'split' ? tikHud(p) : '') +
        `<div class="sp-bot">` +
          `<span class="sp-keys">${p.keys.slice(0, ki ? 3 : 2).map(([t, k]) => `${t} ${k.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}`).join(' ')}</span>` +
          `<div class="sp-spd"><b>${kmh}</b><small>km/u</small></div>` +
        `</div>` +
        (driftPct > 0.05 ? `<div class="sp-drift"><s style="background:${driftCol};transform:scaleX(${driftPct.toFixed(2)})"></s></div>` : '') +
      `</div>`
    );
  }
  hudEl.innerHTML = slots.join('');
}

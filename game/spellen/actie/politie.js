// Politie die je achtervolgt (1–5 sterren, surveillances, interventie-eenheden, wegblokkades).
import { STAD } from '../../engine/kern/stad.js';
import { puntLamp, spotLamp } from '../../engine/beeld/licht.js';
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, rand, ground, collide, rayWalls, clamp, lerp, angDiff } from '../../engine/kern/core.js';
import { GB, propMat, TYPES } from '../../engine/bouw/geo.js';
import { poles } from '../../engine/wereld/props.js';
import { slaOm } from '../../engine/effect/sloop.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { nearest, navigate, nearSegs, CARS, lights, signal } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { inside } from '../../engine/wereld/shops.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks, spoorWiel, wisWiel } from '../../engine/effect/fx.js';

const $ = i => document.getElementById(i);
const pick = a => a[(Math.random() * a.length) | 0];

export const politieAutos = [];
export const wegblokkades = [];
export const hetePlek = { x: 0, z: 0, t: 0, r: 55 };
export const heli = { active: false, x: 0, y: 40, z: 0, h: 0, ang: 0 };

let scene = null;
let heat = 0,
  coolT = 0,
  escape = 0,
  busted = 0;
let lightB = null,
  lightR = null;
let heliG = null,
  heliMain = null,
  heliTail = null,
  heliSpot = null,
  heliRed = null,
  heliBlue = null;
let spawnT = 1.5,
  blockT = 8,
  lastHeatToast = 0,
  lastStar = 0;
let barrierGeo = null;
const redCd = new Map();

const MAX_HEAT = 5;
const MSG_SLOOP = [
  'Vernieling van gemeentelijk eigendom!',
  'Die lantaarnpaal had nog maar twintig jaar te gaan!',
  'Meldkamer: verdachte ruimt de straatmeubilair-inventaris op',
  'Verkeersborden tellen ook als overheidseigendom!',
];
const MSG_START = [
  `Meldkamer ${STAD.naam}: een surveillancewagen kijkt mee`,
  'Politie gealarmeerd! Zwaailicht gaat aan',
  `Meerdere eenheden opgeroepen in ${STAD.naam}!`,
  'Wegversperringen! De snelle interventie-eenheid rijdt mee',
  `Meest gezocht in ${STAD.naam}! Alles rijdt uit!`,
];

export const NO_POLICE_MODES = new Set([
  'vrij',
  'politie',
  'vliegen',
  'drone',
  'zombie',
  'ov',
  'brandweer',
  'ambulance',
  'kart',
  'split',
  'sloop',
  'race',
]);
export const isPolitieEnabled = () => G.politieEnabled !== false;
export const wanted = () => heat;
export function neemPolitieAuto(c) {
  const i = politieAutos.indexOf(c);
  if (i >= 0) politieAutos.splice(i, 1);
  c.chase = false;
  c.path = null;
  c.state = 'park';
  c.nood = 1;
}
export function setPolitieEnabled(on, toast = false) {
  const v = !!on;
  G.politieEnabled = v;
  const chk = $('s-politie');
  if (chk) chk.checked = v;
  if (!v) {
    resetPolitie();
    for (let i = politieAutos.length - 1; i >= 0; i--) {
      const c = politieAutos[i];
      if (!c.driven) verwijderCop(c);
    }
  }
  if (toast) ui.toast(v ? 'De politie let weer op' : 'De politie doet even niet mee', 'poltog');
  return v;
}

export function buildPolitie(sc) {
  scene = sc;
  G.heatUp = heatUp;
  G.setPolitieEnabled = setPolitieEnabled;
  if (G.politieEnabled === undefined) G.politieEnabled = false;
  lightB = puntLamp(0x1a66ff, 26, 1.5);
  lightR = puntLamp(0xff2233, 24, 1.5);
  scene.add(lightB, lightR);

  // rood-witte afzettingshekken voor wegblokkades
  const b = new GB().mat(0.45, 0.15);
  for (let i = -3; i <= 3; i++) {
    b.col(i & 1 ? [0.92, 0.92, 0.92] : [0.85, 0.04, 0.03])
      .at(i * 0.34, 0.82, 0)
      .box(0.34, 0.24, 0.08);
  }
  b.col([0.28, 0.29, 0.3]).mat(0.4, 0.6);
  b.at(-1.05, 0.48, 0).box(0.06, 0.96, 0.12);
  b.at(1.05, 0.48, 0).box(0.06, 0.96, 0.12);
  b.col([1, 0.52, 0.04]).mat(0.25, 0, 2);
  b.at(-1.05, 1.04, 0).sph(0.07, 8, 6);
  b.at(1.05, 1.04, 0).sph(0.07, 8, 6);
  barrierGeo = b.build();

  // Nederlandse politiehelikopter Airbus EC135/H135 "Zulu" (wit + koningsblauw + 2019 OOV helderrood)
  const hg = new T.Group();
  const body = new GB().mat(0.3, 0.25);
  body.col([0.9, 0.91, 0.92]).at(0, 0, 0).box(1.7, 1.35, 3.8); // cabine
  body.col([0.004, 0.058, 0.35]).at(0, -0.26, 0.08).box(1.74, 0.54, 3.86); // donkerblauw onderdek
  body.col([0.78, 0.014, 0.009]).at(0, 0.06, 0.2, 0.32, 0, 0).box(1.76, 0.2, 2.2); // schuine rode OOV-baan
  body.col([0.004, 0.058, 0.35]).at(0, 0.18, -0.55, 0.32, 0, 0).box(1.76, 0.2, 2.1); // schuine blauwe OOV-baan
  body.col([0.04, 0.08, 0.14]).mat(0.08, 0.6).at(0, 0.2, 1.48).box(1.48, 0.72, 1.15); // cockpitruit
  body.col([0.9, 0.91, 0.92]).mat(0.3, 0.25).at(0, 0.15, -3.4).box(0.48, 0.48, 3.4); // staartboom
  body.col([0.78, 0.014, 0.009]).at(0, 0.15, -2.5).box(0.5, 0.16, 1.3); // rode staartstreep
  body.col([0.004, 0.058, 0.35]).at(0, 0.62, -4.95).box(0.16, 1.25, 0.62); // staartvin
  for (const s of [-0.95, 0.95]) {
    body.col([0.14, 0.15, 0.16]).mat(0.5, 0.5).at(s, -0.98, 0.2).box(0.12, 0.12, 3.6); // ski
    body.at(s, -0.72, -0.7).box(0.08, 0.55, 0.08).at(s, -0.72, 0.9).box(0.08, 0.55, 0.08);
  }
  hg.add(new T.Mesh(body.build(), propMat()));
  const rotMat = new T.MeshStandardMaterial({ color: 0x181b20, roughness: 0.4, metalness: 0.6 });
  heliMain = new T.Group();
  heliMain.position.set(0, 0.92, 0);
  const bl1 = new T.Mesh(new T.BoxGeometry(9.6, 0.06, 0.28), rotMat);
  const bl2 = new T.Mesh(new T.BoxGeometry(0.28, 0.06, 9.6), rotMat);
  heliMain.add(bl1, bl2);
  hg.add(heliMain);
  heliTail = new T.Mesh(new T.BoxGeometry(0.08, 1.65, 0.18), rotMat);
  heliTail.position.set(0.28, 0.3, -5.0);
  hg.add(heliTail);
  heliRed = puntLamp(0x1264ff, 18, 1.5);
  heliRed.position.set(-0.6, -0.7, -1.2);
  hg.add(heliRed);
  heliBlue = puntLamp(0x1678ff, 18, 1.5);
  heliBlue.position.set(0.6, -0.7, -1.2);
  hg.add(heliBlue);
  heliSpot = spotLamp(0xfff6dc, 95, 0.34, 0.45, 1.2);

  scene.add(heliSpot, heliSpot.target);
  hg.visible = false;
  heliG = hg;
  scene.add(hg);

  haak('gesloopt', (o, sp) => {
    const k = o.breek?.soort === 'lamp' || o.breek?.soort === 'verkeerslicht' ? 0.48 : 0.28;
    heatUp(k, pick(MSG_SLOOP));
    if (S.sloop === undefined) S.sloop = 0;
    S.sloop++;
    if (S.sloop === 3) G.nieuws?.(`Melding: verdachte rijdt lantaarnpalen omver in ${STAD.naam}.`);
    else if (S.sloop === 5) G.nieuws?.('Gemeentewerken vraagt extra palen aan: al 5 objecten gesloopt!');
    if (S.sloop >= 10) G.egg?.('sloper');
  });
}

function updateStars() {
  const el = $('stars');
  if (!el) return;
  const n = Math.ceil(heat);
  el.textContent = n > 0 ? '★'.repeat(n) + '☆'.repeat(MAX_HEAT - n) : '';
  el.classList.toggle('hot', n >= 2);
}

/** verhoog politie-heat (0..5) */
export function heatUp(k, why = '', geweld = false) {
  why = why && why[0].toUpperCase() + why.slice(1);
  if (!isPolitieEnabled() || inside.on) return;
  // zitten ze al achter je aan, dan tellen kleine dingen (paaltje, stoep, te hard) nog maar voor een kwart: anders heb je binnen twintig tellen vijf sterren
  if (heat >= 1 && k < 0.7 && !geweld) k *= 0.25;
  const o = Math.ceil(heat);
  heat = clamp(heat + k, 0, MAX_HEAT);
  coolT = Math.max(coolT, 10);
  escape = 0;
  zoek.t = Math.min(zoek.t, -11); // er is gebeld: de meldkamer weet even precies waar je bent
  const n = Math.ceil(heat);
  if (n > (S.maxHeat || 0)) {
    S.maxHeat = n;
    save();
  }
  updateStars();

  if (n > o && G.time - lastHeatToast > 1.8) {
    lastHeatToast = G.time;
    const msg = MSG_START[n - 1] || '';
    ui.toast(why ? `${why.replace(/[.!]?$/, '.')} ${msg}` : msg, 'pol');
    G.nieuws?.(
      n >= 5
        ? `BREKEND: 5-sterren klopjacht in ${STAD.naam}! Alle eenheden uitgerukt.`
        : n === 3
          ? `Politiehelikopter cirkelt nu boven ${STAD.naam}!`
          : n === 4
            ? 'Politie plaatst wegblokkades na wilde achtervolging!'
            : why || msg
    );
    if (n >= 2 && lastStar < 2) sfx.checkpoint?.();
  } else if (why && n >= 1 && G.time - lastHeatToast > 6) {
    lastHeatToast = G.time;
    ui.toast(why, 'polw');
  }
  lastStar = n;
}

/** een spel mag hier zijn eigen uitslag hangen: gepakt(sterren, boete) geeft true als het de melding zelf doet, ontsnapt(sterren, beloning) mag de tekst geven */
export const politieHaken = { gepakt: null, ontsnapt: null };
/** de sterren lopen op zonder dat de meldkamer weet waar je bent (heatUp doet dat wel) */
export function klimOp(k) {
  if (!isPolitieEnabled() || heat <= 0) return;
  const o = Math.ceil(heat);
  heat = clamp(heat + k, 0, MAX_HEAT);
  const n = Math.ceil(heat);
  if (n <= o) return;
  if (n > (S.maxHeat || 0)) {
    S.maxHeat = n;
    save();
  }
  lastStar = n;
  updateStars();
  ui.toast(`Nog een ster: je blijft te lang in beeld. ${MSG_START[n - 1]}`, 'pol');
  if (n === 2) sfx.checkpoint?.();
}

/** waar de politie jou het laatst zag: t = tellen sinds iemand je zag, r = hoe ruim ze daaromheen zoeken */
export const zoek = { x: 0, z: 0, t: 0, r: 0 };
/** kijkt niemand meer naar je, dan zoeken ze rond de laatste plek */
export const zoektNog = () => heat > 0 && zoek.t > 2.5;
let kijkBeurt = 0;
const ziet = (x, y, z, ver) =>
  Math.hypot(x - pl.x, z - pl.z) < ver && rayWalls(pl.x, pl.y + 1.4, pl.z, x, y, z) >= 0.98;
/** elk beeld kijkt één wagen of de helikopter of hij je ziet; muren en huizen houden het zicht tegen */
function kijkUit(dt) {
  const wie = politieAutos.filter(c => c.chase && !c.driven),
    n = wie.length + (heli.active ? 1 : 0),
    was = zoektNog();
  zoek.t += dt;
  if (n && !inside.on) {
    const i = kijkBeurt++ % n,
      c = wie[i];
    if (c ? ziet(c.x, c.y + 1.4, c.z, 100) : Math.abs(pl.v) > 4 && ziet(heli.x, heli.y, heli.z, 46)) zoek.t = 0;
  } // van boven valt alleen op wat beweegt: blijf je stil staan uit het zicht van de wagens, dan kom je ook bij drie sterren weg
  if (zoek.t < 0.5) {
    zoek.x = pl.x;
    zoek.z = pl.z;
  }
  zoek.r = clamp(22 + zoek.t * 7, 22, 150);
  if (zoektNog() !== was) {
    $('stars')?.classList.toggle('zoekt', !was);
    ui.toast(was ? 'Ze hebben je weer gezien' : 'Ze zijn je kwijt. Blijf uit de cirkel op de kaart', 'polzoek');
  }
}
/** kies een voertuigtype voor een nieuwe politie-eenheid (80% opvallend OOV, 20% onopvallend VROS) */
function kiesCopType(rol, star) {
  if (rol === 'interceptor' || (star >= 3 && Math.random() < 0.35)) {
    const t = Math.random() < 0.35 ? 'etron' : Math.random() < 0.5 ? 'merc' : 'tesla';
    const stealth = Math.random() < 0.2;
    return {
      type: t,
      col: stealth ? [0.02, 0.035, 0.09] : [0.9, 0.91, 0.92],
      bel: stealth ? -1 : 9,
      vmax: 43,
      acc: 10.5,
      kit: stealth ? null : 'balk',
      inter: 1,
    };
  }
  if (rol === 'me' || (star >= 4 && Math.random() < 0.22)) {
    return { type: 'sprinter', col: [0.9, 0.91, 0.92], bel: 9, vmax: 30, acc: 7.2, kit: 'balk', me: 1 };
  }
  return { type: 'gran', col: [0.9, 0.91, 0.92], bel: 9, vmax: star >= 3 ? 38 : 34, acc: 8.8, kit: 'balk' };
}

/** zoek een veilig spawn-punt op het wegennet rond de speler */
function vindSpawn(rMin, rMax, vooruit = false) {
  const fhx = Math.cos(pl.h),
    fhz = -Math.sin(pl.h);
  const mid = zoektNog() ? zoek : pl,
    e = G.R?.cam.matrixWorld.elements;
  for (let t = 0; t < 24; t++) {
    let a = Math.random() * Math.PI * 2;
    if (vooruit) a = Math.atan2(fhz, fhx) + (Math.random() - 0.5) * 1.1;
    const r = lerp(rMin, rMax, Math.random());
    const x = mid.x + Math.cos(a) * r,
      z = mid.z + Math.sin(a) * r;
    if (rand(x, z) < -30) continue;
    const q = nearest(x, z, CARS, 45);
    if (!q) continue;
    const d = Math.hypot(q.x - pl.x, q.z - pl.z);
    if (d < rMin * 0.75) continue;
    // nooit zomaar in beeld verschijnen: niet in de kijkrichting als er niets tussen staat
    if (
      e &&
      -e[8] * (q.x - pl.x) - e[10] * (q.z - pl.z) > d * 0.45 &&
      rayWalls(pl.x, pl.y + 2, pl.z, q.x, (q.y || pl.y) + 1.5, q.z) >= 0.98
    )
      continue;
    let vrij = true;
    cars.near(q.x, q.z, 9, o => {
      if (Math.hypot(o.x - q.x, o.z - q.z) < 7) vrij = false;
    });
    if (vrij) return q;
  }
  return null;
}

function spawnCop(chase, rol = 'patrol') {
  if (!scene) return null;
  const star = Math.ceil(heat);
  const q = vindSpawn(chase ? 105 : 110, chase ? 190 : 260, chase && Math.random() < 0.55);
  if (!q) return null;
  const spec = kiesCopType(rol, star);
  const c = makeCar({
    type: spec.type,
    col: spec.col,
    bel: spec.bel,
    kit: spec.kit,
    x: q.x,
    z: q.z,
    y: ground(q.x, q.z, q.y + 1).h,
    h: q.h,
    v: chase ? 14 : 9,
    vx: Math.cos(q.h) * (chase ? 14 : 9),
    vz: -Math.sin(q.h) * (chase ? 14 : 9),
    state: 'cop',
    nood: chase ? 1 : 0,
    chase,
    vmax: spec.vmax,
    acc: spec.acc,
    inter: spec.inter || 0,
    me: spec.me || 0,
    path: null,
    pi: 0,
    pt: Math.random() * 0.5,
    stuck: 0,
    rev: 0,
    lastP: { x: q.x, z: q.z },
    patGoal: null,
    rolIdx: politieAutos.length % 4,
    steer: 0,
    bvx: 0,
    bvz: 0,
    bspin: 0,
    stun: 0,
  });
  cars.add(c);
  politieAutos.push(c);
  return c;
}

function verwijderCop(c) {
  cars.del(c);
  const i = politieAutos.indexOf(c);
  if (i >= 0) politieAutos.splice(i, 1);
}

/** zet een wegblokkade op ~135 m vóór de speler */
function spawnWegblokkade() {
  if (!scene || wegblokkades.length >= 2) return;
  const fhx = Math.cos(pl.h),
    fhz = -Math.sin(pl.h);
  const q = nearest(pl.x + fhx * 135, pl.z + fhz * 135, k => k <= 3, 55);
  if (!q) return;
  if (Math.hypot(q.x - pl.x, q.z - pl.z) < 75) return;
  const y = ground(q.x, q.z, q.y + 1).h;
  const nx = -Math.sin(q.h),
    nz = -Math.cos(q.h); // dwars op de rijrichting
  const blok = { x: q.x, z: q.z, y, h: q.h, cars: [], meshes: [], t: 0 };

  for (const side of [-3.6, 3.6]) {
    const cx = q.x + nx * side,
      cz = q.z + nz * side;
    const cc = makeCar({
      type: Math.random() < 0.5 ? 'sprinter' : 'gran',
      col: [0.86, 0.87, 0.88],
      bel: 9,
      kit: 'balk',
      nood: 1,
      x: cx,
      z: cz,
      y: ground(cx, cz, y + 1).h,
      h: q.h + Math.PI / 2 + (side > 0 ? 0.22 : -0.22),
      state: 'park',
      block: 1,
      v: 0,
      vx: 0,
      vz: 0,
    });
    cars.add(cc);
    blok.cars.push(cc);
  }
  for (const off of [-1.2, 1.2]) {
    const m = new T.Mesh(barrierGeo, propMat());
    m.position.set(q.x + nx * off, y, q.z + nz * off);
    m.rotation.y = q.h + Math.PI / 2;
    m.castShadow = true;
    scene.add(m);
    blok.meshes.push(m);
  }
  wegblokkades.push(blok);
  // bij 5 sterren: spijkermat 7 m vóór de blokkade met een gegarandeerd ontsnappingsgat van 3,2 m
  if (Math.ceil(heat) >= 5) {
    const gapSide = Math.random() < 0.5 ? -1 : 1; // linkse of rechtse doorgang blijft vrij
    const sx = q.x - Math.cos(q.h) * 7,
      sz = q.z + Math.sin(q.h) * 7;
    const stripOff = -gapSide * 1.4; // mat dekt één rijstrook/midden, laat >= 3.2m langs gapSide vrij
    const sm = new T.Mesh(
      new T.BoxGeometry(3.8, 0.08, 0.48),
      new T.MeshStandardMaterial({ color: 0xffd01a, roughness: 0.5, metalness: 0.6 })
    );
    sm.position.set(
      sx + nx * stripOff,
      ground(sx + nx * stripOff, sz + nz * stripOff, y + 1).h + 0.05,
      sz + nz * stripOff
    );
    sm.rotation.y = q.h + Math.PI / 2;
    scene.add(sm);
    blok.meshes.push(sm);
    blok.spike = { x: sm.position.x, z: sm.position.z, nx, nz, w: 1.9, hit: false };
  }
  ui.toast(
    Math.ceil(heat) >= 5
      ? 'Wegversperring met spijkermat! Kies het vrije gat!'
      : 'Verderop staat een wegversperring. Zoek het gat',
    'blok'
  );
}

function ruimBlok(b) {
  for (const cc of b.cars) if (!cc.driven) cars.del(cc);
  for (const m of b.meshes) scene?.remove(m);
}

export function resetPolitie() {
  heat = 0;
  coolT = 0;
  escape = 0;
  busted = 0;
  lastStar = 0;
  G.wantedLevel = 0;
  updateStars();
  for (const b of wegblokkades) ruimBlok(b);
  wegblokkades.length = 0;
  for (const c of [...politieAutos]) {
    if (c.driven) continue;
    c.chase = false;
    c.nood = 0;
    c.path = null;
  }
  zoek.t = 0;
  $('stars')?.classList.remove('zoekt');
  G.sireneVol = 0;
  G.heliVol = 0;
  if (lightB) lightB.intensity = 0;
  if (lightR) lightR.intensity = 0;
  if (heliG) heliG.visible = false;
  if (heliSpot) heliSpot.intensity = 0;
  heli.active = false;
}

/** stuur één politieauto (surveillance of actieve achtervolging) */
function updateCop(c, dt, idx, star) {
  if (c.driven) return; // speler rijdt zelf in deze politieauto!

  const dxP = pl.x - c.x,
    dzP = pl.z - c.z,
    dP = Math.hypot(dxP, dzP);
  if (dP > 360) {
    if (heat >= 1 && c.chase) {
      // tactisch herpositioneren dichterbij in plaats van verdwijnen
      const q = vindSpawn(110, 175, true);
      if (q) {
        c.x = q.x;
        c.z = q.z;
        c.y = ground(q.x, q.z, q.y + 1).h;
        c.h = q.h;
        c.v = 14;
        c.vx = Math.cos(q.h) * 14;
        c.vz = -Math.sin(q.h) * 14;
        c.path = null;
        c.stuck = 0;
        c.rev = 0;
        cars.move(c);
      } else verwijderCop(c);
    } else verwijderCop(c);
    return;
  }

  // reactie op speler tijdens rustige surveillance
  if (!c.chase && dP < 36 && pl.mode === 'car' && Math.abs(pl.v) > 25 && !inside.on) {
    heatUp(1.1, 'Met veel te hoge snelheid langs de politie!');
  }

  // stun / aanrijding verwerken
  if (c.stun > 0) {
    wisWiel(`cop-${idx}-L`);
    wisWiel(`cop-${idx}-R`);
    c.stun -= dt;
    c.vx += c.bvx;
    c.vz += c.bvz;
    c.bvx = c.bvz = 0;
    c.h += (c.bspin || 0) * dt;
    c.bspin *= Math.exp(-dt * 4);
    const drag = Math.exp(-dt * 2.8);
    c.vx *= drag;
    c.vz *= drag;
    c.v = Math.hypot(c.vx, c.vz);
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    collide(c, 0.95, c.y, 1.3, undefined, true);
    c.y = lerp(c.y, ground(c.x, c.z, c.y + 1).h, Math.min(1, dt * 12));
    cars.move(c);
    return;
  }
  c.bvx = c.bvz = c.bspin = 0;

  // doel bepalen
  let tx = pl.x,
    tz = pl.z,
    targetSpeed = c.chase ? c.vmax * (0.86 + star * 0.035) : 11.5;
  if (c.chase) {
    c.nood = 1;
    const zoekt = zoektNog();
    if (zoekt && (!c.zp || c.zpT < G.time || Math.hypot(c.zp[0] - c.x, c.zp[1] - c.z) < 16)) {
      const a = Math.random() * 6.28,
        q = Math.sqrt(Math.random()) * zoek.r;
      c.zp = [zoek.x + Math.cos(a) * q, zoek.z + Math.sin(a) * q];
      c.zpT = G.time + 11;
      c.path = null;
    } else if (!zoekt) c.zp = null;
    if (!(c.recht > G.time)) {
      c.recht = G.time + 0.4;
      c.vrij = !zoekt && dP <= 60 && rayWalls(c.x, c.y + 1, c.z, pl.x, pl.y + 1, pl.z) >= 0.98;
    } // recht op je af, maar niet dwars door een huis
    if (zoekt) targetSpeed *= 0.55;
    if (c.vrij && dP <= 60) {
      // korte/middellange afstand: Yuka-stijl voorspellende onderschepping + tactisch flanken
      const lead = clamp(dP / Math.max(8, Math.abs(c.v) + Math.abs(pl.v) + 4), 0.15, 1.6);
      const role = idx % 3;
      const sx = -Math.sin(pl.h),
        sz = -Math.cos(pl.h);
      const sideOff = role === 1 ? 3.0 : role === 2 ? -3.0 : 0;
      const fwdOff = role === 0 && dP > 14 ? 4.5 : 0;
      tx = pl.x + (pl.vx || 0) * lead + sx * sideOff + Math.cos(pl.h) * fwdOff;
      tz = pl.z + (pl.vz || 0) * lead + sz * sideOff - Math.sin(pl.h) * fwdOff;
      if (dP < 12 && Math.abs(pl.v) < 6) targetSpeed = Math.max(4, Math.abs(pl.v) + 5);
    } else {
      // lange afstand: weg-navigatie met rustige 0.75s refresh
      c.pt -= dt;
      if (c.pt <= 0 || !c.path || c.path.length < 2) {
        c.pt = 0.65 + Math.random() * 0.35;
        const pvx = pl.vx || 0,
          pvz = pl.vz || 0;
        const r = c.zp
          ? navigate(c.x, c.z, c.zp[0], c.zp[1], CARS)
          : navigate(c.x, c.z, pl.x + pvx * 1.1, pl.z + pvz * 1.1, CARS);
        if (r && r.length > 1) {
          c.path = r;
          c.pi = 1;
        }
      }
      if (c.path && c.path.length > 1) {
        while (c.pi < c.path.length - 1 && Math.hypot(c.path[c.pi][0] - c.x, c.path[c.pi][1] - c.z) < 11) c.pi++;
        const wp = c.path[Math.min(c.pi, c.path.length - 1)];
        tx = wp[0];
        tz = wp[1];
      }
    }
  } else {
    c.nood = 0;
    c.pt -= dt;
    if (!c.path || c.pi >= c.path.length - 1 || c.pt <= 0) {
      c.pt = 6;
      const a = Math.random() * Math.PI * 2,
        r = 110 + Math.random() * 140;
      const res = navigate(c.x, c.z, pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, CARS);
      if (res && res.length > 1) {
        c.path = res;
        c.pi = 1;
      }
    }
    if (c.path && c.path.length > 1) {
      while (c.pi < c.path.length - 1 && Math.hypot(c.path[c.pi][0] - c.x, c.path[c.pi][1] - c.z) < 10) c.pi++;
      const wp = c.path[Math.min(c.pi, c.path.length - 1)];
      tx = wp[0];
      tz = wp[1];
    }
  }

  // vastzitten-detectie (vooral tijdens achtervolging)
  if (c.rev > 0) {
    c.rev -= dt;
    c.v = lerp(c.v, -6, Math.min(1, dt * 4));
    c.h += (idx % 2 ? 1 : -1) * 1.3 * dt;
  } else {
    const moved = Math.hypot(c.x - c.lastP.x, c.z - c.lastP.z);
    if (moved < 0.8 * dt) {
      c.stuck += dt;
      if (c.stuck > 1.5) {
        c.rev = 0.85;
        c.stuck = 0;
        c.path = null;
      }
    } else c.stuck = Math.max(0, c.stuck - dt * 2);
    c.lastP.x = c.x;
    c.lastP.z = c.z;

    const wantH = Math.atan2(-(tz - c.z), tx - c.x);
    let dh = angDiff(c.h, wantH);
    // zachte scheiding van andere politieauto's
    for (const o of politieAutos) {
      if (o === c) continue;
      const dx = c.x - o.x,
        dz = c.z - o.z,
        d = Math.hypot(dx, dz);
      if (d < 5 && d > 0.05) {
        const push = Math.atan2(-dz, dx);
        dh += angDiff(c.h, push) * (1 - d / 5) * 0.35;
      }
    }
    const turnRate = c.chase ? 3.1 : 2.1;
    c.h += clamp(dh, -turnRate * dt, turnRate * dt);
    c.steer = lerp(c.steer, clamp(dh * 1.2, -0.5, 0.5), Math.min(1, dt * 8));

    const cornerFactor = clamp(1 - Math.abs(dh) * 0.55, 0.38, 1);
    const vt = targetSpeed * cornerFactor;
    const acc = c.chase ? c.acc : 4.2;
    c.v += clamp(vt - c.v, -12 * dt, acc * dt);
    c.brake = vt < c.v - 3;
  }

  c.vx = Math.cos(c.h) * c.v;
  c.vz = -Math.sin(c.h) * c.v;
  c.x += c.vx * dt;
  c.z += c.vz * dt;

  // botsing met muren & breekbare palen (politie rijdt zelf ook palen om!)
  const out = {},
    p = { x: c.x, z: c.z };
  if (collide(p, 0.95, c.y + 0.1, 1.3, out, true)) {
    c.x = p.x;
    c.z = p.z;
    const vn = c.vx * out.x + c.vz * out.z;
    if (vn < 0) {
      c.v *= 0.55;
      c.h += (Math.cos(c.h) * out.z + Math.sin(c.h) * out.x) * 0.25;
    }
  }
  poles.near(c.x, c.z, 2.2, o => {
    if (o.kapot || Math.abs((o.y ?? c.y) - c.y) > 2.4) return;
    if (Math.hypot(c.x - o.x, c.z - o.z) < 1.15) {
      if (o.breek && Math.abs(c.v) > 5.5) {
        slaOm(o, c.vx, c.vz, c.x, c.z, false);
        c.v *= 0.92;
      }
    }
  });

  // botsing met de speler-auto (Hot Pursuit rammen!)
  if (pl.mode === 'car' && dP < 3.1 && dP > 0.05) {
    const nx = dxP / dP,
      nz = dzP / dP;
    const push = 3.1 - dP;
    c.x -= nx * push * 0.5;
    c.z -= nz * push * 0.5;
    pl.x += nx * push * 0.5;
    pl.z += nz * push * 0.5;
    const rvx = c.vx - pl.vx,
      rvz = c.vz - pl.vz;
    const rn = rvx * nx + rvz * nz;
    if (rn > 1.2) {
      const j = rn * 0.65;
      pl.vx += nx * j;
      pl.vz += nz * j;
      c.v *= 0.72;
      sparks((c.x + pl.x) * 0.5, c.y + 0.7, (c.z + pl.z) * 0.5, 14);
      sfx.hit?.(clamp(rn / 14, 0.2, 1));
      if (c.chase) heatUp(0.12);
    }
  }

  const g = ground(c.x, c.z, c.y + 1);
  c.y = lerp(c.y, g.h, Math.min(1, dt * 14));
  c.dist += c.v * dt;
  const A = 1.3,
    co = Math.cos(c.h),
    si = -Math.sin(c.h);
  const gf = ground(c.x + co * A, c.z + si * A, c.y + 1).h;
  const gr = ground(c.x - co * A, c.z - si * A, c.y + 1).h;
  c.pitch = lerp(c.pitch, clamp(Math.atan2(gf - gr, 2 * A), -0.35, 0.35), Math.min(1, dt * 10));
  c.roll = 0;
  if (c.chase && (c.brake || Math.abs(c.steer) > 0.28) && Math.abs(c.v) > 8) {
    const sk = clamp(Math.abs(c.steer) * 1.1 + (c.brake ? 0.4 : 0), 0, 0.75);
    spoorWiel(`cop-${idx}-L`, c.x - co * 1.3 - si * 0.7, c.y + 0.014, c.z - si * 1.3 + co * 0.7, sk, 'asfalt');
    spoorWiel(`cop-${idx}-R`, c.x - co * 1.3 + si * 0.7, c.y + 0.014, c.z - si * 1.3 - co * 0.7, sk, 'asfalt');
  } else {
    wisWiel(`cop-${idx}-L`);
    wisWiel(`cop-${idx}-R`);
  }
  cars.move(c);
}

export function updatePolitie(dt) {
  if (!scene) return;
  if (!isPolitieEnabled()) {
    if (heat > 0 || wegblokkades.length || politieAutos.some(c => !c.driven)) {
      resetPolitie();
      for (let i = politieAutos.length - 1; i >= 0; i--) {
        if (!politieAutos[i].driven) verwijderCop(politieAutos[i]);
      }
    }
    G.wantedLevel = 0;
    G.sireneVol = 0;
    if (lightB) lightB.intensity = 0;
    if (lightR) lightR.intensity = 0;
    if (heliG) heliG.visible = false;
    if (heliSpot) heliSpot.intensity = 0;
    heli.active = false;
    return;
  }
  const star = Math.ceil(heat);
  G.wantedLevel = star;
  if (star) kijkUit(dt);
  else zoek.t = 0;

  // hete plaats delict: 90s nadat je bent ontsnapt loeren agenten daar extra
  if (hetePlek.t > 0) {
    hetePlek.t -= dt;
    if (
      star === 0 &&
      !inside.on &&
      pl.mode === 'car' &&
      Math.hypot(pl.x - hetePlek.x, pl.z - hetePlek.z) < hetePlek.r &&
      Math.abs(pl.v) > 14
    ) {
      hetePlek.t = 0;
      heatUp(1, 'Je reed te snel terug door de hete plaats delict!');
    }
  }

  // opruimen van kapotte of verre wegblokkades + spijkermat-check
  for (let i = wegblokkades.length - 1; i >= 0; i--) {
    const b = wegblokkades[i];
    b.t += dt;
    if (b.spike && !b.spike.hit && pl.mode === 'car') {
      const dx = pl.x - b.spike.x,
        dz = pl.z - b.spike.z;
      const along = Math.abs(dx * -b.spike.nz + dz * b.spike.nx);
      const across = Math.abs(dx * b.spike.nx + dz * b.spike.nz);
      if (along < 1.2 && across < b.spike.w) {
        b.spike.hit = true;
        pl.lekBand = 10;
        sfx.hit?.(0.8);
        sparks(pl.x, pl.y + 0.2, pl.z, 22);
        G.shake?.(0.45);
        ui.toast('Lekke band door de spijkermat! Nog 10 seconden hobbelen', 'lek');
      }
    }
    if (star < 4 || b.t > 55 || Math.hypot(b.x - pl.x, b.z - pl.z) > 290) {
      ruimBlok(b);
      wegblokkades.splice(i, 1);
    }
  }

  // aantallen eenheden op peil houden (2 surveillances bij 0 sterren, tot 5 actieve bij 5 sterren)
  spawnT -= dt;
  if (spawnT <= 0) {
    spawnT = 0.9;
    const gewenst = star === 0 ? 2 : Math.min(5, star === 1 ? 1 : star);
    const actief = politieAutos.filter(c => !c.driven).length;
    if (actief < gewenst) {
      const rol =
        star >= 4 && !politieAutos.some(c => c.me)
          ? 'me'
          : star >= 3 && !politieAutos.some(c => c.inter)
            ? 'interceptor'
            : 'patrol';
      spawnCop(star >= 1, rol);
    }
  }

  // bestaande surveillances omzetten naar achtervolging (of terug)
  for (const c of politieAutos) {
    if (c.driven) continue;
    if (star >= 1 && !c.chase) {
      c.chase = true;
      c.nood = 1;
      c.path = null;
    } else if (star === 0 && c.chase) {
      c.chase = false;
      c.nood = 0;
    }
  }

  // wegblokkades bij 4–5 sterren
  if (star >= 4 && pl.mode === 'car' && !inside.on) {
    blockT -= dt;
    if (blockT <= 0) {
      blockT = star >= 5 ? 14 : 20;
      spawnWegblokkade();
    }
  } else blockT = 6;

  // update elke politieauto & zoek dichtstbijzijnde actieve wagen
  let minD = 1e9,
    minSirD = 1e9,
    nearestCops = [];
  for (let i = politieAutos.length - 1; i >= 0; i--) {
    const c = politieAutos[i];
    updateCop(c, dt, i, star);
    const d = Math.hypot(c.x - pl.x, c.z - pl.z);
    if (c.chase && !c.driven) {
      if (d < minD) minD = d;
      nearestCops.push([d, c]);
    }
    if (c.nood && !c.driven && d < minSirD) minSirD = d;
  }

  // door rood rijden detectie (naar een idee van donmutti)
  if (pl.mode === 'car' && Math.abs(pl.v) > 9 && !inside.on) {
    const dx = Math.cos(pl.h),
      dz = -Math.sin(pl.h);
    lights.hash.near(pl.x, pl.z, 22, l => {
      if (Math.hypot(l.x - pl.x, l.z - pl.z) > l.r + 3) return;
      const lastT = redCd.get(l.i) || -99;
      if (G.time - lastT < 12) return;
      if (signal(l, dx, dz) === 0) {
        redCd.set(l.i, G.time);
        sfx.piep?.();
        if (heat < 1) heatUp(0.9, 'Door rood licht gereden!'); // zitten ze al achter je aan, dan maakt een rood licht niet meer uit
        G.nieuws?.('Automobilist scheurt door rood licht bij kruispunt.');
      }
    });
  }

  // politiehelikopter vanaf 3 sterren
  if (heliG) {
    const wantHeli = star >= 3 && !inside.on;
    heli.active = wantHeli;
    heliG.visible = wantHeli;
    if (wantHeli) {
      heli.ang += dt * 0.55;
      const hr = 28 + Math.sin(G.time * 0.35) * 6;
      const zk = zoektNog(),
        mx = zk ? zoek.x + Math.cos(G.time * 0.23) * zoek.r * 0.7 : pl.x,
        mz = zk ? zoek.z + Math.sin(G.time * 0.31) * zoek.r * 0.7 : pl.z; // kwijt: het zoeklicht gaat de cirkel af
      const tx = mx + Math.cos(heli.ang) * hr;
      const tz = mz + Math.sin(heli.ang) * hr;
      const ty = pl.y + 34 + Math.sin(G.time * 0.8) * 2.5;
      heli.x = lerp(heli.x || tx, tx, Math.min(1, dt * 1.4));
      heli.y = lerp(heli.y || ty, ty, Math.min(1, dt * 1.4));
      heli.z = lerp(heli.z || tz, tz, Math.min(1, dt * 1.4));
      heli.h = Math.atan2(mx - heli.x, mz - heli.z);
      heliG.position.set(heli.x, heli.y, heli.z);
      heliG.rotation.y = heli.h;
      heliG.rotation.x = 0.12;
      heliMain.rotation.y += dt * 26;
      heliTail.rotation.x += dt * 32;
      const blinkH = Math.sin(G.time * 12) > 0;
      heliRed.intensity = blinkH ? 24 : 0;
      heliBlue.intensity = blinkH ? 0 : 24;
      heliSpot.position.set(heli.x, heli.y - 1.2, heli.z);
      heliSpot.target.position.set(mx, pl.y + 0.5, mz);
      heliSpot.intensity = G.night > 0.25 ? 240 : 90;
      G.heliVol = clamp(1 - Math.hypot(heli.x - pl.x, heli.y - pl.y, heli.z - pl.z) / 170, 0, 1);
    } else {
      heliSpot.intensity = 0;
      G.heliVol = 0;
    }
  }

  // ontsnappen / aangehouden (Hot Pursuit lus)
  if (star >= 1) {
    // Aangehouden check
    const pinD = pl.mode === 'car' ? 14 : 7;
    const pinV = pl.mode === 'car' ? 4.2 : 2.5;
    if (minD < pinD && Math.abs(pl.v) < pinV && !inside.on && pl.mode !== 'tram') {
      busted = Math.min(1, busted + dt / 4.2);
      if (busted >= 1) {
        const boete = Math.min(S.euro, 15 * star);
        addMoney(-boete);
        if (!politieHaken.gepakt?.(star, boete))
          G.big?.(
            'Aangehouden',
            `€ ${boete} boete (${star} ${star === 1 ? 'ster' : 'sterren'}). De sleutels krijg je zo terug.`,
            'cop'
          );
        if (star >= 3) G.slowMo?.(0.35, 1.1);
        sfx.bad();
        G.egg?.('bekeurd');
        resetPolitie();
        const q = nearest(pl.x, pl.z, CARS, 60);
        if (q && pl.mode === 'car') {
          pl.x = q.x;
          pl.z = q.z;
          pl.h = q.h;
          pl.vx = pl.vz = pl.v = 0;
          pl.y = ground(q.x, q.z, q.y + 1).h;
        }
        return;
      }
    } else {
      busted = Math.max(0, busted - dt * 0.85);
    }

    // ontsnappen: zolang niemand je ziet loopt de teller, buiten de zoekcirkel twee keer zo hard
    if (!zoektNog()) {
      if (minD < 58) coolT = Math.max(coolT, 8);
      escape = Math.max(0, escape - dt * 0.5);
    } else {
      coolT -= dt;
      {
        const buiten = inside.on || Math.hypot(pl.x - zoek.x, pl.z - zoek.z) > zoek.r;
        escape = Math.min(1, escape + (dt / (10 + star * 2)) * (buiten ? 1.4 : 0.7));
        if (escape >= 1) {
          const bel = 15 * star;
          addMoney(bel);
          G.big?.('Ontsnapt', politieHaken.ontsnapt?.(star, bel) || `De meldkamer geeft het op. € ${bel} erbij`, 'win');
          if (star >= 3) G.slowMo?.(0.35, 1.1);
          sfx.win();
          G.egg?.('ontsnapt');
          if (star >= 5) G.egg?.('hotpursuit');
          hetePlek.x = zoek.x;
          hetePlek.z = zoek.z;
          hetePlek.t = 90;
          hetePlek.r = 55;
          resetPolitie();
          return;
        }
      }
    }
  } else {
    busted = 0;
    escape = 0;
  }

  // dynamische Nederlandse double-strobe blauw-blauw zwaailichten (conform ECE-R65, geen Amerikaans rood)
  nearestCops.sort((a, b) => a[0] - b[0]);
  const ph = Math.floor(G.time * 12) % 8;
  const flashL = ph === 0 || ph === 2,
    flashR = ph === 4 || ph === 6;
  const c0 = nearestCops[0]?.[1];
  const c1 = nearestCops[1]?.[1];
  const plCop = pl.mode === 'car' && (pl.car?.kit === 'balk' || pl.car?.inter) && pl.car?.nood ? pl.car : null;
  const l0 = plCop || c0;
  if (l0 && Math.hypot(l0.x - pl.x, l0.z - pl.z) < 95) {
    lightB.color.setHex(0x1264ff);
    lightB.position.set(l0.x, l0.y + 2.15, l0.z);
    lightB.intensity = flashL ? 46 : 4;
  } else lightB.intensity = 0;
  const l1 = plCop && c0 ? c0 : c1;
  if (l1 && Math.hypot(l1.x - pl.x, l1.z - pl.z) < 95) {
    lightR.color.setHex(0x1264ff);
    lightR.position.set(l1.x, l1.y + 2.15, l1.z);
    lightR.intensity = flashR ? 44 : 4;
  } else lightR.intensity = 0;

  // sirene-volume (0..1) voor audio.js
  if (plCop) G.sireneVol = 0.75;
  else if (minSirD < 140) G.sireneVol = clamp(1 - minSirD / 140, 0, 1) ** 1.4;
  else G.sireneVol = 0;
}

export function politieHud() {
  const star = Math.ceil(heat);
  if (star < 1) return null;
  if (busted > 0.03) return { txt: 'Je wordt aangehouden', p: busted, cls: 'bust' };
  if (zoektNog())
    return {
      txt: Math.hypot(pl.x - zoek.x, pl.z - zoek.z) > zoek.r || inside.on ? 'Je ontsnapt' : 'Ze zoeken je',
      p: escape,
      cls: 'esc',
    };
  return { txt: star >= 5 ? 'Meest gezocht' : 'Achtervolging', p: star / MAX_HEAT, cls: 'chase' };
}

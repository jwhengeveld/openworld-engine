// Straatraces: 4 routes op het echte wegennet, 3 AI-racers, 3D checkpoint-poorten en records.
import { knopOf } from '../../engine/kern/invoer/acties.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { STAD } from '../../engine/kern/stad.js';
import * as T from 'three';
import { G, ground, cls, CLS, collide, clamp, lerp, angDiff, Veel } from '../../engine/kern/core.js';
import { propMat } from '../../engine/bouw/geo.js';
import { bochtBord } from '../kart/kartbaan.js';
import { poles } from '../../engine/wereld/props.js';
import { slaOm } from '../../engine/effect/sloop.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { nearest, navigate, CARS } from '../../engine/wereld/net.js';
import { pl, enterCar } from '../../engine/speler/player.js';
import { S, save, addMoney, fmt } from '../../engine/kern/voortgang.js';
import { game } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks } from '../../engine/effect/fx.js';
import { heatUp } from '../actie/politie.js';
import { stapRakelings } from './rakelings.js';
import { maakLijn, vasteLijn, volgPunt, denk, hoogteLijn } from './racelijn.js';
import { LIJNEN } from './lijnen.js';
import { saveRaceGhost, loadRaceGhost } from '../../engine/samen/records.js';
import { input } from '../../engine/kern/input.js';
import { bouwUitdaging, startDuel, stapDuel, stopDuel, eindDuel, naUitslag } from './uitdaging.js';
import { bouwRaceSfeer, stapRaceSfeer, verbergRaceSfeer } from './sfeer.js';
import { rang, getal } from '../../engine/kern/taal/taal.js';
import { t } from './taal/index.js';

export const streetRaces = [];
let scene = null,
  active = null;
let gateCur = null,
  gateNext = null,
  ghostMesh = null;

function maakGhost(kleur = 0xdfe8f4, lijnKleur = 0xffffff) {
  // de schim van je beste rit: een doorschijnende auto in zijaanzicht uitgetrokken, met wielen
  const g = new T.Group(),
    mat = new T.MeshBasicMaterial({ color: kleur, transparent: true, opacity: 0.34, depthWrite: false }),
    rand = new T.LineBasicMaterial({ color: lijnKleur, transparent: true, opacity: 0.75 });
  const vorm = (P, breed) => {
    const q = new T.ExtrudeGeometry(new T.Shape(P.map(p => new T.Vector2(...p))), {
      depth: breed,
      bevelEnabled: false,
    });
    q.translate(0, 0, -breed / 2);
    return q;
  };
  const onder = vorm(
      [
        [-2.22, 0.34],
        [2.18, 0.34],
        [2.24, 0.66],
        [2.0, 0.82],
        [0.95, 0.98],
        [-1.5, 1.02],
        [-2.2, 0.94],
      ],
      1.86
    ),
    boven = vorm(
      [
        [-1.55, 1.01],
        [-0.85, 1.43],
        [0.2, 1.45],
        [1.0, 0.98],
      ],
      1.58
    ),
    wiel = new T.CylinderGeometry(0.34, 0.34, 0.26, 16).rotateX(Math.PI / 2);
  g.add(
    new T.Mesh(onder, mat),
    new T.Mesh(boven, mat),
    new T.LineSegments(new T.EdgesGeometry(onder, 25), rand),
    new T.LineSegments(new T.EdgesGeometry(boven, 25), rand)
  );
  for (const x of [-1.42, 1.42])
    for (const z of [-0.82, 0.82]) {
      const w = new T.Mesh(wiel, mat);
      w.position.set(x, 0.34, z);
      g.add(w);
    }
  g.renderOrder = 6;
  g.visible = false;
  return g;
}

const DEFS = STAD.races || [],
  RIJ = new Set([CLS.asphalt, CLS.brick, CLS.parking, CLS.paved, CLS.track]);

const NAAM = {
  mustang: 'Mustang',
  tt: 'Audi TT',
  merc: 'Mercedes',
  tesla: 'Tesla',
  mini21: 'Mini',
  etron: 'Audi e-tron',
};
const RIVALS = [
  { type: 'mustang', col: [0.68, 0.03, 0.03] },
  { type: 'tt', col: [0.88, 0.58, 0.03] },
  { type: 'merc', col: [0.03, 0.08, 0.28] },
  { type: 'tesla', col: [0.78, 0.8, 0.82] },
  { type: 'mini21', col: [0.04, 0.42, 0.16] },
  { type: 'etron', col: [0.36, 0.39, 0.42] },
];

function maakPoort(kleur, lichtKleur, op) {
  const g = new T.Group();
  const pylonGeo = new T.CylinderGeometry(0.28, 0.38, 8.5, 10);
  const pylonMat = new T.MeshStandardMaterial({
    color: kleur,
    emissive: kleur,
    emissiveIntensity: 0.65 * op,
    roughness: 0.3,
  });
  const barGeo = new T.BoxGeometry(0.4, 0.75, 12.6);
  const barMat = new T.MeshStandardMaterial({
    color: lichtKleur,
    emissive: lichtKleur,
    emissiveIntensity: 0.9 * op,
    roughness: 0.25,
  });
  const ringGeo = new T.PlaneGeometry(11.4, 7.6);
  const ringMat = new T.MeshBasicMaterial({
    color: lichtKleur,
    transparent: true,
    opacity: 0.16 * op,
    side: T.DoubleSide,
    depthWrite: false,
  });

  for (const s of [-6, 6]) {
    const p = new T.Mesh(pylonGeo, pylonMat);
    p.position.set(0, 4.25, s);
    g.add(p);
  }
  const bar = new T.Mesh(barGeo, barMat);
  bar.position.set(0, 8.3, 0);
  g.add(bar);
  const ring = new T.Mesh(ringGeo, ringMat);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(0, 3.8, 0);
  g.add(ring);

  g.visible = false;
  return g;
}

// bord boven de oranje poort: welk punt je nu haalt, en bij de laatste een geblokte finish
let bord = null,
  bordTex = null;
function maakBord(poort) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 112;
  bordTex = new T.CanvasTexture(cv);
  bordTex.colorSpace = T.SRGBColorSpace;
  bord = cv.getContext('2d');
  const geo = new T.PlaneGeometry(11, 2.4),
    mat = new T.MeshBasicMaterial({ map: bordTex });
  for (const k of [-1, 1]) {
    const m = new T.Mesh(geo, mat);
    m.position.set(k * 0.23, 9.9, 0);
    m.rotation.y = (k * Math.PI) / 2;
    poort.add(m);
  }
}
function zetBord(tekst, finish) {
  const g = bord;
  g.fillStyle = '#14161c';
  g.fillRect(0, 0, 512, 112);
  if (finish)
    for (let x = 0; x < 512; x += 28)
      for (let y = 0; y < 112; y += 28) {
        g.fillStyle = ((x + y) / 28) % 2 ? '#14161c' : '#f2f2f2';
        g.fillRect(x, y, 28, 28);
      }
  if (finish) {
    g.fillStyle = '#14161c';
    g.fillRect(116, 14, 280, 84);
  }
  g.fillStyle = '#ffd24a';
  g.font = 'italic 900 76px Sofia, Overpass, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(tekst, 256, 60);
  bordTex.needsUpdate = true;
}

function bouwRoute(def) {
  const P = [];
  for (let i = 0; i < def.wp.length - 1; i++) {
    const r = navigate(...def.wp[i], ...def.wp[i + 1], k => k <= 3) || navigate(...def.wp[i], ...def.wp[i + 1], CARS); // liefst over doorgaande wegen
    if (r) {
      for (const q of r) {
        const l = P[P.length - 1];
        if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) P.push(q);
      }
    }
  }
  // bij een tussenpunt schiet de route soms een stukje door en komt weer terug: die lus eraf
  for (let i = 0; i < P.length - 2; i++) {
    let weg = 0,
      boog = 0;
    for (let j = i + 1; j < P.length; j++) {
      boog += Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]);
      if (boog > 90) break;
      const d = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]);
      if (j > i + 1 && d < 4 && boog > d * 3 + 8) weg = j - i;
    }
    if (weg) P.splice(i + 1, weg);
  }
  if (P.length < 10) return null;

  // eerst totale lengte bepalen, daarna 10–14 overzichtelijke checkpoints kiezen
  let total = 0;
  for (let i = 1; i < P.length; i++) total += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const step = Math.max(145, total / 12);
  const C = [];
  let acc = 0,
    run = 0;
  for (let i = 1; i < P.length; i++) {
    const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    acc += d;
    run += d;
    if (acc >= step || i === P.length - 1) {
      const prev = P[Math.max(0, i - 1)],
        next = P[Math.min(P.length - 1, i + 1)];
      C.push({ x: P[i][0], z: P[i][1], h: Math.atan2(-(next[1] - prev[1]), next[0] - prev[0]), s: run });
      acc = 0;
    }
  }
  const h0 = Math.atan2(-(P[1][1] - P[0][1]), P[1][0] - P[0][0]);
  return {
    id: def.id,
    naam: def.naam,
    rondes: def.rondes,
    prijs: def.prijs,
    P,
    C,
    len: total * def.rondes,
    wegLen: total * def.rondes, // blijft gelijk; len wordt bij de start die van de rijlijn (voor de uitdaglink)
    x: P[0][0],
    z: P[0][1],
    h0,
  };
}

/** het startteken (kaart, dichtbij de start) meteen op het begin van de rijlijn, niet pas na de eerste keer starten. De lijn zelf wordt pas bij de start bewaard: dan is de weg beter bekend */
function zetStart(r) {
  if (r.l) return;
  const l = legLijn({ ...r, C: [] });
  r.x = l.x[0];
  r.z = l.z[0];
  r.h0 = l.h[0];
}

/** de rijlijn: de vaste uit lijnen.js als die bij deze route hoort, anders nu berekend. De poorten en de start komen op die lijn te staan */
function legLijn(r) {
  if (r.l) return r.l;
  const d = LIJNEN[r.id],
    vast =
      d &&
      Math.hypot(d.van[0] - r.P[0][0], d.van[1] - r.P[0][1]) < 5 &&
      Math.abs(d.len - r.len / r.rondes) < d.len * 0.08;
  const l = (r.l = vast ? vasteLijn(d, r.rondes > 1) : maakLijn(r.P, r.rondes > 1));
  const hier = (i, c) => Math.hypot(l.x[i] - c.x, l.z[i] - c.z);
  for (const c of r.C) {
    const mid = Math.round((c.s / (r.len / r.rondes)) * l.n);
    let b = -1;
    for (let k = mid - 80; k <= mid + 80; k++) if (k >= 0 && k < l.n && (b < 0 || hier(k, c) < hier(b, c))) b = k;
    if (b < 0) b = l.n - 1;
    if (hier(b, c) < 20) {
      c.x = l.x[b];
      c.z = l.z[b];
      c.h = l.h[b];
    }
    c.ls = (b * l.len) / l.n;
    c.i = b;
  }
  r.x = l.x[0];
  r.z = l.z[0];
  r.h0 = l.h[0];
  r.len = l.len * r.rondes;
  return l;
}

// ---- bochtborden: in de berm recht voor wie de bocht nadert, met de pijlen de goede kant op
const BERM = new Set([5, 6, 10, 11, 12, 13, 14, 15]);
let bordGeo = null,
  borden = [];
function zoekBorden(P) {
  const S = [0],
    uit = [];
  for (let i = 1; i < P.length; i++) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  let j = 1;
  const op = s => {
    while (j > 1 && S[j - 1] > s) j--;
    while (j < P.length - 1 && S[j] < s) j++;
    const t = clamp((s - S[j - 1]) / (S[j] - S[j - 1] || 1), 0, 1);
    return [lerp(P[j - 1][0], P[j][0], t), lerp(P[j - 1][1], P[j][1], t)];
  };
  const hoek = (a, b) => {
    const p = op(a),
      q = op(b);
    return Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
  };
  let beste = null;
  const zet = () => {
    if (!beste) return;
    const { s, h, d } = beste,
      [x, z] = op(s),
      co = Math.cos(h),
      si = -Math.sin(h);
    let kies = null;
    const vrij = (v, l) => {
      for (const w of [-2, 0, 2]) {
        const X = x + co * v - si * (l + w),
          Z = z + si * v + co * (l + w);
        if (!BERM.has(cls(X, Z))) return false;
      }
      return true;
    };
    for (let v = 6; v <= 30; v++)
      for (let l = -9; l <= 9; l += 1.5) {
        const k = v + Math.abs(l) * 1.6;
        if ((!kies || k < kies.k) && vrij(v, l)) kies = { k, v, l };
      }
    if (kies)
      for (const e of [0, 4.6, -4.6])
        if (!e || vrij(kies.v, kies.l + e))
          uit.push([x + co * kies.v - si * (kies.l + e), z + si * kies.v + co * (kies.l + e), h, d < 0 ? 1 : -1]);
    beste = null;
  };
  for (let s = 16; s < S[S.length - 1] - 16; s += 2) {
    const h = hoek(s - 16, s - 3),
      d = angDiff(h, hoek(s + 3, s + 16));
    if (Math.abs(d) > 0.6) {
      if (!beste || Math.abs(d) > Math.abs(beste.d)) beste = { s, h, d };
    } else zet();
  }
  zet();
  return uit;
}
function toonBorden(race) {
  for (const b of borden) {
    scene.remove(b);
    b.geometry.dispose();
  }
  borden = [];
  if (!race) return;
  bordGeo ||= { 1: bochtBord(1), [-1]: bochtBord(-1) };
  race.B ||= zoekBorden(race.P);
  for (const kant of [1, -1]) {
    const L = race.B.filter(q => q[3] === kant);
    if (!L.length) continue;
    const v = new Veel(bordGeo[kant], propMat(), L.length);
    v.rij = L;
    scene.add(v);
    borden.push(v);
  }
  zetBorden();
}
/** de borden op de grond; ver weg is die eerst grof, dus dit gaat tijdens de race af en toe over */
function zetBorden() {
  for (const v of borden) {
    v.rij.forEach((q, i) => v.zet(i, q[0], ground(q[0], q[1], 99).h, q[1], q[2], 1.7));
    v.klaar(v.rij.length);
  }
}

export function buildRaces(sc) {
  scene = sc;
  gateCur = maakPoort(0xff7700, 0xffd24a, 1);
  gateNext = maakPoort(0x00aaff, 0x44e0ff, 0.45);
  ghostMesh = maakGhost();
  maakBord(gateCur);
  scene.add(gateCur, gateNext, ghostMesh);
  bouwRaceSfeer(sc);
  bouwUitdaging(scene, streetRaces, maakGhost(0xff9a3c, 0xffc58a));

  streetRaces.length = 0;
  for (const d of DEFS) {
    const r = bouwRoute(d);
    if (r) streetRaces.push(r);
  }
  streetRaces.forEach((r, i) => setTimeout(() => zetStart(r), 300 * (i + 1)));
}

export const activeRace = () => active;

export function nearStreetRace(rMax = 10) {
  if (active) return null;
  let best = null,
    bd = rMax;
  for (const r of streetRaces) {
    const d = Math.hypot(r.x - pl.x, r.z - pl.z);
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}

/** de startopstelling aan het begin van de rijlijn: twee naast elkaar, of achter elkaar als de weg te smal is. Geeft per auto [x, z, richting] */
function opstelling(l) {
  const L = Math.min(l.L[0], l.L[2], l.L[4]),
    R = Math.min(l.R[0], l.R[2], l.R[4]),
    m = (R - L) / 2;
  const plek = (opzij, v) => {
    const i = Math.max(0, Math.min(l.n - 1, Math.round(v / l.stap))),
      na = Math.min(0, v);
    return [l.x[i] + l.HX[i] * na - l.HZ[i] * opzij, l.z[i] + l.HZ[i] * na + l.HX[i] * opzij, l.h[i]];
  };
  return L + R >= 2.2
    ? [plek(m + 1.6, -3), plek(m - 1.6, -3), plek(m - 1.6, 3.5), plek(m + 1.6, 3.5)]
    : [plek(m, -3), plek(m, 3.5), plek(m, 10), plek(m, 16.5)];
}

function ruimRacers(a) {
  for (const c of a.rivals) cars.del(c);
  a.rivals.length = 0;
}

export function stopStreetRace(msg) {
  sluitUitslag();
  if (!active) return;
  ruimRacers(active);
  toonBorden(null);
  active = null;
  game.route = null;
  gateCur.visible = false;
  gateNext.visible = false;
  if (ghostMesh) ghostMesh.visible = false;
  verbergRaceSfeer();
  stopDuel();
  ui.job(null);
  if (msg) ui.toast(msg);
}

export function switchRaceCar(type = 'mustang') {
  const x = pl.x,
    z = pl.z,
    h = pl.h;
  const cols = {
    mustang: [0.78, 0.03, 0.03],
    tt: [0.92, 0.56, 0.02],
    merc: [0.04, 0.18, 0.55],
    tesla: [0.82, 0.84, 0.88],
    mini21: [0.04, 0.48, 0.18],
  };
  if (pl.car) {
    pl.car.driven = false;
    cars.del(pl.car);
    pl.car = null;
  }
  const c = makeCar({
    type,
    col: cols[type] || cols.mustang,
    x,
    z,
    y: ground(x, z, pl.y + 1).h,
    h,
    state: 'park',
    raceSpeler: 1,
    gestolen: true,
  });
  cars.add(c);
  enterCar(c);
  pl.fp = false;
  pl.nitro = 1;
}

/** start één van de 4 straatraces */
export function startStreetRace(id) {
  const race = (typeof id === 'string' ? streetRaces.find(r => r.id === id) : id) || streetRaces[0];
  if (!race || !scene) return false;
  if (active) stopStreetRace();

  const l = legLijn(race),
    grid = opstelling(l);
  const sx = race.x,
    sz = race.z,
    h0 = race.h0;
  const rx = -Math.sin(h0),
    rz = -Math.cos(h0);

  // houd de startgrid vrij van geparkeerde of passerende voertuigen
  const weg = [];
  cars.near(sx, sz, 20, o => {
    if (o !== pl.car && o.state === 'park' && Math.hypot(o.x - sx, o.z - sz) < 17) weg.push(o);
  });
  for (const o of weg) cars.del(o);

  // zorg dat de speler in een vlotte sportwagen zit
  if (pl.mode !== 'car') {
    const car = makeCar({
      type: Math.random() < 0.5 ? 'mustang' : 'tt',
      col: [0.04, 0.32, 0.85],
      x: sx + rx * -1.8,
      z: sz + rz * -1.8,
      y: ground(sx, sz, 99).h,
      h: h0,
      state: 'park',
      raceSpeler: 1,
    });
    cars.add(car);
    enterCar(car);
  }
  [pl.x, pl.z] = grid[0];
  pl.y = hoogteLijn(l, 0, pl.x, pl.z, 98); // van boven af: op een brug of talud kom je anders in het water uit
  pl.h = h0;
  pl.yaw = h0 - Math.PI / 2;
  pl.vx = pl.vz = pl.v = 0;
  pl.nitro = 1;
  pl.camWeg = 1;
  if (pl.car) {
    pl.car.x = pl.x;
    pl.car.y = pl.y;
    pl.car.z = pl.z;
    pl.car.h = h0;
    cars.move(pl.car);
  }

  // 3 AI-tegenstanders in 2x2 startgrid
  const rivals = [];
  const pool = [...RIVALS].sort(() => Math.random() - 0.5).slice(0, 3);
  pool.forEach((sp, i) => {
    const [x, z] = grid[i + 1];
    const c = makeCar({
      type: sp.type,
      col: sp.col,
      x,
      z,
      y: hoogteLijn(l, 2, x, z, 98),
      h: h0,
      v: 0,
      vx: 0,
      vz: 0,
      state: 'racer',
      lap: 0,
      li: 0,
      laneOff: (i - 1) * 1.8,
      pace: [0.94, 0.98, 1.02][i],
      steer: 0,
      bvx: 0,
      bvz: 0,
      bspin: 0,
      stun: 0,
      dist: 0,
    });
    cars.add(c);
    rivals.push(c);
  });

  active = {
    r: race,
    rivals,
    cp: 0,
    lap: 0,
    t: 0,
    cd: 3.4,
    lastCd: 4,
    l,
    pli: 0,
    start: { x: pl.x, z: pl.z, h: h0 },
    pos: 4,
    posT: 0,
    rakel: 0,
    fout: 0,
    wegT: 0,
    al: null,
    hudT: 0,
    copT: 2,
    rec: [],
    recT: 0,
    ghost: null,
    tussen: [],
    beste: S.srt?.[race.id] || null,
    delta: null,
    deltaT: -9,
    stil: 0,
    ronden: [],
  };
  loadRaceGhost(race.id).then(g => {
    if (active?.r.id === race.id && g?.samples?.length > 2) active.ghost = g.samples;
  });
  startDuel(active);
  toonBorden(race);
  updateGates();
  return true;
}

/** hoogte van een poort: bij een vaste lijn die van de weg zelf, ook op een brug en als die plek nog niet geladen is */
const poortHoogte = c => hoogteLijn(active.l, c.i, c.x, c.z, 98);
function updateGates() {
  if (!active) return;
  const C = active.r.C;
  const cur = C[active.cp];
  const nxt = C[(active.cp + 1) % C.length];
  if (cur) {
    gateCur.visible = true;
    gateCur.position.set(cur.x, poortHoogte(cur), cur.z);
    gateCur.rotation.y = cur.h;
    const eind = active.cp === C.length - 1;
    zetBord(
      !eind
        ? t('puntVan', { nr: active.cp + 1, tot: C.length })
        : t(active.lap + 1 < active.r.rondes ? 'laatste' : 'finish'),
      eind
    );
  }
  const hasNext = active.cp + 1 < C.length || active.lap + 1 < active.r.rondes;
  if (nxt && hasNext) {
    gateNext.visible = true;
    gateNext.position.set(nxt.x, poortHoogte(nxt), nxt.z);
    gateNext.rotation.y = nxt.h;
  } else gateNext.visible = false;
}

/** afgelegde meters van racer c, en van de speler */
const meters = (a, c) => (c.lap + c.li / a.l.n) * a.l.len,
  voorOp = a => {
    let q = a.pli / a.l.n;
    if (a.l.rond) {
      if (!a.cp && q > 0.8) q--;
      else if (a.cp >= a.r.C.length - 1 && q < 0.2) q++;
    }
    return (a.lap + q) * a.l.len;
  };
/** de hulplijn op de weg: 'uit', 'bochten' of 'altijd' */ let hulplijn = 'bochten';
export const zetHulplijn = w => (hulplijn = w || 'bochten');
export const welkeHulplijn = () => hulplijn;
/** hangt de speler vlak achter een tegenstander, dan trekt die hem mee */
function slipstroom(a, dt) {
  if (pl.mode !== 'car' || pl.v < 16) {
    a.zuig = 0;
    return;
  }
  const co = Math.cos(pl.h),
    si = -Math.sin(pl.h);
  let in_ = false;
  for (const c of a.rivals) {
    const dx = c.x - pl.x,
      dz = c.z - pl.z,
      f = dx * co + dz * si;
    if (f > 4 && f < 16 && Math.abs(-dx * si + dz * co) < 1.5 && c.v > 14) in_ = true;
  }
  a.zuig = clamp((a.zuig || 0) + (in_ ? dt * 1.6 : -dt * 2), 0, 1);
  if (!a.zuig) return;
  pl.vx += co * 2.8 * a.zuig * dt;
  pl.vz += si * 2.8 * a.zuig * dt;
  pl.nitro = Math.min(1, (pl.nitro || 0) + 0.14 * a.zuig * dt);
  if (a.zuig > 0.6 && !a.zuigTip) {
    a.zuigTip = 1;
    ui.toast(t('slipstroom'), 'race');
  }
}
function updateRival(c, dt, a) {
  if (c.stun > 0) {
    c.stun -= dt;
    c.vx += c.bvx;
    c.vz += c.bvz;
    c.bvx = c.bvz = 0;
    c.h += (c.bspin || 0) * dt;
    c.bspin *= Math.exp(-dt * 4);
    const d = Math.exp(-dt * 2.5);
    c.vx *= d;
    c.vz *= d;
    c.v = Math.hypot(c.vx, c.vz);
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    cars.move(c);
    return;
  }
  c.bvx = c.bvz = c.bspin = 0;

  if (c.lap >= a.r.rondes || (!a.l.rond && c.li > a.l.n - 4)) {
    c.klaar ??= a.t;
    c.v = Math.max(0, c.v - 7 * dt);
  } else
    denk(
      c,
      a.l,
      dt,
      f => {
        if (pl.mode === 'car') f(pl);
        cars.near(c.x, c.z, 34, o => {
          if (o !== c && !o.driven && !o.hide && Math.abs(o.y - c.y) < 2) f(o);
        });
      },
      voorOp(a) - meters(a, c)
    );
  c.vx = Math.cos(c.h) * c.v;
  c.vz = -Math.sin(c.h) * c.v;
  c.x += c.vx * dt;
  c.z += c.vz * dt;

  collide(c, 0.95, c.y + 0.1, 1.3, undefined, true);
  poles.near(c.x, c.z, 2, o => {
    if (!o.kapot && o.breek && Math.abs(c.v) > 5 && Math.hypot(c.x - o.x, c.z - o.z) < 1.1) {
      slaOm(o, c.vx, c.vz, c.x, c.z, false);
    }
  });

  // contact met speler
  const n = pl.mode === 'car' && Math.abs(pl.y - c.y) < 2 && raak(c, pl.x, pl.z);
  if (n) {
    const nx = n[0],
      nz = n[1],
      push = Math.min(n[2], 0.5);
    pl.x += nx * push * 0.5;
    pl.z += nz * push * 0.5;
    c.x -= nx * push * 0.5;
    c.z -= nz * push * 0.5;
    const rn = (c.vx - pl.vx) * nx + (c.vz - pl.vz) * nz;
    if (rn > 1) {
      pl.vx += nx * rn * 0.45;
      pl.vz += nz * rn * 0.45;
      c.v *= 0.82;
      sparks((pl.x + c.x) * 0.5, c.y + 0.7, (pl.z + c.z) * 0.5, 8);
      sfx.hit?.(0.3);
    }
  }

  c.y = lerp(c.y, hoogteLijn(a.l, c.li, c.x, c.z, c.y), Math.min(1, dt * 14)); // langs de hoogte van de weg: op een brug ook als die nog niet geladen is
  c.dist += c.v * dt;
  cars.move(c);
}

function spelerPositie(a) {
  const m = voorOp(a);
  let pos = 1;
  for (const c of a.rivals) if (c.klaar !== undefined || meters(a, c) > m) pos++;
  return pos;
}

/** de plek in beeld wisselt pas als hij even zo blijft: naast elkaar rijden laat het cijfer niet knipperen */
function stapPlek(a, dt) {
  const p = spelerPositie(a);
  if (p === a.pos) a.posT = 0;
  else if ((a.posT += dt) > 0.45) {
    a.pos = p;
    a.posT = 0;
  }
}

export const opAanraak = () => !!document.querySelector('.touch');
/** verkeerde kant op of een poort voorbij: zeg wat je moet doen */
function stapKoers(a, dt, cur) {
  const l = a.l,
    q = a.pli,
    afstand = Math.hypot(l.x[q] - pl.x, l.z[q] - pl.z),
    terug = pl.vx * Math.cos(l.h[q]) - pl.vz * Math.sin(l.h[q]) < -5;
  a.fout = terug && afstand < 30 ? a.fout + dt : 0;
  const voorbij = cur && afstand < 45 && (q * l.len) / l.n > cur.ls + 45;
  a.wegT = voorbij || afstand > 40 ? a.wegT + dt : 0;
  if (!a.wegT || !a.gemeld) a.gemeld = 0;
  if (a.fout > 1.2) ui.toast(opAanraak() ? t('verkeerd.aanraak') : t('verkeerd.toets', { toets: knopOf('K') }), 'baan');
  else if (a.wegT > 2 && (voorbij ? 2 : 1) > a.gemeld) {
    a.gemeld = voorbij ? 2 : 1;
    /* één keer per uitstapje, niet elk beeld */ ui.toast(
      `${t(voorbij ? 'gemist' : 'eraf')} ${opAanraak() ? t('zetTerug.aanraak') : t('zetTerug.toets', { toets: knopOf('K') })}`,
      'baan'
    );
  }
}

/** vastgereden (gas erop en toch niet vooruit) of al lang van de baan: dan sta je vanzelf weer op de lijn. Op een tablet zit die knop diep in de la */
function stapVast(a, dt) {
  a.stil =
    pl.mode === 'car' && Math.hypot(pl.vx, pl.vz) < 2 && (Math.abs(input.y) > 0.2 || pl.muur > 0.5) ? a.stil + dt : 0;
  if (a.stil < 3 && a.wegT < 7) return;
  if (G.rechtzetten?.()) ui.toast(t('weerOp'), 'baan');
  a.stil = a.wegT = 0;
}
/** een verschil in seconden, op zijn Nederlands */
export const sec = v => `${getal(Math.abs(v), 1)} s`;

/** duw twee auto's uit elkaar als ze elkaar raken: langwerpig, dus er vlak naast rijden mag */
function raak(c, x, z) {
  const co = Math.cos(c.h),
    si = -Math.sin(c.h),
    dx = x - c.x,
    dz = z - c.z,
    f = dx * co + dz * si,
    w = -dx * si + dz * co,
    pf = 4.4 - Math.abs(f),
    pw = 2 - Math.abs(w);
  if (pf <= 0 || pw <= 0) return null;
  const opzij = pw < pf * 0.6,
    k = Math.sign(opzij ? w : f) || 1;
  return opzij ? [-si * k, co * k, pw] : [co * k, si * k, pf];
}

/** waar je bent op de racelijn: het dichtstbijzijnde punt, gezocht rond de poort die nu aan de beurt is */
function opLijn(a) {
  const P = a.r.P,
    s1 = a.r.C[a.cp]?.s ?? 0,
    s0 = a.cp ? a.r.C[a.cp - 1].s : 0;
  let run = 0,
    b = 0,
    bd = 1e9;
  for (let i = 0; i < P.length; i++) {
    if (i) run += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (run < s0 - 60 || run > s1 + 5) continue;
    const d = Math.hypot(P[i][0] - pl.x, P[i][1] - pl.z);
    if (d < bd) {
      bd = d;
      b = i;
    }
  }
  return b;
}
/** K zet je terug op de racelijn, met de neus de goede kant op en nooit voorbij de poort die nog moet */ G.terugOpLijn =
  () => {
    if (!active) return null;
    const a = active,
      l = a.l,
      p = a.r.C[a.cp];
    const i = Math.max(0, p ? Math.min(a.pli, Math.round((p.ls / l.len) * l.n) - 10) : a.pli);
    a.pli = i;
    a.fout = a.wegT = 0;
    let g = ground(l.x[i], l.z[i], pl.y + 3);
    if (g.c === CLS.water && !g.deck) g = ground(l.x[i], l.z[i], 99);
    return { x: l.x[i], z: l.z[i], y: g.h, h: l.h[i] };
  };
let lijnT = 0;
const C0 = i => active.r.C[i % active.r.C.length];
export function updateRaces(dt) {
  if (!active) return;
  const a = active;
  if ((lijnT -= dt) < 0) {
    lijnT = 0.4;
    const P = a.r.P,
      i = opLijn(a),
      R = [[pl.x, pl.z]];
    for (let k = i + 1; k < P.length && k < i + 70; k++) R.push(P[k]);
    if (a.lap + 1 < a.r.rondes) for (let k = 0; k < 70 - (P.length - i); k++) R.push(P[k]);
    game.route = R;
    if (a.l.Y) {
      gateCur.position.y = poortHoogte(C0(a.cp));
      if (gateNext.visible) gateNext.position.y = poortHoogte(C0(a.cp + 1));
    }
    zetBorden();
  }

  // aftellen: wie pas in de laatste tel gas geeft, komt beter weg
  if (a.cd > 0) {
    a.cd -= dt;
    /* al eerder op het gas is geen goede start */ if (a.cd > 0.9) a.teVroeg = input.y > 0.25;
    else if (a.cd > 0 && input.y > 0.25) a.revReady = !a.teVroeg;
    if (a.cd <= 0.9 && input.y <= 0.25) a.teVroeg = false;
    const n = Math.ceil(a.cd);
    if (n !== a.lastCd && n >= 0) {
      a.lastCd = n;
      if (n > 0) {
        G.big?.(String(n), a.r.naam, 'win');
        sfx.countdown?.(false);
      } else {
        G.big?.(
          t('start'),
          opAanraak() ? t('startNitro.aanraak') : t('startNitro.toets', { toets: knopOf('Shift') }),
          'win'
        );
        sfx.countdown?.(true);
        if (a.revReady) {
          a.duw = 0.9;
          ui.toast(t('goedeStart'), 'baan');
        }
      }
    }
    if (a.cd > 0) {
      // op je plek tot de start, ook met het gas al in
      const q = a.start;
      pl.x = q.x;
      pl.z = q.z;
      pl.h = q.h;
      pl.vx = pl.vz = pl.v = 0;
      if (a.l.Y) pl.y = hoogteLijn(a.l, 0, pl.x, pl.z, pl.y);
      if (pl.car) {
        pl.car.x = pl.x;
        pl.car.y = pl.y;
        pl.car.z = pl.z;
        pl.car.h = pl.h;
        cars.move(pl.car);
      }
      stapRaceSfeer(a, pl, hulplijn);
      stapDuel(a, dt, 0);
      ui.job(raceHud());
      return;
    }
  }

  a.t += dt;
  stapRaceSfeer(a, pl, hulplijn);
  if (a.duw > 0) {
    a.duw -= dt;
    if (input.y > 0.25 && pl.mode === 'car') {
      pl.vx += Math.cos(pl.h) * 5 * dt;
      pl.vz -= Math.sin(pl.h) * 5 * dt;
    }
  }
  // driften laadt de nitro langzaam op; dat staat er één keer per race bij
  if (pl.mode === 'car' && (pl.skid || 0) > 0.32 && Math.abs(pl.v || 0) > 13) {
    pl.nitro = Math.min(1, (pl.nitro || 0) + dt * 0.14);
    a.driftT = (a.driftT || 0) + dt;
    if (a.driftT > 1.2 && !a.driftTip) {
      a.driftTip = 1;
      ui.toast(t('driftNitro'), 'drift');
    }
  } else a.driftT = 0;
  // het startwoord na een tel weg, zodat je de eerste bocht ziet
  if (a.t > 0.9 && !a.vrij) {
    a.vrij = 1;
    const b = document.getElementById('big-txt');
    if (b?.children[0].textContent === 'Start!') b.className = '';
  }
  // eigen ghost-rit opnemen (elke 0.15s, max 2400 punten)
  a.recT -= dt;
  if (a.recT <= 0 && a.rec.length < 2400) {
    a.recT = 0.15;
    a.rec.push([+a.t.toFixed(2), +pl.x.toFixed(2), +pl.y.toFixed(2), +pl.z.toFixed(2), +pl.h.toFixed(3)]);
  }
  // opgeslagen ghost-car vloeiend afspelen
  if (ghostMesh && a.ghost?.length > 2) {
    const gs = a.ghost;
    if (a.t <= gs[gs.length - 1][0]) {
      let idx = 0;
      while (idx < gs.length - 2 && gs[idx + 1][0] < a.t) idx++;
      const s0 = gs[idx],
        s1 = gs[idx + 1],
        f = clamp((a.t - s0[0]) / Math.max(0.001, s1[0] - s0[0]), 0, 1);
      ghostMesh.position.set(lerp(s0[1], s1[1], f), lerp(s0[2], s1[2], f), lerp(s0[3], s1[3], f));
      ghostMesh.rotation.y = s0[4] + angDiff(s0[4], s1[4]) * f;
      // vlak bij je vervaagt hij, anders zit je in een blauwe doos
      const k = clamp((Math.hypot(ghostMesh.position.x - pl.x, ghostMesh.position.z - pl.z) - 4) / 8, 0, 1);
      ghostMesh.children[0].material.opacity = 0.34 * k;
      ghostMesh.children[2].material.opacity = 0.75 * k;
      ghostMesh.visible = k > 0.02;
    } else ghostMesh.visible = false;
  } else if (ghostMesh) ghostMesh.visible = false;
  const C = a.r.C;
  const cur = C[a.cp];
  {
    const q = volgPunt(a.l, pl.x, pl.z, a.pli, 40);
    if (Math.hypot(a.l.x[q] - pl.x, a.l.z[q] - pl.z) < 45) a.pli = q;
    else {
      const s = C[a.cp ? a.cp - 1 : 0];
      if (a.cp) a.pli = Math.round((s.ls / a.l.len) * a.l.n) % a.l.n;
    }
  }

  for (const r of a.rivals) updateRival(r, dt, a);
  for (let i = 0; i < a.rivals.length; i++)
    for (let j = i + 1; j < a.rivals.length; j++) {
      const p = a.rivals[i],
        q = a.rivals[j],
        n = raak(p, q.x, q.z);
      if (n) {
        const d = n[2] * Math.min(0.5, dt * 8);
        p.x -= n[0] * d;
        p.z -= n[1] * d;
        q.x += n[0] * d;
        q.z += n[1] * d;
        cars.move(p);
        cars.move(q);
      }
    }
  slipstroom(a, dt);
  a.rakel += stapRakelings(dt);
  stapPlek(a, dt);
  stapKoers(a, dt, cur);
  stapVast(a, dt);
  stapDuel(a, dt, voorOp(a));

  // Hot Pursuit: keihard straatracen kan politie wekken
  a.copT -= dt;
  if (a.copT <= 0 && Math.abs(pl.v) > 26) {
    a.copT = 9;
    heatUp(0.45, t('illegaal'));
  }

  // checkpoint gehaald?
  let door = false;
  if (cur) {
    const co = Math.cos(cur.h),
      si = -Math.sin(cur.h),
      dx = pl.x - cur.x,
      dz = pl.z - cur.z,
      f = dx * co + dz * si;
    door =
      Math.hypot(dx, dz) < 16 ||
      (a.al?.p === cur && a.al.f < 0 && f >= 0 && f < 8 && Math.abs(-dx * si + dz * co) < 26);
    a.al = { p: cur, f };
  }
  if (door) {
    // tussentijd op elk punt, vergeleken met je beste rit
    {
      const k = a.tussen.push(Math.round(a.t * 10) / 10) - 1;
      if (a.beste?.[k] !== undefined) {
        a.delta = a.tussen[k] - a.beste[k];
        a.deltaT = a.t;
      }
    }
    a.cp++;
    sfx.checkpoint?.();
    pl.nitro = Math.min(1, (pl.nitro || 0) + 0.18);
    if (a.cp >= C.length) {
      if (a.lap + 1 < a.r.rondes) {
        a.lap++;
        a.cp = 0;
        const vorige = a.t - a.ronden.reduce((s, q) => s + q, 0);
        a.ronden.push(vorige);
        ui.toast(
          t('vorige', {
            ronde: a.lap + 1 < a.r.rondes ? t('ronde', { nr: a.lap + 1 }) : t('laatste'),
            tijd: fmt(vorige),
          }),
          'ronde'
        );
      } else {
        // FINISH!
        const pos = spelerPositie(a);
        a.rec.push([+a.t.toFixed(2), +pl.x.toFixed(2), +pl.y.toFixed(2), +pl.z.toFixed(2), +pl.h.toFixed(3)]); // de rit loopt tot de streep
        const duel = eindDuel(a),
          rit = {
            baan: a.r.id,
            auto: pl.car?.type || 'mustang',
            tijd: Math.round(a.t * 10) / 10,
            len: Math.round(a.r.wegLen),
            tussen: a.tussen,
            samples: a.rec,
          };
        const extra = Math.min(a.rakel, 15) * 3,
          prijs = (a.r.prijs[pos - 1] || 10) + extra;
        S.sr ||= {};
        const rec = !S.sr[a.r.id] || a.t < S.sr[a.r.id];
        const oudste = S.sr[a.r.id];
        if (rec) {
          S.sr[a.r.id] = Math.round(a.t * 10) / 10;
          (S.srt ||= {})[a.r.id] = a.tussen;
          (S.sra ||= {})[a.r.id] = pl.car?.type;
          saveRaceGhost(a.r.id, a.t, a.rec);
        }
        save();
        addMoney(prijs);
        sfx.win();
        if (pos === 1) G.egg?.('straatkoning');
        // wie nog rijdt, krijgt de tijd die hij met zijn eigen tempo zou halen
        const rijen = a.rivals
          .map(c => ({
            naam: NAAM[c.type] || t('tegenstander'),
            kleur: c.col,
            t: c.klaar ?? a.t + Math.max(0.1, (a.r.len - meters(a, c)) / 24),
          }))
          .sort((p, q) => p.t - q.t);
        rijen.splice(pos - 1, 0, { naam: t('jij'), kleur: pl.car?.col || [1, 1, 1], t: a.t, ik: 1 });
        for (const q of rijen) q.tijd = fmt(q.t);
        const nr = streetRaces.indexOf(a.r),
          volgende = streetRaces[(nr + 1) % streetRaces.length];
        stopStreetRace();
        setTimeout(() => {
          if (!active && G.gameMode === 'race') {
            toonUitslag({
              baan: a.r.naam,
              rijen,
              tekst: [
                a.rakel ? t('verdiendRakel', { e: prijs, extra, n: a.rakel }) : t('verdiend', { e: prijs }),
                !rec
                  ? t('tekort', { tijd: fmt(S.sr[a.r.id]), sec: sec(a.t - S.sr[a.r.id]) })
                  : oudste
                    ? t('besteSneller', { sec: sec(oudste - a.t) })
                    : t('beste'),
              ].join(' '),
              knoppen: [
                [t('weer'), () => startStreetRace(a.r.id)],
                [t('doorNaar', { baan: volgende.naam }), () => startStreetRace(volgende.id)],
                [t('vrij')],
              ],
              meta: { record: !!(rec && oudste) },
            });
            naUitslag(duel, rit);
          }
        }, 900);
        if (G.gameMode !== 'race')
          G.big?.(t('plaats', { nr: pos, rang: rang(pos) }), t('erbij', { tijd: fmt(a.t), e: prijs }), 'win');
        return;
      }
    }
    updateGates();
  }

  a.hudT -= dt;
  if (a.hudT <= 0) {
    a.hudT = 0.15;
    ui.job(raceHud());
  }
}

export function raceHud() {
  if (!active) return null;
  const C = active.r.C;
  const cur = C[active.cp];
  const pos = active.pos;
  return {
    plek: pos,
    t: `${active.r.naam}, ${pos}${t('plekVan4', { rang: rang(pos) })}`,
    verschil:
      active.delta === null || active.t - active.deltaT > 4
        ? ''
        : t(active.delta <= 0 ? 'sneller' : 'langzamer', { sec: sec(active.delta) }),
    d:
      active.cd > 0
        ? t('klaar')
        : active.r.rondes > 1
          ? t('rondePunt', { r: active.lap + 1, rondes: active.r.rondes, nr: active.cp + 1, tot: C.length })
          : t('puntVan', { nr: active.cp + 1, tot: C.length }),
    time: active.t,
    m: cur ? Math.hypot(cur.x - pl.x, cur.z - pl.z) : 0,
    up: true,
    dist: cur ? Math.hypot(cur.x - pl.x, cur.z - pl.z) : null,
  };
}

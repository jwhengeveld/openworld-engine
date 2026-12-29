// Nieuwegein Kart: raceleiding, voorwerpen, camera's en de beker. Het rijden zelf staat in kartrijden.js, de baan in kartbaan.js, het beeld in karthud.js.
import { knopNaam } from '../../engine/kern/invoer/acties.js';
import * as T from 'three';
import { G, ground, collide, clamp, lerp, angDiff, rayWalls } from '../../engine/kern/core.js';
import { cars, makeCar, ruimVerkeer } from '../../engine/leven/actors.js';
import { trams } from '../../engine/ov/tram.js';
import { pl, enterCar } from '../../engine/speler/player.js';
import { splitState, setSplitPlayers, zetKijkers } from '../split/splitscreen.js';
import { readSplitInput, input, ingedrukt, on } from '../../engine/kern/input.js';
import { setWeather, setSeason } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff, sparks } from '../../engine/effect/fx.js';
import { poles } from '../../engine/wereld/props.js';
import { haalWeg } from '../../engine/effect/sloop.js';
import { figuren } from '../../engine/leven/mensen.js';
import { stalls, seated } from '../../engine/leven/life.js';
import { tegelOp } from '../../engine/kern/core.js';
import { keuzes } from '../../engine/scherm/hud.js';
import * as natuur from '../../engine/wereld/nature.js';
import { speel } from '../../engine/geluid/klank.js';
import {
  BANEN,
  baan,
  bij,
  bouwBaan,
  ruimBaan,
  warmBaan,
  stapBaan,
  plekOpBaan,
  schansHoogte,
  hoogteOp,
  herstelDek,
  opBaan,
} from './kartbaan.js';
import {
  KLASSEN,
  nieuweKart,
  stapKart,
  botsKarts,
  slipstroom,
  denkKart,
  geefBoost,
  raak,
  zetTerug,
  trap,
} from './kartrijden.js';
import {
  bouwKarts,
  tekenKarts,
  tekenCoureurs,
  verbergKarts,
  beginDingen,
  eindDingen,
  zetDing,
  HEX,
} from './kartmodel.js';
import { bouwKartDuel, startKartDuel, stapKartDuel, eindKartDuel, naKartUitslag, stopKartDuel } from './uitdagen.js';
import { hudBouw, hudStap, hudWeg, hudBericht, toonUitslag, padAan } from './karthud.js';
import { eigenSleutel } from '../../engine/kern/stad.js';
import { sluitStart } from '../start/start.js';
import { haak } from '../../engine/kern/haken.js';
import { regels } from '../../engine/kern/spelregels.js';
import { rang } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';
/** tijdens het karten rijdt en kijkt het spel zelf, en doen de toetsen van de stad niets */
const BESTURING = {
  stap,
  camera,
  motor: 'kart',
  dicht: new Set(
    'KeyC KeyN KeyB KeyL KeyK KeyG KeyP KeyX KeyZ KeyT KeyJ KeyR KeyO KeyI KeyU KeyY Tab Digit1 Digit2 Digit3 KeyE'.split(
      ' '
    )
  ),
};
export const KART_TRACKS = BANEN,
  PUNTEN = [15, 12, 10, 8, 6, 4, 2, 1],
  AANTAL = 8,
  FINISH = 9;
export const KART_ITEMS = {
  frikandel: {
    get naam() {
      return tekst('kart.frikandelSpeciaal');
    },
    get uit() {
      return tekst('kart.kortEnHard');
    },
  },
  frikandel3: {
    get naam() {
      return tekst('kart.drieFrikandellen');
    },
    get uit() {
      return tekst('kart.drieKeerEen');
    },
  },
  banaan: {
    get naam() {
      return tekst('kart.bananenschil');
    },
    get uit() {
      return tekst('kart.vasthoudenBeschermtJe');
    },
  },
  bal: {
    get naam() {
      return tekst('kart.voetbal');
    },
    get uit() {
      return tekst('kart.loslatenSchietVooruit');
    },
  },
  gans: {
    get naam() {
      return tekst('kart.bozeGans');
    },
    get uit() {
      return tekst('kart.jaagtOpWie');
    },
  },
  kroon: {
    get naam() {
      return tekst('kart.burgemeesterskroon');
    },
    get uit() {
      return tekst('kart.evenNietTe');
    },
  },
  onweer: {
    get naam() {
      return tekst('kart.onweersbui');
    },
    get uit() {
      return tekst('kart.maaktAlleAnderen');
    },
  },
  oliebol: {
    get naam() {
      return tekst('kart.heteOliebol');
    },
    get uit() {
      return tekst('kart.gooiHemHij');
    },
  },
};
const SLEEP = new Set(['banaan', 'bal', 'gans', 'oliebol']),
  NAMEN = ['Daan', 'Yasmin', 'Sjaak', 'Fenna', 'Emre', 'Lotte', 'Joris', 'Noor'],
  PI = Math.PI;
/** kansen per plek: wie voorop rijdt krijgt verdediging, wie achteraan rijdt een inhaalslag */
const KANS = [
  { banaan: 5, bal: 4, frikandel: 1 },
  { banaan: 3, bal: 4, gans: 1, frikandel: 2, oliebol: 1 },
  { banaan: 2, bal: 3, gans: 3, frikandel: 3, oliebol: 2 },
  { bal: 2, gans: 3, frikandel: 4, oliebol: 3, frikandel3: 1 },
  { gans: 3, frikandel: 3, oliebol: 2, frikandel3: 3, kroon: 1 },
  { gans: 2, frikandel: 2, frikandel3: 4, kroon: 2 },
  { frikandel3: 4, kroon: 3, onweer: 1 },
  { frikandel3: 3, kroon: 4, onweer: 2 },
];
export const kartState = {
  active: false,
  fase: '',
  baan: BANEN[0]?.id,
  klas: 'vlot',
  spelers: 1,
  karts: [],
  tijd: 0,
  tel: 0,
  beker: null,
  record: null,
  sfeer: {},
  get racers() {
    return this.karts;
  },
  get trackId() {
    return this.baan;
  },
};
let scene,
  publiek = [],
  los = [],
  weg = [],
  palenWeg = [],
  auto1 = null,
  kijk = [],
  klas = KLASSEN[1],
  beurt = 0,
  uitslagT = 0,
  bezig = 0;
const st = kartState;
const KK = eigenSleutel('ng-kart-', 'kart-'),
  lees = (k, v) => {
    try {
      return JSON.parse(localStorage.getItem(KK + k)) ?? v;
    } catch {
      return v;
    }
  },
  bewaar = (k, v) => {
    try {
      localStorage.setItem(KK + k, JSON.stringify(v));
    } catch {}
  };
export const record = (b = st.baan, k = st.klas) => lees(`rec-${b}-${k}`, null);
export function buildKart(sc) {
  scene = sc;
  bouwKarts(sc);
  verbergKarts();
  bouwKartDuel(sc);
  warmBaan(
    sc
  ); /* alle modellen en materialen staan er al bij het laden: zo hapert de eerste keer gooien of boosten niet */
  addEventListener('keydown', e => {
    if (e.code === 'KeyI' && !e.repeat && st.active && st.spelers < 3 && !/^(INPUT|TEXTAREA)$/.test(e.target?.tagName))
      keuzes();
  }); /* I is tijdens het karten verder dicht; bij drie of vier spelers is het een stuurtoets */
  const v = lees('keuze', {});
  if (BANEN.some(b => b.id === v.baan)) st.baan = v.baan;
  if (KLASSEN.some(k => k.id === v.klas)) st.klas = v.klas;
  haak('figuren', () => {
    if (st.active)
      tekenCoureurs(publiek, splitState.count < 2 && kijk[0]?.beeld === 2 && st.fase !== 'klaar' ? st.karts[0] : null);
  });
  on('KeyV', () => {
    if (st.active && kijk[0] && st.fase !== 'kies') kijk[0].beeld = (kijk[0].beeld + 1) % 3;
  });
}

/** naar de baan toe: meteen rijden (meteen), anders het startscherm met een vlucht over de baan erachter */
export async function startKart(id = st.baan, spelers = st.spelers || 1, meteen = false) {
  if (!BANEN.some(b => b.id === id)) id = BANEN[0].id;
  const mij = ++bezig;
  opruimen();
  st.active = G.kartActive = true;
  regels.besturing = BESTURING;
  st.fase = 'laden';
  st.baan = id;
  st.spelers = clamp(spelers | 0 || 1, 1, 4);
  sluitStart();
  setSplitPlayers(1);
  hudBouw(1);
  hudWeg();
  zetLive(false);
  if (G.crowdKart === undefined) G.crowdKart = G.crowd ?? 1;
  G.crowd = 0;
  const def = BANEN.find(b => b.id === id),
    p0 = def.p
      .split(' ')[0]
      .split(',')
      .map(v => v / 10);
  G.hour = st.sfeer.uur ?? def.uur;
  setWeather(st.sfeer.weer || def.weer, true);
  setSeason(def.sz, true);
  bouwKarts(scene);
  auto1 ||= makeCar({ type: 'mini21', x: p0[0], z: p0[1], y: 0, h: 0, state: 'park', gestolen: true });
  auto1.hide = true;
  cars.add(auto1);
  if (pl.car !== auto1) enterCar(auto1);
  pl.fp = false;
  Object.assign(pl, { x: p0[0], z: p0[1], y: ground(p0[0], p0[1]).h, v: 0, vx: 0, vz: 0 });
  kijk = [{ beeld: kijk[0]?.beeld || 0, x: 0, y: 0, z: 0, h: 0, nieuw: true, vlucht: 0 }];
  for (let i = 0; i < 240 && !tegelOp(p0[0], p0[1]); i++) {
    await new Promise(r => setTimeout(r, 50));
    if (mij !== bezig) return;
  }
  bouwBaan(def, scene);
  ruimBaanLeeg();
  st.fase = 'kies';
  meteen ? naarStart() : keuze();
}
const keuze = () => {
  st.fase = 'kies';
  hudWeg();
  G.kiesSpel('kart', () => G.switchMode('vrij'));
};
/** wat op het startscherm gekozen is: snelheid, spelers, losse race of de beker, en eventueel een andere tijd en ander weer */
export function zetKart(w = {}) {
  if (KLASSEN.some(k => k.id === w.klas)) st.klas = w.klas;
  if (BANEN.some(b => b.id === w.baan)) st.baan = w.baan;
  st.sfeer = { uur: w.uur, weer: w.weer };
  bewaar('keuze', { baan: st.baan, klas: st.klas });
}
export const nieuweBeker = () => {
  st.beker = { race: 0, punten: Array(AANTAL).fill(0) };
  return BANEN[0].id;
};
/** Geparkeerde auto's, palen, bloemen en tafels op de baan gaan even weg. De stad laadt onderweg bij, dus dit loopt de hele race door. Wat bij een verdwenen stuk stad hoort komt niet terug. */
function terugLater(x, z, f) {
  const t = tegelOp(x, z);
  palenWeg.push(() => {
    if (tegelOp(x, z) === t) f();
  });
}
function veegRij(p) {
  cars.near(p.x, p.z, p.w + 2.6, c => {
    if (c !== auto1 && c.state === 'park' && !c.driven) nietNu.push(c);
  });
  for (const c of nietNu) {
    cars.del(c);
    terugLater(c.x, c.z, () => cars.add(c));
  }
  nietNu.length = 0;
  poles.near(p.x, p.z, p.w + 2, o => {
    const d = Math.abs(-(o.x - p.x) * p.tz + (o.z - p.z) * p.tx),
      l = Math.abs((o.x - p.x) * p.tx + (o.z - p.z) * p.tz);
    if (l < 1.3 && d < p.w + (p.wal ? 1.9 : 0.75) + Math.min(1, o.r || 0) && Math.abs((o.y ?? p.y) - p.y) < 2)
      nietNu.push(o);
  });
  for (const o of nietNu) terugLater(o.x, o.z, haalWeg(o));
  nietNu.length = 0;
}
const nietNu = [],
  dingWeg = [];
let veegI = 0;
function dingOpBaan(q, s) {
  if (!q.uit && opBaan(q[0], q[2], q[1], s.sz === 2 ? 2.2 : (s.breed ??= Math.min(1.6, 0.35 + straal(s))))) {
    q.uit = 1;
    dingWeg.push(q);
    s.x = 1e9;
  }
}
const straal = s => {
  const g = s.mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox;
  return Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
};
/** marktkramen op de baan, met de verkoper en de klanten erbij, gaan aan de kant; wie op de baan zit of staat ook */
function ruimMarkt(leeg) {
  for (const s of stalls) s.weg = leeg && opBaan(s.x, s.z, s.y, 2.7);
  for (const h of seated)
    h.weg = leeg && (opBaan(h.x, h.z, h.y, 0.7) || stalls.some(s => s.weg && Math.hypot(s.x - h.x, s.z - h.z) < 3));
}
/** bomen op of binnen anderhalve meter van de rijbaan gaan zolang het karten duurt weg (zonder vallen) */
let bomenTerug = [],
  bomenT = 0;
function bomenWeg(x, z, r) {
  const f = natuur.ruimBomen?.(x, z, r, (bx, bz) => opBaan(bx, bz, null, 1.6));
  if (f) bomenTerug.push(f);
}
function bomenHeleBaan() {
  const X = baan.P.map(p => p.x),
    Z = baan.P.map(p => p.z),
    x0 = Math.min(...X),
    x1 = Math.max(...X),
    z0 = Math.min(...Z),
    z1 = Math.max(...Z);
  bomenWeg((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 12);
}
function bomenHerstel() {
  for (const f of bomenTerug) f();
  bomenTerug = [];
  bomenT = 0;
}
function ruimBaanLeeg() {
  bomenHeleBaan();
  ruimMarkt(true);
  for (const p of baan.P) veegRij(p);
  for (const s of G.scatters) for (const l of s.c.values()) for (const q of l) dingOpBaan(q, s);
  G.nieuwDing = dingOpBaan;
  ruimVerkeer();
}
function veegVerder(dt) {
  if ((bomenT += dt) > 2) {
    bomenT = 0;
    const m = st.karts.filter(q => q.mens);
    for (const q of m.length ? m : [pl]) bomenWeg(q.x, q.z, 150);
  }
  for (let i = 0; i < 6; i++) veegRij(bij((veegI = (veegI + 1) % baan.N)));
  herstelDek(st.fase === 'race' ? 6 : 40);
}

function naarStart() {
  bomenHerstel();
  bomenHeleBaan();
  /* opnieuw beginnen: eerst terug, dan weer weg */ hudWeg();
  klas = KLASSEN.find(k => k.id === st.klas) || KLASSEN[1];
  const n = st.spelers,
    F = figuren();
  st.karts = [];
  los = [];
  st.tijd = 0;
  beurt = 0;
  uitslagT = 0;
  const orde = st.beker?.volgorde || [...Array(AANTAL).keys()].map(i => (i + n) % AANTAL); // spelers starten achteraan, in de beker op stand
  for (let i = 0; i < AANTAL; i++) {
    const plek = orde.indexOf(i),
      rij = plek >> 1,
      s = 4.3 - rij * 4.8,
      kant = plek & 1 ? 1 : -1,
      p = bij(Math.round(s / (baan.L / baan.N))),
      o = kant * 1.7,
      mens = i < n,
      x = p.x - p.tz * o,
      z = p.z + p.tx * o;
    st.karts.push(
      nieuweKart({
        nr: i,
        mens,
        naam: mens ? (n > 1 ? tekst('kart.speler', { nr: i + 1 }) : tekst('kart.jij')) : NAMEN[i],
        kleur: HEX[i],
        kunde: 0.25 + (0.75 * ((i * 5 + 3) % 8)) / 7,
        x,
        z,
        y: hoogteOp(x, z, p.i),
        h: p.h,
        i: p.i,
        plaats: plek + 1,
        cp: 3,
        ronde: 0,
        fig: { fig: i === 0 ? pl.fig : F[(i * 7 + 3) % F.length], s: 1 },
        reactie: Math.random() * 0.5,
      })
    );
  }
  zetPubliek();
  kijk = Array.from({ length: n }, (_, i) => ({
    beeld: kijk[i]?.beeld || 0,
    x: 0,
    y: 0,
    z: 0,
    h: st.karts[i].h,
    nieuw: true,
    intro: 0,
    duw: 0,
    fov: 64,
  }));
  zetKijkers(n);
  hudBouw(n, st);
  st.rec = record();
  st.fase = 'aftellen';
  st.tel = 5.4;
  for (const c of [...baan.kisten, ...baan.munten]) c.weg = 0;
  sfx.klaar();
  hudBericht(-1, BANEN.find(b => b.id === st.baan).naam, 2);
  gezien.clear();
  startKartDuel(st);
}
function zetPubliek() {
  const F = figuren();
  publiek = [];
  for (let t = 0; t < 34 && publiek.length < 18; t++) {
    const s = -7 + (t >> 1) * 2.1,
      k = t & 1 ? 1 : -1,
      p = bij(Math.round(s / 2)),
      o = k * (p.w + 2 + (t % 3) * 0.35),
      x = p.x - p.tz * o,
      z = p.z + p.tx * o,
      g = ground(x, z, p.y + 1),
      q = { x, z };
    if (Math.abs(g.h - p.y) > 0.7 || g.c === 17 || collide(q, 0.4, p.y, 1.7)) continue;
    publiek.push({
      fig: F[(t * 11 + 5) % F.length],
      x,
      z,
      y: g.h,
      h: p.h + (k > 0 ? PI / 2 : -PI / 2),
      act: ['juich', 'klap', 'zwaai', 'klap'][t % 4],
      s: 0.96 + (t % 5) * 0.02,
    });
  }
}

// ---------- voorwerpen
const kiesDing = k => {
  const v = KANS[clamp(k.plaats - 1, 0, 7)];
  let s = 0;
  for (const n in v) s += v[n];
  let r = Math.random() * s;
  for (const n in v) if ((r -= v[n]) < 0) return n;
  return 'banaan';
};
export function grantKartItem(i, id) {
  const k = st.karts[i];
  if (!k || !KART_ITEMS[id]) return false;
  k.kist = 0;
  geef(k, id);
  return true;
}
const gezien = new Set();
function geef(k, id) {
  if (k.mens) ((k.uitleg = { id, t: gezien.has(k.nr + id) ? 1.8 : 4.5 }), gezien.add(k.nr + id));
  k.ding = id === 'frikandel3' ? 'frikandel' : id;
  k.dingN = id === 'frikandel3' ? 3 : 1;
  k.dingT = 1 + Math.random() * 3.5;
}
const vooruit = (k, d, z = 0) => [
  k.x + Math.cos(k.h) * d + Math.sin(k.h) * z,
  k.z - Math.sin(k.h) * d + Math.cos(k.h) * z,
];
function gebruik(k, achteruit) {
  const id = k.sleept || k.ding;
  if (!id || k.spin > 0 || k.terug > 0) return false;
  const d = achteruit ? -1.9 : 1.9,
    [x, z] = vooruit(k, d),
    h = achteruit ? k.h + PI : k.h,
    v = klas.top * 1.42;
  k.sleept = null;
  if (id === 'frikandel') {
    geefBoost(k, 1.5, 1.1);
  } else if (id === 'kroon') {
    k.ster = 7.5;
    k.klein = 0;
    k.spin = 0;
    if (k.mens) sfx.record();
  } else if (id === 'onweer') {
    sfx.donder ? sfx.donder(1) : sfx.boom();
    const f = document.getElementById('flash');
    if (f) {
      f.style.background = '#dfe8ff';
      f.style.opacity = '.6';
      setTimeout(() => (f.style.opacity = '0'), 130);
    }
    for (const o of st.karts)
      if (o !== k && o.ster <= 0 && !o.klaar) {
        o.klein = 3.5 + 3.5 * (1 - (o.plaats - 1) / 7);
        o.ding = o.sleept = null;
        o.dingN = 0;
        if (o.v > 8) raak(o, 'tol');
        if (o.mens) sfx.klein();
        hudBericht(o.nr, tekst('kart.onweerJeBent'), 1.8);
      }
  } else if (id === 'banaan') {
    const [a, b] = vooruit(k, -1.7);
    los.push({ s: id, x: a, z: b, y: ground(a, b, k.y + 1).h, h: Math.random() * 6, v: 0, van: k, vrij: 0.7, t: 60 });
    if (k.mens) sfx.klots?.();
  } else {
    const o = {
      s: id,
      x,
      z,
      y: k.y + 0.1,
      h,
      v: v + Math.max(0, k.v) * (achteruit ? 0 : 0.12),
      vy: 0,
      van: k,
      vrij: 0.45,
      t: 9,
      i: k.i,
      stuit: 5,
    };
    if (id === 'oliebol') {
      o.vy = 7;
      o.v = achteruit ? 8 : 15 + k.v * 0.7;
      o.t = 2.1;
    }
    if (id === 'gans') {
      sfx.gak();
      o.doel = achteruit ? null : st.karts.find(q => q.plaats === k.plaats - 1);
    }
    if (k.mens) sfx.swoosh?.();
    los.push(o);
  }
  if (--k.dingN <= 0) {
    k.ding = null;
    k.dingN = 0;
  }
  return true;
}
export const kartUseItem = (i = 0) => {
  const k = st.karts[i];
  return !!(st.fase === 'race' && k && gebruik(k, false));
};
function knal(o) {
  sfx.boom?.();
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * 6.28,
      v = 3 + Math.random() * 7;
    puff(
      i & 1 ? 0 : 2,
      o.x,
      o.y + 0.5,
      o.z,
      Math.cos(a) * v,
      1 + Math.random() * 6,
      Math.sin(a) * v,
      i & 1 ? 0.9 : 0.16,
      i & 1 ? 1.1 : 0.5,
      i & 1 ? [0.82, 0.8, 0.76] : [7, 3, 0.7],
      i & 1 ? 0.5 : 1
    );
  }
  for (const k of st.karts) if (Math.hypot(k.x - o.x, k.z - o.z) < 5.2) raak(k, 'klap');
}
function stapDingen(dt) {
  for (let n = los.length - 1; n >= 0; n--) {
    const o = los[n];
    o.t -= dt;
    o.vrij -= dt;
    let dood = o.t <= 0;
    if (o.v) {
      if (o.s === 'gans') {
        if (o.doel && (o.doel.klaar || o.doel.terug > 0)) o.doel = null;
        const q = plekOpBaan(o.x, o.z, o.i);
        o.i = q.i;
        let tx, tz;
        const d = o.doel ? Math.hypot(o.doel.x - o.x, o.doel.z - o.z) : 99;
        if (d < 16) {
          tx = o.doel.x;
          tz = o.doel.z;
        } else {
          const p = bij(o.i + 4);
          tx = p.x;
          tz = p.z;
        }
        o.h += clamp(angDiff(o.h, Math.atan2(-(tz - o.z), tx - o.x)), -5 * dt, 5 * dt);
        if (Math.random() < dt * 2.2) sfx.gak();
        if (Math.random() < dt * 14) puff(0, o.x, o.y + 0.5, o.z, 0, 0.3, 0, 0.06, 0.8, [0.9, 0.9, 0.88], 0.8);
      }
      const m = Math.ceil((o.v * dt) / 0.3);
      for (let j = 0; j < m; j++) {
        o.x += (Math.cos(o.h) * o.v * dt) / m;
        o.z -= (Math.sin(o.h) * o.v * dt) / m;
        const p = { x: o.x, z: o.z },
          u = {};
        let hit = collide(p, 0.32, o.y + 0.2, 0.5, u),
          nx = u.x,
          nz = u.z;
        const q = o.s === 'gans' ? null : plekOpBaan(o.x, o.z, o.i, 5);
        if (q) {
          o.i = q.i;
          const w = q.p.w + 1;
          if (!hit && q.p.wal && q.opzij * q.p.wal > w) {
            hit = true;
            nx = q.p.tz * q.p.wal;
            nz = -q.p.tx * q.p.wal;
          }
        }
        if (hit && nx !== undefined) {
          o.x = p.x + nx * 0.05;
          o.z = p.z + nz * 0.05;
          const vx = Math.cos(o.h),
            vz = -Math.sin(o.h),
            k = vx * nx + vz * nz;
          if (k < 0) {
            o.h = Math.atan2(-(vz - 2 * k * nz), vx - 2 * k * nx);
            if (o.s === 'bal') {
              sfx.klots?.();
              if (--o.stuit < 0) dood = true;
            } else if (o.s === 'gans') {
              o.stuit--;
              if (o.stuit < 0) dood = true;
            } else o.v *= 0.4;
          }
          break;
        }
      }
      const g = ground(o.x, o.z, o.y + 1),
        gy = hoogteOp(o.x, o.z, o.i ?? 0, o.y) + schansHoogte(o.x, o.z);
      if (o.s === 'oliebol') {
        o.vy -= 20 * dt;
        o.y += o.vy * dt;
        if (o.y < gy) {
          o.y = gy;
          o.vy = Math.abs(o.vy) * 0.35;
          o.v *= 0.55;
        }
        if (Math.random() < dt * 40) puff(0, o.x, o.y + 0.6, o.z, 0, 1.1, 0, 0.16, 0.6, [0.9, 0.9, 0.9], 0.35);
      } else {
        o.y = Math.abs(gy - o.y) > 1.6 ? o.y - 6 * dt : lerp(o.y, gy, 1 - Math.exp(-dt * 22));
        if (g.c === 17 && !g.deck) dood = true;
      }
      o.dr = (o.dr || 0) + o.v * dt;
    }
    if (!dood)
      for (const k of st.karts) {
        if ((k.klaar && !k.mens) || (k === o.van && o.vrij > 0) || k.terug > 0) continue;
        const dx = o.x - k.x,
          dz = o.z - k.z,
          d = Math.hypot(dx, dz);
        if (d > 1.9 || Math.abs(o.y - k.y) > 1.7) continue;
        const f = dx * Math.cos(k.h) - dz * Math.sin(k.h);
        if (k.sleept && f < -0.3 && d < 1.9) {
          k.sleept = null;
          if (--k.dingN <= 0) k.ding = null;
          dood = true;
          sparks(o.x, o.y + 0.4, o.z, 8);
          hudBericht(k.nr, tekst('kart.afgeweerd'), 1.1);
          break;
        }
        if (d > 1.05) continue;
        if (k.ster > 0) {
          dood = true;
          sparks(o.x, o.y + 0.4, o.z, 10);
          break;
        }
        if (o.s === 'oliebol') {
          o.t = 0;
          dood = true;
          break;
        }
        if (raak(k, o.s === 'banaan' ? 'tol' : 'klap')) {
          if (o.van !== k && o.van.mens) {
            hudBericht(o.van.nr, tekst('kart.geraakt', { naam: k.naam }), 1.3);
          }
          if (k.mens)
            hudBericht(
              k.nr,
              {
                banaan: tekst('kart.uitgegleden'),
                bal: tekst('kart.geraaktDoorEen'),
                gans: tekst('kart.gepaktDoorDe'),
              }[o.s],
              1.4
            );
        }
        dood = true;
        break;
      }
    if (dood) {
      if (o.s === 'oliebol') knal(o);
      else if (o.v)
        for (let j = 0; j < 7; j++)
          puff(
            0,
            o.x,
            o.y + 0.3,
            o.z,
            (Math.random() - 0.5) * 4,
            Math.random() * 2,
            (Math.random() - 0.5) * 4,
            0.14,
            0.5,
            [0.9, 0.9, 0.88],
            0.7
          );
      los.splice(n, 1);
    }
  }
}
function tekenDingen() {
  beginDingen();
  const t = G.time;
  for (const o of los)
    zetDing(
      o.s,
      o.x,
      o.y + (o.s === 'gans' ? Math.abs(Math.sin(t * 16)) * 0.1 : 0),
      o.z,
      o.h,
      o.s === 'bal' ? 0 : o.s === 'gans' ? Math.sin(t * 16) * 0.1 : 0,
      o.s === 'oliebol' ? 1.25 + Math.max(0, 0.5 - o.t) * Math.sin(t * 40) * 0.5 : 1.12
    );
  for (const k of st.karts) {
    const id = k.sleept || (k.dingN > 1 ? k.ding : null);
    if (!id || k.terug > 0.85) continue;
    if (k.sleept) {
      const [x, z] = vooruit(k, -1.5);
      zetDing(id, x, k.y + 0.02, z, k.h, 0, 0.95);
    } else
      for (let j = 0; j < k.dingN; j++) {
        const a = t * 2.6 + (j * 2 * PI) / k.dingN;
        zetDing(id, k.x + Math.cos(a) * 1.25, k.y + 0.55, k.z + Math.sin(a) * 1.25, -a, 0, 0.8);
      }
  }
  eindDingen();
}

// ---------- een beeld verder
function invoer(i) {
  if (st.spelers === 1)
    return {
      x: clamp(input.x, -1, 1),
      gas: document.body.classList.contains('touch') && st.fase === 'race' && input.y > -0.5 ? 1 : clamp(input.y, 0, 1),
      rem: clamp(-input.y, 0, 1),
      drift: !!input.hb,
      ding: !!(ingedrukt('KeyF') || ingedrukt('KeyE') || ingedrukt('ControlLeft') || input.fire),
      om: ingedrukt('KeyC'),
    };
  const r = readSplitInput(i);
  return { x: r.x, gas: clamp(r.y, 0, 1), rem: clamp(-r.y, 0, 1), drift: r.drift, ding: r.item, om: r.cam };
}
function stap(dt) {
  if (!st.active) return;
  if (baan.N) veegVerder(dt);
  pl.vx = pl.vz = 0;
  if (!st.karts.length || st.fase === 'laden' || st.fase === 'kies') {
    pl.v = 0;
    if (baan.N) stapBaan(dt);
    return;
  }
  const R = st.karts;
  if (st.fase === 'aftellen') aftellen(dt);
  else {
    st.tijd += dt;
  }
  const race = st.fase !== 'aftellen',
    mens = R.filter(k => k.mens && !k.klaar).sort((a, b) => a.plaats - b.plaats)[0] || null,
    gevaar = los.filter(o => !o.v);
  for (const k of R) {
    let in_;
    if (k.mens && !k.klaar) {
      in_ = k.in = G.kartAuto ? denkKart(k, dt, klas, gevaar, null) : invoer(k.nr);
    } else in_ = race ? denkKart(k, dt, klas, gevaar, mens) : { x: 0, gas: 0, rem: 0, drift: false };
    if (k.mens && k.klaar) in_.ding = false;
    if (!race) {
      k.gasT = k.mens && in_.gas > 0.4 ? k.gasT + dt : 0;
      k.v = 0;
      k.stuur = lerp(k.stuur, in_.x, 0.2);
      if (k.mens && in_.gas > 0.4 && Math.random() < dt * 20)
        puff(0, ...uitlaat(k), 0, 0.5, 0, 0.12, 0.5, [0.7, 0.7, 0.72], 0.3);
      continue;
    }
    const lad = k.drift ? trap(k.lading) : 0,
      was = k.terug;
    let r = dt;
    while (r > 1e-5) {
      const h = Math.min(r, 1 / 60);
      stapKart(k, in_, h, klas);
      r -= h;
    }
    if (k.mens) {
      if (lad && !k.drift && k.boost > 0 && k.spin <= 0) {
        hudBericht(k.nr, [tekst('kart.goedGedrift'), tekst('kart.sterkeDrift'), tekst('kart.topdrift')][lad - 1], 0.9);
        leerDrift();
      }
      if (!was && k.terug > 0) hudBericht(k.nr, tekst('kart.terugOpDe'), 1.4);
    }
    {
      const c = Math.cos(k.h) * 0.9,
        s = -Math.sin(k.h) * 0.9;
      k.voorY = hoogteOp(k.x + c, k.z + s, k.i, k.y) + schansHoogte(k.x + c, k.z + s);
      k.achterY = hoogteOp(k.x - c, k.z - s, k.i, k.y) + schansHoogte(k.x - c, k.z - s);
      if (Math.abs(k.voorY - k.y) > 0.8) k.voorY = k.y;
      if (Math.abs(k.achterY - k.y) > 0.8) k.achterY = k.y;
    }
    // kist → draaiend vak → voorwerp
    if (k.kist > 0) {
      const v = k.kist;
      k.kist -= dt;
      if (k.mens && Math.floor(v * 9) !== Math.floor(k.kist * 9)) sfx.tick();
      if (k.kist <= 0) {
        k.kist = 0;
        geef(k, kiesDing(k));
        if (k.mens) sfx.gekregen();
      }
    }
    if (k.mens && !k.klaar) {
      const druk = in_.ding && !k.wasDing,
        losl = !in_.ding && k.wasDing;
      k.wasDing = in_.ding;
      if (k.ding && !k.kist) {
        if (druk) {
          if (SLEEP.has(k.ding)) k.sleept = k.ding;
          else gebruik(k, false);
        }
      }
      if (losl && k.sleept) gebruik(k, in_.rem > 0.3);
      if (k.sleept && k.spin > 0) k.sleept = null;
    } else if (!k.mens && k.ding && !k.klaar) {
      k.dingT -= dt;
      if (SLEEP.has(k.ding) && k.kunde > 0.4) k.sleept = k.ding;
      if (k.dingT < 0 && slimMoment(k)) {
        gebruik(k, k.ding !== 'banaan' && k.plaats === 1);
        k.dingT = 0.8 + Math.random() * 1.6;
      }
    }
    if (k.mens) {
      let g = null;
      for (const o of los) {
        if (!o.v || (o.van === k && o.vrij > -0.6)) continue;
        const dx = k.x - o.x,
          dz = k.z - o.z,
          d = Math.hypot(dx, dz),
          jaagt = o.doel === k;
        if (d > (jaagt ? 70 : 26) || (!jaagt && Math.abs(angDiff(o.h, Math.atan2(-dz, dx))) > 0.4)) continue;
        if (!g || d < g.d) g = { id: o.s, d, o };
      }
      if (g && k.gevaar?.o !== g.o && !k.klaar) speel('tel', 0.8);
      k.gevaar = k.klaar ? null : g;
    }
    voortgang(k);
    trams_(k);
    /* klem: te weinig voortgang terwijl er gas gegeven wordt */ if (
      k.terug > 0 ||
      k.spin > 0 ||
      (in_.gas < 0.5 && in_.rem < 0.5)
    ) {
      k.klemT = 0;
      k.klemX = k.x;
      k.klemZ = k.z;
    } else {
      k.klemX ??= k.x;
      k.klemZ ??= k.z;
      k.klemT = (k.klemT || 0) + dt;
      if (Math.hypot(k.x - k.klemX, k.z - k.klemZ) > 4) {
        k.klemT = 0;
        k.klemX = k.x;
        k.klemZ = k.z;
      }
      if (k.klemT > (k.mens && !G.kartAuto ? 3.5 : 2)) {
        k.klemT = 0;
        zetTerug(k);
      }
    }
    if (k.slip > 0.35 && k.mens && Math.random() < dt * 26) {
      const [x, z] = vooruit(k, 1.5, (Math.random() - 0.5) * 2.2);
      puff(
        2,
        x,
        k.y + 0.3 + Math.random(),
        z,
        -Math.cos(k.h) * 12,
        0,
        Math.sin(k.h) * 12,
        0.025,
        0.22,
        [2.2, 2.4, 2.6],
        0.7
      );
    }
  }
  if (st.fase === 'race' && st.tijd > 5 && st.tijd - dt <= 5 && !lees('drift', 0))
    hudBericht(
      -1,
      document.body.classList.contains('touch')
        ? tekst('kart.houdDriftVast')
        : tekst('kart.houdVastIn', { toets: knopNaam('Space') || tekst('kart.spatie') }),
      3.5
    );
  if (race) {
    botsKarts(R);
    slipstroom(R, dt);
    stapDingen(dt);
    [...R]
      .sort((a, b) => (a.klaar && b.klaar ? a.tijd - b.tijd : a.klaar ? -1 : b.klaar ? 1 : b.weg - a.weg))
      .forEach((k, i) => {
        if (k.klaar && k.eind) return;
        if (k.mens && i + 1 !== k.plaats) k.plaatsT = G.time;
        k.plaats = i + 1;
      });
    for (const k of R) if (k.klaar) k.eind = k.eind || k.plaats;
  }
  stapBaan(dt);
  if (st.fase === 'finish') {
    uitslagT -= dt;
    if (uitslagT <= 0) uitslag();
  }
  const k = R[0];
  Object.assign(pl, {
    x: k.x,
    y: k.y,
    z: k.z,
    h: k.h,
    v: k.v,
    vx: Math.cos(k.h) * k.v,
    vz: -Math.sin(k.h) * k.v,
    steer: -k.stuur * 0.4,
    thr: st.fase === 'aftellen' ? k.in?.gas || 0 : k.spin > 0 ? 0 : (k.in?.gas ?? 1),
    nitroOn: k.boost > 0,
    skid: k.drift ? 1 : 0,
    gc: k.gr?.c,
  });
  if (auto1) {
    auto1.x = k.x;
    auto1.z = k.z;
    auto1.y = k.y;
    auto1.h = k.h;
    cars.move(auto1);
  }
  tekenKarts(R, dt);
  stapKartDuel(st, dt);
  tekenDingen();
  if (splitState.count >= 2) for (let i = 0; i < st.spelers; i++) volg(i, splitState.cams[i], dt);
  hudStap(dt, st, klas);
}
const uitlaat = k => {
  const [x, z] = vooruit(k, -1.15);
  return [x, k.y + 0.46, z];
};
function slimMoment(k) {
  const s = k.ding;
  if (s === 'frikandel') return Math.abs(bij(k.i + 6).k) < 0.025 && !k.buiten;
  if (s === 'banaan') return st.karts.some(o => o !== k && o.weg < k.weg && k.weg - o.weg < 18);
  if (s === 'bal')
    return (
      k.plaats === 1 ||
      st.karts.some(o => {
        const dx = o.x - k.x,
          dz = o.z - k.z,
          d = Math.hypot(dx, dz);
        return o !== k && d < 26 && Math.abs(angDiff(k.h, Math.atan2(-dz, dx))) < 0.1;
      })
    );
  if (s === 'oliebol') return st.karts.some(o => o !== k && o.weg > k.weg && o.weg - k.weg < 26) || k.plaats === 1;
  return true;
}
function aftellen(dt) {
  const v = st.tel;
  st.tel -= dt;
  const L = baan.lampen;
  if (L)
    L.forEach((l, i) => {
      const a = st.tel < 3.0 - i * 1 + 0.001 && i < 3;
      l.material.color.setRGB(...(a ? [6, 0.25, 0.1] : [0.05, 0.02, 0.02]));
    });
  if (v > 0 && Math.ceil(v) !== Math.ceil(st.tel) && st.tel > 0 && st.tel < 3) sfx.countdown?.(false);
  if (st.tel <= 0) {
    st.fase = 'race';
    st.tel = 0;
    st.goT = G.time;
    sfx.countdown?.(true);
    if (L) for (const l of L) l.material.color.setRGB(0.2, 6, 0.8);
    for (const k of st.karts) {
      if (!k.mens) {
        if (Math.random() < k.kunde * 0.7) geefBoost(k, 0.5 + k.kunde * 0.5, 0.9);
        continue;
      }
      if (k.gasT > 0.35 && k.gasT < 1.15) {
        geefBoost(k, 1.5 - Math.abs(k.gasT - 0.75), 1.05);
        hudBericht(k.nr, tekst('kart.raketstart'), 1.2);
      } else if (k.gasT >= 2) {
        k.spin = 1.0;
        for (let i = 0; i < 9; i++)
          puff(
            0,
            ...uitlaat(k),
            (Math.random() - 0.5) * 2,
            0.8,
            (Math.random() - 0.5) * 2,
            0.35,
            1.1,
            [0.2, 0.2, 0.21],
            0.5
          );
        hudBericht(k.nr, tekst('kart.teVroegGas'), 1.4);
      }
    }
  }
}
function voortgang(k) {
  const L = baan.L,
    s = (k.s - FINISH + L) % L,
    q = Math.min(3, Math.floor((s / L) * 4)),
    oud = k.weg;
  if (q === (k.cp + 1) % 4) {
    k.cp = q;
    if (q === 0) {
      k.ronde++;
      if (k.ronde > 1 && !k.klaar) rondeKlaar(k);
    }
  }
  k.weg = (k.ronde - 1) * L + s - (q === 3 && k.cp === 0 ? L : 0);
  k.achterwaarts = k.mens && k.v > 4 && Math.abs(angDiff(k.h, bij(k.i).h)) > 2 ? (k.achterwaarts || 0) + 1 / 60 : 0;
  if (q > k.cp + 1 && k.cp < 2 && k.weg - oud > 60) k.weg = oud;
}
export const kartRonden = () => ronden();
const ronden = () => BANEN.find(b => b.id === st.baan).ronden;
function rondeKlaar(k) {
  const t = st.tijd - k.rondeT;
  k.rondeT = st.tijd;
  k.rondes.push(t);
  if (k.mens) {
    const r = record();
    if (!r || !r.ronde || t < r.ronde) {
      bewaar(`rec-${st.baan}-${st.klas}`, { ...(r || {}), ronde: t });
      if (r?.ronde) hudBericht(k.nr, tekst('kart.snelsteRondeOoit'), 2);
    }
  }
  if (k.ronde > ronden()) {
    finish(k);
    return;
  }
  if (k.mens) {
    if (k.ronde === ronden()) {
      hudBericht(k.nr, tekst('kart.laatsteRonde'), 2.2);
      sfx.klaroen ? sfx.klaroen() : sfx.checkpoint?.();
    } else sfx.checkpoint?.();
  }
}
function finish(k) {
  k.klaar = true;
  k.tijd = st.tijd;
  k.gevaar = null;
  if (k.mens) hudBericht(k.nr, (n => tekst('kart.finish', { n, e: rang(n) }))(st.karts.filter(q => q.klaar).length), 3);
  k.sleept = null;
  k.ding = null;
  k.dingN = 0;
  k.kist = 0;
  if (k.mens) {
    sfx.win();
    const r = record();
    if (!r?.race || k.tijd < r.race) {
      k.nieuwRec = !!r?.race;
      bewaar(`rec-${st.baan}-${st.klas}`, { ...(record() || {}), race: k.tijd });
    }
    eindKartDuel(st, k);
    for (let i = 0; i < 60; i++)
      puff(
        2,
        k.x + (Math.random() - 0.5) * 8,
        k.y + 4 + Math.random() * 2,
        k.z + (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 3,
        1,
        (Math.random() - 0.5) * 3,
        0.06,
        2,
        [
          [3, 0.3, 0.2],
          [0.3, 0.8, 4],
          [4, 2.8, 0.4],
        ][i % 3],
        1
      );
  }
  if (st.karts.every(q => !q.mens || q.klaar) && st.fase === 'race') {
    st.fase = 'finish';
    uitslagT = 3.6;
  }
}
function uitslag() {
  st.fase = 'klaar';
  const L = baan.L * ronden(),
    R = [...st.karts].sort((a, b) =>
      a.klaar && b.klaar ? a.tijd - b.tijd : a.klaar ? -1 : b.klaar ? 1 : b.weg - a.weg
    ),
    voor = R[0].tijd || st.tijd;
  R.forEach((k, i) => {
    k.plaats = i + 1;
    if (!k.klaar) k.tijd = Math.max(st.tijd + (L - k.weg) / (klas.top * 0.85), (R[i - 1]?.tijd || voor) + 0.1);
  });
  const prijs = [150, 100, 60, 40, 25, 15, 10, 5];
  for (const k of R) if (k.nr === 0) addMoney(prijs[k.plaats - 1]);
  if (st.beker) {
    R.forEach((k, i) => {
      st.beker.punten[k.nr] += PUNTEN[i];
    });
    st.beker.race++;
    st.beker.volgorde = [...R]
      .sort((a, b) => st.beker.punten[a.nr] - st.beker.punten[b.nr])
      .map(k => k.nr)
      .reverse();
  }
  toonUitslag({
    st,
    R,
    BANEN,
    punten: PUNTEN,
    opnieuw: () => {
      hudWeg();
      naarStart();
    },
    volgende: () => {
      const i = st.beker ? st.beker.race : (BANEN.findIndex(b => b.id === st.baan) + 1) % BANEN.length;
      startKart(BANEN[i].id, st.spelers, true);
    },
    kiezen: naarKeuze,
  });
  naKartUitslag(st);
}
function trams_(k) {
  if (k.terug > 0) return;
  for (const t of trams) {
    if (t.uit || !t.m) continue;
    for (const m of t.m) {
      const dx = k.x - m.x,
        dz = k.z - m.z;
      if (dx * dx + dz * dz > 40) continue;
      const h = m.h ?? Math.atan2(-(m.dz || 0), m.dx || 1),
        f = dx * Math.cos(h) - dz * Math.sin(h),
        l = dx * Math.sin(h) + dz * Math.cos(h);
      if (Math.abs(f) < 3.8 && Math.abs(l) < 2) {
        k.px += Math.sin(h) * Math.sign(l || 1) * 9;
        k.pz += Math.cos(h) * Math.sign(l || 1) * 9;
        if (raak(k, 'klap')) hudBericht(k.nr, tekst('kart.deTramHad'), 1.8);
        return;
      }
    }
  }
}

// ---------- keuzes in de la (toets I of de knop Keuzes)
const leerDrift = () => {
  if (!lees('drift', 0)) bewaar('drift', 1);
};
function naarKeuze() {
  stopKartDuel();
  st.beker = null;
  st.karts = [];
  tekenKarts([], 0.016);
  publiek = [];
  los = [];
  tekenDingen();
  splitState.count >= 2 && setSplitPlayers(1);
  hudBouw(1);
  if (kijk[0]) kijk[0].nieuw = true;
  keuze();
}
function opnieuw() {
  if (splitState.count >= 2) setSplitPlayers(1);
  tekenKarts([], 0.016);
  naarStart();
}
export function kartKeuzes() {
  if (!st.active || st.fase === 'laden' || st.fase === 'kies' || !baan.N) return [];
  /* op het keuzescherm staat alles al */ const volgende = () => {
      st.beker = null;
      startKart(BANEN[(BANEN.findIndex(b => b.id === st.baan) + 1) % BANEN.length].id, st.spelers, true);
    },
    snel = {
      kop: tekst('kart.snelheid'),
      opties: KLASSEN.map(q => ({
        t: q.naam,
        aan: q.id === st.klas,
        f: () => {
          st.klas = q.id;
          bewaar('keuze', { baan: st.baan, klas: st.klas });
          opnieuw();
        },
      })),
    },
    L = [];
  L.push({
    kop: tekst('kart.karten'),
    opties: [
      ...(st.beker && st.fase === 'klaar' ? [] : [{ t: tekst('kart.opnieuwStarten'), f: opnieuw }]),
      { t: tekst('kart.volgendeBaan'), f: volgende },
      { t: tekst('kart.andereBaanKiezen'), f: naarKeuze },
    ],
  });
  L.push(snel);
  if (!document.body.classList.contains('touch') || padAan())
    L.push({
      kop: tekst('kart.spelers'),
      opties: [1, 2, 3, 4].map(n => ({
        t: String(n),
        aan: n === st.spelers,
        f: () => {
          st.spelers = n;
          st.beker = null;
          opnieuw();
        },
      })),
    });
  return L;
}

// ---------- camera
const doel = new T.Vector3();
function volg(i, cam, dt, setFov) {
  const k = st.karts[i],
    c = kijk[i];
  if (!k || !c || !cam) return;
  const om = k.in?.om && !k.klaar && st.fase === 'race';
  if (c.nieuw) {
    c.h = k.h;
    c.y = k.y;
    c.nieuw = false;
  }
  c.h += angDiff(c.h, k.h) * (1 - Math.exp(-dt * (k.drift ? 5.5 : 8)));
  c.y = lerp(c.y, k.y, 1 - Math.exp(-dt * (k.lucht ? 7 : 14)));
  c.duw = lerp(c.duw || 0, k.boost > 0 ? 1 : 0, 1 - Math.exp(-dt * (k.boost > 0 ? 9 : 3)));
  c.zij = lerp(c.zij || 0, k.draai * 0.16, 1 - Math.exp(-dt * 4));
  const v = clamp(Math.abs(k.v) / 28, 0, 1.3);
  let f = 60 + v * 11 + c.duw * 13;
  if (st.fase === 'aftellen' && st.tel > 3.05) {
    const t = clamp((5.4 - st.tel) / 2.35, 0, 1),
      e = t * t * (3 - 2 * t),
      a = k.h + PI + (1 - e) * 2.5,
      r = lerp(8.5, 4.3, e),
      y = lerp(3.8, 1.95, e);
    cam.position.set(k.x + Math.cos(a) * r, k.y + y, k.z - Math.sin(a) * r);
    doel.set(k.x + Math.cos(k.h) * 4 * e, k.y + lerp(0.7, 1.0, e), k.z - Math.sin(k.h) * 4 * e);
    f = 52 + 8 * e;
  } else if (k.klaar) {
    c.om = (c.om || 0) + dt * 0.45;
    const a = k.h + PI * 0.75 + Math.sin(c.om) * 0.7,
      r = 4.6;
    cam.position.set(k.x + Math.cos(a) * r, k.y + 1.5, k.z - Math.sin(a) * r);
    doel.set(k.x, k.y + 0.8, k.z);
    f = 52;
    if (st.fase === 'klaar' && splitState.count < 2 && innerWidth > 820) {
      const dx = k.x - cam.position.x,
        dz = k.z - cam.position.z,
        l = Math.hypot(dx, dz) || 1,
        o = 2.1;
      doel.x += (dz / l) * o;
      doel.z -= (dx / l) * o; /* de uitslag staat links: de kart rechts in beeld zetten */
    }
  } else if (c.beeld === 2) {
    const h = k.h + k.hoek * 0.6 + (k.draaiT > 0 ? k.draaiT * k.draaiT * 6.3 : 0) + (om ? PI : 0),
      co = Math.cos(h),
      si = -Math.sin(h);
    cam.position.set(k.x - co * 0.14, k.y + 1.07, k.z - si * 0.14);
    doel.set(k.x + co * 8, k.y + 0.72, k.z + si * 8);
    f += 8;
  } else {
    const D = (c.beeld === 1 ? 5.6 : 3.75) + v * 0.55 - c.duw * 0.35,
      H = c.beeld === 1 ? 2.75 : 1.78,
      h = om ? k.h + PI : c.h + c.zij * 0.5,
      co = Math.cos(h),
      si = -Math.sin(h);
    let px = k.x - co * D,
      pz = k.z - si * D,
      py = c.y + H;
    const w = clamp(rayWalls(k.x, k.y + 1.1, k.z, px, py, pz) * 0.94, 0.25, 1);
    px = lerp(k.x, px, w);
    pz = lerp(k.z, pz, w);
    const g = ground(px, pz, py).h + 0.35;
    cam.position.set(px, Math.max(py, g), pz);
    doel.set(k.x + co * 4.2 + si * c.zij * 1.4, c.y + 0.92, k.z + si * 4.2 - co * c.zij * 1.4);
  }
  if (k.mens && c.schudT > 0) c.schudT -= dt;
  cam.up.set(0, 1, 0);
  cam.lookAt(doel);
  if (c.beeld !== 2 && !k.klaar) cam.rotateZ(-c.zij * 0.1);
  if (setFov) setFov(cam, f, dt * 1.6);
  else {
    cam.fov = lerp(cam.fov, f, 1 - Math.exp(-dt * 5));
    cam.updateProjectionMatrix();
  }
}
function camera(dt, cam, setFov) {
  if (!st.karts.length || st.fase === 'kies' || st.fase === 'laden') {
    const c = kijk[0];
    if (!c || !baan.N) {
      cam.position.set(pl.x + 14, pl.y + 26, pl.z + 14);
      cam.lookAt(pl.x, pl.y, pl.z);
      return;
    }
    c.vlucht = (c.vlucht || 0) + dt * 5.2;
    const i = Math.floor(c.vlucht),
      t = c.vlucht - i,
      m = n => {
        let x = 0,
          z = 0,
          y = 0;
        for (let j = -6; j <= 6; j++) {
          const p = bij(i + n + j),
            q = bij(i + n + j + 1);
          x += lerp(p.x, q.x, t);
          z += lerp(p.z, q.z, t);
          y += lerp(p.y, q.y, t);
        }
        return [x / 13, y / 13, z / 13];
      },
      a = m(-6),
      b = m(9);
    cam.position.set(a[0], a[1] + 7.5, a[2]);
    cam.lookAt(b[0], b[1] + 0.6, b[2]);
    setFov(cam, 58, dt);
    pl.x = a[0];
    pl.z = a[2];
    pl.y = a[1];
    pl.v = 0;
    return;
  }
  volg(0, cam, dt, setFov);
  pl.show = false;
}
export function kartMarkers() {
  return st.active && st.karts.length
    ? st.karts.slice(1).map(k => ({ x: k.x, z: k.z, r: 5.5, c: k.kleur, s: '#fff' }))
    : [];
}
export const kartHudFor = (i = 0) => {
  const k = st.karts[i];
  return k
    ? {
        rank: k.plaats,
        total: st.karts.length,
        lap: clamp(k.ronde, 1, ronden()),
        laps: ronden(),
        coins: k.munten,
        item: k.ding,
      }
    : null;
};
function opruimen() {
  stopKartDuel();
  bomenHerstel();
  ruimMarkt(false);
  hudWeg(true);
  st.karts = [];
  publiek = [];
  los = [];
  ruimBaan();
  verbergKarts();
  G.nieuwDing = null;
  for (const f of palenWeg) f();
  palenWeg = [];
  for (const q of dingWeg) q.uit = 0;
  dingWeg.length = 0;
  for (const s of G.scatters || []) s.x = 1e9;
}
export function stopKart(houd = false) {
  bezig++;
  const was = st.active;
  st.active = false;
  st.fase = '';
  st.beker = null;
  G.kartActive = false;
  regels.besturing = null;
  if (G.crowdKart !== undefined) {
    G.crowd = G.crowdKart;
    G.crowdKart = undefined;
  }
  opruimen();
  if (was && pl.car === auto1) {
    auto1.driven = false;
    pl.car = null;
    Object.assign(pl, { mode: 'walk', show: true, pose: 0, v: 0, vx: 0, vz: 0, nitroOn: false });
    pl.camWeg = 1;
  }
  if (auto1) cars.del(auto1);
  auto1 = null;
  if (!houd) setSplitPlayers(1);
}

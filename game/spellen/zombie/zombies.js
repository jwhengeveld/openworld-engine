// Zombie-overleven: mistige nacht, golven zombies met het gewone mensmodel (slepend, rennend of reusachtig), zaklamp, voorraadkisten.
import { spotLamp } from '../../engine/beeld/licht.js';
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, ground, rayWalls, collide, clamp, lerp, angDiff } from '../../engine/kern/core.js';
import { pl, enterCar } from '../../engine/speler/player.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { klok } from '../deel.js';
import { nieuwVeld, wisVeld, stapVeld, stappen, rechtdoor, vrij, route, bereikbaar, veldGroot } from './veld.js';
import { damagePlayer, healPlayer, setZombieHitHandlers, combat, vulMunitie } from '../actie/combat.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks, puff } from '../../engine/effect/fx.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { Veel } from '../../engine/beeld/mat.js';
import { zetMens, botM, figInfo, BOT } from '../../engine/leven/mensen.js';

import { sleutel, leesOud } from '../../engine/kern/stad.js';
import { t as tekst } from './taal/index.js';
export const zombies = [];
/** wat er te rapen ligt: soort 'verband', 'kist' (munitie en verband) of 'lading' (ruimt alles in de buurt op) */
export const buit = [];
/** hoe benauwd het is: 0 = niemand in de buurt, 1 = ze staan om je heen */ export const zombieDruk = () => {
  let d = 0;
  for (const z of zombies)
    if (!z.dead) d += Math.max(0, 1 - Math.hypot(z.x - pl.x, z.z - pl.z) / 26) * (z.K.zwaar ? 2 : 1);
  return Math.min(1, d / 2.6);
};
export const zombieState = {
  active: false,
  wave: 1,
  kills: 0,
  remaining: 0,
  bestWave: +(leesOud('zbest', 'nieuwegein-zbest') || 0),
  gameOver: false,
  pauze: 0,
  koppen: 0,
  reeks: 0,
  reeksT: 0,
  einde: 0,
  duur: 0,
  record: 0,
  wagen: false,
  auto: null,
  baas: null,
  camA: 0,
  kracht: 1,
  herstel: 0,
  keus: null,
  storm: false,
  golfKills: 0,
};
const S = zombieState,
  PI = Math.PI,
  MAXZ = 26,
  LIG = 7;
const SOORT = {
  loper: {
    hp: 60,
    v: 1.25,
    maat: [0.94, 1.05],
    klap: 11,
    bereik: 1.25,
    geld: 10,
    fig: ['ma02', 'fa04', 'ma12', 'fa09', 'ma17', 'fa14', 'fa06', 'ma13', 'mbouw', 'fb02', 'farts'],
  },
  renner: {
    hp: 42,
    v: 4.6,
    maat: [0.95, 1.0],
    klap: 9,
    bereik: 1.2,
    geld: 15,
    fig: ['mloop', 'fsport', 'ma06', 'fa13', 'ma07', 'mvoet'],
  },
  reus: {
    zwaar: 1,
    naam: 'reus',
    hp: 420,
    v: 1.1,
    maat: [1.34, 1.42],
    klap: 26,
    bereik: 1.9,
    geld: 50,
    fig: ['mb07', 'mb02', 'mb06', 'mbouw'],
  },
  baas: {
    zwaar: 1,
    hp: 1100,
    v: 1.45,
    maat: [1.75, 1.75],
    klap: 34,
    bereik: 2.3,
    geld: 250,
    fig: ['mb06', 'mb07', 'mbouw'],
  },
};
const VAAL = [
  [0.1, 0.09, 0.07],
  [0.07, 0.08, 0.09],
  [0.12, 0.1, 0.08],
  [0.06, 0.07, 0.05],
  [0.13, 0.12, 0.11],
  [0.09, 0.05, 0.04],
];
let scene = null,
  lamp = null,
  lampS = 1,
  spawnCd = 0,
  kreunT = 3,
  toSpawn = 0,
  ogen = null,
  dingen = null;
const M = new T.Matrix4(),
  M2 = new T.Matrix4(),
  V = new T.Vector3(),
  R = Math.random,
  een = a => a[(R() * a.length) | 0],
  tussen = (a, b) => a + R() * (b - a);

function kist() {
  const b = new GB();
  b.mat(0.7).col([0.1, 0.13, 0.06]).at(0, 0.24, 0).rbox(0.84, 0.44, 0.52, 0.03, 2).col([0.07, 0.09, 0.045]);
  for (const x of [-0.3, 0.3]) b.at(x, 0.24, 0).box(0.05, 0.47, 0.55);
  b.at(0, 0.43, 0)
    .box(0.86, 0.03, 0.54)
    .mat(0.4, 0.8)
    .col([0.42, 0.42, 0.4])
    .at(0, 0.33, 0.275)
    .box(0.1, 0.1, 0.02)
    .mat(0.6)
    .col([0.75, 0.6, 0.1])
    .at(0, 0.458, 0)
    .box(0.4, 0.012, 0.12);
  for (const x of [-0.44, 0.44]) b.mat(0.8).col([0.03, 0.03, 0.03]).at(x, 0.3, 0, 0, 0, 0).box(0.03, 0.03, 0.18);
  return b.build();
}
function verband() {
  const b = new GB();
  b.mat(0.45)
    .col([0.8, 0.81, 0.8])
    .at(0, 0.16, 0)
    .rbox(0.46, 0.3, 0.18, 0.035, 3)
    .col([0.62, 0.02, 0.02])
    .at(0, 0.16, 0)
    .box(0.17, 0.05, 0.186)
    .at(0, 0.16, 0)
    .box(0.05, 0.17, 0.186)
    .mat(0.5)
    .col([0.05, 0.05, 0.05])
    .at(0, 0.335, 0)
    .box(0.16, 0.02, 0.03);
  for (const x of [-0.07, 0.07]) b.at(x, 0.32, 0).box(0.02, 0.03, 0.03);
  return b.build();
}
function lading() {
  const b = new GB();
  b.mat(0.35, 0.6)
    .col([0.45, 0.3, 0.04])
    .at(0, 0.3, 0)
    .cyl(0.2, 0.2, 0.52, 20)
    .col([0.04, 0.04, 0.04])
    .at(0, 0.3, 0)
    .cyl(0.206, 0.206, 0.1, 20)
    .mat(0.3, 0.9)
    .col([0.35, 0.35, 0.36])
    .at(0, 0.58, 0)
    .cyl(0.1, 0.14, 0.06, 16)
    .at(0, 0.63, 0)
    .cyl(0.03, 0.03, 0.08, 10);
  return b.build();
}
function oog() {
  const b = new GB();
  b.mat(0.3, 0, 2.9).col([0.95, 0.52, 0.1]).at(0, 0, 0).sph(0.0135, 8, 6);
  return b.build();
}

export function buildZombies(sc) {
  scene = sc;
  lamp = spotLamp(0xfff1d6, 62, 0.5, 0.7, 0.62);
  scene.add(lamp, lamp.target);
  const pm = G.propM || propMat();
  ogen = new Veel(oog(), pm, MAXZ * 2);
  ogen.castShadow = false;
  dingen = { kist: new Veel(kist(), pm, 4), verband: new Veel(verband(), pm, 10), lading: new Veel(lading(), pm, 3) };
  scene.add(ogen, ...Object.values(dingen));
  setZombieHitHandlers(hitZombiesRay, hitZombiesBlast);
  haak('figuren', () => tekenZombies());
  maakBogen();
  maakPaneel();
}
const golfTal = w => 7 + w * 4,
  PAUZE = 18;
/** elke vierde golf is een stormloop: minder zombies, maar bijna allemaal renners */ const stormgolf = w =>
  w % 4 === 0 && w % 5 !== 0;
// ---- na elke golf een voordeel kiezen uit drie; met de toetsen 1, 2 en 3, door erop te tikken of via Keuzes
const VOORDEEL = [
  [
    'schade',
    'schadeUit',
    () => {
      S.kracht *= 1.25;
    },
  ],
  [
    'herladen',
    'herladenUit',
    () => {
      combat.herFactor *= 0.75;
    },
  ],
  [
    'taai',
    'taaiUit',
    () => {
      combat.maxHp += 25;
      combat.hp = combat.maxHp;
    },
  ],
  [
    'munitie',
    'munitieUit',
    () => {
      vulMunitie(1);
    },
  ],
  [
    'herstel',
    'herstelUit',
    () => {
      S.herstel += 2.5;
    },
  ],
];
let paneel = null;
export function kies(i) {
  const k = S.keus?.[i];
  if (!k || S.gameOver) return false;
  S.keus = null;
  k[2]();
  sfx.magazijn?.(1);
  ui.toast(`${tekst('voordeel.' + k[0])}: ${tekst('voordeel.' + k[1]).toLowerCase()}`, 'voordeel');
  toonKeus();
  return true;
}
function toonKeus() {
  if (!paneel) return;
  paneel.hidden = !S.keus;
  paneel.replaceChildren(
    ...(S.keus || []).map((k, i) => {
      const b = document.createElement('button'),
        t = document.createElement('b'),
        u = document.createElement('small'),
        n = document.createElement('kbd');
      b.type = 'button';
      n.textContent = i + 1;
      t.append(tekst('voordeel.' + k[0]));
      u.textContent = tekst('voordeel.' + k[1]);
      b.append(n, t, u);
      b.onclick = () => kies(i);
      return b;
    })
  );
}
function nieuweKeus() {
  const mag = VOORDEEL.filter(k => !(k[0] === 'herladen' && combat.herFactor < 0.5));
  S.keus = mag
    .map(k => [R(), k])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map(a => a[1]);
  toonKeus();
}
function maakPaneel() {
  paneel = document.createElement('div');
  paneel.id = 'zo-keus';
  paneel.hidden = true;
  document.getElementById('hud').append(paneel);
  addEventListener(
    'keydown',
    e => {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i >= 0 && S.active && S.keus && !e.repeat && kies(i)) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true
  );
}
// boog om het midden van het scherm: van welke kant je geraakt wordt (de laatste: er staat er een achter je)
const bogen = [];
let achterT = 0;
function maakBogen() {
  const el = document.createElement('div');
  el.id = 'zo-richting';
  el.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 4; i++) {
    const e = document.createElement('i');
    if (i === 3) e.className = 'achter';
    el.append(e);
    bogen.push({ e, t: 0, z: null });
  }
  document.getElementById('hud').append(el);
}
const zetBoog = (b, z, t) => {
  b.z = z;
  b.t = t;
};
const geraakt = z =>
  zetBoog(
    bogen.slice(0, 3).reduce((a, b) => (b.t < a.t ? b : a)),
    z,
    1.4
  );
function stapBogen(dt) {
  for (const b of bogen) {
    if (b.t <= 0) continue;
    b.t = Math.max(0, b.t - dt);
    b.e.style.opacity = S.gameOver ? 0 : Math.min(1, b.t * 1.6).toFixed(2);
    b.e.style.transform = `rotate(${(-hoek(b.z.x, b.z.z)).toFixed(2)}rad)`;
  }
}
/** waar de voorraadkist ligt, in woorden: "18 m links" */
export function kistWaar() {
  const b = buit.find(q => q.soort === 'kist');
  if (!b) return '';
  const h = hoek(b.x, b.z),
    a = Math.abs(h);
  return tekst(a < 0.8 ? 'kist.voor' : a > 2.35 ? 'kist.achter' : h > 0 ? 'kist.links' : 'kist.rechts', {
    m: Math.round(Math.hypot(b.x - pl.x, b.z - pl.z)),
  });
}
const zetKist = () => {
  const p = bereikbaar(12, 24, (x, z, t) => t > 200 || Math.hypot(x - pl.x, z - pl.z) > 9);
  if (p) leg('kist', p.x, p.z);
  else leg('kist', pl.x + Math.cos(S.camA) * 4, pl.z - Math.sin(S.camA) * 4);
};
const ruimAuto = () => {
  if (S.auto && pl.car !== S.auto) {
    cars.del(S.auto);
    S.auto = null;
  }
};
export function startZombies() {
  stopZombies();
  ruimAuto();
  Object.assign(S, {
    active: true,
    wave: 1,
    kills: 0,
    koppen: 0,
    reeks: 0,
    reeksT: 0,
    gameOver: false,
    pauze: 0,
    einde: 0,
    duur: 0,
    record: S.bestWave,
    wagen: true,
    baas: null,
    camA: pl.yaw + PI / 2,
    kracht: 1,
    herstel: 0,
    keus: null,
    storm: false,
    golfKills: 0,
  });
  toonKeus();
  toSpawn = S.remaining = golfTal(1);
  spawnCd = 3.2;
  kreunT = 1.5;
  nieuwVeld(pl.x, pl.y, pl.z);
  for (let i = 0; i < 3; i++) if (spawnOne(true)) toSpawn--;
  zetKist();
  G.big?.(tekst('golf.golf', { n: 1 }), tekst('golf.zombiesKomenOp', { n: S.remaining }), 'zombie');
}
export function stopZombies() {
  S.active = S.gameOver = false;
  S.baas = null;
  toSpawn = 0;
  zombies.length = 0;
  buit.length = 0;
  wisVeld();
  ruimAuto();
  sluitUitslag();
  S.keus = null;
  toonKeus();
  for (const b of bogen) {
    b.t = 0;
    b.e.style.opacity = 0;
  }
  if (lamp) lamp.intensity = 0;
  if (ogen) {
    ogen.klaar(0);
    for (const k in dingen) dingen[k].klaar(0);
  }
}
/** gegrepen: eerst even zien wat er gebeurt, dan de uitslag */
export function gegrepen() {
  if (S.gameOver) return;
  S.gameOver = true;
  S.einde = 2.2;
  S.keus = null;
  toonKeus();
  sfx.verloren();
  if (S.wave > S.bestWave) {
    S.bestWave = S.wave;
    bewaar();
  }
}
const bewaar = () => {
  try {
    localStorage.setItem(sleutel('zbest'), String(S.bestWave));
  } catch {}
};
function uitslag() {
  toonUitslag({
    kop: tekst('golf.gegrepen'),
    baan: S.wave > S.record && S.wave > 1 ? tekst('golf.nieuwRecord') : tekst('golf.zombies'),
    rijen: [
      [tekst('golf.gehaaldTotGolf'), S.wave],
      [tekst('golf.zombiesVerslagen'), S.kills],
      [tekst('spel.hoofdschoten'), S.koppen],
      [tekst('golf.volgehouden'), klok(S.duur)],
      [tekst('spel.besteGolf2'), S.bestWave],
    ].map(([naam, tijd]) => ({ naam, tijd: String(tijd) })),
    tekst: tekst('golf.zoekInDe'),
    knoppen: [
      [tekst('spel.opnieuwProberen'), () => G.switchMode('zombie')],
      [tekst('golf.rondlopen'), () => G.switchMode('vrij')],
    ],
  });
}
/** de pantserwagen komt één keer per golf */
export function spawnZombieCar() {
  if (!S.wagen || pl.mode !== 'walk' || S.gameOver) return;
  let q = null;
  for (let i = 0; i < 24 && !q; i++) {
    const a = pl.h + i * 2.4,
      d = i < 1 ? 0 : 2 + i * 0.25,
      x = pl.x + Math.cos(a) * d,
      z = pl.z - Math.sin(a) * d,
      g = ground(x, z, pl.y + 1);
    if (Math.abs(g.h - pl.y) < 0.8 && !(g.c === 17 && !g.deck) && !collide({ x, z }, 1.7, g.h, 1.6))
      q = { x, z, y: g.h };
  }
  if (!q) return ui.toast(tekst('golf.hierIsGeen'), 'zcar');
  ruimAuto();
  S.wagen = false;
  const c = makeCar({ type: 'patrol', col: [0.1, 0.14, 0.1], ...q, h: pl.h, state: 'park', gestolen: true });
  S.auto = c;
  cars.add(c);
  enterCar(c);
  pl.fp = false;
  ui.toast(tekst('golf.pantserwagenRijdZe'), 'zcar');
}
/** hoek van de speler uit gezien naar (x, z), ten opzichte van waar je heen kijkt: 0 = voor je, ±PI = achter je */
const hoek = (x, z) => angDiff(S.camA, Math.atan2(-(z - pl.z), x - pl.x));
/** vlakbij, met een vrije rechte lijn naar de speler: voor wie anders nooit aankomt, en op plekken waar je ingesloten staat */
function dichtbij() {
  for (let t = 0; t < 60; t++) {
    const a = R() * PI * 2,
      d = tussen(t < 40 ? 9 : 5, t < 40 ? 16 : 9),
      x = pl.x + Math.cos(a) * d,
      z = pl.z - Math.sin(a) * d;
    if (t < 20 && Math.abs(hoek(x, z)) < 1) continue;
    const g = ground(x, z, pl.y + 1);
    if (
      Math.abs(g.h - pl.y) < 0.9 &&
      !(g.c === 17 && !g.deck) &&
      !collide({ x, z }, 0.5, g.h, 1.6) &&
      rechtdoor(pl.x, pl.z, pl.y, x, z)
    )
      return { x, z, y: g.h };
  }
  return null;
}
/** plek om op te duiken: alleen waar een looproute naar de speler is, nooit vlak naast je, het liefst buiten beeld */
function plek(voor) {
  const p = bereikbaar(voor ? 16 : 22, voor ? 34 : 50, (x, z, t) => {
    if (Math.hypot(x - pl.x, z - pl.z) < 15) return false;
    const h = Math.abs(hoek(x, z));
    return t > 180 || (voor ? h < 0.7 : h > 1.0);
  });
  if (p) return p;
  if (veldGroot() < 400) {
    const q = dichtbij();
    if (q) return q;
  }
  // geen raster (op een dak of binnen): gewoon een vrij stukje grond in de buurt
  for (let t = 0; t < 24; t++) {
    const a = R() * PI * 2,
      d = tussen(20, 40),
      x = pl.x + Math.cos(a) * d,
      z = pl.z - Math.sin(a) * d,
      g = ground(x, z, pl.y + 2);
    if ((g.c === 17 && !g.deck) || Math.abs(g.h - pl.y) > 4) continue;
    if (collide({ x, z }, 0.6, g.h, 1.6)) continue;
    return { x, z, y: g.h };
  }
  return null;
}
export function spawnOne(near = false, soort = null) {
  if (!scene || zombies.length >= MAXZ) return false;
  const p = plek(near);
  if (!p) return false;
  const w = S.wave,
    r = R(),
    levend = zombies.filter(z => !z.dead),
    kind =
      soort ||
      (S.storm
        ? r > 0.2
          ? 'renner'
          : 'loper'
        : w >= 3 && r > 0.9 && levend.filter(z => z.kind === 'reus').length < 1 + w / 5
          ? 'reus'
          : w >= 2 && r > 0.72 - Math.min(0.3, w * 0.03)
            ? 'renner'
            : 'loper'),
    K = SOORT[kind];
  const figs = K.fig.filter(n => figInfo(n)),
    hp = K.hp * (1 + (w - 1) * 0.1);
  zombies.push({
    ...p,
    kind,
    K,
    hp,
    maxHp: hp,
    h: R() * 6.28,
    s: 1,
    sc: tussen(...K.maat),
    fig: figs.length ? een(figs) : 'ma06',
    eigen: true,
    t1: [...een(VAAL), 0.72],
    t2: [...een(VAAL), 0.72],
    zomb: 1,
    nrz: R(),
    v: 0,
    sp: K.v * tussen(0.88, 1.14) * (1 + Math.min(0.3, w * 0.02)),
    dT: R() * 0.4,
    direct: false,
    op: 1,
    wankel: 0,
    reik: 0,
    sla: 0,
    atkCd: 0,
    omweg: 0,
    omT: 0,
    vast: 0,
    dead: false,
    val: 0,
    ligT: 0,
    vx: 0,
    vz: 0,
    dy: 0,
  });
  puff(1, p.x, p.y + 0.1, p.z, 0, 0.5, 0, 0.5, 1.2, [0.16, 0.13, 0.09], 0.6);
  if (kind === 'baas') {
    S.baas = zombies.at(-1);
    sfx.golf();
    sfx.kreun?.(3, 0, 'reus');
    G.big?.(tekst('golf.daarIsDe'), tekst('golf.blijfOpAfstand'), 'zombie');
  }
  return true;
}
function leg(soort, x, z) {
  if (soort === 'kist') for (let i = buit.length - 1; i >= 0; i--) if (buit[i].soort === 'kist') buit.splice(i, 1);
  const g = ground(x, z, pl.y + 2);
  if (g.c === 17) return;
  const p = { x, z };
  collide(p, 0.5, g.h, 1);
  buit.push({ soort, x: p.x, z: p.z, y: g.h, life: soort === 'kist' ? 90 : 32, r: R() * 6 });
}

function dood(z, vx = 0, vz = 0, kop = false) {
  if (z.dead) return;
  z.dead = true;
  z.ligT = LIG;
  z.val = 0;
  z.vx = vx;
  z.vz = vz;
  z.dy = Math.hypot(vx, vz) > 6 ? 3.6 : 0;
  z.kant = Math.cos(z.h) * vx - Math.sin(z.h) * vz <= 0 ? 1 : -1; // achterover als de klap van voren kwam
  S.kills++;
  S.remaining = Math.max(0, S.remaining - 1);
  if (kop) S.koppen++;
  S.reeks = S.reeksT > 0 ? S.reeks + 1 : 1;
  S.reeksT = 4;
  const geld = z.K.geld * (kop ? 2 : 1) * Math.min(4, 1 + ((S.reeks / 4) | 0));
  addMoney(geld);
  if (z.kind === 'baas') {
    S.baas = null;
    leg('kist', z.x, z.z);
    ui.toast(tekst('golf.deGroteLigt'), 'zbaas');
  } else if (z.kind === 'reus') leg('lading', z.x, z.z);
  else if (R() < 0.13) leg('verband', z.x, z.z);
  sfx.kreun?.(Math.hypot(z.x - pl.x, z.z - pl.z), kant(z), z.kind, true);
}
const kant = z => clamp(Math.sin(angDiff(pl.yaw + PI / 2, Math.atan2(-(z.z - pl.z), z.x - pl.x))) * -1, -1, 1);

/** kogel tegen romp of hoofd; een hoofdschot telt driedubbel */
export function hitZombiesRay(ox, oy, oz, dx, dy, dz, maxD, dmg) {
  if (!S.active) return null;
  let best = null;
  const bol = (z, x, y, q, r, kop) => {
    const tx = x - ox,
      ty = y - oy,
      tz = q - oz,
      p = tx * dx + ty * dy + tz * dz;
    if (p < 0.2 || p > maxD || (best && p > best.d + (best.z === z && kop ? 0.3 : 0))) return;
    if (Math.hypot(tx - dx * p, ty - dy * p, tz - dz * p) < r)
      best = { z, d: p, x: ox + dx * p, y: oy + dy * p, zPos: oz + dz * p, kop };
  };
  for (const z of zombies) {
    if (z.dead) continue;
    const s = z.sc,
      laag = z.op * 1.1;
    if (Math.hypot(z.x - ox, z.z - oz) > maxD + 2) continue;
    const c = Math.cos(z.h),
      d = -Math.sin(z.h);
    for (const [y, r, v] of [
      [0.35, 0.24, 0],
      [0.75, 0.27, 0.02],
      [1.15, 0.29, 0.12],
    ])
      bol(z, z.x + c * v * s, z.y + (y - laag * y) * s, z.z + d * v * s, r * s, false);
    if (z.op < 0.3) {
      const k = z.hoofd;
      bol(z, k ? k.x : z.x + c * 0.25 * s, k ? k.y : z.y + 1.52 * s, k ? k.z : z.z + d * 0.25 * s, 0.155 * s, true);
    }
  }
  if (!best) return null;
  const z = best.z,
    uit = { d: best.d, x: best.x, y: best.y, z: best.zPos, killed: false, kop: best.kop };
  if (dmg > 0) {
    z.hp -= dmg * S.kracht * (best.kop ? 3 : 1);
    z.wankel = Math.min(z.K.zwaar ? 0.12 : 0.42, z.wankel + dmg / (z.K.zwaar ? 700 : 130));
    z.tik = 0.16;
    if (z.hp <= 0) {
      dood(z, dx * 3.2, dz * 3.2, best.kop);
      uit.killed = true;
    }
  }
  return uit;
}
export function hitZombiesBlast(x, y, z, radius, dmg) {
  if (!S.active) return 0;
  let k = 0;
  for (const q of zombies) {
    if (q.dead) continue;
    const dx = q.x - x,
      dz = q.z - z,
      d = Math.hypot(dx, dz) || 1;
    if (d < radius) {
      q.hp -= Math.min(q.kind === 'baas' ? 500 : 1e9, dmg * S.kracht * (1 - (d / radius) * 0.5));
      q.wankel = q.K.zwaar ? 0.2 : 0.6;
      if (q.hp <= 0) {
        dood(q, (dx / d) * 9, (dz / d) * 9);
        k++;
      }
    }
  }
  return k;
}

function beweeg(z, dt, snel) {
  const dx = pl.x - z.x,
    dz = pl.z - z.z,
    dist = Math.hypot(dx, dz) || 1,
    K = z.K;
  if (z.op > 0) {
    z.op = Math.max(0, z.op - dt / (z.kind === 'renner' ? 1.1 : 1.9));
    z.v = 0;
    z.y = ground(z.x, z.z, z.y + 1).h;
    return;
  }
  // vast achter een muur: een poosje schuin langs de gevel lopen
  if ((z.omT -= dt) < 0) z.omweg *= Math.exp(-dt * 2);
  // rechte lijn als die vrij is, anders de looproute volgen
  if ((z.dT -= dt) <= 0) {
    z.dT = 0.35 + R() * 0.15;
    z.direct = rechtdoor(z.x, z.z, z.y, pl.x, pl.z) && vrij(z.x, z.z, z.y, pl.x, pl.z);
  }
  const via = !z.direct && dist > 1.5 ? route(z.x, z.z, z.y) : null;
  let a = (via ? Math.atan2(-(via.z - z.z), via.x - z.x) : Math.atan2(-dz, dx)) + z.omweg;
  const slinger = z.kind === 'loper' && !via ? Math.sin(G.time * 0.9 + z.nrz * 20) * 0.35 * clamp(dist / 8, 0, 1) : 0;
  z.h += clamp(angDiff(z.h, a + slinger), -3.4 * dt, 3.4 * dt) * (z.sla > 0 ? 0.3 : 1);
  z.wankel = Math.max(0, z.wankel - dt);
  z.tik = Math.max(0, (z.tik || 0) - dt);
  const bij = dist < K.bereik * 0.8,
    wil = S.gameOver
      ? dist > 1.6
        ? 0.7
        : 0
      : bij || z.wankel > 0
        ? 0
        : z.sla > 0
          ? z.sp * 0.35
          : z.sp * (z.kind === 'loper' ? 0.75 + 0.35 * Math.sin(G.time * 2.3 + z.nrz * 9) : 1);
  z.v += clamp(wil - z.v, -9 * dt, 5 * dt);
  let vx = Math.cos(z.h) * z.v,
    vz = -Math.sin(z.h) * z.v;
  if (z.wankel > 0) {
    vx -= (dx / dist) * z.wankel * 1.6;
    vz -= (dz / dist) * z.wankel * 1.6;
  }
  for (const q of zombies) {
    if (q === z || q.dead) continue;
    const ex = z.x - q.x,
      ez = z.z - q.z,
      e = Math.hypot(ex, ez),
      r = 0.34 * (z.sc + q.sc);
    if (e < r && e > 0.01) {
      const k = ((r - e) / r) * 2.6;
      vx += (ex / e) * k;
      vz += (ez / e) * k;
    }
  }
  const ox = z.x,
    oz = z.z,
    p = { x: z.x + vx * dt, z: z.z + vz * dt },
    g = ground(p.x, p.z, z.y + 1);
  if (g.c === 17 && !g.deck) {
    p.x = ox;
    p.z = oz;
  }
  collide(p, Math.min(0.36, 0.32 * z.sc), z.y, 1.6);
  z.x = p.x;
  z.z = p.z;
  const y = ground(z.x, z.z, z.y + 1).h;
  z.y = Math.abs(z.y - y) > 0.9 ? y : lerp(z.y, y, Math.min(1, dt * 12));
  const kreeg = Math.hypot(z.x - ox, z.z - oz) / Math.max(dt, 0.001);
  z.vis = lerp(z.vis || 0, kreeg, 0.2);
  if (wil > 0.5 && kreeg < wil * 0.35) {
    if ((z.vast += dt) > 0.5) {
      z.vast = 0;
      z.omT = tussen(1.2, 2.6);
      z.omweg = (z.omweg ? Math.sign(z.omweg) * (R() < 0.75 ? 1 : -1) : R() < 0.5 ? 1 : -1) * tussen(1.1, 1.8);
    }
  } else z.vast = 0;
  // wie tien tellen niet dichterbij komt, zit ergens vast en kruipt elders weer omhoog
  const pad = stappen(z.x, z.z),
    ver = pad < 0 ? dist + 40 : pad;
  if (ver < (z.best ?? 1e9) - 1.2 || dist < 6) {
    z.best = ver;
    z.traag = 0;
  } else if (!S.gameOver) z.traag = (z.traag || 0) + dt * (pad < 0 && dist < 45 && veldGroot() > 60 ? 2 : 1);
  if (dist < 6) z.keer = 0;
  if (!S.gameOver && (dist > 70 || z.traag > 10)) {
    const q = (z.keer > 0 && dichtbij()) || plek(false);
    if (q) Object.assign(z, q, { op: 1, best: undefined, traag: 0, omweg: 0, dT: 0, keer: (z.keer || 0) + 1 });
    else z.traag = 6;
  }
  // grijpen: eerst uithalen, dan pas raak
  z.reik = lerp(
    z.reik,
    S.gameOver ? 0 : z.kind === 'renner' ? clamp(1 - (dist - 2) / 5, 0.15, 1) : clamp(1 - (dist - 2) / 12, 0.35, 1),
    Math.min(1, dt * 3)
  );
  z.atkCd -= dt;
  const reikt = K.bereik * (pl.mode === 'car' ? 1.9 : 1);
  if (z.sla > 0) {
    const v = z.sla;
    z.sla = Math.max(0, z.sla - dt / (z.kind === 'reus' ? 1.05 : 0.75));
    if (v > 0.45 && z.sla <= 0.45) {
      sfx.worp?.();
      if (dist < reikt * 1.3 && Math.abs(pl.y - z.y) < 1.7 && !S.gameOver && z.wankel <= 0) {
        if (pl.mode === 'car') {
          if (snel < 4.5) {
            G.shake?.(0.28);
            sfx.hit?.(0.4);
            geraakt(z);
            damagePlayer(K.klap * 0.35, tekst('golf.gegrepen'));
          }
        } else {
          geraakt(z);
          damagePlayer(K.klap, tekst('golf.gegrepen'));
          pl.vx = (pl.vx || 0) + (dx / dist) * 2.4;
          pl.vz = (pl.vz || 0) + (dz / dist) * 2.4;
        }
      }
    }
  } else if (dist < reikt && z.atkCd <= 0 && !S.gameOver && z.wankel <= 0) {
    z.sla = 1;
    z.atkCd = tussen(1.3, 1.9);
  }
}

export function updateZombies(dt, cam) {
  if (!S.active) return;
  if (lamp && cam) {
    const f = cam.getWorldDirection(V),
      h = Math.hypot(f.x, f.z) || 1,
      x = pl.x + (f.x / h) * 0.45 - (f.z / h) * 0.2,
      z = pl.z + (f.z / h) * 0.45 + (f.x / h) * 0.2,
      y = pl.y + 1.42;
    lamp.position.set(x, y, z);
    lamp.target.position.set(x + f.x * 24, y + f.y * 24, z + f.z * 24);
    let dicht = 9;
    for (const q of zombies) {
      if (q.dead) continue;
      const ex = q.x - x,
        ez = q.z - z,
        e = Math.hypot(ex, ez);
      if (e < dicht && (ex * f.x + ez * f.z) / h > e * 0.75) dicht = e;
    }
    lampS = lerp(lampS, clamp(dicht / 9, 0.1, 1), Math.min(1, dt * 7));
    lamp.intensity = pl.mode === 'walk' ? 44 * lampS : 0;
  }
  if (cam) {
    const f = cam.getWorldDirection(V);
    if (Math.hypot(f.x, f.z) > 0.05) S.camA = Math.atan2(-f.z, f.x);
  }
  stapVeld(dt, pl.x, pl.y, pl.z);
  stapBogen(dt);
  if (S.gameOver) {
    if (S.einde > 0 && (S.einde -= dt) <= 0) uitslag();
  } else S.duur += dt;
  const levend = zombies.reduce((n, z) => n + !z.dead, 0);
  S.reeksT = Math.max(0, S.reeksT - dt);
  if (!S.reeksT) S.reeks = 0;
  if (!S.gameOver) {
    if (S.pauze > 0) {
      S.pauze -= dt;
      if (S.pauze <= 0) {
        S.pauze = 0;
        S.wave++;
        S.wagen = true;
        if (S.wave > S.bestWave) {
          S.bestWave = S.wave;
          bewaar();
        }
        if (S.keus) kies(0);
        S.storm = stormgolf(S.wave);
        S.golfKills = S.kills;
        toSpawn = S.remaining = Math.round(golfTal(S.wave) * (S.storm ? 0.75 : 1));
        spawnCd = 0.5;
        G.big?.(
          tekst(S.storm ? 'golf.stormloop' : 'golf.golf', { n: S.wave }),
          tekst('golf.aantal', { n: toSpawn }) +
            ' ' +
            (S.storm
              ? tekst('golf.bijnaAllemaalRenners')
              : S.wave === 2
                ? tekst('golf.erRennenEr')
                : S.wave === 3
                  ? tekst('golf.erLooptNu')
                  : S.wave % 5 === 0
                    ? tekst('golf.aanHetEind')
                    : tekst('golf.zeWordenSneller')),
          'zombie'
        );
        sfx.golf();
        sfx.kreun?.(4, 0, 'reus');
      }
    } else if (toSpawn > 0) {
      if ((spawnCd -= dt) <= 0 && levend < Math.min(MAXZ - 4, 8 + S.wave * 2)) {
        if (spawnOne(false, S.wave % 5 === 0 && toSpawn === 1 ? 'baas' : null)) toSpawn--;
        spawnCd = Math.max(0.5, 1.7 - S.wave * 0.12) * (S.storm ? 0.6 : 1);
      }
    } else if (!levend) {
      S.pauze = PAUZE;
      S.remaining = 0;
      zetKist();
      addMoney(25 * S.wave);
      sfx.rust();
      nieuweKeus();
      G.big?.(
        tekst('golf.golfOverleefd', { n: S.wave }),
        tekst('golf.verslagenErbijKies', { n: S.kills - S.golfKills, e: 25 * S.wave }),
        'zombie'
      );
    }
    if (S.herstel && combat.sinceHit > 4 && !combat.dead)
      combat.hp = Math.min(combat.maxHp, combat.hp + S.herstel * dt);
  }
  const snel = pl.mode === 'car' ? Math.hypot(pl.vx, pl.vz) : 0;
  // de dichtstbijzijnde hoor je het vaakst; hoe dichterbij, hoe korter de tussenpozen. Komt er een achter je, dan hoor je dat meteen
  let na = null,
    nd = 1e9,
    achter = null,
    ad = 6;
  for (const z of zombies) {
    if (z.dead || z.op > 0.5) continue;
    const d = Math.hypot(z.x - pl.x, z.z - pl.z);
    if (d < nd) {
      nd = d;
      na = z;
    }
    if (d < ad && Math.abs(hoek(z.x, z.z)) > 1.9) {
      ad = d;
      achter = z;
    }
  }
  achterT -= dt;
  if (achter && !S.gameOver) {
    if (achterT <= 0) {
      achterT = 3.5;
      sfx.kreun?.(ad * 0.5, kant(achter), achter.kind);
    }
    zetBoog(bogen[3], achter, Math.max(bogen[3].t, 0.5));
  }
  if ((kreunT -= dt) <= 0 && na) {
    const L = zombies.filter(z => !z.dead && z.op < 0.5),
      z = R() < 0.55 ? na : een(L);
    kreunT = tussen(0.7, 2.4) * clamp(9 / (levend + 3), 0.4, 2) * clamp(nd / 14, 0.45, 1.3);
    sfx.kreun?.(Math.hypot(z.x - pl.x, z.z - pl.z), kant(z), z.kind);
  }
  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i];
    if (z.dead) {
      z.val = Math.min(1, z.val + dt / 0.62);
      z.ligT -= dt;
      const g = ground(z.x, z.z, z.y + 1).h,
        k = Math.exp(-dt * 3.2),
        p = { x: z.x + z.vx * dt, z: z.z + z.vz * dt };
      collide(p, 0.3, z.y, 1);
      z.x = p.x;
      z.z = p.z;
      z.vx *= k;
      z.vz *= k;
      z.dy -= 12 * dt;
      z.y = Math.max(g, z.y + z.dy * dt);
      if (z.y <= g) z.dy = 0;
      if (z.val === 1 && !z.plof) {
        z.plof = 1;
        puff(1, z.x, g + 0.15, z.z, 0, 0.4, 0, 0.5, 0.8, [0.2, 0.18, 0.15], 0.4);
      }
      if (z.ligT <= 0) zombies.splice(i, 1);
      continue;
    }
    const d = Math.hypot(pl.x - z.x, pl.z - z.z);
    if (snel > 4 && d < 1.9 * z.sc) {
      z.hp -= z.kind === 'baas' ? 260 * dt : z.kind === 'reus' ? 150 * dt * 20 : 999;
      sparks(z.x, z.y + 1, z.z, 4);
      sfx.hit?.(0.5);
      G.shake?.(0.2);
      z.wankel = 0.5;
      if (z.hp <= 0) {
        dood(z, pl.vx * 0.8, pl.vz * 0.8);
        combat.kills++;
        continue;
      }
    }
    beweeg(z, dt, snel);
  }
  for (let i = buit.length - 1; i >= 0; i--) {
    const b = buit[i];
    b.life -= dt;
    const d = Math.hypot(b.x - pl.x, b.z - pl.z);
    let weg = b.life <= 0;
    if (d < 1.7 && !S.gameOver) {
      if (b.soort === 'verband') {
        if (combat.hp < combat.maxHp) {
          healPlayer(30);
          weg = true;
        }
      } else if (b.soort === 'kist') {
        vulMunitie(0.6);
        combat.hp = Math.min(combat.maxHp, combat.hp + 40);
        sfx.magazijn?.(1);
        ui.toast(tekst('golf.munitieEnVerband'), 'zkist');
        weg = true;
      } else {
        const n = hitZombiesBlast(b.x, b.y, b.z, 45, 9999);
        combat.kills += n;
        sfx.boom?.();
        G.shake?.(0.7);
        for (let q = 0; q < 26; q++) {
          const a = (q / 26) * 6.283;
          puff(1, b.x, b.y + 0.4, b.z, Math.cos(a) * 16, 1, Math.sin(a) * 16, 1.1, 1.1, [0.6, 0.45, 0.2], 0.6);
        }
        ui.toast(tekst('golf.zombiesOpgeruimd', { n }), 'zlading');
        weg = true;
      }
    }
    if (weg) buit.splice(i, 1);
  }
}

/** tekent de figuren, hun ogen en wat er ligt; loopt mee in de tekenronde van alle mensen */
function tekenZombies() {
  if (!S.active) return;
  let n = 0;
  for (const z of zombies) {
    if (z.fig && z.sc > 1.2) z.s = 1.1;
    let pitch = 0,
      y = z.y;
    const uit = q => q * q * (3 - 2 * q);
    if (z.dead) {
      const k = z.val < 1 ? z.val * z.val : 1;
      pitch = ((z.kant * k * PI) / 2) * 0.985;
      y += k * 0.11 * z.sc - (z.ligT < 1.6 ? (1.6 - z.ligT) * 0.3 : 0);
      z.lig = 1;
    } else if (z.op > 0) {
      const k = uit(z.op);
      pitch = ((-k * PI) / 2) * 0.96;
      y += k * 0.1 - Math.max(0, z.op - 0.7) * 1.3;
      z.lig = 1;
    } else z.lig = 0;
    zetMens(
      z,
      z.x,
      y,
      z.z,
      z.h,
      1,
      z.dead || z.op > 0 ? 0 : z.vis || 0,
      z.sc / (z.s > 1.09 ? 1.1 : 1),
      pitch ? { pitch } : null
    );
    if (z.dead || !z.mn) {
      z.hoofd = null;
      continue;
    }
    if (botM(z, BOT.hoofd, M)) {
      z.hoofd = (z.hoofd || new T.Vector3()).set(0.02, 0.09, 0).applyMatrix4(M);
      for (const s of [-1, 1]) {
        M2.copy(M).multiply(OOG[s < 0 ? 0 : 1]);
        if (n < MAXZ * 2) ogen.leg(n++, M2);
      }
    }
  }
  ogen.klaar(n);
  for (const k in dingen) {
    let i = 0;
    const m = dingen[k];
    for (const b of buit)
      if (b.soort === k && i < m.cap)
        m.zet(
          i++,
          b.x,
          b.y + (k === 'kist' ? 0 : 0.22 + Math.sin(G.time * 2.4 + b.r) * 0.06),
          b.z,
          k === 'kist' ? b.r : G.time * 1.3 + b.r,
          b.life < 4 && G.time % 0.4 < 0.15 ? 0.001 : 1
        );
    m.klaar(i);
  }
}
const OOG = [-1, 1].map(s => new T.Matrix4().makeTranslation(0.092, 0.072, s * 0.0315));

export function zombieMarkers() {
  if (!S.active) return [];
  return [
    ...zombies
      .filter(z => !z.dead)
      .map(z => ({
        x: z.x,
        z: z.z,
        r: z.kind === 'baas' ? 8.5 : z.K.zwaar ? 6.5 : 4.2,
        c: z.K.zwaar ? '#ffb020' : '#e8443a',
        s: '#111',
      })),
    ...buit.map(b => ({ x: b.x, z: b.z, r: b.soort === 'kist' ? 7 : 5, c: '#7fd36b', s: '#111' })),
  ];
}

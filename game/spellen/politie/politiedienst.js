// Politiedienst: een dienst van vijf meldingen. Hier staan de dienst zelf en de achtervolging; de andere meldingen staan in opdrachten.js,
// waar ze spelen in meldkamer.js en het verkeer dat opzij gaat in ../wijken.js.
import { STAD } from '../../engine/kern/stad.js';
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, CLS, ground, collide, clamp, angDiff } from '../../engine/kern/core.js';
import { sleutel } from '../../engine/kern/stad.js';
import { speel } from '../../engine/geluid/klank.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { klok } from '../deel.js';
import { cars, moving, makeCar, bump, say, outfit } from '../../engine/leven/actors.js';
import { SOORTEN, PRIO, aanrijtijd, kiesPlek, vergeetPlekken, wegBij } from './meldkamer.js';
import { stapWijken, vergeetWijken } from '../wijken.js';
import {
  bouwOpdrachten,
  startOpdracht,
  stapOpdracht,
  naloopOpdracht,
  ruimOpdracht,
  doelOpdracht,
  terPlaatse,
  personenOpdracht,
  markersOpdracht,
  persoon,
} from './opdrachten.js';
import { Route, nearest, CARS, nearSegs, streetAt, startWeg } from '../../engine/wereld/net.js';
import { pl, enterCar } from '../../engine/speler/player.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { goTo, setWay, game } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks, puff } from '../../engine/effect/fx.js';
import { t as taalT } from './taal/index.js';

export const POLICE_RANKS = ['aspirant', 'agent', 'hoofdagent', 'inspecteur', 'commissaris'];
const CASES = STAD.boeven || [];
/** meldingen die overal kunnen spelen, naast die van de stad zelf */
const MEER = [
  ['tasjesroof', 'Kevin M.', 'mini21', [0.02, 0.3, 0.16]],
  ['winkeldiefstal', 'Patrick V.', 'tesla', [0.55, 0.56, 0.58]],
  ['bestelbus', 'Ronnie S.', 'sprinter', [0.04, 0.1, 0.34]],
  ['koper', 'Henk de S.', 'merc', [0.1, 0.08, 0.05]],
  ['rijbewijs', 'Nordin A.', 'tt', [0.02, 0.34, 0.5]],
  ['gevangene', 'Dikke Frank', 'etron', [0.015, 0.015, 0.018]],
  ['garage', 'Mo B.', 'mustang', [0.85, 0.3, 0.01]],
  ['fietsen', 'Ria K.', 'sprinter', [0.62, 0.6, 0.52]],
  ['geldautomaat', 'Lange Joop', 'mustang', [0.03, 0.03, 0.035]],
  ['zakkenroller', 'Gerrit L.', 'mini21', [0.7, 0.04, 0.03]],
].map(([zaak, suspect, car, col]) => ({ zaak, suspect, car, col }));
/** hoe de zaak heet. Een stad geeft een Nederlandse titel met de plek erachter; de plek kiezen we zelf, dus die vervalt */
const zaakNaam = sc => {
  if (sc.zaak) return taalT('zaak.' + sc.zaak);
  const kaal = sc.title.replace(/\s+[A-Z].*$/, ''),
    k = kaal.toLowerCase().replaceAll(' ', '-');
  return taalT.heeft(`stad.${k}`) ? taalT(`stad.${k}`) : kaal;
};
export const MELDINGEN = 5;
/** aanhoudingen over alle diensten samen bepalen je rang */
let loopbaan = 0;
try {
  loopbaan = +localStorage.getItem(sleutel('politie-loopbaan')) || 0;
} catch {}
const door = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const dienstState = {
  active: false,
  arrests: 0,
  rank: POLICE_RANKS[0],
  caseTitle: '',
  suspectName: '',
  streetName: '',
  phase: 'auto', // 'auto' | 'voet' | 'opdracht' | 'wacht' | 'einde'
  melding: null, // de lopende melding: { soort, prio, rest (aanrijtijd), opTijd, t }
  type: 'gemengd', // soort dienst: 'gemengd' of 'jacht'
  wijkt: 0,
  suspect: null,
  suspectHp: 100,
  dist: 0,
  arrestP: 0,
  dispatchT: 0,
  crook: null,
  nr: 0, // welke melding van deze dienst
  log: [], // per melding: { naam, tijd, ok }
  verdiend: 0,
  plekNaam: '',
};

let scene = null,
  beacon = null,
  copCar = null,
  spikeMesh = null,
  pinT = 0,
  rij = [],
  plan = [],
  vluchtNr = 0,
  gezegdWijk = false;
export const spikeState = { active: false, x: 0, z: 0, cd: 0, t: 0 };

/** de mat wordt één keer gebouwd: een zwarte strook dwars over de weg met punten en aan elk eind een pion */
function bouwMat() {
  spikeMesh = new T.Group();
  const strook = new T.Mesh(
    new T.BoxGeometry(0.75, 0.07, 6.4),
    new T.MeshStandardMaterial({ color: 0x141518, roughness: 0.7 })
  );
  const punt = new T.InstancedMesh(
      new T.ConeGeometry(0.07, 0.22, 5),
      new T.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.9, roughness: 0.3 }),
      36
    ),
    M = new T.Matrix4();
  for (let i = 0; i < 36; i++) {
    M.makeTranslation(i & 1 ? 0.18 : -0.18, 0.13, -3 + (i * 6) / 35);
    punt.setMatrixAt(i, M);
  }
  const pm = new T.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }),
    pg = new T.ConeGeometry(0.3, 0.8, 10);
  for (const z of [-3.7, 3.7]) {
    const p = new T.Mesh(pg, pm);
    p.position.set(0, 0.4, z);
    spikeMesh.add(p);
  }
  spikeMesh.add(strook, punt);
  spikeMesh.visible = false;
  scene.add(spikeMesh);
}
function ruimMat() {
  spikeState.active = false;
  if (spikeMesh) spikeMesh.visible = false;
}

/** je vraagt collega's om een mat: die komt een stuk verderop op de weg van de vluchtauto te liggen */
export function dropSpikeStrip() {
  const s = dienstState.suspect;
  if (!dienstState.active || dienstState.phase !== 'auto' || !s || spikeState.cd > 0) return false;
  if (s.wacht) {
    ui.toast(taalT('dienst.gaEerstNaar'), 'spike');
    return false;
  }
  if (Math.hypot(s.x - pl.x, s.z - pl.z) > 220) {
    ui.toast(taalT('dienst.teVerWeg'), 'spike');
    speel('fout', 0.5);
    return false;
  }
  s.R.extend();
  const q = s.R.at(s.R.s + clamp(s.v * 2.4, 22, 55));
  Object.assign(spikeState, { x: q.x, z: q.z, y: ground(q.x, q.z, s.y + 3).h + 0.06, active: true, cd: 14, t: 12 });
  if (spikeMesh) {
    spikeMesh.visible = true;
    spikeMesh.position.set(spikeState.x, spikeState.y, spikeState.z);
    spikeMesh.rotation.y = Math.atan2(-q.dz, q.dx);
  }
  speel('riem', 0.9);
  ui.toast(taalT('dienst.collegasLeggenVerderop'), 'spike');
  return true;
}

export function switchPoliceVehicle(type = 'gran') {
  if (!dienstState.active || dienstState.phase === 'einde') return;
  let x = pl.x,
    z = pl.z,
    h = pl.h,
    y = pl.y;
  // te voet sta je vaak op de stoep of tussen de huizen: dan komt de wagen op de dichtstbijzijnde weg
  if (pl.mode !== 'car') {
    const q = nearest(x, z, CARS, 120);
    if (q) {
      x = q.x;
      z = q.z;
      h = q.h;
      y = q.y;
    }
  }
  if (copCar) {
    if (pl.car === copCar) {
      copCar.driven = false;
      pl.car = null;
      pl.mode = 'walk';
    }
    ruimWagen();
  }
  copCar = politieWagen(type, x, z, ground(x, z, y + 1.5).h, h);
  enterCar(copCar);
  pl.fp = false;
  ui.toast(type === 'sprinter' ? taalT('dienst.dePolitiebusStaat') : taalT('dienst.deSurveillancewagenStaat'), 'pveh');
}
/** ook een wagen die nog nagleed blijft weg */
function ruimWagen() {
  Object.assign(copCar, { hide: true, los: 1e12, vx: 0, vz: 0, spin: 0 });
  cars.del(copCar);
}
function politieWagen(type, x, z, y, h) {
  const c = makeCar({
    type: type === 'sprinter' ? 'sprinter' : 'gran',
    bel: 9,
    kit: 'balk',
    col: [0.9, 0.91, 0.92],
    nood: 0,
    x,
    z,
    y,
    h,
    state: 'park',
    gestolen: true,
  });
  cars.add(c);
  return c;
}

/** halt roepen: van dichtbij blijft hij even staan, elke keer een stukje korter */
export function roepHalt() {
  const cr = dienstState.crook;
  if (!dienstState.active || dienstState.phase !== 'voet' || !cr) return false;
  if (pl.mode !== 'walk') {
    ui.toast(taalT('dienst.stapEerstUit'), 'halt');
    return true;
  }
  if (cr.herlaad > 0) return true;
  say(pl, taalT('dienst.haltPolitie'), 1.6);
  speel('fout', 0.35);
  sfx.piep?.();
  if (Math.hypot(cr.x - pl.x, cr.z - pl.z) > 13) {
    cr.herlaad = 1.5;
    ui.toast(taalT('dienst.hijHoortJe'), 'halt');
    return true;
  }
  cr.herlaad = 6;
  cr.halt = (cr.halt || 0) + 1;
  cr.stun = Math.max(0.6, 2.6 - cr.halt * 0.7);
  say(cr, cr.halt > 2 ? taalT('dienst.echtNietMeer') : taalT('dienst.okeOkeWacht'), 2);
  ui.toast(taalT('dienst.hijTwijfeltRen'), 'halt');
  return true;
}

function updateRank() {
  dienstState.rank = POLICE_RANKS[Math.min(POLICE_RANKS.length - 1, Math.floor(loopbaan / 3))];
}
/** hoe lastig: elke melding van de dienst een tikje sneller, en een hogere rang ook */
const zwaarte = () => Math.max(0, dienstState.nr - 1) + Math.min(2, POLICE_RANKS.indexOf(dienstState.rank) * 0.5);

export function buildPolitieDienst(sc) {
  scene = sc;
  const g = new T.Group();
  const mat = new T.MeshBasicMaterial({ color: 0xff2233, transparent: true, opacity: 0.92 });
  const cone = new T.Mesh(new T.ConeGeometry(0.68, 1.45, 6).rotateX(Math.PI), mat);
  cone.position.y = 3.35;
  const ring = new T.Mesh(
    new T.RingGeometry(2.2, 2.65, 24).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xff3344, side: T.DoubleSide, transparent: true, opacity: 0.75 })
  );
  ring.position.y = 0.25;
  g.add(cone, ring);
  g.visible = false;
  beacon = g;
  scene.add(beacon);
  bouwMat();
  bouwOpdrachten(sc);
}

haak('figuren', human => {
  if (!dienstState.active) return;
  for (const c of [dienstState.crook, ...personenOpdracht()])
    if (c && Math.hypot(c.x - G.eye.x, c.z - G.eye.z) < 160) human(c, c.x, c.y, c.z, c.h, c.ph, 0, c.v);
});
function cleanupSuspect() {
  if (dienstState.suspect) {
    cars.del(dienstState.suspect);
    dienstState.suspect = null;
  }
  if (dienstState.crook) dienstState.crook = null;
  if (beacon) beacon.visible = false;
  ruimMat();
  pinT = 0;
  dienstState.arrestP = 0;
}

/** een weg op afstand a tot b, liefst recht voor je: daar duikt de vluchtauto op */
function wegVoor(a, b) {
  let beste = null,
    w = -9;
  nearSegs(pl.x, pl.z, b + 20, e => {
    if (!CARS(e.k) || e.L < 14) return;
    const m = e.p[e.p.length >> 1],
      dx = m[0] - pl.x,
      dz = m[2] - pl.z,
      d = Math.hypot(dx, dz);
    if (d < a || d > b) return;
    const v = (dx * Math.cos(pl.h) - dz * Math.sin(pl.h)) / d + Math.random() * 0.3;
    if (v > w) {
      w = v;
      beste = e;
    }
  });
  return beste;
}
/** vluchtende verdachten trekken zich niets aan van eenrichtingswegen, mijden doodlopende erven en rijden liever van je af */
function vluchtRoute(e, dir = 1, frac = 0.5) {
  const R = new Route(CARS, e => (e.o ? 0 : 1.5), 7);
  R.oneway = false;
  R.weight = vluchtGewicht;
  R.start(e, dir, frac);
  R.s = R.s0;
  return R;
}
function vluchtGewicht(e, a) {
  const s = dienstState.suspect,
    weg = s ? Math.hypot(a[0] - pl.x, a[2] - pl.z) - Math.hypot(s.x - pl.x, s.z - pl.z) : 0;
  return (
    (e.k === 6 ? 0.08 : e.k === 5 ? 0.7 : e.k <= 1 ? 0.3 : 1.2) *
    (e.L < 25 && e.k === 6 ? 0.2 : 1) *
    (weg > -4 ? 1.6 : 0.7)
  );
}
function zet(s) {
  const q = s.R.at(s.R.s);
  s.x = q.x;
  s.z = q.z;
  s.y = q.y;
  s.h = Math.atan2(-q.dz, q.dx);
  cars.move(s);
}
/** ben je hem te lang kwijt, dan ziet de meldkamer hem verderop weer rijden, dicht bij jou in de buurt. De derde keer is hij echt weg */
function weerGezien(s, dist, dt) {
  if (dist < 280) {
    s.kwijtT = 0;
    return;
  }
  s.kwijtT = (s.kwijtT || 0) + dt;
  if (s.kwijtT < 5) return;
  if ((s.kwijtN || 0) >= 2) return ontkomen();
  const e = wegVoor(110, 210);
  if (!e) {
    s.kwijtT = 3;
    return;
  }
  s.kwijtT = 0;
  s.kwijtN = (s.kwijtN || 0) + 1;
  s.R = vluchtRoute(e);
  s.v = 8;
  zet(s);
  const w = streetAt(s.x, s.z);
  ui.toast(w ? taalT('dienst.meldkamerGezienOp', { w }) : taalT('dienst.meldkamerHijIs'), '112');
  speel('knop', 0.8);
  goTo(s.x, s.z, 1);
}

/** wat er deze dienst komt: eerst iets kleins, dan de achtervolging, dan de rest door elkaar */
function maakPlan() {
  if (dienstState.type === 'jacht') return Array(MELDINGEN).fill('vlucht');
  const [a, b] = door(['controle', 'diefstal']);
  return [a, 'vlucht', ...door(['huis', ...door([b, 'zoek', 'ongeval']).slice(0, 2)])];
}
/** wat de opdrachten van de dienst nodig hebben */
const DIENST = {
  klaar: (ok, uitkomst, extra, uitleg) => klaar(ok, uitkomst, extra, uitleg),
  maakDief: p => persoon(p, { fig: kiesFig(), t1: [0.03, 0.03, 0.035, 0.92], sc: 1 }),
  naarVoet: c => naarVoet(c, taalT('dienst.deDiefZiet')),
  naarVlucht(auto) {
    ruimOpdracht();
    const m = dienstState.melding;
    m.soort = 'vlucht';
    Object.assign(auto, { wacht: false, uit: 0, tik: 0, jaagT: 0 });
    auto.R.oneway = false;
    auto.R.weight = vluchtGewicht;
    Object.assign(dienstState, {
      suspect: auto,
      phase: 'auto',
      suspectHp: 100,
      caseTitle: taalT('dienst.gevluchtBijDe'),
      suspectName: kiesVerdachte(),
    });
  },
};
const kiesFig = () => ['ma12', 'ma02', 'ma17', 'ma13'][(Math.random() * 4) | 0];
const kiesVerdachte = () => MEER[(Math.random() * MEER.length) | 0].suspect;
const hoofd = t => (t ? t[0].toUpperCase() + t.slice(1) : '');

/** de meldkamer geeft de volgende melding door */
function volgende() {
  if (!scene) return;
  cleanupSuspect();
  ruimOpdracht();
  dienstState.nr++;
  const soort = plan[(dienstState.nr - 1) % plan.length],
    van = dienstState.nr === 1 ? 110 : 200,
    tot = dienstState.nr === 1 ? 380 : 500 + zwaarte() * 90;
  const p = kiesPlek(soort, van, tot) || { x: pl.x + Math.cos(pl.h) * 200, z: pl.z - Math.sin(pl.h) * 200, naam: '' };
  const m = (dienstState.melding = { soort, prio: SOORTEN[soort].prio, plek: p, t: 0, opTijd: null });
  let goed = false;
  if (soort === 'vlucht') goed = spawnSuspect(p);
  else {
    Object.assign(dienstState, { phase: 'opdracht', caseTitle: SOORTEN[soort].titel, suspectName: kiesVerdachte() });
    goed = startOpdracht(soort, p, DIENST);
  }
  if (!goed) {
    dienstState.nr--;
    dienstState.phase = 'wacht';
    dienstState.dispatchT = 1;
    plan.push(plan.splice(dienstState.nr, 1)[0]);
    return;
  }
  const doel = soort === 'vlucht' ? dienstState.suspect : doelOpdracht(),
    d = Math.hypot(doel.x - pl.x, doel.z - pl.z);
  m.rest = aanrijtijd(soort, d);
  dienstState.dist = Math.round(d);
  const naam = doel.naam || p.naam; // een huis noemt zijn eigen straat
  dienstState.plekNaam = naam;
  dienstState.streetName = streetAt(doel.x, doel.z) || STAD.naam;
  goTo(doel.x, doel.z, 1);
  if (m.prio === 1) sfx.alarm?.();
  speel('knop', 1);
  ui.toast(
    taalT('dienst.nieuw', {
      nr: dienstState.nr,
      tot: MELDINGEN,
      prio: PRIO()[m.prio].toLowerCase(),
      wat: dienstState.caseTitle.toLowerCase() + (naam ? ' ' + naam : ''),
    }),
    '112'
  );
}

/** de vluchtauto klaarzetten bij de plek van de melding */
function spawnSuspect(p) {
  const sc = rij[vluchtNr++ % rij.length];
  dienstState.caseTitle = zaakNaam(sc);
  dienstState.suspectName = sc.suspect;
  dienstState.phase = 'auto';
  dienstState.suspectHp = 100;
  const e = wegBij(p.x, p.z) || wegVoor(150, 320);
  if (!e) return false;
  // de auto staat met de neus van je af te wachten tot je in de buurt komt
  const a = e.p[0],
    b = e.p[e.p.length - 1],
    R = vluchtRoute(e, Math.hypot(b[0] - pl.x, b[2] - pl.z) > Math.hypot(a[0] - pl.x, a[2] - pl.z) ? 1 : -1);
  const q = R.at(R.s);
  // 'racer': voetgangers springen opzij, je kunt hem niet op straat uit zijn auto trekken en een botsing komt als duw binnen
  const c = makeCar({
    type: sc.car,
    col: sc.col,
    bel: -1,
    x: q.x,
    z: q.z,
    y: q.y,
    h: Math.atan2(-q.dz, q.dx),
    state: 'racer',
    R,
    v: 0,
  });
  Object.assign(c, { wacht: true, uit: 0, tik: 0, jaagT: 0 });
  cars.add(c);
  dienstState.suspect = c;
  return true;
}

function bailOutCrook() {
  const s = dienstState.suspect;
  if (!s) return;
  const p = { x: s.x - Math.sin(s.h) * 2.1, z: s.z - Math.cos(s.h) * 2.1 };
  if (collide(p, 0.5, s.y, 1.6)) collide(p, 0.5, s.y, 1.6);
  const cy = ground(p.x, p.z, s.y + 1.5).h;
  ruimMat();
  s.R = null;
  s.v = 0;
  s.vx = 0;
  s.vz = 0;
  puff(0, s.x, s.y + 1.1, s.z, 0, 1.2, 0, 0.9, 1.4, [0.32, 0.32, 0.34], 0.72);
  speel('autodeur', 0.9);
  naarVoet(
    persoon({ x: p.x, y: cy, z: p.z }, { fig: kiesFig(), t1: [0.02, 0.02, 0.024, 0.92], sc: 1, s: 1 }),
    taalT('dienst.staptUitEn', { naam: dienstState.suspectName })
  );
}
/** vanaf hier te voet: c is de verdachte */
function naarVoet(c, tekst) {
  Object.assign(c, {
    h: Math.atan2(-(c.z - pl.z), c.x - pl.x),
    speed: 4.3 + Math.min(1.2, zwaarte() * 0.22),
    adem: 1,
    stun: 0,
    herlaad: 0,
    kijk: 0,
    ver: 0,
    wijk: 0,
  });
  dienstState.crook = c;
  dienstState.phase = 'voet';
  dienstState.arrestP = 0;
  setWay(null);
  say(c, taalT('dienst.mijKrijgJe'), 3.2);
  ui.toast(tekst, 'bail');
  sfx.alarm?.();
}

export function tryArrestCrook() {
  const cr = dienstState.crook;
  if (!dienstState.active || dienstState.phase !== 'voet' || !cr || pl.mode !== 'walk') return false;
  if (Math.hypot(cr.x - pl.x, cr.z - pl.z) > 4.5) return false;
  completeArrest();
  return true;
}

export function politiePrompt() {
  const cr = dienstState.crook;
  if (!dienstState.active || dienstState.phase !== 'voet' || !cr || pl.mode !== 'walk') return null;
  return Math.hypot(cr.x - pl.x, cr.z - pl.z) <= 4.5 ? { t: 'boei', txt: taalT('dienst.boeienOm') } : null;
}

/** de melding is klaar: opschrijven, betalen, en na de vijfde de uitslag */
function klaar(ok, uitkomst, extra = 0, uitleg = null) {
  const m = dienstState.melding;
  if (dienstState.phase === 'wacht') return;
  let tekst = `${dienstState.caseTitle}: ${uitkomst}`;
  if (ok) {
    dienstState.arrests++;
    dienstState.opTijd += m?.opTijd ? 1 : 0;
    const oud = dienstState.rank;
    loopbaan++;
    updateRank();
    try {
      localStorage.setItem(sleutel('politie-loopbaan'), loopbaan);
    } catch {}
    const bedrag =
      [0, 200, 160, 120][m?.prio || 1] + Math.round(zwaarte() * 30) + (m?.opTijd ? 50 : 0) + Math.round(extra);
    dienstState.verdiend += bedrag;
    addMoney(bedrag);
    sfx.arrest?.();
    speel('goed', 0.8);
    tekst += '. ' + taalT(m?.opTijd ? 'dienst.bedragOpTijd' : 'dienst.bedrag', { e: bedrag });
    if (oud !== dienstState.rank) tekst += '. ' + taalT('dienst.nu', { rang: taalT('rang.' + dienstState.rank) });
  } else speel('verloren', 0.7);
  ui.toast(uitleg ? `${tekst}. ${uitleg}` : tekst, 'arrest');
  dienstState.log.push({
    naam: dienstState.caseTitle,
    tijd: ok ? `${uitkomst}, ${klok(m?.t || 0)}` : uitkomst,
    ik: ok,
  });
  setWay(null);
  // de vluchtauto en de verdachte zijn weg; de plek van een andere melding blijft staan tot de volgende
  if (dienstState.phase !== 'opdracht') cleanupSuspect();
  dienstState.phase = 'wacht';
  dienstState.dispatchT = 5;
}
function ontkomen() {
  klaar(false, taalT('dienst.isOntkomen', { naam: dienstState.suspectName }));
}

function completeArrest() {
  const target = dienstState.crook || dienstState.suspect;
  if (target) sparks(target.x, target.y + 1.0, target.z, 22);
  klaar(
    true,
    taalT('dienst.aangehouden', { naam: dienstState.suspectName }),
    clamp((120 - (dienstState.suspect?.jaagT ?? dienstState.melding?.t ?? 120)) * 1.5, 0, 150)
  );
}

function einde() {
  dienstState.phase = 'einde';
  cleanupSuspect();
  ruimOpdracht();
  const n = dienstState.arrests,
    sterren = n >= MELDINGEN && dienstState.opTijd >= 4 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0;
  let record = 0;
  try {
    record = +localStorage.getItem(sleutel('politie-record')) || 0;
    if (dienstState.verdiend > record) localStorage.setItem(sleutel('politie-record'), dienstState.verdiend);
  } catch {}
  speel(n >= 3 ? 'gewonnen' : 'klaar', 0.9);
  toonUitslag({
    kop: [
      taalT('dienst.zwareDienst'),
      taalT('dienst.redelijkeDienst'),
      taalT('dienst.goedeDienst'),
      taalT('dienst.topdienst'),
    ][sterren],
    baan: taalT('dienst.vanOpgelostOp', { n, tot: MELDINGEN, opTijd: dienstState.opTijd }),
    rijen: dienstState.log,
    tekst: taalT(dienstState.verdiend > record && record ? 'dienst.uitslagBeste' : 'dienst.uitslag', {
      e: dienstState.verdiend,
      rang: taalT('rang.' + dienstState.rank),
    }),
    knoppen: [
      [taalT('dienst.nogEenDienst'), () => G.switchMode('politie')],
      [taalT('dienst.rondlopen'), () => G.switchMode('vrij')],
    ],
  });
}

export function startPolitieDienst() {
  stopPolitieDienst();
  Object.assign(dienstState, {
    active: true,
    arrests: 0,
    nr: 0,
    log: [],
    verdiend: 0,
    phase: 'wacht',
    dispatchT: 0,
    opTijd: 0,
    melding: null,
  });
  updateRank();
  const stad = door([...CASES]);
  rij = stad.slice(0, 1).concat(door([...stad.slice(1), ...MEER]));
  vergeetPlekken();
  plan = maakPlan();
  vluchtNr = 0;
  gezegdWijk = false;

  // een vrije plek om te beginnen: rijdend verkeer vlakbij gaat weg, anders sta je onder een bus
  let q = startWeg();
  for (const c of [...moving])
    if (Math.hypot(c.x - q.x, c.z - q.z) < 24) {
      cars.del(c);
      moving.splice(moving.indexOf(c), 1);
    }
  for (const s of [0, 9, -9, 18, -18, 27, -27]) {
    const p = nearest(q.x + Math.cos(q.h) * s, q.z - Math.sin(q.h) * s, CARS, 30);
    if (!p) continue;
    let vrij = true;
    cars.near(p.x, p.z, 6, o => {
      if (Math.hypot(o.x - p.x, o.z - p.z) < 5.5) vrij = false;
    });
    if (vrij) {
      q = p;
      break;
    }
  }
  copCar = politieWagen('gran', q.x, q.z, ground(q.x, q.z, 2.5).h, q.h);
  enterCar(copCar);
  pl.fp = false;
  pl.nitro = 1;
  volgende();
}

export function stopPolitieDienst() {
  dienstState.active = false;
  sluitUitslag();
  cleanupSuspect();
  ruimOpdracht();
  vergeetWijken();
  G.sireneVol = 0;
  dienstState.wijkt = 0;
  document.body.classList.remove('politie-voet');
  spikeState.cd = 0;
  if (copCar) {
    if (pl.car === copCar) {
      copCar.driven = false;
      pl.car = null;
      pl.mode = 'walk';
      pl.show = true;
    }
    ruimWagen();
    copCar = null;
  }
}

/** kan de verdachte daar lopen: geen muur en geen water */
function kanLopen(x, y, z) {
  const g = ground(x, z, y + 1.2);
  return !(g.c === CLS.water && !g.deck) && !collide({ x, z }, 0.45, y, 1.6);
}
function rennen(cr, dist, dt) {
  cr.herlaad = Math.max(0, cr.herlaad - dt);
  if (cr.stun > 0) {
    cr.stun -= dt;
    cr.v = 0;
    cr.ph += Math.sin(G.time * 40) * 0.25;
    if (Math.random() < dt * 14) sparks(cr.x, cr.y + 0.9, cr.z, 2);
    return;
  }
  // rent van je af, raakt buiten adem en kiest de eerste vrije richting
  cr.adem = Math.max(0.7, cr.adem - dt * 0.014);
  const weg = Math.atan2(-(cr.z - pl.z), cr.x - pl.x);
  if ((cr.kijk -= dt) <= 0) {
    cr.kijk = 0.3;
    const vrij = w =>
      kanLopen(cr.x + Math.cos(weg + w) * 1.5, cr.y, cr.z - Math.sin(weg + w) * 1.5) &&
      kanLopen(cr.x + Math.cos(weg + w) * 4, cr.y, cr.z - Math.sin(weg + w) * 4);
    if (!vrij(cr.wijk)) {
      const k = Math.random() < 0.5 ? 1 : -1;
      cr.wijk = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6].map(w => w * k).find(vrij) ?? Math.PI;
    } else if (cr.wijk && vrij(cr.wijk * 0.5)) cr.wijk *= 0.5;
  }
  cr.h += angDiff(cr.h, weg + cr.wijk) * Math.min(1, dt * 7);
  cr.v = cr.speed * cr.adem * (dist < 30 ? 1 : 0.7);
  const p = { x: cr.x + Math.cos(cr.h) * cr.v * dt, z: cr.z - Math.sin(cr.h) * cr.v * dt };
  collide(p, 0.45, cr.y, 1.6);
  const g = ground(p.x, p.z, cr.y + 1.2);
  if (g.c === CLS.water && !g.deck) {
    cr.kijk = 0;
    cr.wijk += 1.2;
    return;
  }
  cr.x = p.x;
  cr.z = p.z;
  cr.y = g.h;
  cr.ph += cr.v * dt * 2.1;
}

/** de meldkamer praat mee: elke nieuwe straat die de vluchtauto in rijdt */
let straat = '',
  straatT = 0;
function roepRichting(s) {
  if (s.wacht || G.time < straatT) return;
  straatT = G.time + 1;
  const w = streetAt(s.x, s.z);
  if (!w || w === straat) return;
  if (straat) {
    ui.toast(taalT('dienst.meldkamerHijRijdt', { w }), 'straat');
    speel('klik', 0.6);
    straatT = G.time + 7;
  }
  straat = w;
}

/** om ander verkeer heen sturen; lukt dat niet, dan duwt hij het opzij in plaats van erdoorheen te rijden */
function verkeer(s, dt) {
  const co = Math.cos(s.h),
    si = -Math.sin(s.h);
  let vol = false;
  const raak = [];
  cars.near(s.x + co * 7, s.z + si * 7, 10, o => {
    if (o === s || o.driven || o.hide || o.state === 'cop' || o.state === 'racer' || Math.abs(o.y - s.y) > 1.6) return;
    const dx = o.x - s.x,
      dz = o.z - s.z,
      voor = dx * co + dz * si,
      zij = dz * co - dx * si;
    if (voor > 1 && voor < 13 && Math.abs(zij + s.uit) < 2.3) vol = true;
    if (voor > -1 && voor < 4.2 && Math.abs(zij) < 1.9 && s.v > 3) raak.push([o, zij]);
  });
  s.uit += ((vol ? -2.6 : 0) - s.uit) * Math.min(1, dt * 3);
  for (const [o, zij] of raak) {
    const k = zij >= 0 ? 1 : -1;
    bump(o, (co * 0.5 - si * k) * s.v * 0.45, (si * 0.5 + co * k) * s.v * 0.45, k * 1.5);
    if (!(o.klapT > G.time)) {
      o.klapT = G.time + 1;
      s.v *= 0.8;
      sparks(o.x, o.y + 0.8, o.z, 8);
      if (Math.hypot(o.x - pl.x, o.z - pl.z) < 90) speel('bots', 0.5);
    }
  }
}

function jaag(s, dist, plSpd, dt) {
  const co = Math.cos(s.h),
    si = -Math.sin(s.h),
    voor = (pl.x - s.x) * co + (pl.z - s.z) * si > 0;
  // een duw van jouw wagen komt binnen als bvx/bvz: daar gaat zijn auto kapot van
  const klap = Math.hypot(s.bvx || 0, s.bvz || 0);
  s.bvx = s.bvz = s.bspin = 0;
  s.stun = 0;
  s.tik = Math.max(0, s.tik - dt);
  if (klap > 1 && s.tik <= 0 && pl.mode === 'car') {
    s.tik = 0.9;
    dienstState.suspectHp = Math.max(0, dienstState.suspectHp - clamp(klap * 4.5, 8, 24) / (1 + zwaarte() * 0.08));
    sparks(s.x, s.y + 0.85, s.z, 14);
    s.v *= 0.75;
    if (!s.geraakt) {
      s.geraakt = 1;
      ui.toast(taalT('dienst.raakNogEen'), 'spikehit');
    }
  }
  s.jaagT += dt;
  s.schade = Math.min(s.schade || 0, 190); // zijn auto mag niet ontploffen: die houdt je zelf in de hand
  if (dienstState.suspectHp < 60 && Math.random() < dt * (70 - dienstState.suspectHp) * 0.25)
    puff(0, s.x + co * 1.4, s.y + 1.05, s.z + si * 1.4, 0.2, 1.5, 0.2, 0.3, 1.6, [0.45, 0.45, 0.47], 0.5);
  s.R.extend();
  s.R.trim(s.R.s);
  if (voor && dist < 12 && plSpd < 4.5 && pl.mode === 'car')
    s.v = Math.max(0, s.v - 16 * dt); // je staat ervoor: hij moet remmen
  else {
    const top = 19 * (1 + zwaarte() * 0.06),
      wil0 = dist > 220 ? 5 : dist > 130 ? 10 : dist > 60 ? top * 0.8 : top;
    const bocht = Math.max(8, s.R.at(s.R.s + 4 + s.v * 0.5).v * 1.9); // in een bocht houdt hij in
    const wil = Math.min(wil0, bocht) * (0.6 + (0.4 * dienstState.suspectHp) / 100) * (s.lek ? 0.68 : 1);
    s.v += clamp(wil - s.v, -14 * dt, 7.5 * dt);
  }
  verkeer(s, dt);
  s.R.s = Math.min(s.R.s + s.v * dt, s.R.p[s.R.p.length - 1].s - 1.5);
  const f = s.R.at(s.R.s + 1.3),
    r = s.R.at(s.R.s - 1.3);
  const h = Math.atan2(-(f.z - r.z), f.x - r.x);
  s.h += angDiff(s.h, h) * Math.min(1, dt * 8);
  const mx = (f.x + r.x) * 0.5,
    mz = (f.z + r.z) * 0.5,
    p = { x: mx + Math.sin(h) * s.uit, z: mz + Math.cos(h) * s.uit };
  if (Math.abs(s.uit) > 0.2 && collide(p, 1, s.y, 1.3)) {
    s.uit = 0;
    p.x = mx;
    p.z = mz;
  }
  if (s.lek && s.v > 5) {
    s.h += Math.sin(G.time * 9) * 0.05;
    if (Math.random() < dt * 18) sparks(s.x - co * 1.6, s.y + 0.15, s.z - si * 1.6, 2);
  }
  s.x = p.x;
  s.z = p.z;
  s.y = ground(s.x, s.z, s.y + 2).h;
  s.dist += s.v * dt;
  s.vx = Math.cos(s.h) * s.v;
  s.vz = -Math.sin(s.h) * s.v; // zo springen voetgangers opzij en klopt de klap als je hem ramt
  cars.move(s);
}

export function updatePolitieDienst(dt) {
  if (!dienstState.active) return;
  if (G.politieEnabled) G.setPolitieEnabled?.(false); // jij bent hier de politie: niemand zoekt jou

  // zwaailicht en sirene (H): je hoort hem en het verkeer gaat opzij
  const wagen =
    pl.mode === 'car' && pl.car?.kit === 'balk' && pl.car.nood && dienstState.phase !== 'einde' ? pl.car : null;
  G.sireneVol = wagen ? 0.6 : 0;
  dienstState.wijkt = stapWijken(dt, wagen);
  if (dienstState.wijkt > 1 && !gezegdWijk) {
    gezegdWijk = true;
    ui.toast(taalT('dienst.hetVerkeerGaat'), 'wijk');
  }
  document.body.classList.toggle('politie-voet', dienstState.phase === 'voet' && pl.mode === 'walk');

  if (dienstState.phase === 'einde') return;
  const m = dienstState.melding;
  if (m && dienstState.phase !== 'wacht') {
    m.t += dt;
    if (m.opTijd === null) {
      m.rest -= dt;
      if (m.soort === 'vlucht' ? dienstState.suspect && !dienstState.suspect.wacht : terPlaatse()) {
        m.opTijd = m.rest >= 0;
        if (m.opTijd) {
          ui.toast(taalT('dienst.terPlaatseOp'), 'plaats');
          speel('tel', 0.8);
        }
      }
    }
  }
  if (dienstState.phase === 'wacht') {
    naloopOpdracht(dt);
    dienstState.dispatchT -= dt;
    if (dienstState.dispatchT <= 0) {
      if (dienstState.log.length >= MELDINGEN) einde();
      else volgende();
    }
    return;
  }
  if (spikeState.cd > 0) spikeState.cd = Math.max(0, spikeState.cd - dt);
  if (spikeState.active && (spikeState.t -= dt) <= 0) ruimMat();
  if (spikeState.active && dienstState.phase === 'auto' && dienstState.suspect) {
    const s = dienstState.suspect;
    if (Math.hypot(s.x - spikeState.x, s.z - spikeState.z) < 4.5) {
      ruimMat();
      dienstState.suspectHp = Math.max(0, dienstState.suspectHp - 45);
      s.v *= 0.55;
      s.lek = true;
      sparks(s.x, s.y + 0.4, s.z, 30);
      sfx.hit?.(0.9);
      speel('knal', 0.5);
      ui.toast(taalT('dienst.lekHijRijdt'), 'spikehit');
    }
  }

  if (dienstState.phase === 'opdracht') {
    const q = doelOpdracht();
    if (q) {
      const d = Math.hypot(q.x - pl.x, q.z - pl.z);
      dienstState.dist = Math.round(d);
      // de routelijn: te voet eerst terug naar je wagen als het nog ver is
      const doel = pl.mode === 'walk' && copCar && !copCar.driven && d > 90 ? copCar : q;
      if (game.way?.n === 1) {
        game.way.x = doel.x;
        game.way.z = doel.z;
      } else if (!game.way && d > 40) goTo(doel.x, doel.z, 1);
      if (game.way && d < 25) setWay(null);
    }
    if (beacon) beacon.visible = false;
    stapOpdracht(dt, !!wagen);
    return;
  }

  // FASE 2: te voet
  if (dienstState.phase === 'voet' && dienstState.crook) {
    const cr = dienstState.crook;
    const dist = Math.hypot(cr.x - pl.x, cr.z - pl.z);
    rennen(cr, dist, dt);
    dienstState.dist = Math.round(dist);
    if (beacon) {
      beacon.visible = true;
      beacon.position.set(cr.x, cr.y - 0.6 + Math.sin(G.time * 7) * 0.25, cr.z);
      beacon.rotation.y += dt * 4;
    }
    if (dist < 1.5 && pl.mode === 'walk') return completeArrest(); // tegen hem aan lopen telt ook
    cr.ver = dist > 80 ? cr.ver + dt : 0;
    if (cr.ver > 6) ontkomen();
    return;
  }

  // FASE 1: met de auto
  const s = dienstState.suspect;
  if (!s) {
    dienstState.phase = 'wacht';
    dienstState.dispatchT = 1.5;
    return;
  }
  roepRichting(s);

  const dist = Math.hypot(s.x - pl.x, s.z - pl.z);
  const plSpd = Math.hypot(pl.vx, pl.vz);
  const teVoet = pl.mode === 'walk' && copCar && !copCar.driven;
  if (s.wacht) {
    if (dist < 60 && Math.abs(pl.y - s.y) < 6) {
      s.wacht = false;
      s.v = 6;
      sfx.alarm?.();
      speel('turbo', 0.8);
      puff(0, s.x, s.y + 0.4, s.z, 0, 1, 0, 1.2, 1.2, [0.3, 0.3, 0.32], 0.6);
      ui.toast(taalT('dienst.hijZietJe'), '112');
    }
  } else {
    jaag(s, dist, plSpd, dt);
    weerGezien(s, dist, dt);
    if (dienstState.suspect !== s) return;
  }
  // de routelijn: eerst terug naar je eigen wagen, anders naar de verdachte
  const doel = teVoet ? copCar : s;
  if (game.way?.n === 1) {
    game.way.x = doel.x;
    game.way.z = doel.z;
  } else if (!game.way && dist > 30) goTo(doel.x, doel.z, 1);

  dienstState.dist = Math.round(dist);
  if (G.time % 1.5 < dt) dienstState.streetName = streetAt(s.x, s.z) || dienstState.streetName;
  if (beacon) {
    beacon.visible = true;
    beacon.position.set(s.x, s.y + Math.sin(G.time * 6) * 0.25, s.z);
    beacon.rotation.y += dt * 3;
  }

  if (!s.wacht && pl.mode === 'car' && dist < 13 && s.v < 6) pinT += dt;
  else pinT = Math.max(0, pinT - dt * 0.5);
  dienstState.arrestP = clamp(pinT / 1.4, 0, 1);

  if (dienstState.suspectHp <= 0 || pinT >= 1.4) {
    bailOutCrook();
  }
}

export function politieDienstMarkers() {
  if (!dienstState.active) return [];
  if (dienstState.phase === 'opdracht') return markersOpdracht();
  if (dienstState.phase === 'wacht') return [];
  const t = dienstState.phase === 'voet' ? dienstState.crook : dienstState.suspect;
  if (!t) return [];
  const L = [
    {
      x: t.x,
      z: t.z,
      r: 9.5,
      c: dienstState.phase === 'voet' ? '#ff9800' : '#ff2233',
      s: '#fff',
      tx: dienstState.phase === 'voet' ? 'B' : '!',
    },
  ];
  if (spikeState.active) L.push({ x: spikeState.x, z: spikeState.z, r: 5.5, c: '#1f2937', s: '#fff', tx: 'S' });
  return L;
}

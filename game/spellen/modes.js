// Centrale spelmodus-registry & lifecycle-manager voor alle spellen (inclusief losse JSON/JS modus-pakketten).
import * as T from 'three';
import { dienstKleding } from './game.js'; import { STAD, sleutel, leesOud } from '../engine/kern/stad.js'; import { G, ground } from '../engine/kern/core.js';
import { alleExtraModi, vindExtraModus, laadGeinstalleerdeModi, zetModiVervers } from '../engine/kern/modi.js';
import { addMoney } from '../engine/kern/voortgang.js';
import { START, pl, applyHandlingPreset, enterCar, leave } from '../engine/speler/player.js';
import { cars, makeCar, ruimVerkeer } from '../engine/leven/actors.js';
import { nearest, CARS, streetAt, startWeg } from '../engine/wereld/net.js';
import { resetPolitie, setPolitieEnabled } from './politie/politie.js';
import { startStreetRace, stopStreetRace, streetRaces, switchRaceCar, activeRace, raceHud } from './race/race.js';
import { setWeather, setSeason } from '../engine/beeld/sky.js';
import { zetLive } from '../engine/kern/live.js';
import { poortOpen, vraagPoort } from '../engine/scherm/poort.js';
import { WAPENICOON } from './actie/wapens.js';
import { buildCombat, resetCombat, combat, WEAPONS, selectWeapon, updateCombat, stapBranden, gewapend } from './actie/combat.js';
import { sfx } from '../engine/geluid/audio.js'; import { buildZombies, startZombies, stopZombies, updateZombies, zombieState, zombieMarkers, spawnZombieCar, zombieDruk } from './actie/zombies.js';
import { buildPlane, startPlane, stopPlane, planeState, planeMarkers, togglePlaneSmoke, setPlaneType, PLANE_TYPES } from './lucht/vliegtuig.js';
import { buildPolitieDienst, startPolitieDienst, stopPolitieDienst, updatePolitieDienst, dienstState, politieDienstMarkers, tryArrestCrook, politiePrompt, dropSpikeStrip, spikeState, switchPoliceVehicle, fireTaser, startSloopDerby, stopSloopDerby, updateSloopDerby, sloopDerby, switchSloopVehicle, sloopRank } from './politie/politiedienst.js';
import { buildOvSim, startOvSim, stopOvSim, updateOvSim, ovDoorAction, ovNearPrompt, ovMarkers, OV_SHIFTS, ovState, skipOvStop, stopDienst } from './ov/ovsim.js';
import { buildHulpdiensten, startBrandweer, stopBrandweer, updateBrandweer, brandweerMarkers, brandState, startAmbulance, stopAmbulance, updateAmbulance, ambulanceActionE, ambulancePrompt, ambulanceMarkers, ambuState, startVrijStars, stopVrijStars, updateVrijStars, vrijMarkers, vrijState } from './hulp/hulpdiensten.js';
import { buildSplitScreen, setSplitPlayers, stopSplitScreen, updateSplitScreen, splitHudUpdate, splitState } from './samen/splitscreen.js';
import { buildKart, startKart, stopKart, kartUseItem, grantKartItem, kartMarkers, kartState, kartRonden } from './kart/kart.js';
import { ui } from '../engine/kern/melding.js'; import { help } from './ui.js'; import { toonStand, zetStijl, keuzes } from '../engine/scherm/hud.js'; import { spelTegel, toonSpel, bedienKeuze } from '../engine/scherm/start.js';
import { view } from '../engine/beeld/view.js'; import { startDrone, stopDrone, droneState, maakFoto, toonAlbum, wisFotos, droneMarkers, droneStand } from './lucht/drone.js';

/** heeft: zonder dit lijstje in stad.json kan een stad het spel niet aan en blijft het uit het menu */
const ALLE = [
  { id: 'vrij', naam: 'Rondlopen', desc: `Loop, fiets of rijd door heel ${STAD.naam}. Zoek de tien gouden sterren, ontdek bekende plekken of pak onderweg een opdracht op.` },
  { id: 'race', heeft: 'races', naam: 'Straatrace', desc: 'Race bij avondzon over vier circuits tegen drie tegenstanders. Je beste rit rijdt als schim met je mee.' },
  { id: 'kart', heeft: 'kartbanen', naam: 'Karten', desc: 'Zes banen vol bochten om doorheen te driften, met voorwerpen om naar elkaar te gooien. Voor een tot vier spelers.' },
  { id: 'split', naam: 'Samen op één scherm', desc: 'Tikkertje met auto’s voor twee, drie of vier spelers, op één toetsenbord of met controllers. Wie het kortst hem is, wint.' },
  { id: 'ov', heeft: 'ov', naam: 'Tram en bus', desc: 'Rijd tramlijn 20 of 21 of een van de vijf buslijnen, met echte haltes en rijtijden. Kom op tijd en rem zacht, want je reizigers staan.' },
  { id: 'politie', heeft: 'boeven', naam: 'Politie', desc: 'Achtervolg verdachten door de stad, leg een spijkermat neer en houd ze aan.' },
  { id: 'brandweer', naam: 'Brandweer', desc: 'Rijd met sirene naar de brand en blus hem met het waterkanon op de wagen.' },
  { id: 'ambulance', naam: 'Ambulance', desc: 'Haal patiënten op en breng ze snel en voorzichtig naar het ziekenhuis.' },
  { id: 'vliegen', heeft: 'ringen', naam: 'Vliegen', desc: 'Vlieg met een sportvliegtuig, een straaljager of een dubbeldekker een ronde langs twaalf ringen. Landen op een weiland kan ook.' },
  { id: 'drone', heeft: 'fotoplekken', naam: 'Fotodrone', desc: 'Zweef boven de stad en leg vijftien bekende plekken vast. Hoe mooier de foto, hoe meer sterren.' },
  { id: 'sloop', naam: 'Slopen', desc: 'Rijd in twee minuten zo veel mogelijk omver. Hoe sneller achter elkaar, hoe meer punten.' },
  { id: 'zombie', naam: 'Zombies', merk: '18+', desc: 'Overleef golf na golf in een donkere, verlaten stad. Alleen voor volwassenen.' },
];
export const GAME_MODES = [];
let modeScene = null;

function basisModi() {
  return ALLE.filter(m => !m.heeft || (Array.isArray(STAD[m.heeft]) ? STAD[m.heeft].length : STAD[m.heeft]));
}

function herbouwModiLijst() {
  const lijst = [...basisModi()];
  const ids = new Set(lijst.map(m => m.id));
  for (const m of alleExtraModi()) {
    if (ids.has(m.id)) {
      const i = lijst.findIndex(q => q.id === m.id);
      if (i >= 0) lijst[i] = m;
    } else {
      lijst.push(m);
      ids.add(m.id);
    }
  }
  GAME_MODES.length = 0;
  GAME_MODES.push(...lijst);
}
herbouwModiLijst();

// ---- Declaratieve JSON-modusrunner (checkpoint / verzamel / tijdrit / verken)
const jsonRunner = {
  active: false,
  def: null,
  punten: [],
  mesh: null,
  gehaald: 0,
  tijd: 0,
  limiet: null,
  klaar: false,
  bouwPunten(def) {
    const n = def.aantal || 6;
    const bron = [];
    for (const p of STAD.plekken || []) {
      if (Array.isArray(p) && typeof p[2] === 'number' && typeof p[3] === 'number') {
        bron.push([p[2], p[3], p[1] || 'Punt']);
      }
    }
    const pts = [];
    const voegToe = (x, z, naam) => {
      const q = nearest(x, z, CARS, 85);
      const px = q ? q.x : x, pz = q ? q.z : z;
      if (pts.some(o => Math.hypot(o.x - px, o.z - pz) < 28)) return false;
      const py = ground(px, pz, 8).h;
      pts.push({ x: px, y: py, z: pz, naam, done: false });
      return true;
    };
    for (const [x, z, nm] of bron) {
      if (pts.length >= n) break;
      voegToe(x, z, nm);
    }
    let hoek = 0;
    while (pts.length < n && hoek < 40) {
      const r = 75 + (hoek % 4) * 55;
      const a = hoek * 1.15;
      voegToe(START[0] + Math.cos(a) * r, START[1] + Math.sin(a) * r, `Punt ${pts.length + 1}`);
      hoek++;
    }
    return pts;
  },
  teken() {
    if (this.mesh && modeScene) { modeScene.remove(this.mesh); this.mesh = null; }
    if (!modeScene || !this.punten.length) return;
    const g = new T.Group();
    const ringGeo = new T.TorusGeometry(4.2, .32, 8, 28);
    const kleur = this.def?.type === 'verzamel' ? 0xffd028 : 0x22e8ff;
    this.punten.forEach((p, i) => {
      const mat = new T.MeshBasicMaterial({ color: i === 0 ? 0xff6ad5 : kleur, transparent: true, opacity: .88 });
      const m = new T.Mesh(ringGeo, mat);
      m.position.set(p.x, p.y + 3.2, p.z);
      m.rotation.y = i * .7;
      p.mesh = m;
      g.add(m);
    });
    this.mesh = g;
    modeScene.add(g);
  },
  start(def) {
    this.stop();
    this.active = true;
    this.def = def;
    this.gehaald = 0;
    this.tijd = 0;
    this.limiet = def.tijdLimiet ?? null;
    this.klaar = false;
    if (def.uur != null) { zetLive(false); G.hour = Number(def.uur) % 24; }
    if (def.weer) setWeather(String(def.weer), true);
    if (def.auto) {
      applyHandlingPreset('supercar');
      const q = startWeg();
      const c = makeCar({ type: def.auto, col: [.08, .72, .95], x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true });
      cars.add(c);
      enterCar(c);
      pl.nitro = 1;
    }
    this.punten = this.bouwPunten(def);
    this.teken();
    ui.toast(`${def.naam}: haal ${this.punten.length} punten`, 'mode');
  },
  stop() {
    this.active = false;
    this.def = null;
    this.punten = [];
    if (this.mesh && modeScene) { modeScene.remove(this.mesh); this.mesh = null; }
  },
  update(dt) {
    if (!this.active || this.klaar) return;
    this.tijd += dt;
    if (this.limiet != null && this.tijd >= this.limiet) {
      this.klaar = true;
      sfx.bad?.();
      G.big?.('Tijd is om', `${this.gehaald} van ${this.punten.length} gehaald`, 'race');
      return;
    }
    const seq = this.def?.type === 'checkpoint' || this.def?.type === 'tijdrit';
    for (let i = 0; i < this.punten.length; i++) {
      const p = this.punten[i];
      if (p.done) continue;
      if (p.mesh) {
        p.mesh.rotation.y += dt * 1.6;
        p.mesh.scale.setScalar(seq && i === this.gehaald ? 1 + Math.sin(G.time * 6) * .08 : .9);
      }
      if (seq && i !== this.gehaald) continue;
      if (Math.hypot(pl.x - p.x, pl.z - p.z) < 9.5) {
        p.done = true;
        if (p.mesh) p.mesh.visible = false;
        this.gehaald++;
        sfx.checkpoint?.();
        if (this.gehaald >= this.punten.length) {
          this.klaar = true;
          const bel = this.def?.beloning ?? 200;
          if (bel) addMoney(bel);
          sfx.win?.();
          G.big?.(`${this.def.naam} gehaald`, `${klok(this.tijd, true)} · € ${bel} erbij`, 'win');
        }
      }
    }
  },
  markers() {
    if (!this.active) return [];
    const seq = this.def?.type === 'checkpoint' || this.def?.type === 'tijdrit';
    return this.punten.filter((p, i) => !p.done && (!seq || i >= this.gehaald)).map((p, i) => ({
      x: p.x, z: p.z, r: i === 0 && seq ? 7.5 : 5.5, c: i === 0 && seq ? '#ff6ad5' : '#22e8ff', s: '#0b2233', tx: String(i + 1),
    }));
  },
  hud() {
    if (!this.active) return null;
    const d = this.def;
    const over = this.limiet != null ? Math.max(0, this.limiet - this.tijd) : this.tijd;
    return {
      icoon: d?.icoon || 'race',
      groot: this.gehaald,
      eenheid: `van ${this.punten.length}`,
      t: this.klaar ? 'Klaar' : d?.naam || 'Spelmodus',
      s: d?.type === 'verzamel' ? 'Verzamel alle punten' : 'Volg de volgende ring',
      rechts: { groot: klok(over, true), s: this.limiet != null ? 'Resterende tijd' : 'Verstreken' },
      toets: this.klaar ? ['I', 'Opnieuw spelen'] : null,
    };
  },
};

function tekenModiKnoppen() {
  const wrap = $('modes');
  if (!wrap) return;
  wrap.replaceChildren(...GAME_MODES.map(m => spelTegel(m, m.id === chosen, () => { sfx.ok?.(); if (chosen === m.id) $('play').click(); else selectMode(m.id); })));
  selectMode(chosen);
  bedienKeuze(GAME_MODES.map(m => m.id), () => chosen, selectMode);
}

export function verversModi() {
  herbouwModiLijst();
  tekenModiKnoppen();
}

const $ = id => document.getElementById(id);
let chosen = 'vrij', active = 'vrij', lastHudT = 0;
// staat bewust niet in GAME_MODES: gaat alleen open met de code, en na opnieuw laden weer dicht
const GEHEIM = { id: 'gta', naam: `GTA ${STAD.naam}`, desc: 'De hele stad, zonder regels.' }, HASH = 2900048465;
let open = false;
const bestaat = id => GAME_MODES.some(m => m.id === id) || (open && id === GEHEIM.id);
const VOLWASSEN = 'zombie', onthoud = id => { if (id === GEHEIM.id || id === VOLWASSEN) return; try { localStorage.setItem(sleutel('mode'), id); } catch {} };
/** controleert een ingetikte code; geeft true als de geheime modus daarmee opent */
export function geheimeCode(t) { let h = 2166136261; for (const c of String(t).toLowerCase().replace(/[^a-z]/g, '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; if (h !== HASH) return false; open = true; if (G.speelt?.()) applyMode(GEHEIM.id); else selectMode(GEHEIM.id); return true; }

try {
  const pm = new URLSearchParams(location.search).get('mode');
  const sv = leesOud('mode', 'nieuwegein-mode');
  const pick = pm || sv;
  if (pick && pick !== VOLWASSEN && bestaat(pick)) chosen = pick;
} catch {}

export const selectedModeId = () => chosen;
export const activeModeId = () => active;

export function selectMode(id) {
  if (!bestaat(id)) return chosen;
  if (id === VOLWASSEN && !poortOpen()) { vraagPoort(() => selectMode(id)); return chosen; }
  chosen = id;
  onthoud(id);
  const wrap = $('modes');
  if (wrap) for (const b of wrap.children) b.setAttribute('aria-checked', b.dataset.id === id ? 'true' : 'false');
  toonSpel(GAME_MODES.find(q => q.id === id) || GEHEIM);
  return chosen;
}

export function buildModes(scene) {
  buildCombat(scene);
  buildZombies(scene);
  buildPlane(scene);
  buildPolitieDienst(scene);
  buildOvSim(scene);
  buildHulpdiensten(scene);
  buildSplitScreen(scene);
  buildKart(scene);

  G.onPlayerDown = reason => {
    if (active === 'zombie') {
      zombieState.gameOver = true; sfx.verloren();
      G.big?.('Gegrepen', `Golf ${zombieState.wave}, ${zombieState.kills} zombies verslagen. Druk op R voor een nieuwe poging`, 'zombie');
    } else if (active === 'gta') {
      ui.toast(`Je bent gewond${reason ? ': ' + reason : ''}. Je begint weer in het centrum`, 'gtadown');
      setTimeout(() => {
        if (active === 'gta') {
          resetCombat(true);
          if (pl.mode !== 'walk') leave(true);
          Object.assign(pl, { x: START[0], z: START[1], y: ground(...START).h, vx: 0, vz: 0, vy: 0 });
        }
      }, 2200);
    }
  };

  G.geheimeCode = geheimeCode;
  G.ovPrompt = () => ovNearPrompt() || politiePrompt() || ambulancePrompt();
  G.modeMarkers = modeMarkers;
  G.switchMode = id => applyMode(id);
  G.togglePlaneSmoke = togglePlaneSmoke;
  G.verversModi = verversModi;
  zetModiVervers(verversModi);
  modeScene = scene;

  tekenModiKnoppen();
  laadGeinstalleerdeModi().then(() => verversModi()).catch(() => {});
}

export function applyMode(id = chosen) {
  if (!bestaat(id)) id = 'vrij';
  if (id === VOLWASSEN && !poortOpen()) return void vraagPoort(() => applyMode(id));
  chosen = active = id;
  onthoud(id);
  G.gameMode = id; if (id !== 'vrij') { const c = $('card'); if (c) c.hidden = true; }
  document.body.dataset.mode = id; zetStijl(id); keuzes(false); G.kijkBij?.(id);
  if (id !== 'vrij') view.intro = 0;

  stopZombies();
  stopPlane(); stopDrone();
  if (pl.mode !== 'walk') leave(true);
  stopPolitieDienst();
  stopSloopDerby();
  stopOvSim();
  stopStreetRace();
  stopBrandweer();
  stopAmbulance();
  stopVrijStars();
  stopKart(false);
  stopSplitScreen();
  jsonRunner.stop();
  const prevExt = G._actieveExtModus;
  if (prevExt?.stop) { try { prevExt.stop(); } catch {} }
  G._actieveExtModus = null;
  resetCombat(false);
  resetPolitie();
  const modeWantsPol = id === 'gta';
  setPolitieEnabled(modeWantsPol && G.set?.politie !== false, false);
  G.crowd = G.set.crowd ?? 1; G.geenBurgers = false;
  G.ovDoorsLocked = false;
  pl.fp = false;
  pl.pose = 0; pl.vis = 0; pl.lean = 0; pl.show = true; dienstKleding(id);

  if (id === 'vrij') {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    applyHandlingPreset('standaard');
    startVrijStars();
    ui.toast('Zoek de tien gouden sterren. Ze staan op de kaart', 'mode');
  } else if (id === 'gta') {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    resetCombat(true);
    selectWeapon(0);
    ui.toast('Rechts klikken is richten, links schieten. R herlaadt, 4 tot en met 0 kiest een wapen', 'mode');
  } else if (id === 'race') {
    zetLive(false);
    G.hour = 19.6;
    setWeather('helder', true);
    setSeason('zomer', true);
    applyHandlingPreset('supercar');
    const q = startWeg();
    const c = makeCar({ type: 'mustang', col: [.78, .03, .03], x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true });
    cars.add(c);
    enterCar(c);
    pl.nitro = 1;
    startStreetRace();
    ui.toast('Shift geeft nitro, met spatie drift je. Een andere baan of auto kies je met I', 'mode');
  } else if (id === 'ov') {
    zetLive(false);
    G.hour = 9.5;
    setWeather('wolken', true);
    setSeason('zomer', true);
    startOvSim('bus74');
  } else if (id === 'politie') {
    zetLive(false);
    G.hour = 14.5;
    setWeather('helder', true);
    applyHandlingPreset('supercar');
    startPolitieDienst();
  } else if (id === 'brandweer') {
    zetLive(false);
    G.hour = 15.0;
    setWeather('helder', true);
    startBrandweer();
  } else if (id === 'ambulance') {
    zetLive(false);
    G.hour = 11.5;
    setWeather('wolken', true);
    startAmbulance();
  } else if (id === 'zombie') {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    zetLive(false);
    G.hour = 23.6;
    setWeather('mist', true);
    G.crowd = 0; G.geenBurgers = true; ruimVerkeer(); G.leegOV?.();
    resetCombat(true);
    selectWeapon(1);
    startZombies();
  } else if (id === 'vliegen') {
    zetLive(false);
    G.hour = 13.0;
    setWeather('helder', true);
    setSeason('zomer', true);
    startPlane(planeState.type);
  } else if (id === 'drone') {
    zetLive(false);
    G.hour = 18.4;
    setWeather('helder', true);
    startDrone();
  } else if (id === 'kart') {
    applyHandlingPreset('supercar');
    startKart(kartState.baan, 1);
  } else if (id === 'split') {
    zetLive(false);
    G.hour = 14.5;
    setWeather('helder', true);
    applyHandlingPreset('supercar');
    const q = startWeg();
    setSplitPlayers(2, { x: q.x, z: q.z, h: q.h });
    ui.toast('Speler 1 rijdt met WASD, 2 met de pijltjes, 3 met IJKL en 4 met de cijfers. Controllers werken ook', 'mode');
  } else if (id === 'sloop') {
    zetLive(false);
    G.hour = 16.5;
    setWeather('helder', true);
    applyHandlingPreset('supercar');
    resetCombat(true);
    selectWeapon(3);
    startSloopDerby();
  } else {
    const ext = vindExtraModus(id);
    if (ext) {
      G._actieveExtModus = ext;
      if (typeof ext.start === 'function') ext.start({ scene: modeScene, pl, G, STAD });
      else jsonRunner.start(ext);
    }
  }

  const sg = $('sign');
  if (sg && id !== 'ov') sg.textContent = streetAt(pl.x, pl.z);

  syncHudStatic();
  renderModeHud(); if (G.speelt?.()) help();
  return id;
}

const LAAG = (a, b = 0, c = 0) => [a, b, c], dicht = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
/** welke muziek er nu hoort, en hoe spannend: elke modus vertaalt zijn eigen stand naar drie lagen */
G.muziekStand = () => { const ster = G.wantedLevel || 0;
  if (active === 'kart') { const f = kartState.fase, k = kartState.karts.filter(q => q.mens), ik = k[0], R = k.some(q => q.ronde >= kartRonden() && !q.klaar); if (f === 'laden' || f === 'kies') return { naam: 'kart', lagen: LAAG(.75) }; if (f === 'aftellen') return { naam: 'kart', lagen: LAAG(kartState.tel > 3 ? .55 : .16) }; if (f === 'race') return { naam: 'kart', lagen: LAAG(1, 1, R ? 1 : 0), tempo: R ? 1.07 : 1, over: ik?.ster > .4 && k.length === 1 ? 'ster' : null }; return { naam: 'kart', lagen: LAAG(.8, f === 'klaar' ? .5 : .2) }; }
  if (active === 'race') { const a = activeRace(); if (a) { const laatste = a.lap + 1 >= a.r.rondes && a.cp > a.r.C.length * .55; return { naam: 'race', lagen: a.cd > 0 ? LAAG(.45) : LAAG(1, .95, ster || laatste || pl.nitroOn ? .95 : 0), tempo: laatste ? 1.03 : 1 }; } return ster ? { naam: 'jacht', lagen: LAAG(1, ster > 1 ? 1 : 0, ster > 3 ? 1 : 0) } : { naam: 'race', lagen: LAAG(.5) }; }
  if (active === 'zombie') { const z = zombieState; if (z.gameOver) return { naam: 'zombie', lagen: LAAG(1) }; const d = zombieDruk(); return { naam: 'zombie', lagen: LAAG(1, z.pauze > 0 ? .25 : .45 + .55 * d, z.pauze > 0 ? 0 : dicht(d + (z.wave - 1) * .08, .35, .75)), tempo: 1 + Math.min(.10, (z.wave - 1) * .015) }; }
  if (active === 'politie') { const d = dienstState; return { naam: 'jacht', lagen: d.phase === 'wacht' || !d.suspect ? LAAG(.6) : LAAG(1, d.dist < 140 ? 1 : .25, d.dist < 45 || d.phase === 'voet' ? .9 : 0) }; }
  if (active === 'brandweer') { const b = brandState; return { naam: 'hulp', lagen: b.waitT > 0 ? LAAG(.55) : LAAG(1, b.dist < 160 ? 1 : .35, b.spraying && b.firePct < 45 ? .9 : 0) }; }
  if (active === 'ambulance') { const a = ambuState; return { naam: 'hulp', lagen: a.phase === 'wacht' ? LAAG(.55) : LAAG(1, a.phase === 'ziekenhuis' ? 1 : .4, a.timeLeft < 25 || a.stability < 35 ? 1 : 0), tempo: a.phase !== 'wacht' && a.timeLeft < 15 ? 1.06 : 1 }; }
  if (active === 'sloop') { const s = sloopDerby; return s.active && s.timeLeft > 0 ? { naam: 'race', lagen: LAAG(1, .9, s.timeLeft < 25 || s.combo > 3 ? .95 : 0), tempo: s.timeLeft < 15 ? 1.06 : 1 } : { naam: 'race', lagen: LAAG(.5) }; }
  if (active === 'drone') return { naam: 'vlucht', lagen: LAAG(.8, droneState.sterren % 3 ? .3 : .15) };
  if (active === 'vliegen') return { naam: 'vlucht', lagen: LAAG(1, planeState.alt > 25 ? .9 : .2, pl.nitroOn || planeState.speedKmh > 330 ? .8 : 0) };
  if (active === 'split') return { naam: 'race', lagen: LAAG(.9, .7) };
  if (G._actieveExtModus) return { naam: G._actieveExtModus.type === 'verken' ? 'vlucht' : 'race', lagen: LAAG(.85, .6) };
  if (ster) return { naam: 'jacht', lagen: LAAG(1, ster > 1 ? 1 : .2, ster > 3 ? 1 : 0) };
  return null; };
export function modeActionE() {
  if (G._actieveExtModus?.actionE?.()) return true;
  if (active === 'kart') return true;
  if (active === 'ov' && ovDoorAction()) return true;
  if (active === 'politie' && tryArrestCrook()) return true;
  if (active === 'ambulance' && ambulanceActionE()) return true;
  return false;
}

G.dienstFase = () => active === 'politie' ? dienstState.phase : ''; export function modeActionF() {
  if (G._actieveExtModus?.actionF?.()) return true;
  if (pl.mode === 'drone') return maakFoto();
  if (active === 'politie' && dienstState.phase === 'voet') return fireTaser();
  if (active === 'kart') return true;
  return false;
}

export function modeMarkers() {
  if (G._actieveExtModus) return G._actieveExtModus.markers?.() || jsonRunner.markers();
  if (active === 'vrij') return vrijMarkers();
  if (active === 'kart') return kartMarkers();
  if (active === 'zombie') return zombieMarkers();
  if (active === 'vliegen') return planeMarkers();
  if (active === 'drone') return droneMarkers();
  if (active === 'politie') return politieDienstMarkers();
  if (active === 'brandweer') return brandweerMarkers();
  if (active === 'ambulance') return ambulanceMarkers();
  if (active === 'ov') return ovMarkers();
  return [];
}

function syncHudStatic() {
  const showCombat = combat.enabled;
  const ch = $('crosshair'), wh = $('weapon-hud'), hb = $('hp-bar'), tf = $('t-fire');
  if (ch) ch.hidden = !showCombat;
  if (wh) wh.hidden = !showCombat;
  if (hb) hb.hidden = !(active === 'gta' || active === 'zombie');
  if (tf) tf.hidden = !(showCombat || active === 'brandweer');
  const ta = $('t-aim'); if (ta) ta.hidden = !showCombat;

  if (wh && showCombat) {
    const nu = document.createElement('div'); nu.className = 'wh-nu'; nu.innerHTML = '<div class="wh-naam"></div><div class="wh-mun"><b></b><span></span></div><u><s></s></u>';
    const rij = document.createElement('div'); rij.className = 'wh-rij';
    rij.append(...WEAPONS.map((w, i) => { const b = document.createElement('button'); b.type = 'button'; b.title = w.naam; b.setAttribute('aria-label', w.naam); b.innerHTML = `${WAPENICOON[w.id]}<kbd>${w.key}</kbd>`; b.onclick = () => selectWeapon(i, true); return b; }));
    wh.replaceChildren(nu, rij); munStand = '';
  }
}

let munStand = '';
/** munitie, kruis en vizier: elk beeld, maar alleen schrijven wat verandert */
function wapenStand() {
  const i = combat.weaponIdx, w = WEAPONS[i], open = gewapend(), kijk = !!G.mikKijker?.(), st = `${i}|${combat.uit}|${combat.mag[i]}|${combat.extra[i]}|${WEAPONS.map((q, k) => combat.mag[k] + combat.extra[k] > 0 ? 1 : 0).join('')}`, wh = $('weapon-hud'), ch = $('crosshair');
  if (wh && st !== munStand) { munStand = st; const nu = wh.querySelector('.wh-nu'); if (nu) { nu.hidden = combat.uit; nu.querySelector('.wh-naam').textContent = w.naam; nu.querySelector('b').textContent = combat.mag[i]; nu.querySelector('span').textContent = combat.extra[i]; nu.classList.toggle('laag', combat.mag[i] <= Math.ceil(w.mag * .25) && w.mag > 1); wh.querySelectorAll('button').forEach((b, k) => { b.className = (k === i && !combat.uit ? 'on' : '') + (combat.mag[k] + combat.extra[k] > 0 ? '' : ' leeg'); }); } }
  if (wh) { const weg = pl.mode !== 'walk'; if (wh.hidden !== weg) wh.hidden = weg; /* schieten kan alleen te voet */ const s = wh.querySelector('.wh-nu s'); if (s) { s.style.transform = `scaleX(${combat.her > 0 ? combat.her.toFixed(2) : 0})`; } }
  if (ch) { ch.classList.toggle('weg', kijk || combat.uit || !open); const g = 5 + (w.spread * (combat.mik > .5 ? .38 : 1) * 260) * (1 + combat.spreid * 1.6) + (pl.v > .5 ? 5 : 0); if (Math.abs(g - (ch._g || 0)) > .4) { ch._g = g; ch.style.setProperty('--g', g.toFixed(1) + 'px'); } }
  document.body.classList.toggle('vizier', kijk);
}
let lastWIdx = -1;
export function updateModes(dt, cam, wantFire = false) {
  if (active !== 'kart') stapBranden(dt);
  if (combat.enabled) { updateCombat(dt, cam, wantFire); wapenStand(); } else if (document.body.classList.contains('vizier')) document.body.classList.remove('vizier');
  if (active === 'vrij') updateVrijStars(dt);
  else if (active === 'zombie') updateZombies(dt, cam);
  else if (active === 'politie') updatePolitieDienst(dt);
  else if (active === 'brandweer') updateBrandweer(dt, wantFire || G.wantSpray);
  else if (active === 'ambulance') updateAmbulance(dt);
  else if (active === 'sloop') updateSloopDerby(dt);
  else if (active === 'ov') updateOvSim(dt);
  else if (active === 'split') { updateSplitScreen(dt); splitHudUpdate(null); }
  else if (G._actieveExtModus) {
    if (typeof G._actieveExtModus.update === 'function') G._actieveExtModus.update(dt, cam, wantFire);
    else jsonRunner.update(dt);
  }

  if (lastWIdx < 0) { lastWIdx = 0; syncHudStatic(); }
  const hb = $('hp-bar');
  if (hb && !hb.hidden) {
    const f = hb.querySelector('s');
    if (f) f.style.transform = `scaleX(${(combat.hp / combat.maxHp).toFixed(2)})`;
    const lbl = hb.querySelector('em');
    if (lbl) lbl.textContent = `Gezondheid ${Math.round(combat.hp)}`;
  }

  lastHudT -= dt;
  if (lastHudT <= 0) {
    lastHudT = 0.16;
    renderModeHud();
  }
}

const klok = (t, d) => { const v = Math.max(0, t); return `${v / 60 | 0}:${String(Math.floor(v % 60)).padStart(2, '0')}${d ? ',' + Math.floor(v * 10 % 10) : ''}`; }, ver = d => d == null ? '' : d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`, plek = (st, d) => [st, d > 0 ? ver(d) : ''].filter(Boolean).join(', ');
/** wat er linksboven (en bij races rechtsboven) staat */
function standNu() {
  if (active === 'vrij') return { icoon: 'ster', groot: vrijState.found, eenheid: `van ${vrijState.total} sterren` };
  if (active === 'gta') return { rij: [['Schoten', combat.shots], ['Explosies', combat.explosions]] };
  if (active === 'zombie') { const z = zombieState; return { groot: z.wave, eenheid: 'e golf', t: z.gameOver ? 'Je bent gegrepen' : z.pauze > 0 ? `Volgende golf over ${Math.ceil(z.pauze)} s` : `Nog ${z.remaining} zombies`, rij: [['Verslagen', z.kills], ['Hoofdschoten', z.koppen], ['Beste golf', z.bestWave]], toets: z.gameOver ? ['R', 'Opnieuw proberen'] : null }; }
  if (active === 'vliegen') return { icoon: 'vliegen', groot: planeState.ringsHit, eenheid: `van ${planeState.ringsTotal} ringen`, rechts: { groot: klok(planeState.tijd), s: planeState.best ? `Record ${klok(planeState.best)}` : planeState.ringsHit ? '' : 'De tijd loopt vanaf de eerste ring' } };
  if (active === 'drone') return droneStand();
  if (active === 'politie') { const d = dienstState; return { soort: 'politie', t: d.caseTitle || 'Wachten op een melding', s: plek(d.streetName, d.dist), balk: d.arrestP > 0 ? { naam: 'Aanhouden', p: d.arrestP, kl: '#4d8dff' } : d.phase === 'voet' ? null : { naam: 'Auto van de verdachte', p: d.suspectHp / 100 }, rij: [['Aangehouden', d.arrests]], toets: d.phase === 'voet' ? ['F', 'Stroomstootwapen'] : d.phase === 'auto' && pl.mode === 'walk' ? ['E', 'Stap weer in je auto'] : ['X', spikeState.cd > 0 ? `Spijkermat over ${Math.ceil(spikeState.cd)} s` : 'Spijkermat', spikeState.cd <= 0] }; }
  if (active === 'brandweer') { const b = brandState; return { soort: 'brandweer', t: b.title || 'Wachten op een melding', s: plek(b.street, b.dist), balk: { naam: 'Brand', p: b.firePct / 100, kl: '#ff6a2b' }, rij: [['Geblust', b.extinguished]], toets: b.dist < 60 && b.firePct > 0 ? ['F', b.spraying ? 'Het water staat aan' : 'Ingedrukt houden om te blussen', !b.spraying] : null }; }
  if (active === 'ambulance') { const a = ambuState; return { soort: 'ambulance', groot: klok(a.timeLeft), eenheid: a.phase === 'ziekenhuis' ? 'naar het ziekenhuis' : 'naar de patiënt', t: a.title || 'Wachten op een melding', s: plek(a.street, a.dist), balk: { naam: 'Toestand van de patiënt', p: a.stability / 100, kl: a.stability < 35 ? '#ff5a3c' : '#3ddc84' }, rij: [['Gered', a.saved]] }; }
  if (active === 'sloop') { const d = sloopDerby, uit = d.timeLeft <= 0; return { groot: d.score, eenheid: 'punten', t: uit ? 'Tijd is om' : d.combo > 1 ? `${d.combo} keer zoveel` : sloopRank(d.score), toets: uit ? ['I', 'Nog een keer'] : null, rechts: { groot: klok(d.timeLeft), s: d.best ? `Record ${d.best}` : '' } }; }
  if (active === 'race') { const a = activeRace(); if (!a) return { t: 'Kies een baan', toets: ['I', 'Banen en auto’s'] }; const h = raceHud(); return { groot: h.plek, eenheid: 'e van 4', rechts: { groot: klok(a.t, true), s: a.cd > 0 ? 'Klaar voor de start' : a.r.rondes > 1 ? `Ronde ${a.lap + 1} van ${a.r.rondes}` : `Punt ${a.cp + 1} van ${a.r.C.length}` } }; }
  if (active === 'ov' && !pl.tram?.drv && !G.busDienst) return ovState.laadt ? { t: 'De dienstregeling wordt geladen' } : { t: 'Kies je lijn', toets: ['I', 'Lijnen'] };
  if (G._actieveExtModus) return G._actieveExtModus.hud?.() || jsonRunner.hud();
  return null;
}
function renderModeHud() { toonStand(standNu()); }
const politieKeus = () => ({ kop: 'Politie op straat', opties: [{ t: 'Aan', aan: !!G.politieEnabled, blijf: 1, f: () => setPolitieEnabled(true, true) }, { t: 'Uit', aan: !G.politieEnabled, blijf: 1, f: () => setPolitieEnabled(false, true) }] });
/** de keuzes bij deze modus: voor de la (toets I) en het menu */
G.keuzes = () => {
  if (active === 'vrij') return [{ kop: 'Sterren', opties: [{ t: 'Opnieuw zoeken', f: () => startVrijStars() }] }];
  if (active === 'race') return [{ kop: 'Baan', opties: streetRaces.map(r => ({ t: r.naam, aan: activeRace()?.r.id === r.id, f: () => startStreetRace(r.id) })) }, { kop: 'Auto', opties: [['mustang', 'Mustang'], ['tt', 'Audi TT'], ['merc', 'Mercedes'], ['tesla', 'Tesla'], ['mini21', 'Mini']].map(([id, t]) => ({ t, f: () => switchRaceCar(id) })) }, politieKeus()];
  if (active === 'sloop') return [{ kop: 'Ronde', opties: [{ t: 'Opnieuw beginnen', f: () => applyMode('sloop') }] }, { kop: 'Wagen', opties: [['mustang', 'Mustang'], ['hgv', 'Vrachtwagen'], ['brand', 'Brandweerwagen']].map(([id, t]) => ({ t, f: () => switchSloopVehicle(id) })) }, politieKeus()];
  if (active === 'split') return [{ kop: 'Spelers', opties: [2, 3, 4].map(n => ({ t: String(n), aan: splitState.count === n, f: () => setSplitPlayers(n, { x: pl.x, z: pl.z, h: pl.h }) })) }, { kop: 'Samen karten', opties: [{ t: 'Naar de kartbaan', f: () => { const n = splitState.count; active = 'kart'; G.gameMode = 'kart'; document.body.dataset.mode = 'kart'; setPolitieEnabled(false, false); startKart(kartState.baan, n); renderModeHud(); } }] }];
  if (active === 'politie') return [{ kop: 'Wagen', opties: [['gran', 'BMW'], ['sprinter', 'Bus']].map(([id, t]) => ({ t, f: () => switchPoliceVehicle(id) })) }];
  if (active === 'vliegen') return [{ kop: 'Vliegtuig', opties: Object.values(PLANE_TYPES).map(p => ({ t: p.naam, aan: planeState.type === p.id, f: () => setPlaneType(p.id) })) }, { kop: 'Rook', opties: [{ t: 'Aan', aan: !!planeState.smoke, blijf: 1, f: () => { if (!planeState.smoke) togglePlaneSmoke(); } }, { t: 'Uit', aan: !planeState.smoke, blijf: 1, f: () => { if (planeState.smoke) togglePlaneSmoke(); } }] }];
  if (active === 'drone') return [{ kop: 'Foto’s', opties: [{ t: 'Fotoalbum', f: () => toonAlbum() }, { t: 'Opnieuw beginnen', f: () => { wisFotos(); applyMode('drone'); } }] }, { kop: 'Licht', opties: [['Ochtend', 7.4], ['Middag', 13], ['Avondzon', 18.4], ['Nacht', 22.5]].map(([t, h]) => ({ t, blijf: 1, aan: Math.abs(G.hour - h) < .6, f: () => { G.hour = h; } })) }];
  if (active === 'zombie') return [{ kop: 'Hulp', opties: [zombieState.gameOver ? { t: 'Opnieuw proberen', f: () => applyMode('zombie') } : { t: 'Pantserwagen laten komen', f: () => spawnZombieCar() }] }];
  if (active === 'gta') return [{ kop: 'Snel regelen', opties: [{ t: 'Sportauto', f: () => { const c = makeCar({ type: 'mustang', col: [.78, .03, .03], x: pl.x + 2, z: pl.z + 2, y: ground(pl.x, pl.z, 2.5).h, h: pl.h, state: 'park', gestolen: true }); cars.add(c); enterCar(c); pl.fp = false; } }, { t: 'Genezen', f: () => { combat.hp = combat.maxHp; } }] }, politieKeus()];
  if (active === 'ov') { const bus = ovState.shift.kind === 'bus', rijdt = !!G.busDienst && bus && !ovState.klaar, lijn = k => ({ kop: k === 'tram' ? 'Tramlijn' : 'Buslijn', opties: OV_SHIFTS.filter(q => q.kind === k).map(q => ({ t: q.lijn, aan: q.id === ovState.shift.id, f: () => { ovState.terug = false; startOvSim(q.id); } })) }); return [lijn('tram'), lijn('bus'), { kop: 'Deze rit', opties: [{ t: 'Andere richting', f: () => { ovState.terug = !ovState.terug; startOvSim(); } }, { t: 'Ander standpunt', blijf: 1, f: () => G.toetsVoor('KeyV') }, ...(rijdt ? [{ t: 'Halte overslaan', f: () => skipOvStop() }, { t: 'Dienst afronden', f: () => stopDienst() }] : [])] }]; }
  if (G._actieveExtModus) return [{ kop: G._actieveExtModus.naam, opties: [{ t: 'Opnieuw beginnen', f: () => applyMode(active) }] }];
  return [];
};
/** toets X: bij de politie een spijkermat, anders niets */
export function modeToetsX() { if (active !== 'politie' || dienstState.phase === 'voet' || pl.mode !== 'car') return false; dropSpikeStrip(); return true; }

export { combat, zombieState, planeState, ovState, dienstState, sloopDerby, brandState, ambuState, vrijState, kartState, splitState, setSplitPlayers, startKart, kartUseItem, grantKartItem };

// De verdeler. Elk spel staat in een eigen map met een spel.js (zie docs/SPELLEN.md); dit bestand kent ze allemaal, start en stopt ze,
// en geeft toetsen, kaartpunten, de stand linksboven en de muziek door aan het spel dat loopt. Ook losse spelpakketten (JSON of JS) lopen hierlangs.
import * as T from 'three';
import { dienstKleding } from './game.js'; import { STAD, sleutel, leesOud } from '../engine/kern/stad.js'; import { G, ground } from '../engine/kern/core.js';
import { zetRegels } from '../engine/kern/spelregels.js'; import { alleExtraModi, vindExtraModus, laadGeinstalleerdeModi, zetModiVervers } from '../engine/kern/modi.js';
import { addMoney } from '../engine/kern/voortgang.js';
import { START, pl, applyHandlingPreset, enterCar, leave } from '../engine/speler/player.js'; import { cars, makeCar } from '../engine/leven/actors.js'; import { setWeather, setSeason, season, W } from '../engine/beeld/sky.js'; import { zetLive, live } from '../engine/kern/live.js';
import { nearest, CARS, streetAt, startWeg } from '../engine/wereld/net.js';
import { resetPolitie, setPolitieEnabled } from './actie/politie.js';
import { poortOpen, vraagPoort } from '../engine/scherm/poort.js';
import { WAPENICOON } from './actie/wapens.js';
import { buildCombat, resetCombat, combat, WEAPONS, selectWeapon, updateCombat, stapBranden, gewapend } from './actie/combat.js';
import { sfx } from '../engine/geluid/audio.js';
import { ui } from '../engine/kern/melding.js'; import { help } from './ui.js'; import { toonStand, zetStijl, keuzes } from '../engine/scherm/hud.js'; import { spelTegel, toonSpel, bedienKeuze } from '../engine/scherm/start.js';
import { toonStart, sluitStart } from './start/start.js';
import { view } from '../engine/beeld/view.js'; import { maakFoto } from './drone/drone.js'; import { klok, LAAG } from './deel.js';
import vrij from './vrij/spel.js'; import race from './race/spel.js'; import kart from './kart/spel.js'; import split from './split/spel.js'; import ov from './ov/spel.js'; import politie from './politie/spel.js'; import brandweer from './brandweer/spel.js';
import buiten from './buiten/spel.js'; import ambulance from './ambulance/spel.js'; import vliegen from './vliegen/spel.js'; import drone from './drone/spel.js'; import sloop from './sloop/spel.js'; import zombie from './zombie/spel.js'; import gta from './gta/spel.js'; import vleugelpak from './vleugelpak/spel.js'; import rijles from './rijles/spel.js';

/** alle spellen, in de volgorde van het menu. Een nieuw spel: een map met spel.js erbij en hier één regel */
const SPELLEN = [vrij, buiten, race, kart, split, ov, rijles, politie, brandweer, ambulance, vliegen, drone, vleugelpak, sloop, zombie, gta], SPEL = Object.fromEntries(SPELLEN.map(s => [s.id, s]));
/** heeft: zonder dit lijstje in stad.json kan een stad het spel niet aan en blijft het uit het menu; geheim: staat niet in het menu */
const ALLE = SPELLEN.filter(s => !s.geheim);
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
let chosen = 'vrij', active = 'vrij', lastHudT = 0; /** tijd, weer en seizoen van het rondlopen: een spel met eigen nacht of mist laat dat niet achter voor het volgende */ let thuis = null;
// staat bewust niet in GAME_MODES: gaat alleen open met de code, en na opnieuw laden weer dicht
const GEHEIM = SPELLEN.find(s => s.geheim), HASH = 2900048465;
let open = false;
const bestaat = id => GAME_MODES.some(m => m.id === id) || (open && id === GEHEIM.id);
const VOLWASSEN = 'zombie', onthoud = id => { if (id === GEHEIM.id || id === VOLWASSEN) return; try { localStorage.setItem(sleutel('mode'), id); } catch {} };
/** controleert een ingetikte code; geeft true als de geheime modus daarmee opent */
export function geheimeCode(t) { let h = 2166136261; for (const c of String(t).toLowerCase().replace(/[^a-z]/g, '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; if (h !== HASH) return false; open = true; if (!G.speelt?.()) selectMode(GEHEIM.id); /* via het invulveld eerst het startscherm; wie de code uit een script aanroept start meteen */ else if (globalThis.event?.type === 'submit') kiesSpel(GEHEIM.id); else applyMode(GEHEIM.id); return true; }

try {
  const pm = new URLSearchParams(location.search).get('mode');
  const sv = leesOud('mode', 'nieuwegein-mode');
  const pick = pm || sv;
  if (pick && pick !== VOLWASSEN && bestaat(pick)) chosen = pick;
} catch {}

/** het zombiespel zit achter de leeftijdspoort, de geheime modus achter zijn code: elke weg naar die twee loopt hierlangs */
const mag = id => id === VOLWASSEN ? poortOpen() : id !== GEHEIM.id || open;
for (const s of [SPEL[VOLWASSEN], GEHEIM]) { const f = s.start; s.start = function (...a) { if (mag(s.id)) return f.apply(this, a); }; } /* ook wie het spel zelf in handen heeft, zoals NG.modes */

/** wat op het startscherm in het lijnbord gekozen is, tot de vlucht naar de stad klaar is */ let wacht = null, door = false;
/** een spel kiezen zoals een speler dat doet: eerst het startscherm. applyMode start zonder scherm */
export function kiesSpel(id = chosen, annuleer) {
  if (!bestaat(id)) return; if (id === VOLWASSEN && !mag(id)) return void vraagPoort(() => kiesSpel(id));
  const s = SPEL[id], speelt = !!G.speelt?.();
  if (s?.kanNiet?.()) return void ui.toast(s.kanNiet(), 'mode'); // niet op dit toestel
  if (!s || s.eigenScherm) { if (speelt) return void applyMode(id); selectMode(id); door = true; return void $('play').click(); } // voor een spel dat zelf zijn keuzescherm tekent
  toonStart(s, { annuleer, spelen: w => { if (speelt) return void applyMode(id, w); wacht = { id, w }; door = true; $('play').click(); } });
}
export const selectedModeId = () => chosen;
export const activeModeId = () => active;

export function selectMode(id) {
  if (!bestaat(id)) return chosen;
  if (id === VOLWASSEN && !mag(id)) { vraagPoort(() => selectMode(id)); return chosen; }
  chosen = id;
  onthoud(id);
  const wrap = $('modes');
  if (wrap) for (const b of wrap.children) b.setAttribute('aria-checked', b.dataset.id === id ? 'true' : 'false');
  toonSpel(GAME_MODES.find(q => q.id === id) || GEHEIM);
  return chosen;
}

/** het spel dat nu loopt (niets bij een los spelpakket) */ const nu = () => SPEL[active];

export function buildModes(scene) {
  buildCombat(scene);
  { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./meldingen.css', import.meta.url).href; document.head.append(l); }
  for (const s of SPELLEN) { s.bouw?.(scene); if (s.css) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${s.id}/spel.css`, import.meta.url).href; document.head.append(l); } }

  G.onPlayerDown = reden => nu()?.neer?.(reden);
  G.geheimeCode = geheimeCode;
  G.ovPrompt = () => { for (const s of SPELLEN) { const t = s.prompt?.(); if (t) return t; } return null; };
  G.modeMarkers = modeMarkers;
  G.switchMode = id => applyMode(id);
  G.spelHulp = m => nu()?.hulp?.(m) || null; /** het spel mag de claxontoets zelf afhandelen (sirene van de brandweer) */ G.spelToetsH = () => !!nu()?.toetsH?.(); /** heeft de wagen waar de speler in zit een sirene van het spel zelf? */ G.spelSirene = () => !!nu()?.sirene?.();
  G.dienstFase = () => nu()?.fase?.() || '';
  /** van het ene spel door naar het andere zonder de wereld opnieuw klaar te zetten (samen rijden wordt samen karten) */
  G.naarSpel = (id, opt) => { const s = SPEL[id]; if (!s) return; if (!mag(id)) return void (id === VOLWASSEN && vraagPoort(() => G.naarSpel(id, opt))); if (active !== id && active !== 'split') SPEL[active]?.stop?.(); /* samen op één scherm loopt door in kart en race; elk ander spel ruimt eerst op */ active = id; G.gameMode = id; zetRegels(s.regels); document.body.dataset.mode = id; setPolitieEnabled(false, false); s.start(opt); renderModeHud(); };
  G.verversModi = verversModi;
  zetModiVervers(verversModi);
  modeScene = scene;
  G.kiesSpel = kiesSpel; /** hoe de knop voor de hoofdactie op dit moment heet */ G.spelKnop = () => nu()?.knop?.();
  // "Spelen" in het lijnbord opent eerst het startscherm (ook met Enter, een tik op de gekozen tegel en de controller: die klikken allemaal op die knop)
  document.addEventListener('click', e => { if (door || !document.body.classList.contains('start') || !e.target.closest?.('#play') || !SPEL[chosen] || SPEL[chosen].eigenScherm) return; e.stopImmediatePropagation(); kiesSpel(chosen); }, true);

  tekenModiKnoppen();
  laadGeinstalleerdeModi().then(() => verversModi()).catch(() => {});
}

/** opruimen gaat in een vaste volgorde: eerst wat de speler zelf uit zijn toestel haalt, dan uitstappen, dan de rest. Elk spel ruimt zijn eigen spullen op, ook als het niet liep */
const EERST = ['zombie', 'vliegen', 'drone', 'vleugelpak'], DAN = ['buiten', 'politie', 'sloop', 'ov', 'race', 'brandweer', 'ambulance', 'vrij', 'kart', 'split', 'rijles'];
function stopAlles() { for (const k of EERST) SPEL[k]?.stop?.(); if (pl.mode !== 'walk') leave(true); for (const k of DAN) SPEL[k]?.stop?.(); for (const s of SPELLEN) if (!EERST.includes(s.id) && !DAN.includes(s.id)) s.stop?.(); }

/** tijd, weer en figuur van het startscherm: gelden ook als je datzelfde spel opnieuw begint */ let sfeer = null;
export function applyMode(id = chosen, w) {
  if (!bestaat(id)) id = 'vrij';
  if (SPEL[id]?.kanNiet?.()) { ui.toast(SPEL[id].kanNiet(), 'mode'); id = 'vrij'; w = undefined; }
  if (id === VOLWASSEN && !mag(id)) return void vraagPoort(() => applyMode(id, w));
  sluitStart(); if (!w && wacht?.id === id) w = wacht.w; wacht = null;
  const was = active; chosen = active = id;
  onthoud(id);
  G.gameMode = id; zetRegels(SPEL[id]?.regels); if (id !== 'vrij') { const c = $('card'); if (c) c.hidden = true; }
  document.body.dataset.mode = id; zetStijl(id); keuzes(false); G.kijkBij?.(id);
  if (id !== 'vrij') view.intro = 0;

  stopAlles(); G.busUit?.(); // de cabine en de snelheidsmeter van de bus horen niet mee te gaan naar het volgende spel
  if (was === 'vrij') { if (id !== 'vrij') thuis = { uur: G.hour, weer: W.name, sz: season.name, live: live.aan }; }
  else if (thuis) { if (id === 'vrij' && thuis.live) zetLive(true); else { zetLive(false); G.hour = thuis.uur; setWeather(thuis.weer, true); setSeason(thuis.sz, true); } if (id === 'vrij') thuis = null; }
  jsonRunner.stop();
  const prevExt = G._actieveExtModus;
  if (prevExt?.stop) { try { prevExt.stop(); } catch {} }
  G._actieveExtModus = null;
  resetCombat(false);
  resetPolitie();
  const s = SPEL[id];
  setPolitieEnabled(!!s?.politie && G.set?.politie !== false, false);
  G.crowd = G.set.crowd ?? 1; G.geenBurgers = false;
  G.ovDoorsLocked = false;
  pl.fp = false;
  pl.pose = 0; pl.vis = 0; pl.lean = 0; pl.show = true; dienstKleding(id);

  if (s) s.start(w);
  else {
    const ext = vindExtraModus(id);
    if (ext) {
      G._actieveExtModus = ext;
      if (typeof ext.start === 'function') ext.start({ scene: modeScene, pl, G, STAD });
      else jsonRunner.start(ext);
    }
  }

  if (w) sfeer = { id, uur: w.uur, weer: w.weer, wie: w.wie }; else if (sfeer && (sfeer.id !== id || was !== id)) sfeer = null;
  if (sfeer) { if (sfeer.uur != null) { zetLive(false); G.hour = sfeer.uur; } if (sfeer.weer) setWeather(sfeer.weer, true); if (sfeer.wie) G.speelAls?.(sfeer.wie); }
  if (w?.beeld) { G.set.view = w.beeld; G.kijkBij?.(id); }

  const sg = $('sign');
  if (sg && !s?.eigenBord) sg.textContent = streetAt(pl.x, pl.z);

  syncHudStatic();
  renderModeHud(); if (G.speelt?.()) help();
  return id;
}

/** welke muziek er nu hoort, en hoe spannend: elk spel vertaalt zijn eigen stand naar drie lagen */
G.muziekStand = () => { const ster = G.wantedLevel || 0, m = nu()?.muziek?.(ster); if (m) return m;
  if (G._actieveExtModus) return { naam: G._actieveExtModus.type === 'verken' ? 'vlucht' : 'race', lagen: LAAG(.85, .6) };
  if (ster) return { naam: 'jacht', lagen: LAAG(1, ster > 1 ? 1 : .2, ster > 3 ? 1 : 0) };
  return null; };
export function modeActionE() { if (G._actieveExtModus?.actionE?.()) return true; return !!nu()?.actieE?.(); }
/** de drone kan in elk spel opstijgen, dus de fotoknop werkt overal */
export function modeActionF() { if (G._actieveExtModus?.actionF?.()) return true; if (pl.mode === 'drone') return maakFoto(); return !!nu()?.actieF?.(); }
export function modeMarkers() { if (G._actieveExtModus) return G._actieveExtModus.markers?.() || jsonRunner.markers(); return nu()?.markers?.() || []; }

function syncHudStatic() {
  const showCombat = combat.enabled;
  const ch = $('crosshair'), wh = $('weapon-hud'), hb = $('hp-bar'), tf = $('t-fire');
  if (ch) ch.hidden = !showCombat;
  if (wh) wh.hidden = !showCombat;
  if (hb) hb.hidden = !nu()?.hp;
  if (tf) tf.hidden = !(showCombat || nu()?.vuurknop);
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
  const s = nu();
  if (!s?.geenBranden) stapBranden(dt);
  if (combat.enabled) { updateCombat(dt, cam, wantFire); wapenStand(); } else if (document.body.classList.contains('vizier')) document.body.classList.remove('vizier');
  if (s) s.stap?.(dt, cam, wantFire);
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

/** wat er linksboven (en bij races rechtsboven) staat */
function standNu() { const s = nu(); if (s) return s.stand?.() ?? null; if (G._actieveExtModus) return G._actieveExtModus.hud?.() || jsonRunner.hud(); return null; }
function renderModeHud() { toonStand(standNu()); }
/** de keuzes bij dit spel: voor de la (toets I) en het menu */
/** in elke auto kun je jezelf terug op de weg zetten, ook zonder toetsenbord */ const metAuto = L => G.pl?.mode === 'car' && G.rechtzetten && !L.some(g => g.opties?.some(o => o.t === 'Auto rechtzetten')) ? [...L, { kop: 'Auto', opties: [{ t: 'Auto rechtzetten', f: () => G.rechtzetten() }] }] : L;
G.keuzes = () => { const s = nu(); if (s) return [...metAuto(s.keuzes?.() || []), ...(s.eigenScherm ? [] : [{ kop: 'Startscherm', opties: [{ t: 'Opnieuw instellen', f: () => kiesSpel(active) }] }])]; if (G._actieveExtModus) return [{ kop: G._actieveExtModus.naam, opties: [{ t: 'Opnieuw beginnen', f: () => applyMode(active) }] }]; return []; };
/** toets X: alleen als het spel er iets mee doet (bij de politie een spijkermat) */
export function modeToetsX() { return !!nu()?.toetsX?.(); }

export { combat };
export { zombieState } from './zombie/zombies.js'; export { planeState } from './vliegen/vliegtuig.js'; export { ovState } from './ov/ovsim.js'; export { dienstState } from './politie/politiedienst.js'; export { sloopDerby } from './sloop/derby.js';
export { brandState } from './brandweer/brandweer.js'; export { ambuState } from './ambulance/ambulance.js'; export { vrijState } from './vrij/sterren.js'; export { kartState, startKart, kartUseItem, grantKartItem } from './kart/kart.js'; export { splitState, setSplitPlayers } from './split/splitscreen.js';

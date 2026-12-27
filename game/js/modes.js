// Centrale spelmodus-registry & lifecycle-manager voor alle 10 modi in Nieuwegein.
import { G, ground } from './core.js';
import { pl, applyHandlingPreset, enterCar, leave } from './player.js';
import { cars, makeCar, ruimVerkeer } from './actors.js';
import { nearest, CARS, streetAt } from './net.js';
import { resetPolitie, setPolitieEnabled } from './politie.js';
import { startStreetRace, stopStreetRace, streetRaces, switchRaceCar, activeRace } from './race.js';
import { setWeather, setSeason } from './sky.js';
import { zetLive } from './live.js';
import { poortOpen, vraagPoort } from './poort.js';
import { WAPENICOON } from './wapens.js';
import { buildCombat, resetCombat, combat, WEAPONS, selectWeapon, updateCombat, stapBranden, gewapend } from './combat.js';
import { sfx } from './audio.js'; import { buildZombies, startZombies, stopZombies, updateZombies, zombieState, zombieMarkers, spawnZombieCar, zombieDruk } from './zombies.js';
import { buildPlane, startPlane, stopPlane, planeState, planeMarkers, togglePlaneSmoke, setPlaneType, PLANE_TYPES } from './vliegtuig.js';
import { buildPolitieDienst, startPolitieDienst, stopPolitieDienst, updatePolitieDienst, dienstState, politieDienstMarkers, tryArrestCrook, politiePrompt, dropSpikeStrip, spikeState, switchPoliceVehicle, fireTaser, startSloopDerby, stopSloopDerby, updateSloopDerby, sloopDerby, switchSloopVehicle, sloopRank } from './politiedienst.js';
import { buildOvSim, startOvSim, stopOvSim, updateOvSim, ovDoorAction, ovNearPrompt, ovMarkers, OV_SHIFTS, ovState, skipOvStop, stopDienst } from './ovsim.js';
import { buildHulpdiensten, startBrandweer, stopBrandweer, updateBrandweer, brandweerMarkers, brandState, startAmbulance, stopAmbulance, updateAmbulance, ambulanceActionE, ambulancePrompt, ambulanceMarkers, ambuState, startVrijStars, stopVrijStars, updateVrijStars, vrijMarkers, vrijState } from './hulpdiensten.js';
import { buildSplitScreen, setSplitPlayers, stopSplitScreen, updateSplitScreen, splitHudUpdate, splitState } from './splitscreen.js';
import { buildKart, startKart, stopKart, kartUseItem, grantKartItem, kartMarkers, kartState, kartRonden } from './kart.js';
import { ui } from './ui.js';
import { view } from './view.js';

export const GAME_MODES = [
  { id: 'vrij', icon: '🌿', naam: 'Gewoon Rondlopen', tag: 'Kindvriendelijk', accent: '#22c55e', desc: 'Veilig verkennen, 10 Gouden Sterren, fietsen & Cityplaza.' },
  { id: 'race', icon: '🏎️', naam: 'Straatraces', tag: 'Need for Speed', accent: '#f97316', desc: 'Avondzon, 5 sportauto’s, nitro & 4 circuits met ghost.' },
  { id: 'kart', icon: '🏁', naam: 'Nieuwegein Kart', tag: 'Karten · 6 banen', accent: '#f59e0b', desc: 'Driften, voorwerpen en een beker over 6 banen, met 1 tot 4 spelers.' },
  { id: 'split', icon: '🎮', naam: 'Splitscreen 4P', tag: 'Lokaal · 2–4P', accent: '#0ea5e9', desc: 'Rijd samen op 1 scherm met toetsenbord of 4 controllers.' },
  { id: 'ov', icon: '🚌', naam: 'Bus & Tram Sim', tag: 'U-OV Realistisch', accent: '#eab308', desc: 'CAF Urbos 100, VDL Citea, Ebusco, Qbuzz & abri-haltes.' },
  { id: 'politie', icon: '🚔', naam: 'Politie Dienst', tag: 'Boevenjacht', accent: '#3b82f6', desc: 'BMW/ME-bus, spijkermat, taser & 5 112-boevenzaken.' },
  { id: 'brandweer', icon: '🚒', naam: 'Brandweer 112', tag: 'Brand Blussen', accent: '#f43f5e', desc: 'Rode brandweerwagen, waterkanon & 5 brandmeldingen.' },
  { id: 'ambulance', icon: '🚑', naam: 'Ambulance 112', tag: 'Spoedrit · SEH', accent: '#10b981', desc: 'Patiënten ophalen & met spoed naar St. Antonius.' },
  { id: 'zombie', icon: '🧟', naam: 'Zombie-overleven', tag: 'Nacht · 18+', accent: '#a855f7', desc: 'Golven ondoden in een lege stad. Alleen voor volwassenen.' },
  { id: 'vliegen', icon: '✈️', naam: 'Vliegen', tag: 'Jet · Sport', accent: '#06b6d4', desc: 'F-35 Jet, Sport & Dubbeldekker · 12 gouden Sky Rings.' },
  { id: 'sloop', icon: '💥', naam: 'Sloop-Derby', tag: 'Chaos · 2 min', accent: '#ec4899', desc: 'Vrachtwagen/Mustang, onbeperkte nitro, RPG & granaat.' },
];

const $ = id => document.getElementById(id);
let chosen = 'vrij', active = 'vrij', lastHudT = 0;
// staat bewust niet in GAME_MODES: gaat alleen open met de code, en na opnieuw laden weer dicht
const GEHEIM = { id: 'gta', naam: 'GTA Nieuwegein' }, HASH = 2900048465;
let open = false;
const bestaat = id => GAME_MODES.some(m => m.id === id) || (open && id === GEHEIM.id);
const VOLWASSEN = 'zombie', onthoud = id => { if (id === GEHEIM.id || id === VOLWASSEN) return; try { localStorage.setItem('nieuwegein-mode', id); } catch {} };
/** controleert een ingetikte code; geeft true als de geheime modus daarmee opent */
export function geheimeCode(t) { let h = 2166136261; for (const c of String(t).toLowerCase().replace(/[^a-z]/g, '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; if (h !== HASH) return false; open = true; if (G.speelt?.()) applyMode(GEHEIM.id); else selectMode(GEHEIM.id); return true; }

try {
  const pm = new URLSearchParams(location.search).get('mode');
  const sv = localStorage.getItem('nieuwegein-mode');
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
  const btn = $('play');
  if (btn && !btn.disabled) {
    const m = GAME_MODES.find(q => q.id === id) || GEHEIM;
    btn.firstElementChild.textContent = `Spelen · ${m.naam}`;
  }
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
      G.big?.('GEGREPEN', `Golf ${zombieState.wave}, ${zombieState.kills} ondoden verslagen. Druk op R voor een nieuwe poging`, 'zombie');
    } else if (active === 'gta') {
      ui.toast(`GEWOND! ${reason || ''} — herstart bij het Stadshuis`, 'gtadown');
      setTimeout(() => {
        if (active === 'gta') {
          resetCombat(true);
          if (pl.mode !== 'walk') leave(true);
          Object.assign(pl, { x: 67.5, z: 35.3, y: ground(67.5, 35.3).h, vx: 0, vz: 0, vy: 0 });
        }
      }, 2200);
    }
  };

  G.geheimeCode = geheimeCode;
  G.ovPrompt = () => ovNearPrompt() || politiePrompt() || ambulancePrompt();
  G.modeMarkers = modeMarkers;
  G.switchMode = id => applyMode(id);
  G.togglePlaneSmoke = togglePlaneSmoke;

  const wrap = $('modes');
  if (wrap) {
    wrap.replaceChildren(...GAME_MODES.map(m => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mode-card';
      b.dataset.id = m.id;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', m.id === chosen ? 'true' : 'false');
      b.style.setProperty('--acc', m.accent);
      b.innerHTML = `<span class="mc-top"><em>${m.icon}</em><small>${m.tag}</small></span><b>${m.naam}</b><span>${m.desc}</span>`;
      b.onclick = () => selectMode(m.id);
      return b;
    }));
  }
}

export function applyMode(id = chosen) {
  if (!bestaat(id)) id = 'vrij';
  if (id === VOLWASSEN && !poortOpen()) return void vraagPoort(() => applyMode(id));
  chosen = active = id;
  onthoud(id);
  G.gameMode = id; if (id !== 'vrij') { const c = $('card'); if (c) c.hidden = true; }
  document.body.dataset.mode = id;
  if (id !== 'vrij') view.intro = 0;

  stopZombies();
  stopPlane();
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
  resetCombat(false);
  resetPolitie();
  const modeWantsPol = (id === 'gta' || id === 'race');
  setPolitieEnabled(modeWantsPol && G.set?.politie !== false, false);
  G.crowd = G.set.crowd ?? 1; G.geenBurgers = false;
  G.ovDoorsLocked = false;
  pl.fp = false;
  pl.pose = 0; pl.vis = 0; pl.lean = 0; pl.show = true;

  if (id === 'vrij') {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    applyHandlingPreset('standaard');
    startVrijStars();
    ui.toast('Kindvriendelijk rondlopen — verzamel alle 10 Gouden Sterren!', 'mode');
  } else if (id === 'gta') {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    resetCombat(true);
    selectWeapon(0);
    ui.toast('Rechts klikken richt, links schiet · R herlaadt · 4 t/m 0 of scrollen kiest een wapen', 'mode');
  } else if (id === 'race') {
    zetLive(false);
    G.hour = 19.6;
    setWeather('helder', true);
    setSeason('zomer', true);
    applyHandlingPreset('supercar');
    const q = nearest(-38, -174, CARS, 120) || { x: -38, z: -174, h: 0 };
    const c = makeCar({ type: 'mustang', col: [.78, .03, .03], x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true });
    cars.add(c);
    enterCar(c);
    pl.nitro = 1;
    startStreetRace('stad');
    ui.toast('Need for Speed! Shift voor Nitro · Spatie drift · wissel auto linksboven', 'mode');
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
  } else if (id === 'kart') {
    applyHandlingPreset('supercar');
    startKart(kartState.baan, 1);
  } else if (id === 'split') {
    zetLive(false);
    G.hour = 14.5;
    setWeather('helder', true);
    applyHandlingPreset('supercar');
    const q = nearest(-38, -174, CARS, 120) || { x: -38, z: -174, h: 0 };
    setSplitPlayers(2, { x: q.x, z: q.z, h: q.h });
    ui.toast('🎮 Splitscreen! P1: WASD · P2: Pijlen · P3: IJKL · P4: Numpad (of 4 controllers)', 'mode');
  } else if (id === 'sloop') {
    zetLive(false);
    G.hour = 16.5;
    setWeather('helder', true);
    applyHandlingPreset('supercar');
    resetCombat(true);
    selectWeapon(3);
    startSloopDerby();
  }

  const sg = $('sign');
  if (sg && id !== 'ov') sg.textContent = streetAt(pl.x, pl.z);

  syncHudStatic();
  renderModeHud();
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
  if (active === 'vliegen') return { naam: 'vlucht', lagen: LAAG(1, planeState.alt > 25 ? .9 : .2, pl.nitroOn || planeState.speedKmh > 330 ? .8 : 0) };
  if (active === 'split') return { naam: 'race', lagen: LAAG(.9, .7) };
  if (ster) return { naam: 'jacht', lagen: LAAG(1, ster > 1 ? 1 : .2, ster > 3 ? 1 : 0) };
  return null; };
export function modeActionE() {
  if (active === 'kart') return true;
  if (active === 'ov' && ovDoorAction()) return true;
  if (active === 'politie' && tryArrestCrook()) return true;
  if (active === 'ambulance' && ambulanceActionE()) return true;
  return false;
}

export function modeActionF() {
  if (active === 'politie' && dienstState.phase === 'voet') return fireTaser();
  if (active === 'kart') return true;
  return false;
}

export function modeMarkers() {
  if (active === 'vrij') return vrijMarkers();
  if (active === 'kart') return kartMarkers();
  if (active === 'zombie') return zombieMarkers();
  if (active === 'vliegen') return planeMarkers();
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
  if (wh) { const s = wh.querySelector('.wh-nu s'); if (s) { s.style.transform = `scaleX(${combat.her > 0 ? combat.her.toFixed(2) : 0})`; } }
  if (ch) { ch.classList.toggle('weg', kijk || combat.uit || (pl.mode === 'walk' && !open)); const g = 5 + (w.spread * (combat.mik > .5 ? .38 : 1) * 260) * (1 + combat.spreid * 1.6) + (pl.v > .5 ? 5 : 0); if (Math.abs(g - (ch._g || 0)) > .4) { ch._g = g; ch.style.setProperty('--g', g.toFixed(1) + 'px'); } }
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

  if (lastWIdx < 0) { lastWIdx = 0; syncHudStatic(); }
  const hb = $('hp-bar');
  if (hb && !hb.hidden) {
    const f = hb.querySelector('s');
    if (f) f.style.transform = `scaleX(${(combat.hp / combat.maxHp).toFixed(2)})`;
    const lbl = hb.querySelector('em');
    if (lbl) lbl.textContent = `${Math.round(combat.hp)} HP`;
  }

  lastHudT -= dt;
  if (lastHudT <= 0) {
    lastHudT = 0.16;
    renderModeHud();
  }
}

function renderModeHud() {
  const el = $('mode-hud');
  if (!el) return;
  el.hidden = false;

  const polChip = () => `<button type="button" class="mh-chip${G.politieEnabled ? ' on' : ''}" id="mh-pol-tog">🚔 Politie: ${G.politieEnabled ? 'AAN' : 'UIT'}</button>`;
  const wirePolChip = () => { const pb = $('mh-pol-tog'); if (pb) pb.onclick = () => { setPolitieEnabled(!G.politieEnabled, true); renderModeHud(); }; };

  if (active === 'vrij') {
    el.innerHTML = `<div class="mh-t">🌿 Speurtocht Nieuwegein</div><div class="mh-r"><span>Gouden Sterren: <b>${vrijState.found}/${vrijState.total}</b></span></div><div class="mh-btns"><button type="button" class="mh-chip" id="mh-reset-star">Herstart</button></div>`;
    const rb = $('mh-reset-star'); if (rb) rb.onclick = () => startVrijStars();
  } else if (active === 'gta') {
    el.innerHTML = `<div class="mh-t">GTA Nieuwegein</div><div class="mh-r"><span>Schoten: <b>${combat.shots}</b></span><span>Explosies: <b>${combat.explosions}</b></span></div><div class="mh-btns"><button type="button" class="mh-chip" id="mh-car-gta">Sportauto</button><button type="button" class="mh-chip" id="mh-heal-gta">+HP</button>${polChip()}</div>`;
    const cb = $('mh-car-gta'); if (cb) cb.onclick = () => { const c = makeCar({ type: 'mustang', col: [.78, .03, .03], x: pl.x + 2, z: pl.z + 2, y: ground(pl.x, pl.z, 2.5).h, h: pl.h, state: 'park', gestolen: true }); cars.add(c); enterCar(c); pl.fp = false; };
    const hb = $('mh-heal-gta'); if (hb) hb.onclick = () => { combat.hp = combat.maxHp; };
    wirePolChip();
  } else if (active === 'zombie') {
el.innerHTML = `<div class="mh-t">Golf ${zombieState.wave}</div><div class="mh-r"><span>${zombieState.pauze > 0 ? `Volgende golf over <b>${Math.ceil(zombieState.pauze)}</b> s` : `Nog <b>${zombieState.remaining}</b>`}</span><span>Verslagen <b>${zombieState.kills}</b></span><span>Hoofdschoten <b>${zombieState.koppen}</b></span></div><div class="mh-r"><span>Record golf <b>${zombieState.bestWave}</b></span>${zombieState.reeks > 2 ? `<span>Reeks <b>${zombieState.reeks}</b></span>` : ''}</div><div class="mh-btns"><button type="button" class="mh-chip" id="mh-zsuv">Pantserwagen</button>${zombieState.gameOver ? `<button type="button" class="mh-chip on" id="mh-retry">Opnieuw</button>` : ''}</div>`;
    const zb = $('mh-zsuv'); if (zb) zb.onclick = () => spawnZombieCar();
    const rb = $('mh-retry'); if (rb) rb.onclick = () => applyMode('zombie');
  } else if (active === 'vliegen') {
    const tBtns = Object.values(PLANE_TYPES).map(p => `<button type="button" class="mh-chip${planeState.type === p.id ? ' on' : ''}" data-pt="${p.id}">${p.naam}</button>`).join('');
    el.innerHTML = `<div class="mh-t">✈️ ${PLANE_TYPES[planeState.type]?.naam || 'Vliegen'}</div><div class="mh-r"><span>Hoogte: <b>${planeState.alt} m</b></span><span><b>${planeState.speedKmh} km/u</b></span><span>Rings: <b>${planeState.ringsHit}/${planeState.ringsTotal}</b></span></div><div class="mh-r"><span>Koers ${planeState.headingDeg}°</span><span>Hell ${planeState.rollDeg}°</span><span>V: cockpit</span></div><div class="mh-btns">${tBtns}<button type="button" class="mh-chip" id="mh-smoke">Rook: ${planeState.smoke ? 'AAN' : 'UIT'}</button></div>`;
    for (const b of el.querySelectorAll('[data-pt]')) b.onclick = () => { setPlaneType(b.dataset.pt); renderModeHud(); };
    const sb = $('mh-smoke'); if (sb) sb.onclick = () => { togglePlaneSmoke(); renderModeHud(); };
  } else if (active === 'politie') {
    const pct = Math.round(dienstState.arrestP * 100);
    el.innerHTML = `<div class="mh-t">🚔 ${dienstState.caseTitle || '112 Dienst'}</div><div class="mh-sub">${dienstState.rank} · ${dienstState.arrests}× aangehouden · ${dienstState.dist} m</div><div class="mh-r"><span>${dienstState.phase === 'voet' ? '🏃 Boef te voet! (F=Taser)' : `🚗 Auto HP: ${Math.round(dienstState.suspectHp)}%`}</span><span>${dienstState.streetName}</span></div>${pct > 0 ? `<div class="mh-bar"><s style="transform:scaleX(${dienstState.arrestP.toFixed(2)})"></s></div>` : ''}<div class="mh-btns"><button type="button" class="mh-chip" data-pv="gran">BMW</button><button type="button" class="mh-chip" data-pv="sprinter">ME Bus</button><button type="button" class="mh-chip${spikeState.cd <= 0 ? ' on' : ''}" id="mh-spike">Spijkermat${spikeState.cd > 0 ? ` (${Math.ceil(spikeState.cd)}s)` : ''}</button></div>`;
    for (const b of el.querySelectorAll('[data-pv]')) b.onclick = () => switchPoliceVehicle(b.dataset.pv);
    const sp = $('mh-spike'); if (sp) sp.onclick = () => dropSpikeStrip();
  } else if (active === 'brandweer') {
    const pct = Math.round(brandState.firePct);
    el.innerHTML = `<div class="mh-t">🚒 ${brandState.title || '112 Brandweer'}</div><div class="mh-sub">Geblust: ${brandState.extinguished}× · ${brandState.dist} m · ${brandState.street}</div><div class="mh-r"><span>Brand: <b>${pct}%</b></span><span>${brandState.spraying ? '💧 Waterkanon AAN!' : 'Houd F/Spatie (&lt;28 m)'}</span></div><div class="mh-bar"><s style="background:#ff5500;transform:scaleX(${(pct / 100).toFixed(2)})"></s></div>`;
  } else if (active === 'ambulance') {
    const stTxt = ambuState.phase === 'ziekenhuis' ? '→ St. Antonius SEH' : '→ Patiënt ophalen';
    el.innerHTML = `<div class="mh-t">🚑 ${ambuState.title || '112 Ambulance'}</div><div class="mh-sub">Gered: ${ambuState.saved}× · ${ambuState.dist} m · ${stTxt}</div><div class="mh-r"><span>Tijd: <b>${Math.ceil(ambuState.timeLeft)}s</b></span><span>Stabiel: <b>${Math.round(ambuState.stability)}%</b></span></div><div class="mh-r"><span>${ambuState.street}</span></div>`;
  } else if (active === 'sloop') {
    const mm = Math.floor(sloopDerby.timeLeft / 60), ss = Math.floor(sloopDerby.timeLeft % 60);
    el.innerHTML = `<div class="mh-t">💥 Sloop-Derby · ${mm}:${String(ss).padStart(2, '0')}</div><div class="mh-sub">${sloopRank(sloopDerby.score)} · Record: ${sloopDerby.best}</div><div class="mh-r"><span>Score: <b>${sloopDerby.score}</b></span><span>Combo: <b>×${sloopDerby.combo}</b></span></div><div class="mh-btns"><button type="button" class="mh-chip" data-sv="mustang">Mustang</button><button type="button" class="mh-chip" data-sv="hgv">Truck</button><button type="button" class="mh-chip" data-sv="brand">Brandweer</button>${polChip()}${sloopDerby.timeLeft <= 0 ? `<button type="button" class="mh-chip on" id="mh-sloop">Opnieuw</button>` : ''}</div>`;
    for (const b of el.querySelectorAll('[data-sv]')) b.onclick = () => switchSloopVehicle(b.dataset.sv);
    wirePolChip();
    const rb = $('mh-sloop'); if (rb) rb.onclick = () => applyMode('sloop');
  } else if (active === 'race') {
    const rBtns = streetRaces.map(r => `<button type="button" class="mh-chip" data-r="${r.id}">${r.naam.split(' ')[0]}</button>`).join('');
    const cBtns = [['mustang', 'Mustang'], ['tt', 'TT'], ['merc', 'Merc'], ['tesla', 'Tesla']].map(([id, nm]) => `<button type="button" class="mh-chip" data-rc="${id}">${nm}</button>`).join('');
    el.innerHTML = `<div class="mh-t">🏎️ Need for Speed · Nieuwegein</div><div class="mh-btns">${rBtns}</div><div class="mh-btns">${cBtns}${polChip()}</div>`;
    for (const b of el.querySelectorAll('[data-r]')) b.onclick = () => startStreetRace(b.dataset.r);
    for (const b of el.querySelectorAll('[data-rc]')) b.onclick = () => switchRaceCar(b.dataset.rc);
    wirePolChip();
  } else if (active === 'kart') { el.hidden = true;
  } else if (active === 'split') {
    const pBtns = [2, 3, 4].map(n => `<button type="button" class="mh-chip${splitState.count === n ? ' on' : ''}" data-sp="${n}">${n} Spelers</button>`).join('');
    el.innerHTML = `<div class="mh-t">🎮 Lokaal Splitscreen (${splitState.count}P)</div><div class="mh-sub">P1: WASD · P2: Pijlen · P3: IJKL · P4: Num8456</div><div class="mh-btns">${pBtns}<button type="button" class="mh-chip on" id="mh-sp-kart">Start Kart GP</button>${polChip()}</div>`;
    for (const b of el.querySelectorAll('[data-sp]')) b.onclick = () => { setSplitPlayers(+b.dataset.sp, { x: pl.x, z: pl.z, h: pl.h }); renderModeHud(); };
    const kb = $('mh-sp-kart'); if (kb) kb.onclick = () => { active = 'kart'; G.gameMode = 'kart'; document.body.dataset.mode = 'kart'; setPolitieEnabled(false, false); startKart(kartState.baan, splitState.count); renderModeHud(); };
    wirePolChip();
  } else if (active === 'ov') {
    const bus = ovState.shift.kind === 'bus', chip = (id, t) => `<button type="button" class="mh-chip" id="${id}">${t}</button>`, kies = ovState.kies || !G.echteTijd?.();
    const html = (kies ? `<div class="mh-t">Kies je lijn</div><div class="mh-btns">${OV_SHIFTS.map(s => `<button type="button" class="mh-chip${s.id === ovState.shift.id ? ' on' : ''}" data-ov="${s.id}">${s.label}</button>`).join('')}</div>${chip('mh-ov-om', 'Andere richting')}` : `<div class="mh-btns">${chip('mh-ov-kies', 'Andere lijn')}${chip('mh-ov-cam', 'Standpunt')}${bus && !ovState.klaar ? chip('mh-ov-skip', 'Halte overslaan') + chip('mh-ov-stop', 'Afronden') : ''}</div>`) + (ovState.laadt ? '<div class="mh-sub">Dienstregeling laden</div>' : ''), sl = [kies, ovState.shift.id, ovState.klaar, ovState.laadt].join(); if (el.firstElementChild?.dataset.sl === sl) return; el.innerHTML = `<div data-sl="${sl}">${html}</div>`;
    const zet = (id, f) => { const e = $(id); if (e) e.onclick = f; }; zet('mh-ov-kies', () => { ovState.kies = true; renderModeHud(); });
    for (const b of el.querySelectorAll('[data-ov]')) b.onclick = () => { ovState.terug = ovState.kies = false; startOvSim(b.dataset.ov); renderModeHud(); };
    zet('mh-ov-om', () => { ovState.terug = !ovState.terug; ovState.kies = false; startOvSim(); renderModeHud(); }); zet('mh-ov-cam', () => G.toetsVoor('KeyV')); zet('mh-ov-skip', () => skipOvStop()); zet('mh-ov-stop', () => stopDienst());
  }
}

export { combat, zombieState, planeState, ovState, dienstState, sloopDerby, brandState, ambuState, vrijState, kartState, splitState, setSplitPlayers, startKart, kartUseItem, grantKartItem };

// Alles op het scherm: straatnaambord, kaart, opdrachten, menu.
import { zetSamen } from '../engine/samen/network.js'; import { uitlegToets } from '../engine/kern/toetsen.js'; import { toetsenMenu } from './toetsenmenu.js'; import { STAD, STAD_ID, wijkvak, eigenSleutel } from '../engine/kern/stad.js'; import { ENGINE_INFO, laadEngineInfo, checkEngineUpdate, checkCityUpdate, applyEngineUpdate, installCityPack, applyCityUpdate, removeCityPack, listAvailableCities } from '../engine/kern/updates.js'; import { installeerModusPakket, alleExtraModi, verwijderModus, zetModiVervers } from '../engine/kern/modi.js'; import { ui } from '../engine/kern/melding.js'; import { roep } from '../engine/kern/haken.js'; import { KLUS, EGGS } from './klus.js'; import { Vector3 } from 'three'; import { G, GEB, rand, KN, KM, kaart, tegelOp, muren, taak, ground, cls, clamp, lerp } from '../engine/kern/core.js'; import { pl, place, nearThing, toggleDrone, leave, HANDLING_PRESETS, handling, setHandling, applyHandlingPreset } from '../engine/speler/player.js'; import { net, nearSegs, streetAt } from '../engine/wereld/net.js'; import { S, reset, fmt } from '../engine/kern/voortgang.js'; import { PLACES, game, goTo, setWay, startJob, startRace, stopJob } from './game.js'; import { moving, bubbles } from '../engine/leven/actors.js'; import { trams, tramHud, NR } from '../engine/ov/tram.js'; import { input } from '../engine/kern/input.js'; import { setVol, sfx } from '../engine/geluid/audio.js'; import { W, setWeather, season } from '../engine/beeld/sky.js'; import { live, liveTekst, weerTekst } from '../engine/kern/live.js'; import { shops } from '../engine/wereld/shops.js'; import { WK } from '../engine/bouw/logo.js'; import { politieAutos, wegblokkades, politieHud, heli, heatUp, resetPolitie, zoek as gezocht, zoektNog } from './actie/politie.js'; import { streetRaces, activeRace, startStreetRace, stopStreetRace } from './race/race.js'; import { sloopStats } from '../engine/effect/sloop.js'; import { spuitPlek, activeTaxi, startTaxi, startVuurwerk, volgendeLook } from './stadextra.js'; import { MISSIES, triggerMissie, stopMissie, activeMissie } from './missies.js'; 
import { tempo, ovBalk, vlucht, keuzeLijst } from '../engine/scherm/hud.js'; import { spelTegel } from '../engine/scherm/start.js'; const $ = i => document.getElementById(i), el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; }; let ct, map, open = false;
const show = (e, v) => { if (e.hidden === v) e.hidden = !v; }, set = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } };
Object.defineProperties(ui, Object.getOwnPropertyDescriptors({
  job(j) { const e = $('job'); show(e, !!j); if (!j) return; set(e.children[0], j.t); set(e.children[1], j.d); set(e.children[2], j.time == null ? j.s || '' : fmt(j.time)); e.children[2].className = j.low ? 'low' : ''; set(e.children[3], j.dist == null ? '' : `Nog ${dist(j.dist)}`); },
  dest() {}, card(p, n) { if (G.gameMode && G.gameMode !== 'vrij') { if (!['vliegen', 'race', 'kart', 'drone', 'split'].includes(G.gameMode)) ui.toast(`Ontdekt: ${p[1]}`); return; } const c = $('card'); c.children[0].textContent = `Ontdekt: ${n} van ${PLACES.length}`; c.children[1].textContent = p[1]; c.children[2].textContent = p[5]; c.hidden = false; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; clearTimeout(ct); ct = setTimeout(() => c.hidden = true, 6000 + p[5].length * 45); },
  get open() { return open; }, menu }));
const dist = d => d < 1000 ? `${Math.round(d / 5) * 5} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
const COL = { 1: 'f7f6f2', 2: 'f1ece2', 3: 'd9938a', 4: 'd9938a', 5: 'dedad0', 6: 'dedad0', 7: 'e4dfd2', 8: 'cfdcb4', 9: 'e2dccd', 10: 'bcd99c', 11: 'a4ca88', 12: '8fbb7c', 13: 'ddd9c6', 14: 'ece6d6', 15: 'dedad0', 16: 'e6d9b4', 17: '83bde3', 18: 'bba999', 19: 'a9a59d', 20: 'cfcac0', 21: 'cfcac0', 22: 'd89e80', 23: 'a9d08e' };
const KP = new Uint32Array(32).fill(0xffd6e2dd); for (const k in COL) { const v = parseInt(COL[k], 16); KP[k] = 0xff000000 | (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16; } const WEGK = [[4, 5, '#fff'], [3, 6, '#fff'], [2, 7, '#fff6cf'], [1, 9, '#ffe08a'], [0, 10, '#ffc766']];
const pad = (g, P) => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[2])); g.stroke(); }; let rails = [], KL = [], GR = null;
/** overzichtskaart: 2 m per beeldpunt; vlakbij de speler ligt er een scherp stuk van een halve meter overheen */
export function buildMap(W, B) { const c = document.createElement('canvas'); c.width = KN; c.height = KM; const g = c.getContext('2d'), im = g.createImageData(KN, KM), d = new Uint32Array(im.data.buffer), A = kaart(); for (let i = 0; i < d.length; i++) d[i] = KP[A[i]]; g.putImageData(im, 0, 0); g.lineCap = g.lineJoin = 'round'; g.setTransform(.5, 0, 0, .5, -GEB.x / 2, -GEB.z / 2); for (const [k, w, col] of WEGK) { g.strokeStyle = col; g.lineWidth = w; for (const e of net.E) if (e.k === k) pad(g, e.p); } rails = W.rails.map(r => { const q = []; for (let i = 0; i < r.length; i += 3) q.push([r[i], 0, -r[i + 1]]); return q; }); g.strokeStyle = '#5b5f69'; g.lineWidth = 3; for (const r of rails) pad(g, r); g.strokeStyle = 'rgba(11,63,158,.55)'; g.lineWidth = 5; g.setLineDash([26, 18]); g.beginPath(); GR = B.h.grens; if (GR) { GR.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); } else g.arc(0, 0, 2400, 0, 7); g.stroke(); map = c; KL = [...net.E].filter(e => net.names[e.n] && e.k <= 6 && e.L > 12).sort((p, q) => q.L - p.L); }
const DN = 960, DM = DN / 2; let vlak = null, vlak2 = null, vlx = 1e9, vlz = 1e9, vlb = false; /** scherp kaartje rond de speler, in stukjes getekend */
function scherp(x, z) { if (vlb || Math.hypot(x - vlx, z - vlz) < 70 || !tegelOp(x, z)) return; vlb = true; const c = vlak2 || document.createElement('canvas'); if (!vlak2) c.width = c.height = DN; vlak2 = null; const X = Math.round(x), Z = Math.round(z), g = c.getContext('2d'); taak((function* () { const im = g.createImageData(DN, 16), d = new Uint32Array(im.data.buffer); for (let j = 0; j < DN; j += 16) { for (let b = 0, q = 0; b < 16; b++) for (let i = 0; i < DN; i++) d[q++] = KP[cls(X - DM / 2 + (i + .5) / 2, Z - DM / 2 + (j + b + .5) / 2)]; g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(im, 0, j); yield; }
  g.setTransform(2, 0, 0, 2, DN / 2 - X * 2, DN / 2 - Z * 2); g.lineCap = g.lineJoin = 'round'; const E = new Set(); nearSegs(X, Z, DM * .72, e => { if (e.k <= 4) E.add(e); }); for (const [k, w, col] of WEGK) { g.strokeStyle = col; g.lineWidth = w; for (const e of E) if (e.k === k) pad(g, e.p); } g.strokeStyle = '#5b5f69'; g.lineWidth = 1.6; for (const r of rails) pad(g, r); vlak2 = vlak?.c || null; vlak = { c, x: X, z: Z }; vlx = X; vlz = Z; vlb = false; })()); }
/** kaart in wereldmaten tekenen, met de overdekte gangen van Cityplaza erin */ const onder = g => { g.drawImage(map, GEB.x, GEB.z, GEB.w, GEB.h); if (vlak) g.drawImage(vlak.c, vlak.x - DM / 2, vlak.z - DM / 2, DM, DM); g.fillStyle = '#fbf3e2'; for (const n of ['passage', 'noord', 'link', 'kop', 'ah']) { const P = WK?.gangen?.[n]?.[0]; if (!P) continue; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fill(); } };
function overlay(g, k, rot) { // in kaartcoördinaten
  if (game.route) { g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = 'rgba(20,14,0,.78)'; g.lineWidth = 8 / k; g.beginPath(); game.route.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); g.strokeStyle = '#ffd24a'; g.lineWidth = 4.6 / k; g.beginPath(); game.route.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); }
  const ar = activeRace(); if (ar) { g.strokeStyle = '#ff9800'; g.lineWidth = 6 / k; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); ar.r.P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); }
  if (G.kartTrackPts?.length > 1) { g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = 'rgba(10,18,36,.82)'; g.lineWidth = 9 / k; g.beginPath(); G.kartTrackPts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.stroke(); g.strokeStyle = '#38bdf8'; g.lineWidth = 5 / k; g.beginPath(); G.kartTrackPts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.stroke(); }
  const dot = (x, z, r, c, s = '#fff', tx) => { g.save(); g.translate(x, z); g.scale(1 / k, 1 / k); g.rotate(-rot); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2; g.strokeStyle = s; g.stroke(); if (tx) { g.fillStyle = s; g.font = `700 ${r * (tx.length > 2 ? .92 : tx.length > 1 ? 1.12 : 1.35)}px Overpass,Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tx, 0, 1); } g.restore(); };
  game.art.forEach((a, i) => dot(a.x, a.z, 3.5, S.art.includes(i) ? '#7a8793' : '#8e24aa')); for (const p of PLACES) dot(p[2], p[3], 8, S.found.includes(p[0]) ? '#0b3f9e' : '#fff', S.found.includes(p[0]) ? '#fff' : '#0b3f9e', S.found.includes(p[0]) ? '' : '?'); for (const t of trams) if (!t.uit && t.m[3].on) dot(t.m[3].x, t.m[3].z, live.aan ? 9 : 7, '#e2a100', '#fff', live.aan && !t.leeg ? NR[t.k] : 'T'); if (live.aan) for (const r of live.ritten) if (!r.tram && !r.op && (r.d >= r.p.d[0])) { const c = r.car || r; dot(c.x, c.z, 9, r.p.L[2] === 'tram' ? '#e2a100' : '#0b7a4b', '#fff', r.p.L[1]); }
  // politieauto's & wegblokkades
  if (zoektNog()) { g.beginPath(); g.arc(gezocht.x, gezocht.z, gezocht.r, 0, 7); g.fillStyle = 'rgba(30,115,255,.20)'; g.fill(); g.strokeStyle = 'rgba(30,115,255,.85)'; g.lineWidth = 2.5 / k; g.stroke(); }
  const pb = (G.time * 6 | 0) & 1; for (const c of politieAutos) { if (!c.driven) dot(c.x, c.z, c.chase ? 8.5 : 6.5, c.chase ? (pb ? '#1e73ff' : '#ff2a3c') : '#1246a8', '#fff', c.chase ? 'P' : ''); }
  for (const b of wegblokkades) dot(b.x, b.z, 8, '#ff2a3c', '#fff', '✕');
  if (heli.active) dot(heli.x, heli.z, 9.5, pb ? '#1e73ff' : '#ff2a3c', '#fff', 'H');
  if (spuitPlek) dot(spuitPlek.x, spuitPlek.z, 8, '#0284c7', '#fff', 'S');
  for (const [x, z, t] of STAD.stallingen || []) dot(x, z, t === 'F' ? 7.5 : 8.5, t === 'F' ? '#0b7a4b' : '#0b3f9e', '#fff', t);
  { const tx = activeTaxi(); if (tx) dot(tx.aboard ? tx.dx : tx.fx, tx.aboard ? tx.dz : tx.fz, 9.5, tx.aboard ? '#34d399' : '#ffd24a', '#111', tx.aboard ? '✓' : 'T'); }
  // straatraces & actieve racers
  if (ar) { const cp = ar.r.C[ar.cp]; if (cp) dot(cp.x, cp.z, 10, '#ffd24a', '#111', '▸'); for (const r of ar.rivals) dot(r.x, r.z, 7, '#ff6a00', '#fff'); }
  else for (const r of streetRaces) dot(r.x, r.z, 9, '#111', '#ffd24a', 'R');
  if (!game.job && !ar && (!G.gameMode || G.gameMode === 'vrij')) { for (const d of game.depots) dot(d.x, d.z, 9, '#ff5722', '#fff', 'P'); for (const r of game.races) dot(r.x, r.z, 9, '#1b87e5', '#fff', 'F'); for (const k of KLUS) dot(k.x, k.z, 9, '#23994a', '#fff', '!'); } if (game.way) dot(game.way.x, game.way.z, 9, '#ff5722');
  const mps = G.mpMarkers?.(); if (mps?.length) for (const mp of mps) dot(mp.x, mp.z, 8.5, mp.color || '#38bdf8', '#fff', (mp.name || 'S')[0].toUpperCase());
  const mms = G.modeMarkers?.(); if (mms?.length) for (const mm of mms) dot(mm.x, mm.z, mm.r || 6, mm.c || '#ff2e4c', mm.s || '#fff', mm.tx); }
const arrow = (g, s) => { g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * .75, s * .7); g.lineTo(-s * .35, 0); g.lineTo(-s * .75, -s * .7); g.closePath(); g.fillStyle = '#0b3f9e'; g.fill(); g.lineWidth = s * .22; g.strokeStyle = '#fff'; g.stroke(); };
/** wijk op (x, z), voor het wijkbord */
export const wijkAt = (x, z) => wijkvak(STAD.wijken, x, z) || STAD.naam;
let curWijk = '', wijkCd = 0, wijkT = null;
function checkWijk(px, pz) {
  const w = wijkAt(px, pz), now = performance.now();
  if (w !== curWijk && now - wijkCd > 6000) {
    curWijk = w; wijkCd = now;
    const e = $('wijk'); if (!e) return;
    set(e.firstElementChild, w); set(e.lastElementChild, w === STAD.naam ? '' : STAD.naam); /* zonder wijken niet twee keer dezelfde naam */
    e.classList.add('on');
    clearTimeout(wijkT);
    wijkT = setTimeout(() => e.classList.remove('on'), 3800);
  }
}
let mt = 0, st = 0, fr = 0, zoomS = 1.6; export function updateUI(dt, cam) {
  mt -= dt; st -= dt; if (mt > 0) return; mt = 1 / 20; helpMee(); const c = $('mini'), g = c.getContext('2d'), n = c.width, rot = pl.mode === 'drone' ? pl.yaw : G.viewYaw ?? pl.yaw; const zs = pl.mode === 'car' ? lerp(1.5, .8, clamp(Math.abs(pl.v) / 25, 0, 1)) : pl.mode === 'tram' ? .9 : 1.9; zoomS = lerp(zoomS, zs, .12); const px = pl.mode === 'drone' ? pl.dx : pl.x, pz = pl.mode === 'drone' ? pl.dz : pl.z; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#dde2d6'; g.fillRect(0, 0, n, n); g.translate(n / 2, n * .6); g.scale(zoomS, zoomS); g.rotate(rot); g.translate(-px, -pz); scherp(px, pz); g.imageSmoothingQuality = 'medium'; onder(g); overlay(g, zoomS / 1.4, rot); g.save(); g.translate(px, pz); g.scale(1 / zoomS, 1 / zoomS); g.rotate(-(pl.mode === 'drone' ? pl.yaw + Math.PI / 2 : pl.h)); arrow(g, 17); g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0); { const a = rot - Math.PI / 2, race = document.body.dataset.hud === 'race', R = n * .435, x = n / 2 + Math.cos(a) * (race ? R * .72 : R), y = n / 2 + Math.sin(a) * (race ? R * .7 : R); g.beginPath(); g.arc(x, y, 19, 0, 7); g.fillStyle = '#fff'; g.fill(); g.fillStyle = '#0b3f9e'; g.font = '800 25px Overpass,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', x, y + 3); }
  if (st < 0) { st = .4; set($('sign'), pl.mode === 'tram' ? 'Tram' : streetAt(px, pz)); checkWijk(px, pz); const h = G.hour; set($('clock'), `${String(h | 0).padStart(2, '0')}:${String((h % 1) * 60 / 5 * 5 | 0).padStart(2, '0')}`); set($('wx'), { helder: G.night > .5 ? 'helder' : 'zonnig', wolken: 'wolken', bewolkt: 'bewolkt', regen: season.wit ? 'sneeuw' : 'regen', mist: 'mist' }[W.name] + (live.aan && live.weer ? ' ' + weerTekst() : '')); $('clock').classList.toggle('live', live.aan); }
  labels(cam); rit(); const c_ = pl.car, bus = G.busDienst; tempo(pl.mode === 'plane' ? { v: G.vlucht?.v || 0, top: G.vlucht?.top || 400, nitro: null } : pl.mode === 'boat' ? { v: Math.abs(pl.v) * 3.6, top: 48, gear: G.boatZeil ? 'Z' : 'M', nitro: null } : pl.mode === 'car' ? { v: Math.abs(pl.v) * 3.6, top: bus ? 100 : 240, gear: bus ? '' : pl.v < -.5 ? 'R' : pl.gear ?? 1, rpm: pl.rpm ?? .2, nitro: bus ? null : clamp(pl.nitro ?? 1, 0, 1), nitroAan: pl.nitroOn } : pl.mode === 'bike' ? { v: Math.abs(pl.v) * 3.6, top: 40 } : pl.mode === 'tram' ? { v: Math.abs(pl.v) * 3.6, top: 100 } : null); vlucht(pl.mode === 'plane' ? G.vlucht : null);
  const ph = politieHud(), pu = $('pursuit'); show(pu, !!ph); if (ph) { pu.className = ph.cls; set(pu.firstElementChild, ph.txt); pu.querySelector('s').style.transform = `scaleX(${clamp(ph.p, 0, 1).toFixed(2)})`; }
  const t = G.ovPrompt?.() || (G.inDienst?.() ? null : game.near && (pl.mode === 'walk' || Math.abs(pl.v) < 8) ? game.near : G.racePrompt?.() || nearThing()), p = $('prompt'); show(p, !!t && !(t.soft && Math.abs(pl.v) > .6)); if (t) { set(p.lastElementChild, t.txt); set(p.firstElementChild, uitlegToets('E')); p.classList.toggle('wait', t.t === 'wacht'); }
  // Context-afhankelijke knoppenlabels & zichtbaarheid voor tablet-besturing
  const veh = pl.mode === 'car' || pl.mode === 'bike' || pl.mode === 'tram' || pl.mode === 'plane' || pl.mode === 'boat';
  const tg = $('t-gas'), tb = $('t-brake'), thb = $('t-hb'), tnit = $('t-nit'), tfr = $('t-fire');
  if (tg) show(tg, veh);
  if (tb) show(tb, veh);
  if (thb) set(thb, pl.mode === 'car' ? 'Drift' : pl.mode === 'boat' ? 'Zeil' : pl.swim ? 'Klim' : pl.mode === 'plane' ? 'Rook' : pl.mode === 'tram' ? 'Noodrem' : 'Spring');
  if (tnit) set(tnit, (pl.mode === 'car' || pl.mode === 'plane') ? 'Nitro' : (pl.swim || pl.mode === 'bike') ? 'Sneller' : 'Ren');
  if (tfr) {
    const gm = G.gameMode;
    const eigen = gm === 'kart' || gm === 'brandweer' || gm === 'politie', showF = eigen || !!(G.combatEnabled || gm === 'gta' || gm === 'zombie') && !veh; /* schieten kan niet vanuit een voertuig */
    show(tfr, showF);
    if (showF) set(tfr, gm === 'kart' ? 'Item' : gm === 'brandweer' ? 'Water' : gm === 'politie' ? 'Halt' : 'Vuur');
  }
  const th = $('t-horn'); if (th) set(th, pl.mode === 'car' ? (G.spelSirene?.() || pl.car?.bel === 9 || pl.car?.kit === 'balk' ? 'Sirene' : 'Claxon') : pl.mode === 'bike' || pl.mode === 'tram' ? 'Bel' : pl.mode === 'walk' ? 'Groet' : 'Claxon'); }
let UT = 0; /** uitslag van een dienst met tram of bus; de beste score per lijn blijft bewaard */
G.uitslag = (id, titel, u, opnieuw) => { const e = $('uitslag'); if (!e) return; let B = {}; try { B = JSON.parse(localStorage.getItem(eigenSleutel('ng-diensten', 'diensten')) || '{}'); } catch {} const oud = B[id] || 0; if (u.score > oud) { B[id] = u.score; try { localStorage.setItem(eigenSleutel('ng-diensten', 'diensten'), JSON.stringify(B)); } catch {} } e.innerHTML = `<h3></h3><p>${u.score > oud ? oud ? `Nieuw record, dat was ${oud}` : 'Je eerste score op deze lijn' : `Je record is ${oud}`}</p><strong>${u.score}</strong><dl><dt>Op tijd</dt><dd>${u.optijd[0]} van ${u.optijd[1]}</dd><dt>Haltes bediend</dt><dd>${u.haltes[0]} van ${u.haltes[1]}</dd><dt>Soepel gereden</dt><dd>${u.zacht}%</dd><dt>Aan de snelheid gehouden</dt><dd>${u.snel}%</dd></dl><div></div>`; e.querySelector('h3').textContent = titel; const k = (t, f) => { const b = el('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { e.hidden = true; f?.(); }; e.lastElementChild.append(b); }; G.losMuis?.(); if (opnieuw) k('Nog een keer', opnieuw); k('Doorrijden'); roep('uitslagOv', u, e); e.hidden = false; clearTimeout(UT); UT = setTimeout(() => { e.hidden = true; }, 30000); (u.score > oud ? sfx.win : sfx.ok)?.(); };
function rit() { const h = tramHud() || G.busHud?.(), b = document.body.classList; b.toggle('rijdt', !!h); b.toggle('cabine', !!G.cabZicht?.()); b.toggle('binnen', !!(G.busBinnen || G.tramBinnen) && pl.mode !== 'plane' && pl.mode !== 'drone'); /* na een busrit blijft de vlag staan als je meteen gaat vliegen */ ovBalk(h); }
/** tekstballonnen: elk beeld opnieuw geplaatst */
const BE = new Map(); export function updateBubbles(dt, cam) { const B = $('bubbles'), w = innerWidth, h = innerHeight; for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.s -= dt; if (b.s <= 0) { bubbles.splice(i, 1); BE.get(b)?.remove(); BE.delete(b); continue; } let e = BE.get(b); if (!e) { e = el('p'); B.append(e); BE.set(b, e); } set(e, b.t); LP.set(b.h.x, (b.h.y || 0) + 2.0 + (G.w3 < .5 ? .5 : 0), b.h.z).project(cam); const on = LP.z < 1 && Math.abs(LP.x) < 1.1 && Math.abs(LP.y) < 1.1; e.hidden = !on; if (on) { const x = Math.min(w - 90, Math.max(90, (LP.x * .5 + .5) * w)), y = Math.max(110, (-LP.y * .5 + .5) * h); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; e.style.opacity = Math.min(1, b.s * 3); } } for (const [b, e] of BE) if (!bubbles.includes(b)) { e.remove(); BE.delete(b); } }
const LP = new Vector3(); let LB; function labels(cam) { // plaatsnamen als vlaggetjes op de miniatuur
  const B = $('labels'); if (G.wi < .5) { if (LB) { B.replaceChildren(); LB = null; } return; } if (!LB) { LB = PLACES.map(p => { const e = el('span', { textContent: p[1] }); B.append(e); return { p, e, y: null }; }); } const w = innerWidth, h = innerHeight; for (const l of LB) { l.y ??= roofAt(l.p[2], l.p[3]); if (l.y === null) { l.e.hidden = true; continue; } LP.set(l.p[2], l.y, l.p[3]).project(cam); const on = Math.abs(LP.x) < 1.05 && Math.abs(LP.y) < 1.02 && Math.hypot(l.p[2] - pl.x, l.p[3] - pl.z) > 14; l.e.hidden = !on; if (on) l.e.style.transform = `translate(${((LP.x * .5 + .5) * w).toFixed(1)}px,${((-LP.y * .5 + .5) * h - 16).toFixed(1)}px) translate(-50%,-100%)`; } }
const roofAt = (x, z) => { if (!tegelOp(x, z)) return null; let y = ground(x, z, 1e9).h + 6; muren(x, z, 14, s => { y = Math.max(y, s[5]); }); return y + 1; };
/** alleen de kern: wat je in dit spel met deze auto of te voet echt nodig hebt. De volledige lijst staat in het menu bij Besturing */ const helpRegels = () => { const M = G.gameMode, m = pl.mode, eigen = G.spelHulp?.(m); /* het spel dat loopt mag zijn eigen regels geven (hulp in spel.js) */ if (eigen) return eigen;
  if (m === 'boat') return [['Varen', '← ↑ ↓ →'], ['Vol gas', 'Shift'], ['Zeil', 'Spatie'], ['Van boord', 'E']];
  if (m === 'walk') return G.combatAan?.() ? [['Schieten en richten', 'Muisknoppen'], ['Herladen', 'R'], ['Ander wapen', '4 – 0'], ['Rennen', 'Shift']] : pl.swim ? [['Zwemmen', '← ↑ ↓ →'], ['Borstcrawl', 'Shift'], ['Op de kant klimmen', 'Spatie']] : [['Lopen', '← ↑ ↓ →'], ['Rennen', 'Shift'], ['Instappen, winkel in', 'E'], ['Man of vrouw', 'Y']];
  if (m === 'plane') return [['Sturen', '← ↑ ↓ → of Muis'], ['Meer of minder gas', 'W S'], ['Extra snel', 'Shift'], ['Rook', 'Spatie'], ['Cockpit', 'V'], ['Ander toestel', 'I']];
  if (m === 'drone') return [['Foto maken', 'F'], ['Vliegen', '← ↑ ↓ →'], ['Omhoog en omlaag', 'Spatie C'], ['Sneller', 'Shift'], ['Zoomen', 'Muiswiel'], M === 'drone' ? ['Album en licht', 'I'] : ['Drone weg', 'P']];
  if (m === 'tram') return pl.tram?.drv ? [['Rijden en remmen', '↑ ↓'], ['Deuren', 'E'], ['Bel', 'H'], ['Noodrem', 'Spatie'], ['Andere lijn', 'I']] : [['Zitten, uitstappen', 'E'], ['Van buiten kijken', 'V']];
  if (m === 'bike') return [['Harder trappen', 'Shift'], ['Bel', 'H'], ['Afstappen', 'E']];
  if (m !== 'car') return null;
  if (G.busDienst) return [['Deuren', 'E'], ['Halterem', 'Z'], ['Omroepen', 'R'], ['Claxon', 'H'], ['Andere lijn', 'I']];
  return [[pl.car?.bel === 9 || pl.car?.kit === 'balk' ? 'Sirene' : 'Claxon', 'H'], ['Driften', 'Spatie'], ['Nitro', 'Shift'], ['Uitstappen', 'E']]; };
export const help = (t = 14) => { const m = helpRegels(), e = $('help'); e.replaceChildren(); if (!m) return; for (const [a, k] of m) e.append(el('div', {}, a, ...k.split(' ').filter(Boolean).map(q => q === 'of' ? el('i', { textContent: 'of' }) : el('kbd', { textContent: uitlegToets(q) })))); helpK = helpStand(); clearTimeout(help.t); e.style.opacity = 1; if (G.set.toetsen === false) help.t = setTimeout(() => e.style.opacity = 0, t * 1000); };
/** de sneltoetsen blijven in beeld en wisselen mee met wat je doet; F1 haalt ze weg */ let helpK = ''; const helpStand = () => [pl.mode, !!pl.swim, !!pl.tram?.drv, G.busDienst, G.gameMode, G.combatAan?.(), G.keuzes?.().length, (G.kijkNu || '3d') === '3d', G.kartActive, G.dienstFase?.(), pl.car?.bel, pl.car?.kit].join(); const helpMee = () => { if (helpK !== helpStand()) help(8); }; export const helpWissel = () => { G.set.toetsen = G.set.toetsen === false; saveSet(); const c = $('s-toetsen'); if (c) c.checked = G.set.toetsen; help(0); };
// ---- menu
let V = { x: 0, z: 0, k: .4 }, fitted = false; function big() { if (!open || !$('t-kaart').classList.contains('on')) return; const c = $('big'), d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth * d, h = c.clientHeight * d; if (!w) return; if (c.width !== w | 0 || c.height !== h | 0) { c.width = w; c.height = h; } if (!fitted) { fitted = true; const P = GR || [[-2400, -2400], [2400, 2400]], a = Math.min(...P.map(p => p[0])), b = Math.max(...P.map(p => p[0])), e = Math.min(...P.map(p => p[1])), f = Math.max(...P.map(p => p[1])); V.k = Math.min(w / (b - a + 300), h / (f - e + 300)); V.x = (a + b) / 2; V.z = (e + f) / 2; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#dde2d6'; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.scale(V.k, V.k); g.translate(-V.x, -V.z); g.imageSmoothingQuality = 'high'; onder(g); const k = V.k / d; g.fillStyle = '#33404f'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (k > .5) { const seen = [], fs = 11.5 / k; g.font = `600 ${fs}px Overpass,Arial`; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3 / k; const rx = w / V.k / 2 + 40, rz = h / V.k / 2 + 40; for (const e of KL) { const n = net.names[e.n]; if (e.L < 40 / k * .8) break; { const m = e.p[e.p.length >> 1]; if (Math.abs(m[0] - V.x) > rx || Math.abs(m[2] - V.z) > rz) continue; } const i = e.p.length >> 1, a = e.p[i - 1], b = e.p[i], x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2; if (seen.some(s => Math.hypot(s[0] - x, s[1] - z) < (s[2] === n ? 260 / k * .6 : 46 / k))) continue; seen.push([x, z, n]); let r = Math.atan2(b[2] - a[2], b[0] - a[0]); if (r > Math.PI / 2) r -= Math.PI; if (r < -Math.PI / 2) r += Math.PI; g.save(); g.translate(x, z); g.rotate(r); g.strokeText(n, 0, 0); g.fillText(n, 0, 0); g.restore(); } }
  if (k > 1.9) { const fs = 10.5 / k, rx = w / V.k / 2, rz = h / V.k / 2, op = []; g.font = `600 ${fs}px Overpass,Arial`; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3 / k; for (const S of shops) { if (S.leeg || Math.abs(S.x - V.x) > rx || Math.abs(S.z - V.z) > rz) continue; g.fillStyle = '#a3261b'; g.beginPath(); g.arc(S.x, S.z, 2.2 / k, 0, 7); g.fill(); const x = S.x - S.nx * 9 / k * (S.y > 5 ? 2.4 : 1), z = S.z - S.nz * 9 / k * (S.y > 5 ? 2.4 : 1), b = g.measureText(S.name).width / 2 + 3 / k; if (op.some(o => Math.abs(o[0] - x) < o[2] + b && Math.abs(o[1] - z) < fs * 1.05)) continue; op.push([x, z, b]); g.fillStyle = '#5b1d16'; g.strokeText(S.name, x, z); g.fillText(S.name, x, z); } }
  overlay(g, k, 0); g.font = `700 ${14 / k}px Overpass,Arial`; g.strokeStyle = '#fff'; g.lineWidth = 4 / k; g.fillStyle = '#0b3f9e'; for (const p of PLACES) if (S.found.includes(p[0])) { g.strokeText(p[1], p[2], p[3] + 19 / k); g.fillText(p[1], p[2], p[3] + 19 / k); } g.save(); g.translate(pl.x, pl.z); g.scale(1 / k, 1 / k); g.rotate(-pl.h); arrow(g, 13); g.restore(); }
// ---- zoeken op de kaart: winkels, straten en tramhaltes
let ZL = null, halten = []; const kaal = t => t.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase();
function zoeklijst() { if (ZL) return ZL; ZL = []; const straat = new Set(); for (const p of PLACES) ZL.push({ n: p[1], s: 'Plek', x: p[2], z: p[3], r: 0 }); for (const S of shops) if (!S.leeg) ZL.push({ n: S.name, s: `${S.soort || 'Winkel'}${S.y > 5 ? ', eerste verdieping' : S.y < 1 && S.stijl === 'onder' ? ', kelder' : ''}`, x: S.x + S.nx * 2.2, z: S.z + S.nz * 2.2, y: S.y, h: Math.atan2(S.nz, -S.nx), r: 0 }); for (const h of halten) ZL.push({ n: h[0], s: 'Tramhalte', x: h[1], z: -h[2], r: 1 }); for (const e of KL) { const n = net.names[e.n]; if (straat.has(n)) continue; straat.add(n); const m = e.p[e.p.length >> 1]; ZL.push({ n, s: 'Straat', x: m[0], z: m[2], r: 2 }); } ZL = ZL.filter((o, i) => o.r || !ZL.some((q, j) => j < i && !q.r && q.n === o.n && Math.hypot(q.x - o.x, q.z - o.z) < 90)); /* een zaak met twee puien staat er één keer in */ for (const o of ZL) o.k = kaal(o.n); return ZL; }
function zoek() { const q = kaal($('zoek-in').value.trim()), u = $('treffers'); $('places').hidden = $('ontdek').hidden = !!q; if (!q) { u.replaceChildren(); return; } const L = zoeklijst().map(o => { const i = o.k.indexOf(q); return i < 0 ? null : [(i === 0 ? 0 : /[\s-]/.test(o.k[i - 1]) ? 1 : 2) * 10 + o.r + Math.hypot(o.x - pl.x, o.z - pl.z) / 9000, o]; }).filter(Boolean).sort((a, b) => a[0] - b[0]).slice(0, 12); const heen = o => { if (game.job) { ui.toast('Rond eerst je opdracht af'); menu(false); return false; } return true; };
  u.replaceChildren(...L.map(([, o]) => el('li', {}, el('span', {}, el('b', { textContent: o.n }), el('small', { textContent: o.s })), el('span', { className: 'kn' }, el('button', { textContent: 'Route', onclick() { if (!heen(o)) return; goTo(o.x, o.z, 1); V.x = o.x; V.z = o.z; V.k = Math.max(V.k, 2 * Math.min(2, devicePixelRatio || 1)); big(); } }), el('button', { textContent: 'Erheen', onclick() { if (!heen(o)) return; place(o.x, o.z, o.h); if (o.y > 5) pl.y = o.y + .02; menu(false); } }))))); if (!L.length) u.append(el('li', {}, el('span', { textContent: 'Niets gevonden. Probeer een deel van de naam.' }))); }
function lists() { const mm = $('menu-modes'); if (mm && G.GAME_MODES) { mm.replaceChildren(...G.GAME_MODES.map(m => spelTegel(m, m.id === G.gameMode, () => { G.switchMode?.(m.id); menu(false); }))); const K = G.keuzes?.() || []; $('kz-kop').hidden = !K.length; keuzeLijst($('menu-keuze'), K, () => menu(false)); } const wc = $('wijk-chips'); if (wc) { const seen = new Set(), items = []; for (const w of STAD.wijken || []) { if (!seen.has(w[4])) { seen.add(w[4]); items.push([w[4], (w[0] + w[2]) / 2, (w[1] + w[3]) / 2]); } } if (!items.length) for (const p of PLACES.slice(0, 8)) items.push([p[1], p[2], p[3]]); wc.replaceChildren(...items.slice(0, 14).map(([n, x, z]) => el('button', { type: 'button', textContent: n, onclick() { if (game.job) { ui.toast('Rond eerst je opdracht af'); menu(false); return; } place(x, z); menu(false); } }))); } const u = $('places'); u.replaceChildren(...PLACES.map(p => { const f = S.found.includes(p[0]), l = el('li', { className: f ? '' : 'no' }, el('span', { textContent: f ? p[1] : 'Nog niet ontdekt' })); if (f) l.append(el('button', { textContent: 'Ga erheen', onclick() { if (game.job) { ui.toast('Rond eerst je opdracht af'); menu(false); return; } place(p[2], p[3]); const q = streetAt(p[2], p[3]); menu(false); } })); else l.append(el('button', { textContent: 'Route', onclick() { goTo(p[2], p[3], 1); big(); } })); return l; }));
  const j = game.job, D = el('div', { className: 'do' }); const add = (t, n, d, b, f) => { const s = el('section', {}, el('h3', { textContent: t }), el('b', { textContent: n }), el('p', { textContent: d })); if (b) s.append(el('button', { textContent: b, onclick: f })); D.append(s); };
  if (PLACES.length) add('Plekken ontdekken', `${S.found.length} van ${PLACES.length}`, 'Loop of rijd langs bekende plekken. Vraagtekens op de kaart wijzen de weg.');
  for (const r of streetRaces) { const rec = S.sr?.[r.id], gh = S.ghosts?.includes(r.id), tgt = r.len / 25 /* gemiddeld 90 km/u */; const ar = activeRace(); add(`Straatrace: ${r.naam}`, rec ? fmt(rec) : 'Nog geen tijd', `${r.rondes > 1 ? r.rondes + ' rondes, ' : ''}${(r.len / 1000).toFixed(1).replace('.', ',')} km tegen drie tegenstanders. Streeftijd ${fmt(tgt)}${gh ? ', je schim rijdt mee' : ''}`, ar?.r.id === r.id ? 'Race stoppen' : 'Start race', () => { menu(false); ar?.r.id === r.id ? stopStreetRace('Race gestopt') : startStreetRace(r.id); }); }
  { const raceLines = streetRaces.map(r => S.sr?.[r.id] ? `${r.naam}: ${fmt(S.sr[r.id])}. ` : '').join(''); add('Records', `${S.bestDrift || 0} punten`, `Beste drift${S.bestDriftStreet ? ` (${S.bestDriftStreet})` : ''}. Langste sprong: ${(S.bestJump || 0).toFixed(1).replace('.', ',')} m. ${raceLines}`); }
  add('Schade en politie', `${sloopStats.totaal} omver`, `Rijd lantaarnpalen, borden en brandkranen omver. Je zwaarste achtervolging had ${S.maxHeat || 0} van de 5 sterren.`);
  add('Taxi', `${S.taxi || 0} ritten`, 'Haal zwaaiende klanten op (G in de auto) en breng ze op tijd naar hun bestemming voor flinke fooi.', activeTaxi() ? 'Taxi stoppen' : 'Taxi starten', () => { menu(false); startTaxi(); });
  add('Telefoonmissies', `${S.missies || 0} gehaald`, 'Beantwoord oproepen (N) en kies tussen stille afleveringen of risicovolle vluchten met politie.', activeMissie() ? 'Missie stoppen' : 'Laat telefoon rinkelen', () => { menu(false); activeMissie() ? stopMissie('Missie gestopt') : triggerMissie(); });
  add('Vuurwerkshow', STAD.vuurwerk ? wijkAt(...STAD.vuurwerk) : 'Hier', STAD.vuurwerk ? 'Lanceer tien kleurrijke 3D-vuurwerkpijlen vanaf de lanceerzuil in de stad.' : 'Lanceer tien kleurrijke 3D-vuurwerkpijlen boven je hoofd.', 'Vuurwerk starten', () => { menu(false); startVuurwerk(); });
  add('Sfeer', 'L', 'Wissel direct tussen Gouden Avondzon, Neon Nacht-Race, Noordse Winter, Mist en de stad zoals hij nu is.', 'Volgende look', () => { menu(false); volgendeLook(); });
  add('Pakketbezorger', `${S.jobs} ${S.jobs === 1 ? 'ronde' : 'rondes'}`, `Haal bij ${game.depots.map(d => d.n).join(' of ')} drie pakketten op en breng ze op tijd naar echte adressen. Botsen kost geld.`, j?.k === 'pak' ? 'Ronde stoppen' : 'Route naar het ophaalpunt', () => { j?.k === 'pak' ? stopJob('Ronde gestopt') : goTo(game.depot.x, game.depot.z, 1); menu(false); }); for (const r of game.races) add(r.naam, S[r.id] ? fmt(S[r.id]) : 'Nog geen tijd', `Een fietsrit van ${(r.len / 1000).toFixed(1).replace('.', ',')} km op tijd, ${r.langs}.`, j?.k === 'fiets' ? 'Rit stoppen' : 'Route naar de start', () => { j?.k === 'fiets' ? stopJob('Rit gestopt') : goTo(r.x, r.z, 1); menu(false); }); for (const k of KLUS) add(k.n, k.stand(), k.wat, j?.id === k.id ? 'Opdracht stoppen' : 'Route naar de start', () => { j?.id === k.id ? stopJob('Opdracht gestopt') : j ? ui.toast('Rond eerst je opdracht af') : goTo(k.x, k.z, 1); menu(false); }); if (game.art.length) add('Kunstroute', `${S.art.length} van ${game.art.length}`, 'Alle kunstwerken uit de gemeentelijke kaart staan paars op de kaart. Zoek ze op.'); if (EGGS.length) add('Geheimen', `${S.eggs.length} van ${EGGS.length}`, 'De stad zit vol grappen en geheimen. Wat je nog mist, staat hieronder als hint.', 'Geincode invoeren', () => { menu(false); setTimeout(() => G.openCode(), 60); }); add('Afgelegd', `${(S.km + S.fiets).toFixed(1).replace('.', ',')} km`, `Waarvan ${S.fiets.toFixed(1).replace('.', ',')} km op de fiets.`); add('Fotodrone', 'P', 'Vlieg vrij rond en bekijk de stad van boven, zonder iets in beeld.', 'Drone starten', () => { menu(false); toggleDrone(); }); $('t-doen').replaceChildren(el('h2', { textContent: 'Te doen' }), D, el('h2', { textContent: 'Geheimen' }), el('ul', { className: 'eggs' }, ...EGGS.map(e => el('li', { className: S.eggs.includes(e[0]) ? 'ok' : '' }, el('b', { textContent: S.eggs.includes(e[0]) ? e[1] : '???' }), el('span', { textContent: e[2] }))))); }
export function menu(v = !open, tab) { if (document.body.classList.contains('start')) return; open = v; $('menu').hidden = !v; document.body.classList.toggle('paused', v); input.enabled = !v; if (v) { input.keep = true; document.exitPointerLock?.(); lists(); if (tab || !document.querySelector('.tab.on')) pick(tab || 'kaart'); V.x = 0; V.z = 0; fitted = false; scherp(pl.x, pl.z); nuUit(); requestAnimationFrame(big); } }
const pick = t => { for (const b of document.querySelectorAll('nav [data-t]')) { b.classList.toggle('on', b.dataset.t === t); $('t-' + b.dataset.t).classList.toggle('on', b.dataset.t === t); } if (t === 'kaart') requestAnimationFrame(big); }; const hourOut = () => { const h = +$('s-hour').value % 24; $('o-hour').textContent = `${String(h | 0).padStart(2, '0')}:${String((h % 1) * 60 | 0).padStart(2, '0')}`; };
/** instellingen bijwerken: in de stand Nu bepaalt de echte stad de tijd en het weer */
const nuUit = () => { $('s-hour').value = G.hour; $('s-sz').value = live.aan ? 'nu' : G.set.sz; $('s-wx').value = live.aan ? '' : G.set.wx; hourOut(); const e = $('s-live'); e.hidden = !live.aan; if (live.aan) e.textContent = liveTekst(); };
export const loadSet = () => {
  const desk = typeof window !== 'undefined' && window.NG_DESKTOP;
  G.desktop = !!desk;
  const defQ = G.mobile ? 'laag' : desk ? (navigator.gpu && (navigator.hardwareConcurrency || 4) >= 8 ? 'ultra' : 'hoog') : (!navigator.gpu && (navigator.hardwareConcurrency || 4) <= 4 ? 'laag' : 'middel');
  G.set = { vol: .7, muz: .6, sens: 1, inv: false, clock: true, wx: '', sz: 'nu', dyn: true, perf: false, crowd: 1, politie: true, rust: !!matchMedia?.('(prefers-reduced-motion:reduce)').matches, q: defQ };
  try { Object.assign(G.set, JSON.parse(localStorage.getItem('opencity-set') || localStorage.getItem('nieuwegein-set') || localStorage.getItem('nieuwegein-1km-set') || '{}')); } catch {}
  if (!G.set.v) { G.set.v = 2; G.set.sz = 'nu'; }
  if (G.set.v < 3) { G.set.v = 3; G.set.view = 'top'; } // bovenaf is de gewone kijk
  if (!['laag', 'middel', 'hoog', 'ultra'].includes(G.set.q)) G.set.q = defQ;
}; export const saveSet = () => { try { localStorage.setItem('opencity-set', JSON.stringify(G.set)); } catch {} };
/** een zachte tik bij elke knop in een menu */ const tikGeluid = () => document.addEventListener('click', e => { if (e.target.closest?.('button, summary, [role=radio], .chk input') && !e.target.closest('#touch, #play, #modes')) sfx.menu?.(); }, true);
export function initUI(onQ, W0) { tikGeluid(); import('./groei/groei.js').then(m => m.start()).catch(e => console.error('logboek', e)); /* los geladen: gaat daar iets mis, dan speelt de rest gewoon door */ halten = W0?.haltes || []; const zi = $('zoek-in'); if (!STAD.ov && !halten.length) zi.placeholder = 'Winkel, straat of plek'; zi.oninput = zoek; zi.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('treffers').querySelector('button')?.click(); if (e.key === 'Escape') { zi.value = ''; zoek(); zi.blur(); } }; for (const b of document.querySelectorAll('nav [data-t]')) b.onclick = () => pick(b.dataset.t); $('back').onclick = () => menu(false); $('nav-mp').onclick = () => { menu(false); G.losMuis?.(); G.toggleMp?.(true); }; $('noway').onclick = () => { if (!game.job) setWay(null); big(); }; const s = G.set, bind = (id, k, f) => { const e = $(id), c = e.type === 'checkbox'; c ? e.checked = s[k] : e.value = s[k]; e.oninput = () => { s[k] = c ? e.checked : e.type === 'range' ? +e.value : e.value; saveSet(); f?.(s[k]); }; }; bind('s-clock', 'clock'); if (s.toetsen === undefined) s.toetsen = true; bind('s-toetsen', 'toetsen', () => help(0)); { const B = [...document.querySelectorAll('#s-wie [data-w]')]; G.wieUit = v => B.forEach(b => b.setAttribute('aria-pressed', (b.dataset.w === 'vrouw') === v)); for (const b of B) b.onclick = () => G.speelAls?.(b.dataset.w); $('s-kleed').onclick = () => G.speelAls?.(document.querySelector('#s-wie [aria-pressed=true]').dataset.w, true); } bind('s-wx', 'wx', v => { G.eigenTijd(); if (v) setWeather(v, true); }); bind('s-sz', 'sz', v => { G.kiesTijd(v); nuUit(); }); bind('s-q', 'q', onQ); bind('s-dyn', 'dyn'); bind('s-perf', 'perf', v => { const pe = $('perf'); if (pe) pe.hidden = !v; }); bind('s-crowd', 'crowd', v => G.crowd = v); bind('s-vol', 'vol', setVol); bind('s-muz', 'muz'); bind('s-sens', 'sens'); bind('s-inv', 'inv'); bind('s-rust', 'rust'); { const t = v => document.documentElement.style.setProperty('--tekst', v || 1); if (!s.tekst) s.tekst = 1; bind('s-tekst', 'tekst', v => t(+v)); t(+s.tekst); } toetsenMenu($('eigen-toetsen'), saveSet, () => help(0));
  const pe = $('perf'); if (pe) pe.hidden = !s.perf;
  G.onPad = (on, name) => ui.toast(on ? `Controller verbonden: ${name.slice(0, 34)}` : 'Controller losgekoppeld', 'pad');
  // Live Voertuig-Tuner (F4, geïnspireerd op CodingFreeze/Fable_GTA)
  const tun = $('tuner'), tKeys = ['power', 'topSpeed', 'grip', 'drift', 'suspension'];
  const syncTuner = () => {
    for (const k of tKeys) { const inp = $('ti-' + k), out = $('to-' + k); if (inp) inp.value = handling[k]; if (out) out.textContent = Math.round(handling[k] * 100) + '%'; }
    const gIn = $('ti-grav'), gOut = $('to-grav'); if (gIn) gIn.value = G.grav || 1; if (gOut) gOut.textContent = (G.grav || 1).toFixed(1) + 'g';
    for (const b of $('tun-drive').children) b.classList.toggle('on', b.dataset.d === handling.drive);
  };
  if (tun) {
    $('tun-presets').replaceChildren(...Object.entries(HANDLING_PRESETS).map(([id, p]) => el('button', { type: 'button', textContent: p.naam, onclick() { applyHandlingPreset(id); syncTuner(); ui.toast(`Handling: ${p.naam}`); } })));
    $('tun-drive').replaceChildren(...['awd', 'rwd', 'fwd'].map(d => { const b = el('button', { type: 'button', textContent: d.toUpperCase(), onclick() { setHandling({ drive: d }); syncTuner(); } }); b.dataset.d = d; return b; }));
    for (const k of tKeys) { const inp = $('ti-' + k); if (inp) inp.oninput = () => { setHandling({ [k]: +inp.value }); syncTuner(); }; }
    const gIn = $('ti-grav'); if (gIn) gIn.oninput = () => { G.grav = +gIn.value; syncTuner(); };
    const sPol = $('s-politie'); if (sPol) { sPol.checked = s.politie !== false; sPol.oninput = () => { s.politie = sPol.checked; saveSet(); G.setPolitieEnabled?.(s.politie, true); }; }
  for (const b of $('tun-heat')?.querySelectorAll('button[data-h]') || []) b.onclick = () => { const h = +b.dataset.h; if (h === 0) resetPolitie(); else { G.setPolitieEnabled?.(true, false); heatUp(h, `${h} sterren`); } };
  const tpOff = $('tun-pol-off'); if (tpOff) tpOff.onclick = () => G.setPolitieEnabled?.(false, true);
    const tsBtn = $('tun-slow'); if (tsBtn) tsBtn.onclick = () => G.slowMo?.(.38, 1.4);
    const tmBtn = $('tun-missie'); if (tmBtn) tmBtn.onclick = () => { tun.hidden = true; triggerMissie(); };
    $('tun-close').onclick = () => { tun.hidden = true; };
    $('tun-reset').onclick = () => { applyHandlingPreset('standaard'); syncTuner(); ui.toast('Handling gereset'); };
    $('tun-json').onclick = () => { navigator.clipboard?.writeText(JSON.stringify(handling, null, 2)).then(() => ui.toast('Handling JSON gekopieerd!')).catch(() => ui.toast('Kopiëren mislukt')); };
    syncTuner();
  }
  const stBtn = $('s-tuner'); if (stBtn) stBtn.onclick = () => { menu(false); if (tun) { tun.hidden = false; syncTuner(); } };
  G.toggleTuner = () => { if (!tun) return; tun.hidden = !tun.hidden; if (!tun.hidden) syncTuner(); };
  // Multiplayer HUD & Room Manager popover (U)
  const mpPill = $('mp-pill'), mpPop = $('mp-pop'), mpStatus = $('mp-status'), mpName = $('mp-name'), mpCode = $('mp-code'), mpTog = $('mp-toggle');
  const syncMp = info => {
    if (!mpPill || !info) return;
    mpPill.classList.toggle('on', info.connected && !info.isPrivate);
    mpPill.classList.toggle('priv', info.connected && info.isPrivate);
    mpPill.classList.toggle('wait', !!info.connecting);
    const genodigd = !info.connected && !info.connecting && new URLSearchParams(location.search).has('room'); /* uitnodigingslink terwijl samen spelen uit staat: laat zien waar het aan kan */
    mpPill.lastElementChild.textContent = genodigd ? 'Uitnodiging' : `${info.count} spelers`; mpPill.hidden = !genodigd && (!info.connected || info.count < 2);
    if (mpStatus) mpStatus.textContent = info.connecting ? 'Zoeken naar kamer met plek…' : !info.connected ? 'Je speelt alleen' : info.isPrivate ? `Privékamer ${info.name}, ${info.count} van ${info.max} spelers` : `Open kamer, ${info.count} van ${info.max} spelers`;
    if (mpTog) mpTog.textContent = info.connected || info.connecting ? 'Verbinding uit' : 'Samen spelen aanzetten';
  };
  G.updateMpUI = syncMp;
  G.toggleMp = force => {
    if (!mpPop) return;
    const showIt = typeof force === 'boolean' ? force : mpPop.hidden;
    mpPop.hidden = !showIt;
    if (showIt) {
      if (mpName && G.mpApi?.getName) mpName.value = G.mpApi.getName();
      if (G.mpApi?.getInfo) syncMp(G.mpApi.getInfo());
    }
  };
  if (mpPill && mpPop) {
    mpPill.onclick = () => G.toggleMp();
    $('mp-close').onclick = () => G.toggleMp(false);
    mpName.onkeydown = e => e.stopPropagation();
    mpName.onchange = () => { if (!G.mpApi) return; G.mpApi.setName(mpName.value); mpName.value = G.mpApi.getName(); /* laat zien wat anderen te zien krijgen */ ui.toast(`Naam opgeslagen: ${mpName.value}`); };
    mpCode.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('mp-join').click(); };
    $('mp-invite').onclick = async () => {
      if (!G.mpApi) return;
      const code = await G.mpApi.invite();
      try { await navigator.clipboard.writeText(location.href); ui.toast(`Link gekopieerd. De kamercode is ${code}`); }
      catch { ui.toast(`Je privékamer heeft code ${code}`); }
    };
    $('mp-join').onclick = async () => {
      const c = mpCode.value.trim(); if (!c || !G.mpApi) return;
      const joined = await G.mpApi.joinPrivate(c);
      mpCode.value = joined;
      ui.toast(`Je bent in kamer ${joined}`);
    };
    $('mp-pub').onclick = async () => { if (!G.mpApi) return; const r = await G.mpApi.joinPublic(); ui.toast('Je bent in de open kamer'); };
    mpTog.onclick = () => { const i = G.mpApi?.getInfo(); if (i && !i.connected && !i.connecting) zetSamen(true); /* de speler kiest er zelf voor, dat wordt onthouden */ G.mpApi?.toggleConnect(); };
    if (G.mpApi?.getInfo) syncMp(G.mpApi.getInfo());
  }
  // Desktop-app integratie (versie, auto-updates, afsluiten)
  if (window.NG_DESKTOP) {
    const D = window.NG_DESKTOP, box = $('desk-box'), ver = $('desk-ver'), chk = $('desk-check'), quit = $('desk-quit'), ban = $('desk-upd'), bTxt = ban.querySelector('span'), bBtn = $('desk-upd-btn');
    box.hidden = false; ver.textContent = `Desktop-app v${D.version || '1.0.0'} · ${D.platform || ''}`;
    chk.onclick = () => { chk.disabled = true; chk.textContent = 'Controleren...'; D.checkUpdates?.().finally(() => { setTimeout(() => { chk.disabled = false; chk.textContent = 'Op updates controleren'; }, 1200); }); };
    quit.onclick = () => D.quit?.();
    D.onUpdate?.(ev => {
      if (ev.status === 'available') { ban.hidden = false; bTxt.textContent = `Nieuwe versie ${ev.version} beschikbaar, wordt gedownload...`; bBtn.hidden = true; }
      else if (ev.status === 'progress') { ban.hidden = false; bTxt.textContent = `Update downloaden: ${Math.round(ev.percent || 0)}%`; bBtn.hidden = true; }
      else if (ev.status === 'downloaded') { ban.hidden = false; bTxt.textContent = `Versie ${ev.version} klaar om te installeren`; bBtn.hidden = false; bBtn.textContent = 'Herstart & installeer'; bBtn.onclick = () => D.installUpdate?.(); }
      else if (ev.status === 'up-to-date' && ev.manual) { ui.toast(`Je speelt de nieuwste versie (v${D.version})`); }
      else if (ev.status === 'error' && ev.manual) { ui.toast('Kan nu niet op updates controleren'); }
    });
  }
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const syncFs = () => {
    const on = !!fsEl(), fi = $('intro-fs'), sf = $('s-full');
    if (fi) fi.textContent = on ? 'Volledig scherm sluiten' : 'Volledig scherm';
    if (sf) sf.textContent = on ? 'Volledig scherm sluiten' : 'Volledig scherm';
  };
  const toggleFullscreen = () => {
    try {
      if (fsEl()) {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
      } else {
        const el_ = document.documentElement;
        const req = el_.requestFullscreen || el_.webkitRequestFullscreen;
        if (req) {
          const p = req.call(el_);
          p?.catch?.(() => ui.toast('Tik in Safari op Deel → Zet op beginscherm voor volledig scherm', 'fs'));
        } else {
          ui.toast('Tik in Safari op Deel → Zet op beginscherm voor volledig scherm', 'fs');
        }
      }
    } catch { ui.toast('Volledig scherm niet ondersteund in deze browser', 'fs'); }
  };
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  for (const id of ['intro-fs', 's-full']) { const b = $(id); if (b) b.onclick = e => { e.stopPropagation(); toggleFullscreen(); }; }
  const sTouch = $('s-touch');
  if (sTouch) {
    sTouch.checked = G.set.touch ?? G.mobile;
    if (G.set.touch === true) document.body.classList.add('touch');
    else if (G.set.touch === false) document.body.classList.remove('touch');
    sTouch.onchange = () => { G.set.touch = sTouch.checked; saveSet(); document.body.classList.toggle('touch', sTouch.checked); };
  }
  syncFs();
  // Stadskiezer (startscherm & instellingen) + onafhankelijke engine-/stadsupdates
  const populateCities = async () => {
    const cities = await listAvailableCities();
    const sk = $('stad-kies'), ss = $('s-stad');
    const fill = sel => {
      if (!sel) return;
      sel.replaceChildren(...cities.map(c => el('option', { value: c.id, textContent: c.naam || c.id })), el('option', { value: '+', textContent: 'Een andere plek…' }));
      if (cities.some(c => c.id === STAD_ID)) sel.value = STAD_ID;
      sel.onchange = () => {
        const next = sel.value;
        if (!next || next === STAD_ID) return; if (next === '+') { sel.value = STAD_ID; import('../engine/maak/live.js').then(m => m.kiesPlek()); return; }
        const u = new URL(location.href); u.searchParams.set('stad', next); for (const k of ['stadUrl', 'plek', 'naam', 'km', 'opnieuw']) u.searchParams.delete(k); location.href = u.toString();
      };
    };
    fill(sk); fill(ss);
    if (sk) sk.hidden = false; $('s-stad-rij').hidden = false;
  };
  populateCities();
  const uVer = $('upd-ver'), uMsg = $('upd-msg'), uEng = $('upd-engine'), uStad = $('upd-stad'), uApply = $('upd-apply'), uUrl = $('upd-pack-url'), uBtn = $('upd-pack-btn'), uMUrl = $('upd-mode-url'), uMBtn = $('upd-mode-btn'), uLijst = $('upd-lijst');
  const renderInstalledLists = async () => {
    if (!uLijst) return;
    const rows = [];
    try {
      const cities = (await listAvailableCities()).filter(c => c.bronPakket === 'pakket' || c.bronPakket === 'desktop');
      for (const c of cities) {
        const del = el('button', { type: 'button', textContent: 'Verwijder' });
        del.onclick = async () => {
          del.disabled = true;
          await removeCityPack(c.id);
          await populateCities();
          await renderInstalledLists();
          ui.toast(`Stadspakket ${c.naam || c.id} verwijderd`);
        };
        rows.push(el('div', { className: 'upd-item' }, el('span', { textContent: `Stad: ${c.naam || c.id} (v${c.versie || '1.0.0'})` }), del));
      }
    } catch {}
    for (const m of alleExtraModi()) {
      const play = el('button', { type: 'button', textContent: 'Spelen' });
      play.onclick = () => { G.switchMode?.(m.id); ui.menu?.(false); };
      const del = el('button', { type: 'button', textContent: 'Verwijder' });
      del.onclick = async () => {
        del.disabled = true;
        await verwijderModus(m.id);
        G.verversModi?.();
        await renderInstalledLists();
        ui.toast(`Spelmodus ${m.naam} verwijderd`);
      };
      rows.push(el('div', { className: 'upd-item' }, el('span', { textContent: `Modus: ${m.naam} (v${m.versie || '1.0.0'})` }), play, del));
    }
    uLijst.replaceChildren(...rows);
  };
  renderInstalledLists();
  const prevVervers = G.verversModi;
  if (typeof prevVervers === 'function') {
    const both = () => { prevVervers(); renderInstalledLists(); };
    G.verversModi = both;
    zetModiVervers(both);
  }
  laadEngineInfo().then(info => { if (uVer) uVer.textContent = `${info.naam || 'Openworld Engine'} v${info.versie} · Stad: ${STAD.naam} v${STAD.versie || '1.0.0'}`; });
  const toonApply = (label, fn) => {
    if (!uApply) return;
    uApply.textContent = label;
    uApply.hidden = false;
    uApply.onclick = fn;
  };
  if (uEng) uEng.onclick = async () => {
    uEng.disabled = true;
    const r = await checkEngineUpdate();
    if (uMsg) uMsg.textContent = r.bericht;
    ui.toast(r.bericht);
    if (r.updateBeschikbaar) {
      toonApply(`Engine bijwerken (v${r.nieuw})`, async () => {
        uApply.disabled = true;
        if (uMsg) uMsg.textContent = 'Engine bijwerken…';
        await applyEngineUpdate();
      });
    } else if (uApply) uApply.hidden = true;
    uEng.disabled = false;
  };
  if (uStad) uStad.onclick = async () => {
    uStad.disabled = true;
    const r = await checkCityUpdate(STAD);
    if (uMsg) uMsg.textContent = r.bericht;
    ui.toast(r.bericht);
    if (r.updateBeschikbaar && r.url) {
      toonApply(`Stad bijwerken (v${r.nieuw})`, async () => {
        uApply.disabled = true;
        try {
          await applyCityUpdate(STAD, r.url, (a, b) => { if (uMsg) uMsg.textContent = `Bijwerken: ${a} van ${b} bestanden`; });
        } catch (err) {
          if (uMsg) uMsg.textContent = `Mislukt: ${err?.message || err}`;
          uApply.disabled = false;
        }
      });
    } else if (uApply) uApply.hidden = true;
    uStad.disabled = false;
  };
  if (uBtn && uUrl) {
    uUrl.onkeydown = e => e.stopPropagation();
    uBtn.onclick = async () => {
      const url = uUrl.value.trim(); if (!url) return;
      uBtn.disabled = true; if (uMsg) uMsg.textContent = 'Stadspakket ophalen…';
      try {
        const res = await installCityPack(url, (a, b, f) => { if (uMsg) uMsg.textContent = `Pakket laden (${a}/${b}): ${f}`; });
        if (uMsg) uMsg.textContent = `Stad ${res.id} geïnstalleerd!`;
        await populateCities();
        await renderInstalledLists();
        ui.toast(`Stadspakket ${res.id} staat klaar`);
      } catch (err) {
        if (uMsg) uMsg.textContent = `Mislukt: ${err?.message || err}`;
      } finally { uBtn.disabled = false; }
    };
  }
  if (uMBtn && uMUrl) {
    uMUrl.onkeydown = e => e.stopPropagation();
    uMBtn.onclick = async () => {
      const url = uMUrl.value.trim(); if (!url) return;
      uMBtn.disabled = true; if (uMsg) uMsg.textContent = 'Spelmodus ophalen…';
      try {
        const res = await installeerModusPakket(url);
        G.verversModi?.();
        await renderInstalledLists();
        if (uMsg) uMsg.textContent = `Spelmodus "${res.def.naam}" toegevoegd!`;
        ui.toast(`Nieuwe spelmodus: ${res.def.naam}`);
      } catch (err) {
        if (uMsg) uMsg.textContent = `Mislukt: ${err?.message || err}`;
      } finally { uMBtn.disabled = false; }
    };
  }
  $('s-hour').oninput = e => { G.eigenTijd(); G.hour = +e.target.value % 24; hourOut(); nuUit(); }; let rs = 0; $('s-reset').onclick = e => { if (!rs) { rs = 1; e.target.textContent = 'Zeker weten? Klik nog eens'; setTimeout(() => { rs = 0; e.target.textContent = 'Voortgang wissen'; }, 4000); return; } reset(); roep('voortgangWissen'); ui.money(0); lists(); e.target.textContent = 'Gewist'; };
  $('keys').replaceChildren(...[['W A S D', 'Lopen, rijden en fietsen. Pijltjes werken ook'], ['Muis', 'Rondkijken. Klik in beeld om de muis vast te zetten'], ['Shift', 'Rennen, harder trappen, of Nitro in de auto'], ['Spatie', 'Springen; in de auto handrem en driften'], ['E', 'In- en uitstappen, iets kopen of lezen, een opdracht, fontein, vuurwerk of straatrace starten'], ['G', 'Taxi rijden of ermee stoppen (in de auto)'], ['N', 'Telefoonmissie ontvangen (kies 1 of 2)'], ['B', 'Te voet: verrekijker (4x–12x). In de auto: lakkleur wisselen'], ['K', 'Auto rechtzetten op de dichtstbijzijnde weg'], ['Y', 'Wisselen tussen man en vrouw. Meer kleding kies je bij Instellingen'], ['L', 'Volgende sfeer (avondzon, neon-nacht, winter, mist)'], ['V', 'Wisselen tussen van buiten en uit eigen ogen'], ['1 2 3', 'Beeldstijl: op straat, bovenaf of miniatuur. Tab gaat naar de volgende'], ['Z X', 'Bovenaf en miniatuur: het beeld draaien. Met het muiswiel zoom je'], ['I', 'Keuzes bij het spel: andere lijn, auto, baan of vliegtuig'], ['M', 'Kaart'], ['U', 'Samen spelen: kamers, vrienden uitnodigen en je naam'], ['H', 'Claxon, sirene (politieauto), fietsbel of trambel. Te voet: iemand groeten'], ['Q', 'Volgende radiozender in de auto'], ['C', 'Geincode invoeren'], ['T', 'Twee uur later'], ['R', 'Ander weer'], ['J', 'Volgend seizoen'], ['P', 'Fotodrone: vrij vliegen, C is omlaag'], ['O', 'Schermbeeld zonder tekst'], ['F2', 'Logboek: niveau, prestaties en wat je vandaag kunt doen'], ['F3', 'Prestatie-info (FPS, GPU, tegelworkers) tonen/verbergen'], ['F4', 'Live Voertuig-Tuner (AWD/RWD/FWD, drift, grip, vering)'], ['Esc', 'Menu en pauze'], ['Controller', 'Xbox / PlayStation: Sticks bewegen/kijken, RT/LT gas/rem, A handrem, B/L3 nitro, Y instappen, X camera, RB claxon, LB radio, D-Pad missie/look/lak/herstel']].flatMap(([k, d]) => [el('dt', {}, ...k.split(' ').filter(Boolean).map(q => el('kbd', { textContent: uitlegToets(q) }))), el('dd', { textContent: d })])); ui.money(S.euro);
  const c = $('big'); let dr = null, mv = 0; const at = e => { const r = c.getBoundingClientRect(), d = c.width / r.width; return [((e.clientX - r.left) * d - c.width / 2) / V.k + V.x, ((e.clientY - r.top) * d - c.height / 2) / V.k + V.z]; }; c.onpointerdown = e => { dr = [e.clientX, e.clientY]; mv = 0; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (!dr) return; const d = c.width / c.clientWidth; V.x = clamp(V.x - (e.clientX - dr[0]) * d / V.k, GEB.x, GEB.x + GEB.w); V.z = clamp(V.z - (e.clientY - dr[1]) * d / V.k, GEB.z, GEB.z + GEB.h); mv += Math.abs(e.clientX - dr[0]) + Math.abs(e.clientY - dr[1]); dr = [e.clientX, e.clientY]; big(); }; c.onpointerup = e => { if (dr && mv < 6) { const [x, z] = at(e); if (game.job) ui.toast('Tijdens een opdracht wijst de route al de weg'); else if (rand(x, z) > 0) goTo(x, z, 1); setTimeout(big, 60); setTimeout(big, 1500); } dr = null; }; c.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = at(e), k = V.k; V.k = clamp(V.k * Math.exp(-e.deltaY * .0015), .1, 6); V.x = x + (V.x - x) * k / V.k; V.z = z + (V.z - z) * k / V.k; big(); }, { passive: false }); addEventListener('resize', () => { fitted = false; big(); }); }

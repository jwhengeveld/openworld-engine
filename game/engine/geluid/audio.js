// Het geluid per beeld: motor, wind, regen, stad en wat er om je heen gebeurt.
import { G, clamp, lerp, overdekt } from '../kern/core.js';
import { stapVoorbij } from './voorbij.js';
import { heeftMotor, stapMotor } from './motor.js';
import { lus, stapMuziek, muziekAan } from './klank.js';
import { akoestiek } from './akoestiek.js';
import { tune, station, playRadio } from './radio.js';
import { out, ac, klinkG, klinkF, bandG, bandF, gierG, eng, eg, ef, e2, rainG, windG, humG, tyreG, tyreF, roadG, sirO, sirG, sirF, nitroG, nitroO, nitroOG, turboO, turboG, rotorG, rotorBodyO, rotorBodyG, jetWhineO, jetWhineG, jetRoarG, jetRoarF } from './installatie.js';
import { sfx, tone } from './effecten.js';
import { dakG, binnen } from './binnenklank.js';
export { initAudio, demp } from './installatie.js';
export { sfx } from './effecten.js';

export { akoestiek };
let birdT = 3, sirPh = 0;
/** zet het totale geluidsvolume op v */
export const setVol = v => { if (out) out.gain.value = v; };
/** het spel is gestopt: helemaal stil */
export const geluidUit = () => setVol(0);
export { tune, station };
// ---------- opnames: elk geluid hieronder speelt de opname als die er is en anders de berekende klank erboven
export const GRAS = [10, 11, 12, 13, 23];
/** omroep met de spraakstem van het apparaat, alleen als er een Nederlandse is */
export function speak(t) { try { const s = window.speechSynthesis; if (!s || !ac || G.set.vol < .05 || G.set.stem === false) return; const v = s.getVoices().find(v => /^nl/i.test(v.lang)); if (!v) return; const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.volume = Math.min(1, G.set.vol); u.rate = .96; s.cancel(); s.speak(u); } catch {} }
const dv = o => akoestiek(o.x, o.y ?? 1.2, o.z, { refDist: 16, maxDist: 65 }).gain;
G.honk = o => sfx.horn(dv(o));
G.bell = o => { if (dv(o) > .2) sfx.bell(); };
G.tramBell = t => { const v = dv(t.m[1]); if (v > .02) sfx.tram(v); };
/** stemt elk beeld motor, wind, regen en stadsgeluid af op de situatie */
export function updateAudio(dt, pl, W) { if (!ac) return; playRadio(dt, pl.mode === 'car' && !muziekAan()); const k = Math.min(1, dt * 6), S = (g, v) => { g.gain.value = lerp(g.gain.value, v, k); }; const hal = pl.mode === 'car' || pl.mode === 'tram' ? 0 : G.halIn ?? (overdekt(G.eye.x, G.eye.z, G.eye.y) ? 1 : 0); const nat = W.rain * (1 - (G.snow || 0)), sch = pl.mode === 'car' || pl.mode === 'tram' ? .92 : Math.max(hal, G.schuil || 0); /* regen: open lucht tegenover getik op een dak */ S(dakG, nat * .055 * sch); S(rainG, nat * .11 * (1 - sch * .86)); S(windG, (.012 + W.wind * .035) * (1 - hal * .85) + (pl.mode === 'bike' ? Math.abs(pl.v) * .004 : 0) + (pl.mode === 'drone' ? .02 + (G.droneGeluid || 0) * .05 : 0)); S(humG, .05 * (1 - G.night * .5) * (1 - hal * .7)); binnen(dt, pl, hal); const car = pl.mode === 'car', v = Math.abs(pl.v); S(roadG, car ? Math.min(.16, v * .0055) : 0); const glij = car ? clamp(pl.skid || 0, 0, 1) * (pl.off ? .25 : 1 - .6 * (G.wet || 0)) : 0, tril = Math.sin(G.time * 31) * 22 + Math.sin(G.time * 47.3) * 16; S(tyreG, glij * .15); tyreF.frequency.value = 780 + v * 7 + tril; S(bandG, glij * glij * .10); bandF.frequency.value = 1420 + v * 11 + tril * 2.1;
  { const stenen = car && !pl.fly && [2, 5, 6, 14].includes(pl.gc) ? 1 : 0; S(klinkG, car && !pl.fly ? clamp(v / 16, 0, 1) * (pl.off ? .30 : stenen ? .24 : .05) : 0); klinkF.frequency.value = pl.off ? 70 : clamp(v * 9, 40, 210); S(gierG, car ? clamp((v - 14) / 40, 0, 1) ** 1.6 * (pl.fp ? .035 : .06) : 0); }
  stapMotor(dt, pl, sfx);
  if (car && heeftMotor()) S(eg, 0); else if (car) { const rpm = 850 + clamp(pl.rpm || .2, .15, 1) * 4400 + (pl.thr || 0) * 350, f = rpm / 60 * 1.9 * (pl.nitroOn ? 1.22 : 1); eng.frequency.value = lerp(eng.frequency.value, f, k); e2.frequency.value = eng.frequency.value * .5; ef.frequency.value = 180 + (pl.thr || 0) * 650 + rpm * .12 + (pl.nitroOn ? 520 : 0); S(eg, .065 + (pl.thr || 0) * .085 + (pl.rpm || 0) * .035 + (pl.nitroOn ? .055 : 0)); } else if (pl.mode === 'drone') { const q = G.droneGeluid || 0, f = 205 + q * 90 + Math.sin(G.time * 5.3) * 3; eng.frequency.value = lerp(eng.frequency.value, f, k); e2.frequency.value = f * 1.012; ef.frequency.value = 900 + q * 700; S(eg, .012 + q * .018); } else if (pl.mode === 'plane') { const L = G.vlucht || {}, g = L.gas ?? .5, jet = L.soort === 'jet', hl = L.soort === 'heli', b = pl.nitroOn ? 1 : 0, f = jet ? 38 + v * .22 : hl ? 52 : (L.soort === 'biplane' ? 44 : 74) * (.72 + g * .4 + b * .16); eng.frequency.value = lerp(eng.frequency.value, f, k * .5); e2.frequency.value = f * (jet ? 1.503 : .5); ef.frequency.value = jet ? 200 + g * 260 + b * 500 : hl ? 160 + g * 180 : 260 + g * 520 + b * 300; S(eg, hl ? 0 : jet ? .055 + b * .06 : .085 + g * .05 + b * .03); S(windG, jet ? clamp(.07 + g * .06 + b * .12, 0, .26) : clamp(.02 + v * .0011, 0, .1)); S(gierG, jet ? .018 + g * .025 : 0); } else S(eg, 0);
  if (rotorG) { const L = G.vlucht || {}, plHeli = pl.mode === 'plane' && L.soort === 'heli', rv = plHeli ? .14 + (L.gas ?? .5) * .09 + (pl.nitroOn ? .05 : 0) : clamp(G.heliVol || 0, 0, 1) * .11; S(rotorG, rv); S(rotorBodyG, rv * .34); rotorBodyO.frequency.value = lerp(rotorBodyO.frequency.value, plHeli ? 48 + (L.gas ?? .5) * 14 : 52, k); }
  if (jetWhineG) { const L = G.vlucht || {}, jetOn = pl.mode === 'plane' && L.soort === 'jet', g = L.gas ?? .5, b = pl.nitroOn ? 1 : 0; S(jetWhineG, jetOn ? .018 + g * .026 + b * .02 : 0); jetWhineO.frequency.value = lerp(jetWhineO.frequency.value, 1100 + g * 1400 + b * 500, k); S(jetRoarG, jetOn ? .04 + g * .09 + b * .16 : 0); jetRoarF.frequency.value = 220 + g * 260 + b * 240; }
  if (nitroG) { const nOn = car && pl.nitroOn ? 1 : 0; S(nitroG, nOn * .14); S(nitroOG, nOn * .045); nitroO.frequency.value = lerp(nitroO.frequency.value, nOn ? 240 + v * 12 : 160, k); }
  if (turboG) { const trb = car && !heeftMotor() && (pl.nitroOn || (pl.rpm || 0) > .72 && (pl.thr || 0) > .3) ? clamp(((pl.rpm || 0) - .68) * 2.5 + (pl.nitroOn ? .5 : 0), 0, 1) : 0; S(turboG, trb * .022); turboO.frequency.value = lerp(turboO.frequency.value, 950 + (pl.rpm || 0) * 1450 + (pl.nitroOn ? 350 : 0), k); }
  stapVoorbij(dt, pl, G.rijdend, car || pl.mode === 'tram' ? (pl.fp || pl.mode === 'tram' ? .9 : .55) : hal); stapMuziek(dt); lus('nitrolus', car && pl.nitroOn ? .34 : 0, 1 + clamp(v / 90, 0, .5));
  if (sirG) { const sv = clamp(G.sireneVol || 0, 0, 1); sirPh += dt / .92; const hi = (sirPh % 1) < .5 ? 500 : 375; sirO.frequency.value = lerp(sirO.frequency.value, hi, Math.min(1, dt * 36)); sirF.frequency.value = hi * 2.1; S(sirG, sv * .085); }
  birdT -= dt; if (birdT < 0) { birdT = 1.5 + Math.random() * 6; if (G.night < .3 && W.rain < .3 && pl.mode !== 'tram' && hal < .5) { const b = 2300 + Math.random() * 2300, n = 2 + Math.random() * 5 | 0; for (let i = 0; i < n; i++) tone(b * (1 + Math.random() * .2), .07 + Math.random() * .08, .016, 'sine', b * (.8 + Math.random() * .5), i * (.10 + Math.random() * .05)); } } }

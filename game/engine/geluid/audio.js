// Het geluid per beeld: motor, wind, regen, stad en wat er om je heen gebeurt.
import { G, clamp, lerp, overdekt, inGarage, inKelder } from '../kern/core.js';
import { inside } from '../wereld/binnen.js';
import { regenPlek, regenKlank } from './regenklank.js';
import { stoeprand } from './botsklank.js';
import { taal } from '../kern/taal/taal.js';
import { stapVoorbij } from './voorbij.js';
import { heeftMotor, stapMotor } from './motor.js';
import { lus, stapMuziek, muziekAan } from './klank.js';
import { akoestiek } from './akoestiek.js';
import { tune, station, playRadio } from './radio.js';
import {
  out,
  ac,
  klinkG,
  klinkF,
  bandG,
  bandF,
  gierG,
  eng,
  eg,
  ef,
  e2,
  rainG,
  regenDof,
  windG,
  humG,
  tyreG,
  tyreF,
  roadG,
  sirO,
  sirG,
  sirF,
  nitroG,
  nitroO,
  nitroOG,
  turboO,
  turboG,
  rotorG,
  rotorBodyO,
  rotorBodyG,
  jetWhineO,
  jetWhineG,
  jetRoarG,
  jetRoarF,
} from './installatie.js';
import { sfx, tone } from './effecten.js';
import { dakG, binnen, opStraat } from './binnenklank.js';
import { stapOmgeving } from './omgevingsklank.js';
export { initAudio, demp } from './installatie.js';
export { sfx } from './effecten.js';

export { akoestiek };
let birdT = 3,
  sirPh = 0;
/** zet het totale geluidsvolume op v */
export const setVol = v => {
  if (out) out.gain.value = v;
};
/** het spel is gestopt: helemaal stil */
export const geluidUit = () => setVol(0);
export { tune, station };
// ---------- opnames: elk geluid hieronder speelt de opname als die er is en anders de berekende klank erboven
export const GRAS = [10, 11, 12, 13, 23];
/** omroep met de spraakstem van het apparaat, alleen als er een Nederlandse is */
export function speak(t) {
  try {
    const s = window.speechSynthesis;
    if (!s || !ac || G.set.vol < 0.05 || G.set.stem === false) return;
    const v = s.getVoices().find(v => v.lang.toLowerCase().startsWith(taal()));
    if (!v) return;
    const u = new SpeechSynthesisUtterance(t);
    u.voice = v;
    u.lang = v.lang;
    u.volume = Math.min(1, G.set.vol);
    u.rate = 0.96;
    s.cancel();
    s.speak(u);
  } catch {}
}
const dv = o => akoestiek(o.x, o.y ?? 1.2, o.z, { refDist: 16, maxDist: 65 }).gain;
G.honk = o => opStraat(() => sfx.horn(dv(o)));
G.bell = o => {
  if (dv(o) > 0.2) opStraat(() => sfx.bell());
};
G.tramBell = t => {
  const v = dv(t.m[1]);
  if (v > 0.02) opStraat(() => sfx.tram(v));
};
/** stemt elk beeld motor, wind, regen en stadsgeluid af op de situatie */
export function updateAudio(dt, pl, W) {
  if (!ac) return;
  stapOmgeving(dt, pl);
  stoeprand(pl);
  playRadio(dt, pl.mode === 'car' && !muziekAan());
  const k = Math.min(1, dt * 6),
    S = (g, v) => {
      g.gain.value = lerp(g.gain.value, v, k);
    };
  const hal = pl.mode === 'car' || pl.mode === 'tram' ? 0 : (G.halIn ?? (overdekt(G.eye.x, G.eye.z, G.eye.y) ? 1 : 0));
  /* regen: waar de speler staat telt, niet waar de camera hangt (bovenaf hangt die boven het dak) */
  const y = pl.y + 0.5,
    plek = regenPlek({
      mode: pl.mode,
      kamer: inside.on || inKelder(pl.x, pl.z, y),
      garage: inGarage(pl.x, pl.z, y),
      dak: overdekt(pl.x, pl.z, y),
    }),
    regen = regenKlank(plek, G.set.regenKlank === false ? 0 : W.rain * (1 - (G.snow || 0)), G.schuil || 0),
    r = Math.min(1, dt * 3),
    R = (p, v) => {
      p.value = lerp(p.value, v, r);
    };
  R(dakG.gain, regen.tik);
  R(rainG.gain, regen.open);
  R(regenDof.frequency, regen.hz);
  G.regenKlank = { plek, open: rainG.gain.value, tik: dakG.gain.value, hz: regenDof.frequency.value };
  S(
    windG,
    (0.012 + W.wind * 0.035) * (plek === 'binnen' ? 0.08 : plek === 'onderdak' ? 0.15 : 1 - hal * 0.85) +
      (pl.mode === 'bike' ? Math.abs(pl.v) * 0.004 : 0) +
      (pl.mode === 'drone' ? 0.02 + (G.droneGeluid || 0) * 0.05 : 0)
  );
  S(humG, 0.05 * (1 - G.night * 0.5) * (1 - hal * 0.7));
  binnen(dt, pl, hal);
  const car = pl.mode === 'car',
    v = Math.abs(pl.v);
  S(roadG, car ? Math.min(0.16, v * 0.0055) : 0);
  const glij = car ? clamp(pl.skid || 0, 0, 1) * (pl.off ? 0.25 : 1 - 0.6 * (G.wet || 0)) : 0,
    tril = Math.sin(G.time * 31) * 22 + Math.sin(G.time * 47.3) * 16;
  S(tyreG, glij * 0.15);
  tyreF.frequency.value = 780 + v * 7 + tril;
  S(bandG, glij * glij * 0.1);
  bandF.frequency.value = 1420 + v * 11 + tril * 2.1;
  {
    const stenen = car && !pl.fly && [2, 5, 6, 14].includes(pl.gc) ? 1 : 0;
    S(klinkG, car && !pl.fly ? clamp(v / 16, 0, 1) * (pl.off ? 0.3 : stenen ? 0.24 : 0.05) : 0);
    klinkF.frequency.value = pl.off ? 70 : clamp(v * 9, 40, 210);
    S(gierG, car ? clamp((v - 14) / 40, 0, 1) ** 1.6 * (pl.fp ? 0.035 : 0.06) : 0);
  }
  stapMotor(dt, pl, sfx);
  if (car && heeftMotor()) S(eg, 0);
  else if (car) {
    const rpm = 850 + clamp(pl.rpm || 0.2, 0.15, 1) * 4400 + (pl.thr || 0) * 350,
      f = (rpm / 60) * 1.9 * (pl.nitroOn ? 1.22 : 1);
    eng.frequency.value = lerp(eng.frequency.value, f, k);
    e2.frequency.value = eng.frequency.value * 0.5;
    ef.frequency.value = 180 + (pl.thr || 0) * 650 + rpm * 0.12 + (pl.nitroOn ? 520 : 0);
    S(eg, 0.065 + (pl.thr || 0) * 0.085 + (pl.rpm || 0) * 0.035 + (pl.nitroOn ? 0.055 : 0));
  } else if (pl.mode === 'drone') {
    const q = G.droneGeluid || 0,
      f = 205 + q * 90 + Math.sin(G.time * 5.3) * 3;
    eng.frequency.value = lerp(eng.frequency.value, f, k);
    e2.frequency.value = f * 1.012;
    ef.frequency.value = 900 + q * 700;
    S(eg, 0.012 + q * 0.018);
  } else if (pl.mode === 'plane') {
    const L = G.vlucht || {},
      g = L.gas ?? 0.5,
      jet = L.soort === 'jet',
      hl = L.soort === 'heli',
      b = pl.nitroOn ? 1 : 0,
      f = jet ? 38 + v * 0.22 : hl ? 52 : (L.soort === 'biplane' ? 44 : 74) * (0.72 + g * 0.4 + b * 0.16);
    eng.frequency.value = lerp(eng.frequency.value, f, k * 0.5);
    e2.frequency.value = f * (jet ? 1.503 : 0.5);
    ef.frequency.value = jet ? 200 + g * 260 + b * 500 : hl ? 160 + g * 180 : 260 + g * 520 + b * 300;
    S(eg, hl ? 0 : jet ? 0.055 + b * 0.06 : 0.085 + g * 0.05 + b * 0.03);
    S(windG, jet ? clamp(0.07 + g * 0.06 + b * 0.12, 0, 0.26) : clamp(0.02 + v * 0.0011, 0, 0.1));
    S(gierG, jet ? 0.018 + g * 0.025 : 0);
  } else S(eg, 0);
  if (rotorG) {
    const L = G.vlucht || {},
      plHeli = pl.mode === 'plane' && L.soort === 'heli',
      rv = plHeli ? 0.14 + (L.gas ?? 0.5) * 0.09 + (pl.nitroOn ? 0.05 : 0) : clamp(G.heliVol || 0, 0, 1) * 0.11;
    S(rotorG, rv);
    S(rotorBodyG, rv * 0.34);
    rotorBodyO.frequency.value = lerp(rotorBodyO.frequency.value, plHeli ? 48 + (L.gas ?? 0.5) * 14 : 52, k);
  }
  if (jetWhineG) {
    const L = G.vlucht || {},
      jetOn = pl.mode === 'plane' && L.soort === 'jet',
      g = L.gas ?? 0.5,
      b = pl.nitroOn ? 1 : 0;
    S(jetWhineG, jetOn ? 0.018 + g * 0.026 + b * 0.02 : 0);
    jetWhineO.frequency.value = lerp(jetWhineO.frequency.value, 1100 + g * 1400 + b * 500, k);
    S(jetRoarG, jetOn ? 0.04 + g * 0.09 + b * 0.16 : 0);
    jetRoarF.frequency.value = 220 + g * 260 + b * 240;
  }
  if (nitroG) {
    const nOn = car && pl.nitroOn ? 1 : 0;
    S(nitroG, nOn * 0.14);
    S(nitroOG, nOn * 0.045);
    nitroO.frequency.value = lerp(nitroO.frequency.value, nOn ? 240 + v * 12 : 160, k);
  }
  if (turboG) {
    const trb =
      car && !heeftMotor() && (pl.nitroOn || ((pl.rpm || 0) > 0.72 && (pl.thr || 0) > 0.3))
        ? clamp(((pl.rpm || 0) - 0.68) * 2.5 + (pl.nitroOn ? 0.5 : 0), 0, 1)
        : 0;
    S(turboG, trb * 0.022);
    turboO.frequency.value = lerp(turboO.frequency.value, 950 + (pl.rpm || 0) * 1450 + (pl.nitroOn ? 350 : 0), k);
  }
  stapVoorbij(dt, pl, G.rijdend, car || pl.mode === 'tram' ? (pl.fp || pl.mode === 'tram' ? 0.9 : 0.55) : hal);
  stapMuziek(dt);
  lus('nitrolus', car && pl.nitroOn ? 0.34 : 0, 1 + clamp(v / 90, 0, 0.5));
  if (sirG) {
    const sv = clamp(G.sireneVol || 0, 0, 1);
    sirPh += dt / 0.92;
    const hi = sirPh % 1 < 0.5 ? 500 : 375;
    sirO.frequency.value = lerp(sirO.frequency.value, hi, Math.min(1, dt * 36));
    sirF.frequency.value = hi * 2.1;
    S(sirG, sv * 0.085);
  }
  birdT -= dt;
  if (birdT < 0) {
    birdT = 1.5 + Math.random() * 6;
    if (G.night < 0.3 && W.rain < 0.3 && pl.mode !== 'tram' && hal < 0.5) {
      const b = 2300 + Math.random() * 2300,
        n = (2 + Math.random() * 5) | 0;
      for (let i = 0; i < n; i++)
        tone(
          b * (1 + Math.random() * 0.2),
          0.07 + Math.random() * 0.08,
          0.016,
          'sine',
          b * (0.8 + Math.random() * 0.5),
          i * (0.1 + Math.random() * 0.05)
        );
    }
  }
}

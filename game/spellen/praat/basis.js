// Wat alle onderdelen van praat delen: het geheugen, wie er nu iets kan zeggen, het tikje bij een ballon en het invullen van teksten.
import { G } from '../../engine/kern/core.js';
import { STAD, sleutel } from '../../engine/kern/stad.js';
import { pl } from '../../engine/speler/player.js';
import { streetAt } from '../../engine/wereld/net.js';
import { OVOORDEEL } from './gesprekken.js';
import { t } from './taal/index.js';

export const $ = i => document.getElementById(i),
  pick = a => a[(Math.random() * a.length) | 0];
const SLEUTEL = sleutel('praat');
export const mem = Object.assign(
  { keer: {}, gehad: {}, vlag: {}, bordjes: [], opgelost: 0 },
  (() => {
    try {
      return JSON.parse(localStorage.getItem(SLEUTEL)) || {};
    } catch {
      return {};
    }
  })()
);
export const bewaar = () => {
  try {
    localStorage.setItem(SLEUTEL, JSON.stringify(mem));
  } catch {}
};
/** wie er nu iets kan zeggen: alleen als je rondloopt in de stad */
export const actief = () => (!G.gameMode || G.gameMode === 'vrij' || G.gameMode === 'gta') && !G.geenBurgers;

// ---- een zacht tikje bij elke ballon
let ac = null;
export function tik(v = 1) {
  if ((G.set?.vol ?? 1) < 0.02) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const n = ac.currentTime;
    for (const [f, dl] of [
      [540, 0],
      [720, 0.055],
    ]) {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * (0.95 + Math.random() * 0.1), n + dl);
      g.gain.setValueAtTime(0, n + dl);
      g.gain.linearRampToValueAtTime(0.035 * v * (G.set?.vol ?? 1), n + dl + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, n + dl + 0.09);
      o.connect(g).connect(ac.destination);
      o.start(n + dl);
      o.stop(n + dl + 0.11);
    }
  } catch {}
}

// ---- invullen
export const straat = (x = pl.x, z = pl.z) => streetAt(x, z) || '';
export const vul = (zin, extra = {}) =>
  zin.replace(
    /\{(\w+)\}/g,
    (m, k) =>
      extra[k] ??
      (k === 'stad'
        ? STAD.naam
        : k === 'straat'
          ? straat() || t('dezeStraat')
          : k === 'ovoordeel'
            ? OVOORDEEL(mem.ov?.c ?? 0.8)
            : k === 'hint'
              ? G.aanwijzing?.() || t('kijkOmhoog')
              : m)
  );

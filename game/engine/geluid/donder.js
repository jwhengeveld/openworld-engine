// De donder: dichtbij eerst een klap, verder weg alleen gerommel dat langzaam wegrolt.
import { G } from '../kern/core.js';
import { burst, tone } from './effecten.js';

/** na seconden wachten, met kracht 0 (ver weg) tot 1 (dichtbij); binnen klinkt het dof. Wie het regengeluid uitzet, hoort ook geen donder */
export function donder(na, kracht) {
  if (G.set?.regenKlank === false) return;
  const binnen = G.regenKlank?.plek === 'binnen' ? 0.35 : 1,
    v = (0.1 + 0.22 * kracht) * binnen;
  if (kracht > 0.55 && binnen === 1) {
    burst(1900, 0.35, v * 0.5, 'bandpass', 0.5, na);
    burst(620, 0.7, v * 0.8, 'lowpass', 0.6, na + 0.04);
  }
  let t = na;
  for (let i = 0; i < 9; i++) {
    /* het gerommel: brede lage stoten die over elkaar heen vallen en steeds dover worden */ const k = 1 - i / 10;
    burst(
      (150 + 190 * kracht) * (0.5 + 0.5 * k),
      0.9 + Math.random() * 0.8,
      v * (0.55 + 0.6 * Math.random()) * k * 2.2,
      'lowpass',
      0.7,
      t
    );
    t += 0.22 + Math.random() * 0.45;
  }
  tone(46, 2.6, v * 0.5, 'sine', 30, na + 0.05);
}

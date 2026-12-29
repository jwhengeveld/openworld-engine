// Hoe losse voorwerpen klinken: per soort materiaal een geluid, zachter naarmate het verder weg is.
import { clamp } from '../../kern/core.js';
import { sfx } from '../../geluid/audio.js';
import { speel } from '../../geluid/klank.js';
import { tone } from '../../geluid/effecten.js';
import { hoor } from '../../effect/knal.js';

const KLANK = {
  bal: (v, o) => speel('zacht', v * 0.7, { p: 1.5, ...o }) || sfx.klots?.(v),
  blik: (v, o) => (sfx.blikje?.(v * 1.6), speel('blik', v * 0.3, { p: 1.9, ...o })),
  metaal: (v, o) => speel('blik', v * 0.5, { p: 1.1, ...o }) || sfx.metaal?.(),
  glas: (v, o) => speel('steen', v * 0.3, { p: 1.9, ...o }),
  hout: (v, o) => speel('hout', v * 0.6, o) || sfx.klots?.(v),
  steen: (v, o) => speel('steen', v * 0.5, o) || sfx.klots?.(v),
  plastic: (v, o) => speel('hout', v * 0.4, { p: 0.62, ...o }) || sfx.klots?.(v),
  doos: (v, o) => speel('zacht', v * 0.6, { p: 0.9, ...o }) || sfx.klots?.(v),
  rubber: (v, o) => speel('zacht', v * 0.7, { p: 0.7, ...o }) || sfx.klots?.(v),
  lucht: v => sfx.stapje?.(v * 0.4),
  piep: v => (tone(1250, 0.09, 0.07 * v, 'triangle', 1900), tone(1700, 0.1, 0.05 * v, 'triangle', 1100, 0.09)),
};
/** het geluid van voorwerp o met kracht v (0..1) */
export function klink(o, v) {
  const h = hoor(o.x, o.z);
  v = clamp(v, 0, 1) / (1 + h.d / 9);
  if (v > 0.03) (KLANK[o.s.klank] || KLANK.doos)(v, { pan: h.pan, dl: h.dl });
}
/** te water: een kleine of grote plons */
export function plons(o, v) {
  const h = hoor(o.x, o.z),
    k = clamp((0.15 + v * 0.05) * (0.5 + o.s.maat[0]), 0.08, 0.7) / (1 + h.d / 12);
  speel('plons', k, { p: clamp(1.7 - o.s.maat[0], 0.9, 1.6), pan: h.pan, min: 0.15 });
}

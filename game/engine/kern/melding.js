// Korte meldingen en het geldbedrag. Iedereen mag melden; wat er verder op het scherm staat vult ui.js hier aan.
import { geld } from './taal/taal.js';
const $ = i => document.getElementById(i);
let tt,
  last = {},
  eurCur = 0,
  eurRaf = 0;
export const ui = {
  toast(t, k) {
    const n = performance.now();
    if (last[k || t] && n - last[k || t] < 4500) return;
    last[k || t] = n;
    const e = $('toast');
    e.textContent = t;
    e.classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => e.classList.remove('on'), 2600 + t.length * 38);
  },
  money(v, d) {
    const e = $('eur');
    cancelAnimationFrame(eurRaf);
    if (!d) {
      eurCur = v;
      e.textContent = geld(v);
      return;
    }
    const start = eurCur,
      diff = v - start,
      t0 = performance.now(),
      dur = 360;
    eurCur = v;
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur),
        ez = 1 - Math.pow(1 - p, 3);
      e.textContent = geld(Math.round(start + diff * ez));
      if (p < 1) eurRaf = requestAnimationFrame(tick);
    };
    eurRaf = requestAnimationFrame(tick);
    e.classList.remove('up');
    void e.offsetWidth;
    e.classList.add('up');
  },
  /** opdrachtkaart, bestemming, ontdekking en menu: leeg tot ui.js er is */ job() {},
  dest() {},
  card() {},
  menu() {},
  open: false,
};

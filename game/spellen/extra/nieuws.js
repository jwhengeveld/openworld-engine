// De nieuwsbalk met wat je net gedaan hebt.
import { G } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { $ } from '../stadextra.js';
import { ANDERS } from '../grap/teksten/nieuws.js';

// ---- 1. LIVE "NIEUWEGEIN NIEUWS" TICKER
let nieuwsT = 0,
  nieuwsCd = 0;
/** hetzelfde bericht steeds in andere woorden, als daar iets voor geschreven is */
function anders(txt) {
  for (const k in ANDERS)
    if (txt.includes(k)) return ANDERS[k][(Math.random() * ANDERS[k].length) | 0].replaceAll('{stad}', STAD.naam);
  return txt;
}
export function postNieuws(txt) {
  if (!txt || nieuwsCd > 0 || !['vrij', 'gta', undefined, ''].includes(G.gameMode)) return false;
  const el = $('news');
  if (!el) return false;
  el.lastElementChild.textContent = anders(txt);
  el.hidden = false;
  nieuwsT = 6.2;
  nieuwsCd = 5.5;
  return true;
}

/** elk beeld: de nieuwsbalk op tijd weer weghalen */
export function stapNieuws(dt) {
  nieuwsCd = Math.max(0, nieuwsCd - dt);
  if (nieuwsT > 0) {
    nieuwsT -= dt;
    if (nieuwsT <= 0) {
      const e = $('news');
      if (e) e.hidden = true;
    }
  }
}

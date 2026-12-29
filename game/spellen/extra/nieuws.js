// De nieuwsbalk met wat je net gedaan hebt.
import { G } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { vulTekst } from '../../engine/kern/taal/taal.js';
import { $ } from '../stadextra.js';
import { t } from './taal/index.js';

// ---- 1. LIVE "NIEUWEGEIN NIEUWS" TICKER
let nieuwsT = 0,
  nieuwsCd = 0;
/** vaste berichten die nog als Nederlandse zin binnenkomen: aan dit stukje zijn ze te herkennen */
const HERKEN = {
  'Brandkraan lek gereden': 'brandkraan',
  'Dienstauto van de politie': 'dienstauto',
  'extra palen aan': 'palen',
  'door rood licht': 'rood',
  'Knallen gemeld': 'knallen',
  'Ongewone taxiservice': 'taxi',
  'vuurwerkshow boven': 'vuurwerk',
};
/** hetzelfde bericht steeds in andere woorden, als daar iets voor geschreven is */
function anders(txt) {
  const wat = t.heeft('nieuws.' + txt) ? txt : HERKEN[Object.keys(HERKEN).find(k => txt.includes(k))],
    L = wat ? t.lijst('nieuws.' + wat) : [];
  return L.length ? vulTekst(L[(Math.random() * L.length) | 0], { stad: STAD.naam }) : txt;
}
/** een bericht in de nieuwsbalk: een zin, of de naam van een lijst onder nieuws in taal/ ('brandkraan') */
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

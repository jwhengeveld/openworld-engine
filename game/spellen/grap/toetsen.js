// Wanneer is een geheim gevonden? Per id een functie (c, m) die waar geeft als het zover is. c = hoe het nu met de speler is (geheimen.js, vier keer per seconde),
// m = een eigen kladblokje per geheim. Geheimen die aan een gebeurtenis hangen (lezen, groeten, een kliko) zetten hun vlag in `teken`.
import { G, cls, deck, overdekt, rand, terrain, kaartKlas, CLS } from '../../engine/kern/core.js';
import { pl, START } from '../../engine/speler/player.js';
import { inside } from '../../engine/wereld/shops.js';
import { seated } from '../../engine/leven/life.js';
import { mem } from '../praat/praat.js';
import { BUURT } from '../praat/buurt.js';
import { stand } from './staat.js';
import { soortenHier } from './plaatsen.js';

/** gebeurtenissen die een geheim meteen openen: id -> true */
export const teken = {};
const buiten = () => pl.mode === 'walk' && !inside.on;
/** telt meters op in m en geeft waar bij het doel; begint opnieuw als `door` niet waar is */
const meters = (c, m, door, doel) => {
  m.d = door ? (m.d || 0) + c.stap : 0;
  return m.d >= doel;
};
const water = (x, z, r) =>
  [0, 1, 2, 3, 4, 5, 6, 7].some(k => kaartKlas(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r) === CLS.water);

export const TOETSEN = {
  'g-nachtlamp': c => buiten() && c.uur >= 2 && c.uur < 4 && c.stil > 8 && c.lamp?.d < 2.6,
  'g-middernacht': c => buiten() && c.uur < c.vorigUur - 12 && c.bank,
  'g-schuilen': c => buiten() && G.rain > 0.3 && c.stil > 12 && (c.halte?.d < 1.4 || overdekt(pl.x, pl.z, pl.y + 0.3)),
  'g-dak': c => buiten() && !(pl.air > 0.1) && cls(pl.x, pl.z) === CLS.building && pl.y - terrain(pl.x, pl.z) > 4,
  'g-niks': c => c.stil > 180,
  'g-vering'(c, m) {
    if (!buiten()) return false;
    if (m.x === undefined || Math.hypot(pl.x - m.x, pl.z - m.z) > 1.6) Object.assign(m, { x: pl.x, z: pl.z, n: 0 });
    if (c.sprongen) m.n += c.sprongen;
    return m.n >= 10;
  },
  'g-rondjes'(c, m) {
    if (!buiten()) return false;
    if (!m.l || Math.hypot(pl.x - m.l.x, pl.z - m.l.z) > 6) {
      m.l = c.lamp;
      m.som = 0;
      m.h = null;
      if (!m.l) return false;
    }
    const h = Math.atan2(pl.z - m.l.z, pl.x - m.l.x);
    if (m.h !== null) m.som += Math.atan2(Math.sin(h - m.h), Math.cos(h - m.h));
    m.h = h;
    return Math.abs(m.som) > 31.4;
  },
  'g-halte'(c, m) {
    m.t = buiten() && c.halte ? (m.t || 0) + c.dt : 0;
    return m.t > 60;
  },
  'g-nachtzwem'(c, m) {
    m.t = pl.swim && c.uur < 5 ? (m.t || 0) + c.dt : 0;
    return m.t > 3;
  },
  'g-sneeuwpop': c => buiten() && G.snow > 0.3 && c.stil > 30,
  'g-driekamp'(c, m) {
    const nu = G.time,
      klaar = (k, door, doel) => {
        m[k + 'd'] = (m[k + 'd'] || 0) + (door ? c.stap : 0);
        if (m[k + 'd'] >= doel) {
          m[k] = nu;
          m[k + 'd'] = 0;
        }
      };
    klaar('zwem', pl.swim, 12);
    klaar('fiets', pl.mode === 'bike', 120);
    klaar('ren', pl.mode === 'walk' && !pl.swim && c.vaart > 4.2, 90);
    return ['zwem', 'fiets', 'ren'].every(k => m[k] && nu - m[k] < 240);
  },
  'g-rand': () => (pl.mode === 'walk' || pl.mode === 'bike') && rand(pl.x, pl.z) < 45,
  'g-allessoort'() {
    const s = stand().soort,
      L = soortenHier();
    return L.length > 3 && L.every(k => s[k]);
  },
  'g-spatbord': (c, m) => G.rain > 0.3 && meters(c, m, pl.mode === 'bike', 500),
  'g-vierover': c => c.uur >= 4.056 && c.uur < 4.09 && c.stil > 0.5,
  'g-zwijgen': c =>
    buiten() && c.stil > 15 && seated.some(h => !h.off && Math.abs(h.x - pl.x) < 2.6 && Math.abs(h.z - pl.z) < 2.6),
  'g-terug'(c, m) {
    const d = Math.hypot(pl.x - START[0], pl.z - START[1]);
    if (d > 1200) m.ver = true;
    return m.ver && d < 5 && pl.mode === 'walk';
  },
  'g-geenhaast': (c, m) => meters(c, m, buiten() && !pl.swim && c.vaart < 3.4 && !(pl.air > 0.1) && c.stap < 2, 700),
  'g-ochtend': c => buiten() && c.uur >= 6 && c.uur < 7 && c.stil > 5 && water(pl.x, pl.z, 6),
  'g-brug'(c, m) {
    const d = pl.mode === 'walk' || pl.mode === 'boat' ? deck(pl.x, pl.z) : null;
    m.t = d !== null && d > pl.y + 2.2 && !inside.on ? (m.t || 0) + c.dt : 0;
    return m.t > 5;
  },
  'g-buurt': () => Object.keys(BUURT).every(id => mem.keer[id]),
};

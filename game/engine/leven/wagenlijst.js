// Welke wagens er zijn: maten, soorten, kleuren en hoe vaak ze voorkomen.
import { STAD } from '../kern/stad.js';
import { vouw, heeftHaak } from '../kern/haken.js';
import { t } from '../taal/index.js';

// deel = kans in het verkeer; k = soort voor de spelregels; sport = een sportieve wagen; oog = plek van de chauffeursogen
export const WAGENS = {
  c3: { n: 'Citroën C3', k: 'hatch', deel: 13 },
  micra: { n: 'Nissan Micra', k: 'hatch', deel: 11 },
  leon: { n: 'Seat Leon', k: 'hatch', deel: 17 },
  a2: { n: 'Audi A2', k: 'hatch', deel: 6 },
  mini: { n: 'Mini Cooper S', k: 'hatch', sport: 1, deel: 4 },
  mini21: { n: 'Mini Cooper S', k: 'hatch', sport: 1, deel: 4, oog: [0.01, 1.42, -0.36] },
  gran: { n: 'BMW 2 Gran Tourer', k: 'estate', deel: 10 },
  prius: { n: 'Toyota Prius', k: 'estate', deel: 8 },
  tesla: { n: 'Tesla Model 3', k: 'estate', deel: 9, oog: [0.1, 1.18, -0.38] },
  merc: {
    get n() {
      return t('wagen.mercedesC');
    },
    k: 'estate',
    deel: 4,
    oog: [0.05, 1.15, -0.36],
  },
  etron: { n: 'Audi e-tron', k: 'suv', deel: 7 },
  patrol: { n: 'Nissan Patrol', k: 'suv', deel: 1.6, oog: [0.02, 1.48, -0.38] },
  tt: { n: 'Audi TT', k: 'hatch', sport: 1, deel: 1.6 },
  sprinter: { n: 'Mercedes Sprinter', k: 'van', deel: 7, oog: [0.9, 1.82, -0.46] },
  ambu: { n: 'Ambulance', k: 'van', deel: 0, oog: [1.38, 1.82, -0.46], tex: 'sprinter' }, // zelfde platen als de bestelbus
  t221: { n: 'Volkswagen T1', k: 'van', deel: 0.3, oog: [0.98, 1.59, -0.4] },
  t2: { n: 'Volkswagen T2', k: 'van', deel: 0.3, oog: [0.95, 1.64, -0.42] },
  isetta: { n: 'BMW Isetta', k: 'hatch', deel: 0.3, oog: [-0.28, 1.1, -0.22] },
  mustang: {
    get n() {
      return t('wagen.mustang');
    },
    k: 'estate',
    sport: 1,
    deel: 0.3,
    oog: [-0.15, 1.02, -0.36],
  },
  bus: { n: 'stadsbus', k: 'big', big: 1, deel: 0, oog: [4.05, 1.92, -0.62] },
  hgv: { n: 'vrachtwagen', k: 'big', big: 1, deel: 0, oog: [2.75, 2.62, -0.62] },
  brand: { n: 'brandweerwagen', k: 'big', big: 1, deel: 0, oog: [2.75, 2.62, -0.62] },
  cola: { n: 'colatruck', k: 'big', big: 1, deel: 0, oog: [1.2, 2.0, -0.55] },
};
export const FIETSEN = { oma: 1, cross: 1, race: 1, vespa: 1 };
/** aandeel per soort op de weg: landelijke cijfers van de RDW (Open Data, Gekentekende voertuigen, CC0; tools/bronnen/automix_rdw.py). De RDW kent geen SUV: daar tellen de MPV's. Een stad mag eigen cijfers geven: stad.json, automix.soorten */
const MIX = STAD.automix?.soorten || { hatch: 0.364, estate: 0.336, suv: 0.198, van: 0.102 };
const KANS = Object.entries(WAGENS)
  .filter(q => q[1].deel)
  .map(([n, w]) => [n, w.deel]);
{
  const som = {};
  for (const [n, d] of KANS) som[WAGENS[n].k] = (som[WAGENS[n].k] || 0) + d;
  for (const q of KANS) {
    const k = WAGENS[q[0]].k;
    if (MIX[k]) q[1] *= MIX[k] / som[k];
  }
}
const feit = n => {
  const w = WAGENS[n];
  return { id: n, klasse: w.k, sport: !!w.sport, groot: !!w.big };
};
let tabel = null;
/** de kansen zoals de uitbreidingen ze willen; pas bij de eerste keuze uitgerekend, dan hebben alle pakketten zich gemeld */
function kansen() {
  if (tabel) return tabel;
  const L = KANS.map(([n, d]) => [n, Number(vouw('wagen', d, feit(n)))]).filter(q => q[1] > 0 && Number.isFinite(q[1])),
    lijst = L.length ? L : KANS;
  return (tabel = { lijst, som: lijst.reduce((a, q) => a + q[1], 0) });
}
/** mag dit voertuig vanzelf in het verkeer verschijnen (bus, vrachtwagen, ambulance …)? Zonder uitbreiding altijd */
export const rijdtMee = n => !heeftHaak('wagen') || Number(vouw('wagen', 1, feit(n))) > 0;
/** soort kiezen met r in 0..1 */
export const kies = r => {
  const { lijst, som } = kansen();
  let a = r * som;
  for (const [n, d] of lijst) if ((a -= d) < 0) return n;
  return lijst[lijst.length - 1][0];
};

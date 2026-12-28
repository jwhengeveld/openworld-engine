// Brandweer: met sirene naar de brand en blussen met het waterkanon (brandweer.js).
import { G } from '../../engine/kern/core.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildBrandweer, startBrandweer, stopBrandweer, updateBrandweer, brandweerMarkers, brandState, nieuweDienst, wagenTerug, wisselSirene, sireneToets, inWagen } from './brandweer.js'; import { plek, LAAG } from '../deel.js';

export default {
  id: 'brandweer', vuurknop: true, naam: 'Brandweer', desc: 'Een dienst van vijf meldingen: rijd met sirene naar de brand en blus met het waterkanon op de wagen.',
  bouw: buildBrandweer,
  start() { zetLive(false); G.hour = 15.0; setWeather('helder', true); startBrandweer(); },
  stop: stopBrandweer,
  /** vuur = de speler houdt de blusknop vast */ stap: (dt, cam, vuur) => updateBrandweer(dt, vuur || G.wantSpray),
  markers: brandweerMarkers,
  stand() {
    const b = brandState, bij = b.dist < 60 && b.firePct > 0 && b.waitT <= 0 && b.title;
    return { soort: 'brandweer', t: b.title || 'Wachten op een melding', s: b.title ? plek(b.street, b.dist) : '', balk: { naam: 'Brand', p: b.title ? b.firePct / 100 : 0, kl: '#ff6a2b' },
      rij: [['Melding', `${Math.max(1, b.nr)}/5`], ['Haarden', b.aan], ['Schade', Math.round(b.schade) + '%'], ...(b.wind ? [['Wind', b.wind > 1 ? 'hard' : 'matig']] : [])],
      toets: bij ? [document.body.classList.contains('touch') ? 'Water' : 'F', b.spraying ? 'Het water staat aan' : b.hint === 'raak' ? 'Ingedrukt houden om te blussen' : b.hint || 'Zoek de brand', b.hint === 'raak' && !b.spraying] : null };
  },
  toetsH: sireneToets, sirene: inWagen,
  keuzes: () => [{ kop: 'Brandweerwagen', opties: [{ t: brandState.sirene ? 'Sirene uit' : 'Sirene aan', f: wisselSirene }, { t: 'Zet de wagen op de weg', f: wagenTerug }] }, { kop: 'Dienst', opties: [{ t: 'Opnieuw beginnen', f: nieuweDienst }] }],
  muziek() { const b = brandState; return { naam: 'hulp', lagen: b.waitT > 0 ? LAAG(.55) : LAAG(1, b.dist < 160 ? 1 : .35, b.spraying && b.firePct < 45 ? .9 : 0) }; },
  hulp: m => m === 'car' ? [['Sirene', 'H'], ['Blussen, vasthouden', 'F'], ['Nitro', 'Shift']] : null,
};

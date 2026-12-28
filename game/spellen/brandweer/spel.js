// Brandweer: met sirene naar de brand en blussen met het waterkanon (brandweer.js).
import { G } from '../../engine/kern/core.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildBrandweer, startBrandweer, stopBrandweer, updateBrandweer, brandweerMarkers, brandState } from './brandweer.js'; import { plek, LAAG } from '../deel.js';

export default {
  id: 'brandweer', vuurknop: true, naam: 'Brandweer', desc: 'Rijd met sirene naar de brand en blus hem met het waterkanon op de wagen.',
  bouw: buildBrandweer,
  start() { zetLive(false); G.hour = 15.0; setWeather('helder', true); startBrandweer(); },
  stop: stopBrandweer,
  /** vuur = de speler houdt de blusknop vast */ stap: (dt, cam, vuur) => updateBrandweer(dt, vuur || G.wantSpray),
  markers: brandweerMarkers,
  stand() { const b = brandState; return { soort: 'brandweer', t: b.title || 'Wachten op een melding', s: plek(b.street, b.dist), balk: { naam: 'Brand', p: b.firePct / 100, kl: '#ff6a2b' }, rij: [['Geblust', b.extinguished]], toets: b.dist < 60 && b.firePct > 0 ? ['F', b.spraying ? 'Het water staat aan' : 'Ingedrukt houden om te blussen', !b.spraying] : null }; },
  muziek() { const b = brandState; return { naam: 'hulp', lagen: b.waitT > 0 ? LAAG(.55) : LAAG(1, b.dist < 160 ? 1 : .35, b.spraying && b.firePct < 45 ? .9 : 0) }; },
  hulp: m => m === 'car' ? [['Sirene', 'H'], ['Blussen, vasthouden', 'F'], ['Nitro', 'Shift']] : null,
};

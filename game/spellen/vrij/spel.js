// Rondlopen: het vrije spel. Loop, fiets of rijd door de stad en zoek de gouden sterren (sterren.js).
import { STAD } from '../../engine/kern/stad.js'; import { pl, leave, applyHandlingPreset } from '../../engine/speler/player.js'; import { ui } from '../../engine/kern/melding.js';
import { buildSterren, startVrijStars, stopVrijStars, updateVrijStars, vrijMarkers, vrijState } from './sterren.js';

export default {
  id: 'vrij', naam: 'Rondlopen', desc: `Loop, fiets of rijd door heel ${STAD.naam}. Zoek de tien gouden sterren, ontdek bekende plekken of pak onderweg een opdracht op.`,
  bouw: buildSterren,
  start() { if (pl.mode === 'tram' || pl.mode === 'plane') leave(true); applyHandlingPreset('standaard'); startVrijStars(); ui.toast('Zoek de tien gouden sterren. Ze staan op de kaart', 'mode'); },
  stop: stopVrijStars,
  stap: dt => updateVrijStars(dt),
  markers: vrijMarkers,
  stand: () => ({ icoon: 'ster', groot: vrijState.found, eenheid: `van ${vrijState.total} sterren` }),
  keuzes: () => [{ kop: 'Sterren', opties: [{ t: 'Opnieuw zoeken', f: () => startVrijStars() }] }],
};

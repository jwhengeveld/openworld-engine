// Tram en bus: een dienst rijden op een echte lijn, met haltes en rijtijden (ovsim.js; de voertuigen zelf staan in engine/ov).
import { G } from '../../engine/kern/core.js'; import { pl } from '../../engine/speler/player.js'; import { setWeather, setSeason } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildOvSim, startOvSim, stopOvSim, updateOvSim, ovDoorAction, ovNearPrompt, ovMarkers, OV_SHIFTS, ovState, skipOvStop, stopDienst } from './ovsim.js';

export default {
  id: 'ov', heeft: 'ov', eigenBord: true, naam: 'Tram en bus', desc: 'Rijd tramlijn 20 of 21 of een van de vijf buslijnen, met echte haltes en rijtijden. Kom op tijd en rem zacht, want je reizigers staan.',
  bouw: buildOvSim,
  start() { zetLive(false); G.hour = 9.5; setWeather('wolken', true); setSeason('zomer', true); startOvSim('bus74'); },
  stop: stopOvSim,
  stap: dt => updateOvSim(dt),
  actieE: () => ovDoorAction(),
  markers: ovMarkers,
  /** de tekst onderin als er iets te doen is */ prompt: () => ovNearPrompt(),
  stand: () => !pl.tram?.drv && !G.busDienst ? (ovState.laadt ? { t: 'De dienstregeling wordt geladen' } : { t: 'Kies je lijn', toets: ['I', 'Lijnen'] }) : null,
  keuzes() { const bus = ovState.shift.kind === 'bus', rijdt = !!G.busDienst && bus && !ovState.klaar, lijn = k => ({ kop: k === 'tram' ? 'Tramlijn' : 'Buslijn', opties: OV_SHIFTS.filter(q => q.kind === k).map(q => ({ t: q.lijn, aan: q.id === ovState.shift.id, f: () => { ovState.terug = false; startOvSim(q.id); } })) }); return [lijn('tram'), lijn('bus'), { kop: 'Deze rit', opties: [{ t: 'Andere richting', f: () => { ovState.terug = !ovState.terug; startOvSim(); } }, { t: 'Ander standpunt', blijf: 1, f: () => G.toetsVoor('KeyV') }, ...(rijdt ? [{ t: 'Halte overslaan', f: () => skipOvStop() }, { t: 'Dienst afronden', f: () => stopDienst() }] : [])] }]; },
};

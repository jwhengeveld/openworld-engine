// Tram en bus: een dienst rijden op een echte lijn, met haltes en rijtijden (ovsim.js; de voertuigen zelf staan in engine/ov).
import { G } from '../../engine/kern/core.js'; import { pl } from '../../engine/speler/player.js'; import { tramAct } from '../../engine/ov/tram.js'; import { ui } from '../../engine/kern/melding.js'; import { setWeather, setSeason } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildOvSim, startOvSim, stopOvSim, updateOvSim, ovDoorAction, ovNearPrompt, ovMarkers, OV_SHIFTS, ovState, skipOvStop, stopDienst, richtingen, beginHaltes } from './ovsim.js';
import { STAD_ID } from '../../engine/kern/stad.js';

/** uit de cabine kan alleen als de tram stilstaat met de deuren dicht */
const verlaatCabine = () => { const t = pl.tram; if (!t?.drv) return; if (t.v > .4 || t.at) return ui.toast('Eerst stilstaan met de deuren dicht', 'cabuit'); pl.show = false; tramAct({ t: 'cabuit' }); };

export default {
  id: 'ov', heeft: 'ov', eigenBord: true, css: true, naam: 'Tram en bus', desc: `Rijd ${STAD_ID === 'nieuwegein' ? 'tramlijn 20 of 21 of een van de vijf buslijnen' : 'een tram of bus'}, met echte haltes en rijtijden. Kom op tijd en rem zacht, want je reizigers staan.`,
  bouw: buildOvSim,
  start() { zetLive(false); G.hour = 9.5; setWeather('wolken', true); setSeason('zomer', true); /* binnen dezelfde sessie blijven lijn, richting en starthalte staan */ startOvSim(ovState.gekozen || 'bus74'); },
  stop: stopOvSim,
  stap: dt => updateOvSim(dt),
  actieE: () => ovDoorAction(),
  markers: ovMarkers,
  /** de tekst onderin als er iets te doen is */ prompt: () => ovNearPrompt(),
  stand: () => !pl.tram?.drv && !G.busDienst ? (ovState.laadt ? { t: 'De dienstregeling wordt geladen' } : { t: 'Kies je lijn', toets: ['I', 'Lijnen'] }) : null,
  keuzes() {
    const sh = ovState.shift, bus = sh.kind === 'bus', tram = !bus && pl.mode === 'tram' && pl.tram?.drv, rijdt = !!G.busDienst && bus && !ovState.klaar;
    const lijn = k => ({ kop: k === 'tram' ? 'Tramlijn' : 'Buslijn', opties: OV_SHIFTS.filter(q => q.kind === k).map(q => ({ t: q.lijn, aan: q.id === sh.id, f: () => { Object.assign(ovState, { terug: false, halte: null, gekozen: q.id }); startOvSim(q.id); } })) });
    const R = richtingen(), H = beginHaltes();
    const richting = { kop: 'Richting', opties: R.map((n, i) => ({ t: `Richting ${n}`, aan: i === (ovState.terug ? R.length - 1 : 0), f: () => { Object.assign(ovState, { terug: i > 0, halte: null }); startOvSim(); } })) };
    const rit = { kop: 'Deze rit', opties: [{ t: 'Opnieuw beginnen', f: () => startOvSim() }, { t: 'Ander standpunt', blijf: 1, f: () => G.toetsVoor('KeyV') }, ...(tram ? [{ t: 'Bel', blijf: 1, f: () => G.toetsVoor('KeyH') }, { t: pl.tram.terug ? 'Weer vooruit' : 'Achteruit rijden', f: () => G.toetsVoor('KeyR') }, { t: 'Zand strooien', blijf: 1, f: () => G.toetsVoor('KeyZ') }, { t: 'Cabine verlaten', f: () => verlaatCabine() }] : []), ...(rijdt ? [{ t: 'Halte overslaan', f: () => skipOvStop() }, { t: 'Dienst afronden', f: () => stopDienst() }] : [])] };
    return [lijn('tram'), lijn('bus'), ...(R.length ? [richting] : []), rit, ...(H.length ? [{ kop: 'Beginnen bij', opties: H.map((n, i) => ({ t: n, aan: ovState.halte === i, f: () => { ovState.halte = i; startOvSim(); } })) }] : [])];
  },
};

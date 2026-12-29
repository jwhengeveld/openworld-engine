// Tram en bus: een dienst rijden op een echte lijn, met haltes en rijtijden (ovsim.js; de voertuigen zelf staan in engine/ov).
import { G } from '../../engine/kern/core.js'; import { pl } from '../../engine/speler/player.js'; import { tramAct } from '../../engine/ov/tram.js'; import { ui } from '../../engine/kern/melding.js'; import { setWeather, setSeason } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildOvSim, startOvSim, stopOvSim, updateOvSim, ovDoorAction, ovNearPrompt, ovMarkers, ovState, skipOvStop, stopDienst, richtingen, beginHaltes } from './ovsim.js';
import { aankomst, aangekomen } from '../../engine/ov/grens.js';
import { toonKies, sluitKies } from './keuzescherm.js';
import { STAD_ID } from '../../engine/kern/stad.js';

/** uit de cabine kan alleen als de tram stilstaat met de deuren dicht */
const verlaatCabine = () => { const t = pl.tram; if (!t?.drv) return; if (t.v > .4 || t.at) return ui.toast('Eerst stilstaan met de deuren dicht', 'cabuit'); pl.show = false; tramAct({ t: 'cabuit' }); };

export default {
  eigenScherm: true, // heeft zelf een keuzescherm
  reizen: 'In een dienst volg je de lijn.', // op de kaart niet meteen ergens heen
  id: 'ov', heeft: 'ov', eigenBord: true, css: true, naam: 'Tram en bus', desc: `Rijd ${STAD_ID === 'nieuwegein' ? 'tramlijn 20 of 21 of een van de vijf buslijnen' : 'een tram of bus'}, met echte haltes en rijtijden. Kom op tijd en rem zacht, want je reizigers staan.`,
  bouw: buildOvSim,
  start() { zetLive(false); const a = aankomst(); if (a) { aangekomen(); Object.assign(ovState, { aankomst: a, gekozen: a.soort + a.lijn, uur: a.uur, weer: a.weer, halte: null }); } G.hour = ovState.uur ?? 9.5; setWeather(ovState.weer || 'wolken', true); setSeason('zomer', true); /* binnen dezelfde sessie blijven lijn, richting en starthalte staan */ /* nooit zomaar een rit: eerst kiezen. Alleen wie uit een andere stad komt rijdt meteen door */ if (a) startOvSim(ovState.gekozen); else toonKies(); },
  stop() { sluitKies(); stopOvSim(); },
  stap: dt => updateOvSim(dt),
  actieE: () => ovDoorAction(),
  markers: ovMarkers,
  /** de tekst onderin als er iets te doen is */ prompt: () => ovNearPrompt(),
  stand: () => !pl.tram?.drv && !G.busDienst ? (ovState.laadt ? { t: 'De dienstregeling wordt geladen' } : { t: 'Kies je lijn', toets: ['I', 'Lijnen'] }) : null,
  keuzes() {
    const sh = ovState.shift, bus = sh.kind === 'bus', tram = !bus && pl.mode === 'tram' && pl.tram?.drv, rijdt = !!G.busDienst && bus && !ovState.klaar;
    const R = richtingen(), H = beginHaltes();
    const richting = { kop: 'Richting', opties: R.map((n, i) => ({ t: `Richting ${n}`, aan: i === (ovState.terug ? R.length - 1 : 0), f: () => { Object.assign(ovState, { terug: i > 0, halte: null }); startOvSim(); } })) };
    const rit = { kop: 'Deze rit', opties: [{ t: 'Opnieuw beginnen', f: () => startOvSim() }, { t: 'Ander standpunt', blijf: 1, f: () => G.toetsVoor('KeyV') }, ...(tram ? [{ t: 'Bel', blijf: 1, f: () => G.toetsVoor('KeyH') }, { t: pl.tram.terug ? 'Weer vooruit' : 'Achteruit rijden', f: () => G.toetsVoor('KeyR') }, { t: 'Zand strooien', blijf: 1, f: () => G.toetsVoor('KeyZ') }, { t: 'Cabine verlaten', f: () => verlaatCabine() }] : []), ...(rijdt ? [{ t: 'Halte overslaan', f: () => skipOvStop() }, { t: 'Dienst afronden', f: () => stopDienst() }] : [])] };
    const uren = { kop: 'Tijd', opties: [['Ochtend', 9.5], ['Middag', 14], ['Avond', 21.3], ['Nacht', 1]].map(([t, u]) => ({ t, aan: Math.abs(G.hour - u) < 1.5, blijf: 1, f: () => { G.hour = ovState.uur = u; } })) }, weer = { kop: 'Weer', opties: [['Droog', 'wolken'], ['Zon', 'helder'], ['Regen', 'regen']].map(([t, w]) => ({ t, aan: (ovState.weer || 'wolken') === w, blijf: 1, f: () => { ovState.weer = w; setWeather(w, true); } })) };
    const kies = { kop: 'Nieuwe dienst', opties: [{ t: 'Lijn en richting kiezen', f: () => toonKies() }] };
    /* zolang je niet rijdt kies je eerst lijn en richting in het keuzescherm */ if (!pl.tram?.drv && !G.busDienst) return [kies, uren, weer];
    return [kies, ...(R.length ? [richting] : []), rit, uren, weer, ...(H.length ? [{ kop: 'Beginnen bij', opties: H.map((n, i) => ({ t: n, aan: ovState.halte === i, f: () => { ovState.halte = i; startOvSim(); } })) }] : [])];
  },
};

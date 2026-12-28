// Politie: een melding, de verdachte klemrijden, een spijkermat leggen en te voet aanhouden (politiedienst.js).
import { G } from '../../engine/kern/core.js'; import { pl, applyHandlingPreset } from '../../engine/speler/player.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildPolitieDienst, startPolitieDienst, stopPolitieDienst, updatePolitieDienst, dienstState, politieDienstMarkers, tryArrestCrook, politiePrompt, dropSpikeStrip, spikeState, switchPoliceVehicle, fireTaser } from './politiedienst.js'; import { plek, LAAG } from '../deel.js';

export default {
  id: 'politie', heeft: 'boeven', naam: 'Politie', desc: 'Achtervolg verdachten door de stad, leg een spijkermat neer en houd ze aan.',
  bouw: buildPolitieDienst,
  start() { zetLive(false); G.hour = 14.5; setWeather('helder', true); applyHandlingPreset('supercar'); startPolitieDienst(); },
  stop: stopPolitieDienst,
  stap: dt => updatePolitieDienst(dt),
  /** 'auto' of 'voet': in welk deel van de achtervolging je zit */ fase: () => dienstState.phase,
  actieE: () => tryArrestCrook(),
  actieF: () => dienstState.phase === 'voet' ? fireTaser() : false,
  toetsX() { if (dienstState.phase === 'voet' || pl.mode !== 'car') return false; dropSpikeStrip(); return true; },
  markers: politieDienstMarkers,
  prompt: () => politiePrompt(),
  stand() { const d = dienstState; return { soort: 'politie', t: d.caseTitle || 'Wachten op een melding', s: plek(d.streetName, d.dist), balk: d.arrestP > 0 ? { naam: 'Aanhouden', p: d.arrestP, kl: '#4d8dff' } : d.phase === 'voet' ? null : { naam: 'Auto van de verdachte', p: d.suspectHp / 100 }, rij: [['Aangehouden', d.arrests]], toets: d.phase === 'voet' ? ['F', 'Stroomstootwapen'] : d.phase === 'auto' && pl.mode === 'walk' ? ['E', 'Stap weer in je auto'] : ['X', spikeState.cd > 0 ? `Spijkermat over ${Math.ceil(spikeState.cd)} s` : 'Spijkermat', spikeState.cd <= 0] }; },
  keuzes: () => [{ kop: 'Wagen', opties: [['gran', 'BMW'], ['sprinter', 'Bus']].map(([id, t]) => ({ t, f: () => switchPoliceVehicle(id) })) }],
  muziek() { const d = dienstState; return { naam: 'jacht', lagen: d.phase === 'wacht' || !d.suspect ? LAAG(.6) : LAAG(1, d.dist < 140 ? 1 : .25, d.dist < 45 || d.phase === 'voet' ? .9 : 0) }; },
  hulp: m => m === 'walk' ? (dienstState.phase === 'voet' ? [['Rennen', 'Shift'], ['Stroomstootwapen', 'F']] : null) : m === 'car' && !G.busDienst ? (dienstState.phase === 'voet' ? [['Uitstappen, erachteraan', 'E'], ['Sirene', 'H']] : [['Sirene', 'H'], ['Spijkermat', 'X'], ['Nitro', 'Shift']]) : null,
};

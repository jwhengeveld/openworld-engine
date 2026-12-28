// Politie: een melding, de verdachte klemrijden, een spijkermat leggen en te voet aanhouden (politiedienst.js).
import { G } from '../../engine/kern/core.js'; import { pl, applyHandlingPreset } from '../../engine/speler/player.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildPolitieDienst, startPolitieDienst, stopPolitieDienst, updatePolitieDienst, dienstState, politieDienstMarkers, tryArrestCrook, politiePrompt, dropSpikeStrip, spikeState, switchPoliceVehicle, fireTaser, MELDINGEN } from './politiedienst.js'; import { plek, LAAG } from '../deel.js';

export default {
  id: 'politie', heeft: 'boeven', css: true, naam: 'Politie', desc: 'Vijf meldingen: zet de vluchtauto klem, ren erachteraan en houd de verdachte aan.',
  bouw: buildPolitieDienst,
  start() { zetLive(false); G.hour = 14.5; setWeather('helder', true); applyHandlingPreset('supercar'); startPolitieDienst(); },
  stop: stopPolitieDienst,
  // de vuurknop op het aanraakscherm is hier het stroomstootwapen (een tik op F loopt via actieF; de herlaadtijd vangt het dubbele op)
  stap(dt, cam, vuur) { updatePolitieDienst(dt); if (vuur && !this.vuurde && pl.mode === 'walk') fireTaser(); this.vuurde = vuur; },
  /** 'auto' of 'voet': in welk deel van de achtervolging je zit */ fase: () => dienstState.phase,
  actieE: () => tryArrestCrook(),
  actieF: () => dienstState.phase === 'voet' ? fireTaser() : false,
  toetsX() { if (dienstState.phase === 'voet' || pl.mode !== 'car') return false; dropSpikeStrip(); return true; },
  markers: politieDienstMarkers,
  prompt: () => politiePrompt(),
  stand() {
    const d = dienstState, s = d.suspect;
    if (d.phase === 'wacht' || d.phase === 'einde') return { soort: 'politie', t: d.log.length >= MELDINGEN ? 'Einde van je dienst' : 'Wachten op de volgende melding', rij: [['Aangehouden', d.arrests]] };
    const wacht = d.phase === 'auto' && s?.wacht;
    return { soort: 'politie', t: d.caseTitle, s: plek(wacht && d.plekNaam ? d.plekNaam : d.streetName, d.dist),
      balk: d.phase === 'voet' || wacht ? null : d.arrestP > 0 ? { naam: 'Klemrijden', p: d.arrestP, kl: '#4d8dff' } : { naam: 'Auto van de verdachte', p: d.suspectHp / 100 },
      rij: [['Melding', `${d.nr} van ${MELDINGEN}`], ['Aangehouden', d.arrests]],
      toets: d.phase === 'voet' ? pl.mode === 'car' ? ['E', 'Stap uit'] : ['F', 'Stroomstootwapen'] : pl.mode === 'walk' ? ['E', 'Stap weer in je auto'] : wacht ? null : ['X', spikeState.cd > 0 ? `Spijkermat over ${Math.ceil(spikeState.cd)} s` : 'Spijkermat', spikeState.cd <= 0] };
  },
  keuzes: () => [
    ...(dienstState.phase === 'auto' && !dienstState.suspect?.wacht ? [{ kop: 'Versterking', opties: [{ t: 'Spijkermat verderop', f: () => dropSpikeStrip() }] }] : []),
    { kop: 'Wagen', opties: [['gran', 'Surveillancewagen'], ['sprinter', 'Bus']].map(([id, t]) => ({ t, f: () => switchPoliceVehicle(id) })) },
    { kop: 'Dienst', opties: [{ t: 'Opnieuw beginnen', f: () => G.switchMode('politie') }] },
  ],
  muziek() { const d = dienstState; return { naam: 'jacht', lagen: d.phase === 'wacht' || !d.suspect ? LAAG(.6) : LAAG(1, d.dist < 140 ? 1 : .25, d.dist < 45 || d.phase === 'voet' ? .9 : 0) }; },
  hulp: m => m === 'walk' ? (dienstState.phase === 'voet' ? [['Rennen', 'Shift'], ['Stroomstootwapen', 'F']] : null) : m === 'car' && !G.busDienst ? (dienstState.phase === 'voet' ? [['Uitstappen, erachteraan', 'E'], ['Sirene', 'H']] : [['Sirene', 'H'], ['Spijkermat', 'X'], ['Nitro', 'Shift']]) : null,
};

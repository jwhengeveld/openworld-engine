// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen (ambulance.js).
import { G } from '../../engine/kern/core.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildAmbulance, startAmbulance, stopAmbulance, updateAmbulance, ambulanceActionE, ambulancePrompt, ambulanceMarkers, ambuState, andereMelding, nieuweDienst, DIENST } from './ambulance.js'; import { klok, plek, LAAG } from '../deel.js';

export default {
  id: 'ambulance', heeft: 'ziekenhuis', naam: 'Ambulance', desc: 'Vijf meldingen per dienst: haal de patiënt op en breng hem snel en voorzichtig naar het ziekenhuis.',
  bouw: buildAmbulance,
  start() { zetLive(false); G.hour = 11.5; setWeather('wolken', true); startAmbulance(); },
  stop: stopAmbulance,
  stap: dt => updateAmbulance(dt),
  actieE: () => ambulanceActionE(),
  markers: ambulanceMarkers,
  prompt: () => ambulancePrompt(),
  stand() { const a = ambuState, au = a.auT > 0 && a.phase === 'ziekenhuis', uit = a.phase === 'wacht' || a.phase === 'uitslag';
    return { soort: 'ambulance', groot: klok(a.timeLeft), eenheid: a.bezig ? 'even wachten' : uit ? 'melding klaar' : a.phase === 'ziekenhuis' ? 'naar het ziekenhuis' : 'naar de patiënt', t: a.title || 'Wachten op een melding', s: uit ? 'Wacht op de meldkamer' : plek(a.street, a.dist),
      balk: { naam: au ? `${a.au}  −${Math.max(1, Math.round(a.som))}` : 'Toestand van de patiënt', p: a.stability / 100, kl: au ? (a.auT * 6 % 1 < .5 ? '#ff2d1a' : '#ffb020') : a.stability < 50 ? (a.stability < 25 ? '#ff5a3c' : '#ffb020') : '#3ddc84' }, rij: [['Melding', `${Math.min(DIENST, a.ritten.length + (uit ? 0 : 1))}/${DIENST}`], ['Gered', a.saved]] }; },
  keuzes: () => [{ kop: 'Ambulance', opties: [...(ambuState.phase === 'ophalen' && !ambuState.bezig ? [{ t: 'Andere melding', f: andereMelding }] : []), ...(ambuState.phase === 'uitslag' ? [{ t: 'Volgende dienst', f: nieuweDienst }] : []), { t: 'Opnieuw beginnen', f: () => G.switchMode('ambulance') }] }],
  muziek() { const a = ambuState; return { naam: 'hulp', lagen: a.phase === 'wacht' ? LAAG(.55) : LAAG(1, a.phase === 'ziekenhuis' ? 1 : .4, a.timeLeft < 25 || a.stability < 35 ? 1 : 0), tempo: a.phase !== 'wacht' && a.timeLeft < 15 ? 1.06 : 1 }; },
  hulp: m => m === 'car' ? [['Sirene', 'H'], ['Nitro', 'Shift']] : null,
};

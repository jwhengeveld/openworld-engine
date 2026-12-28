// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen (ambulance.js).
import { G } from '../../engine/kern/core.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildAmbulance, startAmbulance, stopAmbulance, updateAmbulance, ambulanceActionE, ambulancePrompt, ambulanceMarkers, ambuState } from './ambulance.js'; import { klok, plek, LAAG } from '../deel.js';

export default {
  id: 'ambulance', naam: 'Ambulance', desc: 'Haal patiënten op en breng ze snel en voorzichtig naar het ziekenhuis.',
  bouw: buildAmbulance,
  start() { zetLive(false); G.hour = 11.5; setWeather('wolken', true); startAmbulance(); },
  stop: stopAmbulance,
  stap: dt => updateAmbulance(dt),
  actieE: () => ambulanceActionE(),
  markers: ambulanceMarkers,
  prompt: () => ambulancePrompt(),
  stand() { const a = ambuState; return { soort: 'ambulance', groot: klok(a.timeLeft), eenheid: a.phase === 'ziekenhuis' ? 'naar het ziekenhuis' : 'naar de patiënt', t: a.title || 'Wachten op een melding', s: plek(a.street, a.dist), balk: { naam: 'Toestand van de patiënt', p: a.stability / 100, kl: a.stability < 35 ? '#ff5a3c' : '#3ddc84' }, rij: [['Gered', a.saved]] }; },
  muziek() { const a = ambuState; return { naam: 'hulp', lagen: a.phase === 'wacht' ? LAAG(.55) : LAAG(1, a.phase === 'ziekenhuis' ? 1 : .4, a.timeLeft < 25 || a.stability < 35 ? 1 : 0), tempo: a.phase !== 'wacht' && a.timeLeft < 15 ? 1.06 : 1 }; },
  hulp: m => m === 'car' ? [['Sirene', 'H'], ['Nitro', 'Shift']] : null,
};

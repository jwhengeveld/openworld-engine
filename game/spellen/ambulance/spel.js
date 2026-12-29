// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen (ambulance.js).
import { G } from '../../engine/kern/core.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import {
  buildAmbulance,
  startAmbulance,
  stopAmbulance,
  updateAmbulance,
  ambulanceActionE,
  ambulancePrompt,
  ambulanceMarkers,
  ambuState,
  andereMelding,
  nieuweDienst,
  wisselSirene,
  sireneToets,
  inAmbulance,
  DIENST,
} from './ambulance.js';
import { klok, plek, ver, LAAG } from '../deel.js';
import { WIE, beginBij } from '../start/start.js';

export default {
  reizen: 'In dienst rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  tekening: 'M3 7h11v10H3zM14 10h4l3 3v4h-7M6 12h5M8.5 9.5v5M7 17a1.7 1.7 0 1 0 .1 0M17 17a1.7 1.7 0 1 0 .1 0',
  id: 'ambulance',
  heeft: 'ziekenhuis',
  naam: 'Ambulance',
  desc: 'Een dienst van vijf meldingen. Rijd met sirene door het verkeer, help ter plekke en breng de patiënt rustig naar het ziekenhuis.',
  bouw: buildAmbulance,
  instellingen: [beginBij('weg'), WIE],
  start() {
    zetLive(false);
    G.hour = 11.5;
    setWeather('wolken', true);
    startAmbulance();
  },
  stop: stopAmbulance,
  stap: dt => updateAmbulance(dt),
  actieE: () => ambulanceActionE(),
  markers: ambulanceMarkers,
  prompt: () => ambulancePrompt(),
  stand() {
    const a = ambuState,
      au = a.auT > 0 && a.phase === 'ziekenhuis',
      uit = a.phase === 'wacht' || a.phase === 'uitslag',
      op = a.phase === 'ophalen',
      laat = op && a.timeLeft < 0,
      zh = a.phase === 'ziekenhuis' && !a.bezig,
      u = a.melding.u === 'B' ? 'vervoer' : a.melding.u;
    const balk = a.bezig
      ? { naam: a.zorg, p: (a.zorg && a.zorgP) || 0, kl: '#4aa3ff' }
      : uit
        ? null
        : op
          ? {
              naam: laat ? 'Te laat, rijd door' : 'Aanrijtijd',
              p: Math.max(0, a.timeLeft / a.norm),
              kl: a.timeLeft < a.norm * 0.25 ? '#ffb020' : '#3ddc84',
            }
          : {
              naam: au ? `${a.au}  −${Math.max(1, Math.round(a.som))}` : 'Rustig gereden',
              p: a.stability / 100,
              kl: au
                ? (a.auT * 6) % 1 < 0.5
                  ? '#ff2d1a'
                  : '#ffb020'
                : a.stability < 75
                  ? a.stability < 35
                    ? '#ff5a3c'
                    : '#ffb020'
                  : '#3ddc84',
            };
    return {
      soort: 'ambulance',
      streep: true,
      groot: zh ? ver(a.dist) : (laat ? '+' : '') + klok(uit ? 0 : Math.abs(a.timeLeft)),
      /* met de patiënt aan boord telt rustig rijden, niet de klok */ eenheid: a.bezig
        ? 'even wachten'
        : uit
          ? 'melding klaar'
          : `${u}, ${op ? 'naar de patiënt' : 'naar het ziekenhuis'}`,
      t: a.title || 'Wachten op een melding',
      s: uit ? 'Wacht op de meldkamer' : zh ? a.street : plek(a.street, a.dist),
      ...(balk ? { balk } : {}),
      rij: [
        ['Melding', `${Math.min(DIENST, a.ritten.length + (uit ? 0 : 1))}/${DIENST}`],
        ['Sterren', a.ritten.reduce((n, r) => n + r.sterren, 0)],
      ],
    };
  },
  toetsH: sireneToets,
  sirene: inAmbulance,
  keuzes: () => [
    {
      kop: 'Ambulance',
      opties: [
        { t: ambuState.sirene ? 'Sirene uit' : 'Sirene aan', f: wisselSirene },
        ...(ambuState.phase === 'ophalen' && !ambuState.bezig ? [{ t: 'Andere melding', f: andereMelding }] : []),
        ...(ambuState.phase === 'uitslag' ? [{ t: 'Volgende dienst', f: nieuweDienst }] : []),
        { t: 'Opnieuw beginnen', f: () => G.switchMode('ambulance') },
      ],
    },
  ],
  muziek() {
    const a = ambuState,
      haast = a.melding.u === 'A1' && a.timeLeft < 20;
    return {
      naam: 'hulp',
      lagen:
        a.phase === 'wacht'
          ? LAAG(0.55)
          : LAAG(1, a.phase === 'ziekenhuis' ? 1 : 0.4, haast || a.stability < 35 ? 1 : 0),
      tempo: a.phase !== 'wacht' && haast ? 1.06 : 1,
    };
  },
  hulp: m =>
    m === 'car'
      ? [
          ['Sirene', 'H'],
          ['Nitro', 'Shift'],
        ]
      : null,
};

// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen (ambulance.js).
import { rustig } from '../../engine/kern/rustig.js';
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
import { t } from './taal/index.js';

export default {
  get reizen() {
    return t('spel.inDienstRijd');
  }, // op de kaart niet meteen ergens heen
  tekening: 'M3 7h11v10H3zM14 10h4l3 3v4h-7M6 12h5M8.5 9.5v5M7 17a1.7 1.7 0 1 0 .1 0M17 17a1.7 1.7 0 1 0 .1 0',
  id: 'ambulance',
  heeft: 'ziekenhuis',
  get naam() {
    return t('spel.naam');
  },
  get desc() {
    return t('spel.desc');
  },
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
  css: true,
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
              naam: laat ? t('spel.teLaatRijd') : t('spel.aanrijtijd'),
              p: Math.max(0, a.timeLeft / a.norm),
              kl: a.timeLeft < a.norm * 0.25 ? '#ffb020' : '#3ddc84',
            }
          : {
              naam: au ? `${a.au}  −${Math.max(1, Math.round(a.som))}` : t('spel.rustigGereden'),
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
        ? t('spel.evenWachten')
        : uit
          ? t('spel.meldingKlaar')
          : op
            ? t('spel.naarPatient', { u })
            : t('spel.naarZiekenhuis', { u }),
      t: a.title || t('spel.wachtenOpEen'),
      s: uit ? t('spel.wachtOpDe') : zh ? a.adres : plek(a.street, a.dist),
      ...(balk ? { balk } : {}),
      rij: rustig()
        ? []
        : [
            [t('spel.melding'), `${Math.min(DIENST, a.ritten.length + (uit ? 0 : 1))}/${DIENST}`],
            [t('spel.sterren'), a.ritten.reduce((n, r) => n + r.sterren, 0)],
          ],
    };
  },
  toetsH: sireneToets,
  sirene: inAmbulance,
  keuzes: () => [
    {
      kop: t('spel.naam'),
      opties: [
        { t: ambuState.sirene ? t('rit.sireneUit') : t('spel.sireneAan'), f: wisselSirene },
        ...(ambuState.phase === 'ophalen' && !ambuState.bezig
          ? [{ t: t('spel.andereMelding'), f: andereMelding }]
          : []),
        ...(ambuState.phase === 'uitslag' ? [{ t: t('rit.volgendeDienst'), f: nieuweDienst }] : []),
        { t: t('spel.opnieuwBeginnen'), f: () => G.switchMode('ambulance') },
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
          [t('spel.sirene'), 'H'],
          [t('spel.uitstappen'), 'E'],
        ]
      : null,
};

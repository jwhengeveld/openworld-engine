// Politie: een dienst van vijf meldingen: controle, diefstal, vermiste, aanrijding en achtervolging (politiedienst.js, opdrachten.js).
import { G } from '../../engine/kern/core.js';
import { sleutel } from '../../engine/kern/stad.js';
import { pl, applyHandlingPreset } from '../../engine/speler/player.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import {
  buildPolitieDienst,
  startPolitieDienst,
  stopPolitieDienst,
  updatePolitieDienst,
  dienstState,
  politieDienstMarkers,
  tryArrestCrook,
  politiePrompt,
  dropSpikeStrip,
  spikeState,
  switchPoliceVehicle,
  roepHalt,
  MELDINGEN,
} from './politiedienst.js';
import { plek, LAAG, klok } from '../deel.js';
import { actieOpdracht, promptOpdracht, standOpdracht } from './opdrachten.js';
import { PRIO } from './meldkamer.js';
const inDienstwagen = () => pl.mode === 'car' && pl.car?.kit === 'balk';
import { WIE, beginBij } from '../start/start.js';
const hoofd = t => (t ? t[0].toUpperCase() + t.slice(1) : '');

export default {
  reizen: 'In dienst rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  tekening: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 8v8M8 12h8',
  id: 'politie',
  heeft: 'boeven',
  css: true,
  naam: 'Politie',
  desc: 'Een dienst van vijf meldingen: controle, vermiste, aanrijding, dief en achtervolging.',
  bouw: buildPolitieDienst,
  instellingen: [
    {
      sleutel: 'dienst',
      naam: 'Soort dienst',
      std: () => dienstState.type,
      opties: [
        { w: 'gemengd', t: 'Alles door elkaar' },
        { w: 'jacht', t: 'Alleen achtervolgingen' },
      ],
    },
    {
      sleutel: 'wagen',
      naam: 'Wagen',
      std: 'gran',
      opties: [
        { w: 'gran', t: 'Surveillancewagen' },
        { w: 'sprinter', t: 'Bus' },
      ],
    },
    beginBij('weg'),
    WIE,
  ],
  record: () => {
    let n = 0;
    try {
      n = +localStorage.getItem(sleutel('politie-record')) || 0;
    } catch {}
    return n ? `Beste dienst: € ${n}` : '';
  },
  start(w = {}) {
    zetLive(false);
    G.hour = 14.5;
    setWeather('helder', true);
    applyHandlingPreset('supercar');
    if (w.dienst) dienstState.type = w.dienst;
    startPolitieDienst();
    if (w.wagen === 'sprinter') switchPoliceVehicle('sprinter');
  },
  stop: stopPolitieDienst,
  // de vuurknop op het aanraakscherm is hier "Halt" (een tik op F loopt via actieF; de wachttijd vangt het dubbele op)
  stap(dt, cam, vuur) {
    updatePolitieDienst(dt);
    if (vuur && !this.vuurde && pl.mode === 'walk') roepHalt();
    this.vuurde = vuur;
  },
  /** 'auto', 'voet', 'opdracht', 'wacht' of 'einde': in welk deel van de dienst je zit */ fase: () =>
    dienstState.phase,
  actieE: () => (dienstState.phase === 'opdracht' ? actieOpdracht() : tryArrestCrook()),
  actieF: () => (dienstState.phase === 'voet' ? roepHalt() : false),
  toetsX() {
    if (dienstState.phase !== 'auto' || pl.mode !== 'car') return false;
    dropSpikeStrip();
    return true;
  },
  sirene: inDienstwagen,
  markers: politieDienstMarkers,
  prompt: () => (dienstState.phase === 'opdracht' ? promptOpdracht() : politiePrompt()),
  stand() {
    const d = dienstState,
      s = d.suspect,
      m = d.melding;
    if (d.phase === 'wacht' || d.phase === 'einde')
      return {
        soort: 'politie',
        streep: true,
        t: d.log.length >= MELDINGEN ? 'Einde van je dienst' : 'Wachten op de volgende melding',
        rij: [['Opgelost', d.arrests]],
      };
    const wacht = d.phase === 'auto' && s?.wacht,
      rij = [
        ['Melding', `${d.nr} van ${MELDINGEN}`],
        m?.opTijd === null ? [m.rest >= 0 ? 'Aanrijtijd' : 'Te laat', klok(Math.abs(m.rest))] : ['Opgelost', d.arrests],
      ];
    const waar = (wacht || d.phase === 'opdracht') && d.plekNaam ? hoofd(d.plekNaam) : d.streetName;
    if (d.phase === 'opdracht') {
      const o = standOpdracht();
      return {
        soort: 'politie',
        streep: true,
        t: `${d.caseTitle}${m.opTijd === null ? `, ${PRIO[m.prio].toLowerCase()}` : ''}`,
        s: o.s || plek(waar, d.dist),
        balk: o.balk || null,
        rij,
        toets:
          o.toets ||
          (m.prio === 1 && m.opTijd === null && inDienstwagen() && !pl.car.nood ? ['H', 'Zet de sirene aan'] : null),
      };
    }
    return {
      soort: 'politie',
      streep: true,
      t: d.caseTitle,
      s: plek(waar, d.dist),
      balk:
        d.phase === 'voet' || wacht
          ? null
          : d.arrestP > 0
            ? { naam: 'Klemrijden', p: d.arrestP, kl: '#4d8dff' }
            : { naam: 'Auto van de verdachte', p: d.suspectHp / 100 },
      rij,
      toets:
        d.phase === 'voet'
          ? pl.mode === 'car'
            ? ['E', 'Stap uit']
            : ['F', 'Roep: halt, politie']
          : pl.mode === 'walk'
            ? ['E', 'Stap weer in je auto']
            : wacht
              ? inDienstwagen() && !pl.car.nood
                ? ['H', 'Zet de sirene aan']
                : null
              : [
                  'X',
                  spikeState.cd > 0 ? `Spijkermat over ${Math.ceil(spikeState.cd)} s` : 'Spijkermat',
                  spikeState.cd <= 0,
                ],
    };
  },
  keuzes: () => [
    ...(dienstState.phase === 'auto' && !dienstState.suspect?.wacht
      ? [{ kop: 'Versterking', opties: [{ t: 'Spijkermat verderop', f: () => dropSpikeStrip() }] }]
      : []),
    ...(dienstState.phase === 'voet'
      ? [{ kop: 'Aanhouding', opties: [{ t: 'Roep: halt, politie', f: () => roepHalt() }] }]
      : []),
    {
      kop: 'Wagen',
      opties: [
        ['gran', 'Surveillancewagen'],
        ['sprinter', 'Bus'],
      ].map(([id, t]) => ({ t, f: () => switchPoliceVehicle(id) })),
    },
    {
      kop: 'Soort dienst',
      opties: [
        ['gemengd', 'Alles door elkaar'],
        ['jacht', 'Alleen achtervolgingen'],
      ].map(([id, t]) => ({
        t,
        aan: dienstState.type === id,
        f: () => {
          dienstState.type = id;
          G.switchMode('politie');
        },
      })),
    },
    { kop: 'Dienst', opties: [{ t: 'Opnieuw beginnen', f: () => G.switchMode('politie') }] },
  ],
  muziek() {
    const d = dienstState;
    if (d.phase === 'opdracht') return { naam: 'jacht', lagen: LAAG(0.6, d.melding?.prio === 1 ? 0.35 : 0) };
    return {
      naam: 'jacht',
      lagen:
        d.phase === 'wacht' || (!d.suspect && !d.crook)
          ? LAAG(0.6)
          : LAAG(1, d.dist < 140 ? 1 : 0.25, d.dist < 45 || d.phase === 'voet' ? 0.9 : 0),
    };
  },
  hulp: m =>
    m === 'walk'
      ? dienstState.phase === 'voet'
        ? [
            ['Rennen', 'Shift'],
            ['Halt roepen', 'F'],
          ]
        : null
      : m === 'car' && !G.busDienst
        ? dienstState.phase === 'voet'
          ? [
              ['Uitstappen, erachteraan', 'E'],
              ['Sirene', 'H'],
            ]
          : dienstState.phase === 'auto'
            ? [
                ['Sirene', 'H'],
                ['Spijkermat', 'X'],
                ['Nitro', 'Shift'],
              ]
            : [
                ['Sirene', 'H'],
                ['Uitstappen', 'E'],
                ['Nitro', 'Shift'],
              ]
        : null,
};

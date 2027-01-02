// Politie: een dienst van vijf meldingen: controle, diefstal, vermiste, aanrijding en achtervolging (politiedienst.js, opdrachten.js).
import { rustig } from '../../engine/kern/rustig.js';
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
import { t as tekst } from './taal/index.js';
const hoofd = t => (t ? t[0].toUpperCase() + t.slice(1) : '');

export default {
  get reizen() {
    return tekst('spel.inDienstRijd');
  }, // op de kaart niet meteen ergens heen
  tekening: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 8v8M8 12h8',
  id: 'politie',
  heeft: 'boeven',
  css: true,
  get naam() {
    return tekst('spel.naam');
  },
  get desc() {
    return tekst('spel.desc');
  },
  bouw: buildPolitieDienst,
  instellingen: [
    {
      sleutel: 'dienst',
      get naam() {
        return tekst('spel.soortDienst');
      },
      std: () => dienstState.type,
      opties: [
        {
          w: 'gemengd',
          get t() {
            return tekst('spel.allesDoorElkaar');
          },
        },
        {
          w: 'jacht',
          get t() {
            return tekst('spel.alleenAchtervolgingen');
          },
        },
      ],
    },
    {
      sleutel: 'wagen',
      get naam() {
        return tekst('spel.wagen');
      },
      std: 'gran',
      opties: [
        {
          w: 'gran',
          get t() {
            return tekst('spel.surveillancewagen');
          },
        },
        {
          w: 'sprinter',
          get t() {
            return tekst('spel.bus');
          },
        },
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
    return n ? tekst('spel.besteDienst', { e: n }) : '';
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
        t: d.log.length >= MELDINGEN ? tekst('spel.eindeVanJe') : tekst('spel.wachtenOpDe'),
        rij: [[tekst('spel.opgelost'), d.arrests]],
      };
    const wacht = d.phase === 'auto' && s?.wacht,
      rij = [
        ...(rustig() ? [] : [[tekst('spel.melding'), tekst('spel.van', { nr: d.nr, tot: MELDINGEN })]]),
        m?.opTijd === null
          ? [m.rest >= 0 ? tekst('spel.aanrijtijd') : tekst('spel.teLaat'), klok(Math.abs(m.rest))]
          : [tekst('spel.opgelost'), d.arrests],
      ];
    const waar = (wacht || d.phase === 'opdracht') && d.plekNaam ? hoofd(d.plekNaam) : d.streetName;
    if (d.phase === 'opdracht') {
      const o = standOpdracht();
      return {
        soort: 'politie',
        streep: true,
        t: `${d.caseTitle}${m.opTijd === null ? `, ${PRIO()[m.prio].toLowerCase()}` : ''}`,
        s: o.s || plek(waar, d.dist),
        balk: o.balk || null,
        rij,
        toets:
          o.toets ||
          (m.prio === 1 && m.opTijd === null && inDienstwagen() && !pl.car.nood
            ? ['H', tekst('spel.zetDeSirene')]
            : null),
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
            ? { naam: tekst('spel.klemrijden'), p: d.arrestP, kl: '#4d8dff' }
            : { naam: tekst('spel.autoVanDe'), p: d.suspectHp / 100 },
      rij,
      toets:
        d.phase === 'voet'
          ? pl.mode === 'car'
            ? ['E', tekst('opdracht.stapUit')]
            : ['F', tekst('spel.roepHaltPolitie')]
          : pl.mode === 'walk'
            ? ['E', tekst('spel.stapWeerIn')]
            : wacht
              ? inDienstwagen() && !pl.car.nood
                ? ['H', tekst('spel.zetDeSirene')]
                : null
              : [
                  'X',
                  spikeState.cd > 0
                    ? tekst('spel.spijkermatOverS', { s: Math.ceil(spikeState.cd) })
                    : tekst('spel.spijkermat'),
                  spikeState.cd <= 0,
                ],
    };
  },
  keuzes: () => [
    ...(dienstState.phase === 'auto' && !dienstState.suspect?.wacht
      ? [
          {
            kop: tekst('spel.versterking'),
            opties: [{ t: tekst('spel.spijkermatVerderop'), f: () => dropSpikeStrip() }],
          },
        ]
      : []),
    ...(dienstState.phase === 'voet'
      ? [{ kop: tekst('spel.aanhouding'), opties: [{ t: tekst('spel.roepHaltPolitie'), f: () => roepHalt() }] }]
      : []),
    {
      kop: tekst('spel.wagen'),
      opties: [
        ['gran', tekst('spel.surveillancewagen')],
        ['sprinter', tekst('spel.bus')],
      ].map(([id, t]) => ({ t, f: () => switchPoliceVehicle(id) })),
    },
    {
      kop: tekst('spel.soortDienst'),
      opties: [
        ['gemengd', tekst('spel.allesDoorElkaar')],
        ['jacht', tekst('spel.alleenAchtervolgingen')],
      ].map(([id, t]) => ({
        t,
        aan: dienstState.type === id,
        f: () => {
          dienstState.type = id;
          G.switchMode('politie');
        },
      })),
    },
    { kop: tekst('spel.dienst'), opties: [{ t: tekst('spel.opnieuwBeginnen'), f: () => G.switchMode('politie') }] },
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
            [tekst('spel.rennen'), 'Shift'],
            [tekst('spel.haltRoepen'), 'F'],
          ]
        : null
      : m === 'car' && !G.busDienst
        ? dienstState.phase === 'voet'
          ? [
              [tekst('spel.uitstappenErachteraan'), 'E'],
              [tekst('spel.sirene'), 'H'],
            ]
          : dienstState.phase === 'auto'
            ? [
                [tekst('spel.sirene'), 'H'],
                [tekst('spel.spijkermat'), 'X'],
                [tekst('spel.nitro'), 'Shift'],
              ]
            : [
                [tekst('spel.sirene'), 'H'],
                [tekst('spel.uitstappen'), 'E'],
              ]
        : null,
};

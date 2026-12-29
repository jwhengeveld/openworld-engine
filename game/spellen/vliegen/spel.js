// Vliegen: een ronde langs twaalf ringen met een sportvliegtuig, straaljager, dubbeldekker of helikopter (vliegtuig.js, toestel.js, cockpit.js).
import { G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { setWeather, setSeason } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import {
  buildPlane,
  planeStep,
  planeCam,
  startPlane,
  stopPlane,
  planeState,
  planeMarkers,
  togglePlaneSmoke,
  setPlaneType,
  planeHint,
  PLANE_TYPES,
  startLanding,
  stopLanding,
  lesStand,
  NIVEAUS,
  landOpen,
  landRecord,
} from './vliegtuig.js';
import { klok, LAAG } from '../deel.js';
import { beginBij } from '../start/start.js';
import { eigenSleutel } from '../../engine/kern/stad.js';
import { t as tekst } from './taal/index.js';
const beste = t => {
  try {
    return +localStorage.getItem(eigenSleutel('ng-vlucht-', 'vlucht-') + t) || 0;
  } catch {
    return 0;
  }
};

export default {
  get reizen() {
    return tekst('spel.bijHetVliegen');
  }, // op de kaart niet meteen ergens heen
  tekening: 'M12 3c1 0 1.5 2 1.5 4v3l8 4v2l-8-2v4l2.5 2v1.5L12 20.5l-4 1V20l2.5-2v-4l-8 2v-2l8-4V7c0-2 .5-4 1.5-4z',
  id: 'vliegen',
  css: true,
  heeft: 'ringen',
  get naam() {
    return tekst('spel.naam');
  },
  get desc() {
    return tekst('spel.desc');
  },
  regels: { toestel: { stap: planeStep, camera: planeCam, actie: togglePlaneSmoke }, deuren: false, spul: false },
  bouw: buildPlane,
  instellingen: [
    {
      sleutel: 'toestel',
      get naam() {
        return tekst('spel.toestel');
      },
      std: () => planeState.type,
      opties: () => Object.values(PLANE_TYPES).map(p => ({ w: p.id, t: p.naam })),
    },
    {
      sleutel: 'opdracht',
      get naam() {
        return tekst('spel.watGaJe');
      },
      std: 'ringen',
      opties: () => [
        { w: 'ringen', t: tekst('spel.rondeLangsDe') },
        ...NIVEAUS.map((n, i) => ({
          w: 'land' + i,
          t: tekst('spel.landen', { n: n.naam.toLowerCase() }),
          uit: landOpen(i) ? undefined : tekst('spel.eerstPunten'),
        })),
      ],
    },
    {
      ...beginBij('zelf', { gewoon: () => tekst('spel.gewoon'), toon: w => w.opdracht === 'ringen' }),
      get naam() {
        return tekst('spel.beginnenBoven');
      },
    } /* de landingsbaan ligt vast */,
  ],
  record: w => {
    if (w.opdracht !== 'ringen') {
      const n = landRecord(+w.opdracht.slice(4));
      return n ? tekst('spel.besteLandingPunten', { n }) : '';
    }
    const t = beste(w.toestel);
    return t ? tekst('spel.recordMetDit', { tijd: klok(t, 1) }) : '';
  },
  start(w = {}) {
    zetLive(false);
    G.hour = 13.0;
    setWeather('helder', true);
    setSeason('zomer', true);
    startPlane(w.toestel || planeState.type);
    if (w.opdracht?.startsWith('land')) startLanding(+w.opdracht.slice(4));
  },
  stop: stopPlane,
  markers: planeMarkers,
  stand: () =>
    planeState.les
      ? (l => ({
          icoon: 'vliegen',
          groot: planeState.alt,
          eenheid: tekst('cockpit.meterHoog'),
          t: planeHint(),
          s: tekst('spel.landen2', { wind: l.wind }),
          rechts: l.rechts,
        }))(lesStand())
      : {
          icoon: 'vliegen',
          groot: planeState.ringsHit,
          eenheid: tekst('spel.vanRingen', { n: planeState.ringsTotal }),
          s: planeHint(),
          rechts: {
            groot: klok(planeState.tijd),
            s: planeState.best
              ? tekst('spel.record', { tijd: klok(planeState.best, 1) })
              : planeState.ringsHit
                ? ''
                : tekst('spel.deTijdLoopt'),
          },
        },
  hulp: m =>
    m !== 'plane'
      ? null
      : planeState.type === 'heli'
        ? [
            [tekst('spel.omhoogOfOmlaag'), 'W S'],
            [tekst('spel.vooruitOfTerug'), '↑ ↓'],
            [tekst('spel.draaien'), '← →'],
            [tekst('spel.extraSnel'), 'Shift'],
            [tekst('spel.anderToestel'), 'I'],
          ]
        : [
            [tekst('spel.sturen'), '← ↑ ↓ →'],
            [tekst('spel.meerOfMinder'), 'W S'],
            [tekst('spel.extraSnel'), 'Shift'],
            [tekst('spel.cockpit'), 'V'],
            [tekst('spel.anderToestel'), 'I'],
          ],
  keuzes: () => [
    {
      kop: tekst('spel.landen3'),
      opties: [
        ...NIVEAUS.map((n, i) => ({
          t: landOpen(i)
            ? landRecord(i)
              ? tekst('spel.metBeste', { naam: n.naam, n: landRecord(i) })
              : n.naam
            : tekst('spel.eerstPunten2', { naam: n.naam }),
          aan: planeState.les?.niveau === i,
          blijf: !landOpen(i),
          f: () => {
            if (landOpen(i)) startLanding(i);
          },
        })),
        ...(planeState.les ? [{ t: tekst('spel.terugNaarDe'), f: () => stopLanding() }] : []),
      ],
    },
    {
      kop: tekst('spel.vliegtuig'),
      opties: Object.values(PLANE_TYPES).map(p => ({
        t: p.naam,
        aan: planeState.type === p.id,
        f: () => setPlaneType(p.id),
      })),
    },
    {
      kop: tekst('spel.rook'),
      opties: [
        {
          t: tekst('spel.aan'),
          aan: !!planeState.smoke,
          blijf: 1,
          f: () => {
            if (!planeState.smoke) togglePlaneSmoke();
          },
        },
        {
          t: tekst('spel.uit'),
          aan: !planeState.smoke,
          blijf: 1,
          f: () => {
            if (planeState.smoke) togglePlaneSmoke();
          },
        },
      ],
    },
  ],
  muziek: () => ({
    naam: 'vlucht',
    lagen: LAAG(1, planeState.alt > 25 ? 0.9 : 0.2, pl.nitroOn || planeState.speedKmh > 330 ? 0.8 : 0),
  }),
};

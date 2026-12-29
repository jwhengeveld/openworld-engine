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
const beste = t => {
  try {
    return +localStorage.getItem(eigenSleutel('ng-vlucht-', 'vlucht-') + t) || 0;
  } catch {
    return 0;
  }
};

export default {
  reizen: 'Bij het vliegen vlieg je er zelf heen.', // op de kaart niet meteen ergens heen
  tekening: 'M12 3c1 0 1.5 2 1.5 4v3l8 4v2l-8-2v4l2.5 2v1.5L12 20.5l-4 1V20l2.5-2v-4l-8 2v-2l8-4V7c0-2 .5-4 1.5-4z',
  id: 'vliegen',
  css: true,
  heeft: 'ringen',
  naam: 'Vliegen',
  desc: 'Vlieg met een sportvliegtuig, straaljager, dubbeldekker of helikopter een ronde langs twaalf ringen. Of oefen landen op een grasbaan, ook met zijwind.',
  regels: { toestel: { stap: planeStep, camera: planeCam, actie: togglePlaneSmoke }, deuren: false, spul: false },
  bouw: buildPlane,
  instellingen: [
    {
      sleutel: 'toestel',
      naam: 'Toestel',
      std: () => planeState.type,
      opties: () => Object.values(PLANE_TYPES).map(p => ({ w: p.id, t: p.naam })),
    },
    {
      sleutel: 'opdracht',
      naam: 'Wat ga je doen?',
      std: 'ringen',
      opties: () => [
        { w: 'ringen', t: 'Ronde langs de ringen' },
        ...NIVEAUS.map((n, i) => ({
          w: 'land' + i,
          t: `Landen, ${n.naam.toLowerCase()}`,
          uit: landOpen(i) ? undefined : 'eerst 60 punten',
        })),
      ],
    },
    beginBij('zelf', { naam: 'Beginnen boven', toon: w => w.opdracht === 'ringen' }) /* de landingsbaan ligt vast */,
  ],
  record: w => {
    if (w.opdracht !== 'ringen') {
      const n = landRecord(+w.opdracht.slice(4));
      return n ? `Beste landing: ${n} punten` : '';
    }
    const t = beste(w.toestel);
    return t ? `Record met dit toestel: ${klok(t, 1)}` : '';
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
          eenheid: 'meter hoog',
          t: planeHint(),
          s: `Landen, ${l.wind}`,
          rechts: l.rechts,
        }))(lesStand())
      : {
          icoon: 'vliegen',
          groot: planeState.ringsHit,
          eenheid: `van ${planeState.ringsTotal} ringen`,
          s: planeHint(),
          rechts: {
            groot: klok(planeState.tijd),
            s: planeState.best
              ? `Record ${klok(planeState.best, 1)}`
              : planeState.ringsHit
                ? ''
                : 'De tijd loopt vanaf de eerste ring',
          },
        },
  hulp: m =>
    m !== 'plane'
      ? null
      : planeState.type === 'heli'
        ? [
            ['Omhoog of omlaag', 'W S'],
            ['Vooruit of terug', '↑ ↓'],
            ['Draaien', '← →'],
            ['Extra snel', 'Shift'],
            ['Ander toestel', 'I'],
          ]
        : [
            ['Sturen', '← ↑ ↓ →'],
            ['Meer of minder gas', 'W S'],
            ['Extra snel', 'Shift'],
            ['Cockpit', 'V'],
            ['Ander toestel', 'I'],
          ],
  keuzes: () => [
    {
      kop: 'Landen',
      opties: [
        ...NIVEAUS.map((n, i) => ({
          t: landOpen(i)
            ? `${n.naam}${landRecord(i) ? `, beste ${landRecord(i)}` : ''}`
            : `${n.naam} (eerst 60 punten)`,
          aan: planeState.les?.niveau === i,
          blijf: !landOpen(i),
          f: () => {
            if (landOpen(i)) startLanding(i);
          },
        })),
        ...(planeState.les ? [{ t: 'Terug naar de ringen', f: () => stopLanding() }] : []),
      ],
    },
    {
      kop: 'Vliegtuig',
      opties: Object.values(PLANE_TYPES).map(p => ({
        t: p.naam,
        aan: planeState.type === p.id,
        f: () => setPlaneType(p.id),
      })),
    },
    {
      kop: 'Rook',
      opties: [
        {
          t: 'Aan',
          aan: !!planeState.smoke,
          blijf: 1,
          f: () => {
            if (!planeState.smoke) togglePlaneSmoke();
          },
        },
        {
          t: 'Uit',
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

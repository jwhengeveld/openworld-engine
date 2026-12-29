// Fotodrone: zweef boven de stad en leg bekende plekken vast (drone.js). De drone zelf kan ook in andere spellen opstijgen; dit is het spel eromheen.
import { G } from '../../engine/kern/core.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import {
  startDrone,
  stopDrone,
  droneState,
  toonAlbum,
  wisKeuzes,
  droneMarkers,
  droneStand,
  vliegNaar,
  volgende,
  toonEinde,
  startRace,
  stopRace,
} from './drone.js';
import { bouwRace } from './race.js';
import { beginBij } from '../start/start.js';
import { LAAG } from '../deel.js';
import { STAD } from '../../engine/kern/stad.js';
import { telwoord } from '../deel.js';

export default {
  reizen: 'Met de fotodrone vlieg je er zelf heen.', // op de kaart niet meteen ergens heen
  regels: { droneVast: true, deuren: false, spul: false },
  tekening: 'M9 10h6v4H9zM9 10L5 7M15 10l4-3M9 14l-4 3M15 14l4 3M2 7h6M16 7h6M2 17h6M16 17h6',
  id: 'drone',
  css: true,
  bouw: bouwRace,
  naam: 'Fotodrone',
  desc: `Zweef boven de stad, leg ${STAD.fotoplekken?.length ? `${telwoord(STAD.fotoplekken.length)} bekende plekken` : 'de mooiste plekken'} vast en vlieg de poortjesrace.`,
  instellingen: [
    {
      sleutel: 'opdracht',
      naam: 'Wat ga je doen?',
      std: 'foto',
      opties: [
        { w: 'foto', t: 'Foto’s maken' },
        { w: 'race', t: 'Poortjesrace' },
      ],
    },
    beginBij('zelf', { naam: 'Beginnen boven', toon: w => w.opdracht === 'foto' }) /* de poortjes staan vast */,
  ],
  start(w = {}) {
    zetLive(false);
    G.hour = 18.4;
    setWeather('helder', true);
    startDrone();
    if (w.opdracht === 'race') startRace();
  },
  stop: stopDrone,
  markers: droneMarkers,
  stand: () => droneStand(),
  hulp: m =>
    m === 'drone'
      ? [
          ['Foto maken', 'F'],
          ['Vliegen', '← ↑ ↓ →'],
          ['Omhoog en omlaag', 'Spatie C'],
          ['Zoomen', 'Muiswiel'],
          ['Album en vliegen naar', 'I'],
        ]
      : null,
  keuzes: () => [
    {
      kop: 'Poortjesrace',
      opties: droneState.race
        ? [
            { t: 'Opnieuw', f: () => startRace() },
            { t: 'Stoppen', f: () => stopRace() },
          ]
        : [{ t: 'Start de race', f: () => startRace() }],
    },
    ...(volgende() && !droneState.race
      ? [{ kop: 'Volgende plek', opties: [{ t: `Vlieg naar ${volgende().naam}`, f: () => vliegNaar() }] }]
      : []),
    {
      kop: 'Foto’s',
      opties: [
        { t: 'Fotoalbum', f: () => toonAlbum() },
        ...(droneState.plekken.length && droneState.plekken.every(q => q.st)
          ? [{ t: 'Uitslag', f: () => toonEinde() }]
          : []),
        ...wisKeuzes(),
      ],
    },
    {
      kop: 'Licht (ochtend en avondzon leveren extra op)',
      opties: [
        ['Ochtend', 7.4],
        ['Middag', 13],
        ['Avondzon', 18.4],
        ['Nacht', 22.5],
      ].map(([t, h]) => ({
        t,
        blijf: 1,
        aan: Math.abs(G.hour - h) < 0.6,
        f: () => {
          G.hour = h;
        },
      })),
    },
  ],
  muziek: () => ({
    naam: 'vlucht',
    lagen: droneState.race && !droneState.race.klaar ? LAAG(1, 1) : LAAG(0.8, droneState.sterren % 3 ? 0.3 : 0.15),
  }),
};

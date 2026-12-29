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
import { t as tekst } from './taal/index.js';

export default {
  get reizen() {
    return tekst('spel.metDeFotodrone');
  }, // op de kaart niet meteen ergens heen
  regels: { droneVast: true, deuren: false, spul: false },
  tekening: 'M9 10h6v4H9zM9 10L5 7M15 10l4-3M9 14l-4 3M15 14l4 3M2 7h6M16 7h6M2 17h6M16 17h6',
  id: 'drone',
  css: true,
  bouw: bouwRace,
  get naam() {
    return tekst('spel.naam');
  },
  get desc() {
    const n = STAD.fotoplekken?.length;
    return n ? tekst('spel.uitleg', { aantal: telwoord(n) }) : tekst('spel.uitlegVrij');
  },
  instellingen: [
    {
      sleutel: 'opdracht',
      get naam() {
        return tekst('spel.watGaJe');
      },
      std: 'foto',
      opties: [
        {
          w: 'foto',
          get t() {
            return tekst('spel.fotosMaken');
          },
        },
        {
          w: 'race',
          get t() {
            return tekst('spel.poortjesrace');
          },
        },
      ],
    },
    {
      ...beginBij('zelf', { gewoon: () => tekst('spel.gewoon'), toon: w => w.opdracht === 'foto' }),
      get naam() {
        return tekst('spel.beginnenBoven');
      },
    } /* de poortjes staan vast */,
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
          [tekst('spel.fotoMaken'), 'F'],
          [tekst('spel.vliegen'), '← ↑ ↓ →'],
          [tekst('spel.omhoogEnOmlaag'), 'Spatie C'],
          [tekst('spel.zoomen'), 'Muiswiel'],
          [tekst('spel.albumEnVliegen'), 'I'],
        ]
      : null,
  keuzes: () => [
    {
      kop: tekst('spel.poortjesrace'),
      opties: droneState.race
        ? [
            { t: tekst('spel.opnieuw'), f: () => startRace() },
            { t: tekst('spel.stoppen'), f: () => stopRace() },
          ]
        : [{ t: tekst('spel.startDeRace'), f: () => startRace() }],
    },
    ...(volgende() && !droneState.race
      ? [
          {
            kop: tekst('spel.volgendePlek'),
            opties: [{ t: tekst('spel.vliegNaar', { naam: volgende().naam }), f: () => vliegNaar() }],
          },
        ]
      : []),
    {
      kop: tekst('spel.fotos'),
      opties: [
        { t: tekst('drone.fotoalbum'), f: () => toonAlbum() },
        ...(droneState.plekken.length && droneState.plekken.every(q => q.st)
          ? [{ t: tekst('spel.uitslag'), f: () => toonEinde() }]
          : []),
        ...wisKeuzes(),
      ],
    },
    {
      kop: tekst('spel.lichtOchtendEn'),
      opties: [
        [tekst('spel.ochtend'), 7.4],
        [tekst('spel.middag'), 13],
        [tekst('spel.avondzon'), 18.4],
        [tekst('spel.nacht'), 22.5],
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

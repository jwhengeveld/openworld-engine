// Fotodrone: zweef boven de stad en leg bekende plekken vast (drone.js). De drone zelf kan ook in andere spellen opstijgen; dit is het spel eromheen.
import { G } from '../../engine/kern/core.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { startDrone, stopDrone, droneState, toonAlbum, wisFotos, droneMarkers, droneStand } from './drone.js'; import { LAAG } from '../deel.js';

export default {
  id: 'drone', heeft: 'fotoplekken', naam: 'Fotodrone', desc: 'Zweef boven de stad en leg vijftien bekende plekken vast. Hoe mooier de foto, hoe meer sterren.',
  start() { zetLive(false); G.hour = 18.4; setWeather('helder', true); startDrone(); },
  stop: stopDrone,
  markers: droneMarkers,
  stand: () => droneStand(),
  keuzes: () => [{ kop: 'Foto’s', opties: [{ t: 'Fotoalbum', f: () => toonAlbum() }, { t: 'Opnieuw beginnen', f: () => { wisFotos(); G.switchMode('drone'); } }] }, { kop: 'Licht', opties: [['Ochtend', 7.4], ['Middag', 13], ['Avondzon', 18.4], ['Nacht', 22.5]].map(([t, h]) => ({ t, blijf: 1, aan: Math.abs(G.hour - h) < .6, f: () => { G.hour = h; } })) }],
  muziek: () => ({ naam: 'vlucht', lagen: LAAG(.8, droneState.sterren % 3 ? .3 : .15) }),
};

// Vliegen: een ronde langs twaalf ringen met een sportvliegtuig, straaljager, dubbeldekker of helikopter (vliegtuig.js, toestel.js, cockpit.js).
import { G } from '../../engine/kern/core.js'; import { pl } from '../../engine/speler/player.js'; import { setWeather, setSeason } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { buildPlane, startPlane, stopPlane, planeState, planeMarkers, togglePlaneSmoke, setPlaneType, planeHint, PLANE_TYPES } from './vliegtuig.js'; import { klok, LAAG } from '../deel.js';

export default {
  id: 'vliegen', css: true, heeft: 'ringen', naam: 'Vliegen', desc: 'Vlieg met een sportvliegtuig, straaljager, dubbeldekker of helikopter een ronde langs twaalf ringen. Netjes landen in het gras levert geld op.',
  bouw(scene) { buildPlane(scene); G.togglePlaneSmoke = togglePlaneSmoke; },
  start() { zetLive(false); G.hour = 13.0; setWeather('helder', true); setSeason('zomer', true); startPlane(planeState.type); },
  stop: stopPlane,
  markers: planeMarkers,
  stand: () => ({ icoon: 'vliegen', groot: planeState.ringsHit, eenheid: `van ${planeState.ringsTotal} ringen`, s: planeHint(), rechts: { groot: klok(planeState.tijd), s: planeState.best ? `Record ${klok(planeState.best, 1)}` : planeState.ringsHit ? '' : 'De tijd loopt vanaf de eerste ring' } }),
  hulp: m => m !== 'plane' ? null : planeState.type === 'heli' ? [['Omhoog of omlaag', 'W S'], ['Vooruit of terug', '↑ ↓'], ['Draaien', '← →'], ['Extra snel', 'Shift'], ['Ander toestel', 'I']] : [['Sturen', '← ↑ ↓ →'], ['Meer of minder gas', 'W S'], ['Extra snel', 'Shift'], ['Cockpit', 'V'], ['Ander toestel', 'I']],
  keuzes: () => [{ kop: 'Vliegtuig', opties: Object.values(PLANE_TYPES).map(p => ({ t: p.naam, aan: planeState.type === p.id, f: () => setPlaneType(p.id) })) }, { kop: 'Rook', opties: [{ t: 'Aan', aan: !!planeState.smoke, blijf: 1, f: () => { if (!planeState.smoke) togglePlaneSmoke(); } }, { t: 'Uit', aan: !planeState.smoke, blijf: 1, f: () => { if (planeState.smoke) togglePlaneSmoke(); } }] }],
  muziek: () => ({ naam: 'vlucht', lagen: LAAG(1, planeState.alt > 25 ? .9 : .2, pl.nitroOn || planeState.speedKmh > 330 ? .8 : 0) }),
};

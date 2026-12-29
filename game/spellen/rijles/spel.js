// Rijles: leren rijden volgens de verkeersregels in de echte stad, met zes lessen en een rijexamen (rijles.js).
import { G } from '../../engine/kern/core.js'; import { zetLive } from '../../engine/kern/live.js'; import { setWeather, setSeason } from '../../engine/beeld/sky.js';
import { bouwRijles, startRijles, stopRijles, stapRijles, standRijles, keuzesRijles, markersRijles, lessenKeuze, volgendeLes, pasRegel, bekijkRijbewijs } from './rijles.js';
import { sleutel } from '../../engine/kern/stad.js'; import { LAAG } from '../deel.js';

export default {
  terug: 'Terug',
  instellingen: [{ sleutel: 'les', naam: 'Kies een les', rooster: true, onthoud: false, std: volgendeLes, opties: lessenKeuze }],
  record: pasRegel,
  /* het rijbewijs hangt onder aan het startscherm; sluiten brengt je terug */
  extra() { let pas = null; try { pas = localStorage.getItem(sleutel('rijbewijs')); } catch {} return pas ? [['Rijbewijs', () => bekijkRijbewijs(() => G.kiesSpel('rijles'))]] : []; },
  reizen: 'Tijdens de rijles rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  id: 'rijles', naam: 'Rijles', desc: 'Leer rijden volgens de regels: borden, voorrang, verkeerslichten en zebrapaden. Zes korte lessen en dan het examen voor je rijbewijs.',
  css: true,
  bouw: bouwRijles,
  start(w) { zetLive(false); G.hour = 10.5; setWeather('helder', true); setSeason('zomer', true); startRijles(w?.les); },
  stop: stopRijles,
  stap: stapRijles,
  actieE: () => true, /* uitstappen kan niet midden in de les */
  stand: standRijles,
  keuzes: keuzesRijles,
  markers: markersRijles,
  muziek: () => ({ naam: 'vlucht', lagen: LAAG(.45) }),
  hulp: m => m === 'car' ? [['Richting links', 'Q'], ['Richting rechts', 'E'], ['Terug op de route', 'K'], ['Lessen', 'I']] : null,
};

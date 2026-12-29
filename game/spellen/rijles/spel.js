// Rijles: leren rijden volgens de verkeersregels in de echte stad, met zes lessen en een rijexamen (rijles.js).
import { G } from '../../engine/kern/core.js';
import { zetLive } from '../../engine/kern/live.js';
import { setWeather, setSeason } from '../../engine/beeld/sky.js';
import {
  bouwRijles,
  startRijles,
  stopRijles,
  bewaarRijles,
  hervatRijles,
  stapRijles,
  standRijles,
  keuzesRijles,
  markersRijles,
  lessenKeuze,
  volgendeLes,
  pasRegel,
  bekijkRijbewijs,
} from './rijles.js';
import { sleutel } from '../../engine/kern/stad.js';
import { LAAG } from '../deel.js';
import { beginBij } from '../start/start.js';

export default {
  terug: 'Terug',
  instellingen: [
    { sleutel: 'les', naam: 'Kies een les', rooster: true, onthoud: false, std: volgendeLes, opties: lessenKeuze },
    beginBij('weg', { naam: 'Rijden in de buurt van' }),
  ],
  record: pasRegel,
  /* het rijbewijs hangt onder aan het startscherm; sluiten brengt je terug */
  extra() {
    let pas = null;
    try {
      pas = localStorage.getItem(sleutel('rijbewijs'));
    } catch {}
    return pas ? [['Rijbewijs', () => bekijkRijbewijs(() => G.kiesSpel('rijles'))]] : [];
  },
  reizen: 'Tijdens de rijles rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  tekening: 'M12 3a9 9 0 1 0 .1 0M12 10a2 2 0 1 0 .1 0M3.5 10l6.5 1.5M20.5 10L14 11.5M12 14v7',
  id: 'rijles',
  naam: 'Rijles',
  desc: 'Leer rijden volgens de regels: borden, voorrang, verkeerslichten en zebrapaden. Zes korte lessen en dan het examen voor je rijbewijs.',
  css: true,
  bouw: bouwRijles,
  start(w) {
    zetLive(false);
    G.hour = 10.5;
    setWeather('helder', true);
    setSeason('zomer', true);
    startRijles(w?.les, w?.verder);
  },
  bewaar: bewaarRijles,
  hervat: hervatRijles,
  stop: stopRijles,
  stap: stapRijles,
  actieE: () => true /* uitstappen kan niet midden in de les */,
  stand: standRijles,
  keuzes: keuzesRijles,
  markers: markersRijles,
  muziek: () => ({ naam: 'vlucht', lagen: LAAG(0.45) }),
  hulp: m =>
    m === 'car'
      ? [
          ['Richting links', 'Q'],
          ['Richting rechts', 'E'],
          ['Terug op de route', 'K'],
          ['Lessen', 'I'],
        ]
      : null,
};

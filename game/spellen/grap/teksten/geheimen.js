// De geheimen die in elke stad zitten: id, euro en extra (de beloning) en nodig. Naam, tip (staat in het logboek) en zin (bij het vinden) staan in taal/ onder geheim.<id>.
// Wanneer je er een vindt staat in toetsen.js, onder dezelfde id. nodig: 'halte', 'bank', 'lamp', 'spul', 'omgeving': zonder dat telt hij in deze stad niet mee.
import { t } from '../taal/index.js';

const geheim = (id, o) => ({
  id,
  ...o,
  get naam() {
    return t(`geheim.${id}.naam`);
  },
  get tip() {
    return t(`geheim.${id}.tip`);
  },
  get zin() {
    return t(`geheim.${id}.zin`);
  },
});
export const GEHEIMEN = [
  geheim('g-nachtlamp', { euro: 4, nodig: 'lamp' }),
  geheim('g-middernacht', { euro: 12, nodig: 'bank' }),
  geheim('g-schuilen', { euro: 5 }),
  geheim('g-dak', { euro: 10 }),
  geheim('g-kabouters', { euro: 15 }),
  geheim('g-dansje', { euro: 3, extra: 'vaart' }),
  geheim('g-niks', { euro: 11 }),
  geheim('g-vering', { euro: 2, extra: 'vaart' }),
  geheim('g-uithethoofd', { euro: 6 }),
  geheim('g-rondjes', { euro: 5, nodig: 'lamp' }),
  geheim('g-halte', { euro: 4, nodig: 'halte' }),
  geheim('g-nachtzwem', { euro: 7 }),
  geheim('g-sneeuwpop', { euro: 8 }),
  geheim('g-eend', { euro: 3 }),
  geheim('g-noen', { euro: 9 }),
  geheim('g-driekamp', { euro: 12, extra: 'vaart' }),
  geheim('g-rand', { euro: 10 }),
  geheim('g-allessoort', { euro: 10 }),
  geheim('g-spoor', { euro: 20, extra: 'vuurwerk', nodig: 'lamp' }),
  geheim('g-spatbord', { euro: 6 }),
  geheim('g-vierover', { euro: 4 }),
  geheim('g-zwijgen', { euro: 5 }),
  geheim('g-terug', { euro: 9 }),
  geheim('g-geenhaast', { euro: 7 }),
  geheim('g-ochtend', { euro: 6 }),
  geheim('g-brug', { euro: 6 }),
  geheim('g-buurt', { euro: 25, extra: 'vuurwerk' }),
  geheim('g-kabouterreis', { euro: 8, nodig: 'spul' }),
  geheim('g-kliko', { euro: 3, nodig: 'spul' }),
  geheim('g-dakbal', { euro: 4, nodig: 'spul' }),
  geheim('g-bankier', { euro: 6, nodig: 'omgeving' }),
  geheim('g-aanhouder', { euro: 3 }),
];

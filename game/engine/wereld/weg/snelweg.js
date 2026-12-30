// De ingemeten snelweg van de stad (data/snelweg.json), als die er is: strepen, vangrails, portalen en matrixborden van Rijkswaterstaat.
import { json } from '../../kern/laden.js';
import { heeftLaag } from '../../kern/stad.js';

/** d = de gegevens, wacht = nog onderweg */
export const snelweg = { d: null, wacht: heeftLaag('snelweg') };
/** belooft de gegevens, of null in een stad zonder ingemeten snelweg */
export const snelwegKlaar = snelweg.wacht
  ? json('snelweg')
      .then(d => (snelweg.d = d))
      .catch(() => null)
      .finally(() => (snelweg.wacht = false))
  : Promise.resolve(null);

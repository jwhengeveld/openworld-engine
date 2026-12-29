// De ingang van de eigen code van deze stad: hier meld je aan wat de kaart niet weet. Welke haken er zijn staat in docs/ENGINE.md van de engine.
import { haak } from 'openworld';
import { bouwKoepel } from './koepel.js';

haak('bouwLaat', scene => {
  bouwKoepel(scene);
});

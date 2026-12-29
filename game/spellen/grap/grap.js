// Humor, leeswerk en geheimen die in elke stad zitten. Teksten staan los in teksten/, per soort een bestand; hier komt alles samen.
import { G } from '../../engine/kern/core.js';
import { actief } from '../praat/praat.js';
import { bouwEi } from './ei.js';
import { hangOp, bijDeur } from './plaatsen.js';
import { bouwDeuren, stapDeuren } from './deuren.js';
import { bouwVel, stapVel, vernieuw } from './vel.js';
import { bouwLezen, stapLezen } from './lezen.js';
import { bouwStraat, stapStraat } from './straat.js';
import { bouwGeheimen, stapGeheimen } from './geheimen.js';
import { bouwKabouters, stapKabouters } from './kabouters.js';
import { stapNieuwtjes } from './nieuwtjes.js';

/** tijdens het laden, na de praat-map: die heeft de figuren en de regels van de voorbijgangers */
export function bouwGrap(scene) {
  bouwEi();
  hangOp();
  bouwDeuren(bijDeur);
  bouwVel(scene);
  bouwLezen();
  bouwStraat();
  bouwKabouters(scene);
  bouwGeheimen();
}
/** elk beeld; buiten het vrije spel houdt alles zich stil */
export function stapGrap(dt) {
  if (stapDeuren()) vernieuw();
  stapVel(G.eye, actief());
  stapLezen(dt);
  stapStraat(dt);
  stapGeheimen(dt);
  stapKabouters(dt);
  stapNieuwtjes();
}

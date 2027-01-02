// Wat er in tram en bus naast de weg in beeld staat: de rijhendel en noodrem van de tram, en de knop voor de omroep.
import { cab } from '../../engine/ov/cabine.js';
import { maakHendel } from '../../engine/scherm/hendel.js';
import { G } from '../../engine/kern/core.js';
import { rijdtTram, wisselOmroep, omroepOpen, sluitOmroep } from './omroep.js';
import { t as tekst } from './taal/index.js';

let K = null;
function maak() {
  const H = maakHendel(
      {
        naam: tekst('paneel.hendel'),
        rijden: tekst('paneel.rijden'),
        remmen: tekst('paneel.remmen'),
        noodrem: tekst('paneel.noodrem'),
        spatie: tekst('paneel.spatie'),
      },
      v => (cab.hendel = v),
      v => (cab.nood = v)
    ),
    o = document.createElement('button');
  o.type = 'button';
  o.id = 'omroep-knop';
  o.dataset.i = 'omroep';
  o.append(tekst('omroep.knop'), Object.assign(document.createElement('kbd'), { textContent: 'O' }));
  o.onclick = () => wisselOmroep();
  document.getElementById('hud').append(H.hendel, H.nood, o);
  K = { ...H, o };
}
/** elk beeld; inBus = de speler rijdt een bus in dienst */
export function toonPaneel(inBus) {
  const tram = rijdtTram() && !G.paused;
  document.body.classList.toggle('tramhendel', tram);
  document.body.classList.toggle('ovrit', tram || inBus);
  if (!tram) cab.nood = false;
  if (!K) {
    if (!tram && !inBus) return;
    maak();
  }
  K.hendel.hidden = K.nood.hidden = !tram;
  K.o.hidden = !tram && !inBus;
  if (K.o.hidden && omroepOpen()) sluitOmroep();
  /* in de bus hoort de knop op een aanraakscherm bij de andere knoppen */ const plek = document.getElementById(
    !tram && document.body.classList.contains('touch') ? 'touch' : 'hud'
  );
  K.o.classList.toggle('raak-knop', plek.id === 'touch');
  if (K.o.parentNode !== plek) plek.insertBefore(K.o, plek.id === 'touch' ? document.getElementById('t-rij') : null);
  if (tram) K.toon(cab.hendel);
}

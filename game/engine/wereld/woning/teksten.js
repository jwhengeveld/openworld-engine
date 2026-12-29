// Wat er aan de deur en binnen gezegd wordt. De regels staan per taal in engine/taal onder `thuis`; een regel toevoegen mag gewoon: er wordt willekeurig gekozen. Houd het kort en vriendelijk.
// weg: niemand doet open · slaapt: het is nacht · open: de bewoner doet open · leeg: het huis staat leeg · praat, oud, student, kind: wat iemand binnen zegt · dag: als je weggaat
import { t } from '../../taal/index.js';
const vorig = {};
/** een regel uit lijst `soort`, nooit twee keer achter elkaar dezelfde */
export function regel(soort) {
  const L = t.lijst('thuis.' + soort);
  let i;
  do i = (Math.random() * L.length) | 0;
  while (L.length > 1 && i === vorig[soort]);
  vorig[soort] = i;
  return L[i];
}

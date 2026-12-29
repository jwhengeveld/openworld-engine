// Losse opmerkingen van voorbijgangers. De zinnen staan in taal/ onder regels.<situatie>: zet een regel bij de situatie waar hij past (of maak
// een nieuw lijstje en geef in situaties() van omstanders.js aan wanneer dat geldt). {stad} en {straat} worden ingevuld; een regel met {straat}
// komt alleen op een weg met naam. Kort houden: het moet in een tekstballon passen. Droog, vriendelijk, niemand belachelijk maken.
import nl from './taal/nl.js';
import { t } from './taal/index.js';

/** wat een stad of een pakket erbij zet, per situatie: een zin, of een functie die zinnen in de taal van de speler geeft */
export const REGELS = Object.fromEntries(Object.keys(nl.regels).map(k => [k, []]));
/** alle regels bij een situatie, die van de stad erbij */
export const regelsBij = k => [
  ...(k in nl.regels ? t.lijst(`regels.${k}`) : []),
  ...(REGELS[k] || []).flatMap(q => (typeof q === 'function' ? q() : q)),
];

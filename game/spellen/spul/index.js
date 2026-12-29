// Losse voorwerpen in de stad: welke er zijn, waar ze liggen en wat je ermee kunt. De natuurkunde zit in engine/leven/spul/.
import { G } from '../../engine/kern/core.js';
import { on } from '../../engine/kern/input.js';
import { regels } from '../../engine/kern/spelregels.js';
import { ui } from '../../engine/kern/melding.js';
import { buildSpul, plaatsPerTegel, trap } from '../../engine/leven/spul/spul.js';
import { meldBallen } from './ballen.js';
import { meldStraatspul } from './straatspul.js';
import { meldTuinspul } from './tuinspul.js';
import { vulTegel } from './plaatsing.js';
import { startSpelletjes } from './spelletjes.js';

/** hier is F vrij om te schoppen; in de andere spellen heeft die toets al werk */
const TRAP = new Set(['vrij', 'buiten']);

export function bouwSpul(scene) {
  meldBallen();
  meldStraatspul();
  meldTuinspul();
  plaatsPerTegel(vulTegel);
  buildSpul(scene);
  startSpelletjes();
  on('KeyF', () => {
    if (G.speelt?.() && !ui.open && TRAP.has(G.gameMode)) trap();
  });
}

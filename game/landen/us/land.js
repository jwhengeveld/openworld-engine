// Verenigde Staten: modulair landpakket. Wat elk veld doet staat in docs/LANDEN.md.
import { borden } from './borden.js';
import { kenteken } from './kenteken.js';
import { politie } from './politie.js';
import { ambulance } from './ambulance.js';
import { gevels } from './gevels.js';
import { snelwegen } from './snelwegen.js';
import { treinen, ov } from './treinen.js';
import { automix } from './automix.js';
import { modellen } from './modellen.js';

export default {
  id: 'us',
  rijdt: 'rechts',
  borden,
  kenteken,
  politie,
  ambulance,
  gevels,
  snelwegen,
  treinen,
  ov,
  automix,
  modellen,
  lichten: { paal: '#8c8f92', kast: '#dba511', arm: 5 },
  naambord: { vlak: '#006b54', letter: '#ffffff', rand: '#ffffff', groot: 1.35 },
};

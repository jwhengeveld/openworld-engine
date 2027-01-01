// Duitsland: modulair landpakket. Wat elk veld doet staat in docs/LANDEN.md.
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
  id: 'de',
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
  lichten: { paal: '#8d9194', kast: '#1f2b25' },
  naambord: { vlak: '#f5f5f2', letter: '#111111', rand: '#111111' },
};

// Meer doen met de stad: zet alle handelingen klaar (bankjes, straatmeubilair, speeltuin, dieren, water, bouwsels).
import { meldAan } from './basis.js';
import { bouwBank } from './bank.js';
import { bouwStraat } from './straat.js';
import { bouwSpelen } from './spelen.js';
import { bouwDieren } from './dieren.js';
import { bouwWater } from './water.js';
import { bouwBouwsels } from './bouwsels.js';

let klaar = false;
/** bouwt de modellen en meldt de handelingen aan; één keer, tijdens het laden */
export function bouwOmgeving(sc) {
  if (klaar) return;
  klaar = true;
  meldAan();
  bouwBank();
  bouwStraat();
  bouwSpelen(sc);
  bouwDieren();
  bouwWater(sc);
  bouwBouwsels(sc);
}

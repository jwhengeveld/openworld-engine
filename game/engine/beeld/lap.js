// Een klein stuk van een grote plaat vervangen zonder de hele plaat opnieuw naar de videokaart te sturen.
import * as T from 'three';
import { G } from '../kern/staat.js';
const P = new T.Vector3();
/** zet de kleine plaat `lap` op punt (x, y) in `plaat`. Staat de grote nog niet op de videokaart, dan gaat hij straks in zijn geheel */
export function lapPlaat(lap, plaat, x, y) {
  const r = G.teken;
  if (!r || (plaat.image.data && plaat.version && !r.backend.has(plaat))) return;
  r.copyTextureToTexture(lap, plaat, null, P.set(x, y, 0));
  lap.dispose();
}

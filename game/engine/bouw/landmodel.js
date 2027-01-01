// Losse 3D-modellen uit het landpakket (LAND.modellen): een trein, een bus, een lantaarn. Elk bestand wordt een keer gehaald.
import { LAND } from '../kern/land.js';
import { landBestand } from '../kern/bron/landladen.js';
import { laadGlb } from './glb.js';
const gehaald = new Map();

/** een kopie van LAND.modellen[categorie][naam], of niets als dit land dat model niet heeft */
export async function laadLandModel(categorie, naam) {
  const pad = LAND.modellen?.[categorie]?.[naam];
  if (!pad) return null;
  if (!gehaald.has(pad))
    gehaald.set(
      pad,
      landBestand(LAND.id, pad)
        .then(url => (url ? laadGlb(url) : null))
        .catch(e => {
          gehaald.delete(pad);
          console.warn('landmodel niet geladen:', pad, e?.message || e);
          return null;
        })
    );
  return (await gehaald.get(pad))?.clone(true) || null;
}

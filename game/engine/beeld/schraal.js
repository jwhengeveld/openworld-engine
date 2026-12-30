// Aankleding: hoeveel er in de stad staat en rondloopt, een keuze bij de instellingen voor een toestel met één trage rekenkern (de Switch).
// 0 is alles, en dat is de gewone stand. 1 laat de kleine dingen weg en tekent minder verkeer en mensen; 2 is alleen de stad, de wegen, de bomen en wat verkeer.
// Elk los ding kost per beeld rekentijd en elk eigen materiaal bij het laden een shader. Wat het spel ervoor bijhoudt blijft gewoon werken; het wordt alleen
// niet getekend. Proberen op een computer: ?q=zuinig&gl&plat&snel&schraal=2
import * as T from 'three';
import { G } from '../kern/staat.js';

const stel = t => new Set(t.split(' ').filter(Boolean)),
  KLEIN = 'kiel reclame letters leesvel bikep scherf loswiel kogelgat kartplaat',
  /** soorten materiaal (de key in mat.js) die wegblijven, per stand */
  WEG = [
    null,
    stel(KLEIN),
    stel(
      KLEIN +
        ' dier dbl waren terras pui zaaknaam naam kunstnaam dris grass verg wagenglas trami treinbinnen kartkist spoorbord anwb'
    ),
  ],
  /** hoeveel auto's en mensen er hooguit in beeld komen, en tot welke afstand in meter */
  MEEST = [
    null,
    { wagens: 24, wagenVer: 110, mensen: 14, mensVer: 60, dieren: true },
    { wagens: 12, wagenVer: 90, mensen: 6, mensVer: 45, dieren: false },
  ];
/** de grenzen van de gekozen stand, of null als alles meedoet */
export const meest = () => MEEST[G.q.schraal || 0];

const soort = o => {
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  return m?.ng?.id?.split('#')[0];
};
const weg = o => (o.isMesh || o.isLine || o.isPoints) && WEG[G.q.schraal].has(soort(o));

/** wat later in de scène komt gaat door dezelfde zeef */
export function zeef(scene) {
  if (!G.q.schraal) return;
  const erbij = scene.add;
  scene.add = function (...L) {
    const mee = L.filter(o => !weg(o));
    return mee.length ? erbij.apply(this, mee) : this;
  };
}
/** na het laden: ook uit groepen halen wat er niet in hoort */
export function snoei(scene) {
  if (!G.q.schraal) return;
  const L = [];
  scene.traverse(o => {
    if (weg(o)) L.push(o);
  });
  for (const o of L) o.removeFromParent();
}

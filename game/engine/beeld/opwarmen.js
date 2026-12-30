// Alles één keer klaarzetten tijdens het laden. Een videokaart bouwt een materiaal pas als het voor het eerst in beeld komt, en dat geeft een hapering midden in het spel.
// Daarom tekenen we achter het laadscherm één beeld waarin van elke soort (materiaal met zijn vorm van gegevens) minstens één ding meedoet, ook wat straks pas opduikt.
import { G } from '../kern/staat.js';
import { deelAlles } from './afstand.js';
import { snoei } from './schraal.js';
const vorm = g => {
  let s = g.index ? g.index.array.BYTES_PER_ELEMENT : 0;
  const A = g.attributes;
  for (const k of Object.keys(A).sort()) {
    const a = A[k],
      d = a.data?.array || a.array;
    s += `,${k}${a.itemSize}${d.constructor.name}${a.normalized ? 'n' : ''}${a.offset ?? ''}`;
  }
  return s;
};
const soort = (o, m) => `${m.id}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}${o.layers.mask}|${vorm(o.geometry)}`;
/** scene: de wereld; teken: maakt het beeld. Geeft terug hoeveel soorten er extra meededen */
export function warmOp(scene, teken) {
  snoei(scene);
  deelAlles(scene);
  const gezien = new Set(),
    mee = new Set(),
    terug = [],
    zet = (o, k, v) => {
      if (o[k] !== v) {
        terug.push(o, k, o[k]);
        o[k] = v;
      }
    };
  let n = 0;
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes.position?.count) return;
    let nieuw = false;
    for (const m of [].concat(o.material || [])) {
      const s = soort(o, m);
      if (!gezien.has(s)) {
        gezien.add(s);
        nieuw = true;
      }
    }
    if (!nieuw) return;
    n++;
    mee.add(o);
    zet(o, 'frustumCulled', false);
    for (let p = o; p && p !== scene; p = p.parent)
      if (!p.visible) {
        for (const c of p.children) if (c.isMesh && c.visible && c !== o && !mee.has(c)) zet(c, 'visible', false);
        zet(p, 'visible', true);
      }
  });
  try {
    teken();
  } finally {
    for (let i = terug.length - 3; i >= 0; i -= 3) terug[i][terug[i + 1]] = terug[i + 2];
  }
  return n;
}
/** wachten tot alle shaders gebouwd zijn; op een trage telefoon hooguit een minuut, wat dan nog niet klaar is verschijnt later vanzelf */
export async function bouwKlaar() {
  for (const t = performance.now(); G.bouwt > 0 && performance.now() - t < 6e4;)
    await new Promise(r => setTimeout(r, 30));
  G.bouwLos = G.gpu && !!G.q?.simpel;
}

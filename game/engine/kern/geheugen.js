// Geheugen teruggeven. Modellen en platen staan na het uploaden op de videokaart; de kopie in het werkgeheugen is dan alleen nog ballast (samen ruim een gigabyte).
import * as T from 'three';
import { G } from './staat.js';
/** deze plaat verandert nooit meer: laat de bron los zodra hij op de videokaart staat */
export function eenmalig(t) {
  t.onUpdate = () => {
    t.onUpdate = null;
    const i = t.image;
    if (!i) return;
    const { width, height, depth } = i;
    if (i.data) t.image = { data: null, width, height, depth };
    else if (i.close) {
      t.image = { width, height };
      i.close();
    } else if (i.getContext) {
      // een zelf getekende plaat: het doek zelf wordt leeg en klein
      t.image = { width, height };
      i.width = i.height = 1;
    }
  };
  return t;
}
/** materialen met vaste, uit losse delen gebouwde stukken. Verkeersborden (rvv) horen hier niet bij: sloop.js past die later nog aan. */
const VAST = new Set([
    'prop',
    'waren',
    'ver',
    'verg',
    'water',
    'letters',
    'ground',
    'terras',
    'plaza',
    'bld',
    'reclame',
    'inrichting',
    'molen',
    'schip',
    'binnenblad',
    'garage',
  ]),
  MIN = 6000;
/** wie de hoekpunten nog nodig heeft (afstand.js): geeft waar terug als dit model nu nog niet los mag */ export const eerst =
  { f: null };
const klaar = new WeakSet(),
  LEEG = new Map();
let rij = [],
  t0 = 0;
export const vrij = { bytes: 0, stuks: 0 };
/** in de test: elke lezer van een losgelaten rij meldt zich */
const leeg = a => {
  let l = LEEG.get(a.constructor);
  if (!l) {
    l = new a.constructor(0);
    if (globalThis.NGV?.test)
      l = new Proxy(l, {
        get(o, k) {
          if (k !== 'BYTES_PER_ELEMENT' && k !== 'constructor' && k !== 'byteLength' && typeof k !== 'symbol')
            console.error(
              'losgelaten geometrie gelezen: ' + String(k) + ' ' + new Error().stack.split('\n').slice(2, 5).join(' < ')
            );
          return Reflect.get(o, k, o);
        },
      });
    LEEG.set(a.constructor, l);
  }
  return l;
};
const bron = a => (a.isInterleavedBufferAttribute ? a.data : a);
/** eens per twee seconden kijken wat erbij kwam, daarna een paar stukken per beeld */
export function ruimOp(R) {
  const op = G.opKaart || R.r._attributes; /* de kleine tekenaar houdt het zelf bij */
  if (!op) return;
  if (!rij.length) {
    const t = performance.now();
    if (t - t0 < 2000) return;
    t0 = t;
    const tel = new Map();
    R.scene.traverse(o => {
      if (o.isMesh)
        tel.set(
          o.geometry,
          (tel.get(o.geometry) || 0) + (o.isInstancedMesh || o.geometry.isInstancedBufferGeometry ? 9 : 1)
        );
    });
    R.scene.traverse(o => {
      const g = o.geometry;
      if (
        o.isMesh &&
        !eerst.f?.(o) &&
        tel.get(g) === 1 &&
        !klaar.has(g) &&
        g.boundingSphere &&
        VAST.has(o.material.ng?.id.split('#')[0])
      )
        rij.push(g);
    });
    return;
  }
  for (let n = 0; n < 12 && rij.length; n++) {
    const g = rij.pop(),
      L = Object.values(g.attributes).map(bron);
    if (g.index) L.push(g.index);
    if (!L.every(a => op.has(a) && op.get(a).version === a.version)) continue;
    klaar.add(g);
    for (const a of L) {
      if (a.usage === T.DynamicDrawUsage || a.array.byteLength < MIN) continue;
      vrij.bytes += a.array.byteLength;
      vrij.stuks++;
      a.array = leeg(a.array);
    }
  }
}

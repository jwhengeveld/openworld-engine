// Vrij te gebruiken modellen en texturen (MIT of CC0) voor eigen steden. Het spel zelf laadt hier niets van: de code van een stad haalt op wat ze nodig heeft.
import * as T from 'three';
import { laadGlb } from './glb.js';

export const BIBLIOTHEEK = {
  modellen: {
    bench: 'data/bibliotheek/props/bench.glb',
    barrel: 'data/bibliotheek/props/barrel.glb',
    cone: 'data/bibliotheek/props/cone.glb',
    crate: 'data/bibliotheek/props/crate.glb',
    fence: 'data/bibliotheek/props/fence.glb',
    'hot-hatch': 'data/bibliotheek/auto/hot-hatch.glb',
    'compact-coupe': 'data/bibliotheek/auto/compact-coupe.glb',
    supercar: 'data/bibliotheek/auto/supercar.glb',
    'boot-roei': 'data/bibliotheek/boot-roei.glb',
  },
  gevels: [
    'brick-1',
    'brick-2',
    'brick-3',
    'brick-4',
    'stone-1',
    'stone-2',
    'render-1',
    'render-2',
    'modern-1',
    'modern-2',
    'concrete-1',
    'industrial-1',
    'house-brick-1',
    'shop-1',
  ],
  normals: ['bricks', 'metalsheet', 'bump'],
  waterNormal: 'tex/bibliotheek/waternormals.jpg',
};

const modelCache = new Map();
const texCache = new Map();

/**
 * Laad een 3D-model uit de bibliotheek (wordt gecached en gekloond bij hergebruik).
 */
export async function laadModel(id) {
  const pad = BIBLIOTHEEK.modellen[id];
  if (!pad) throw new Error(`Onbekend bibliotheekmodel: ${id}`);
  if (!modelCache.has(id)) {
    modelCache.set(
      id,
      laadGlb(pad).catch(e => {
        modelCache.delete(id);
        throw e;
      })
    );
  }
  const orig = await modelCache.get(id);
  return orig.clone(true);
}

/**
 * Laad een herhaalbare geveltextuur uit de bibliotheek.
 */
export function laadGevel(naam) {
  if (!BIBLIOTHEEK.gevels.includes(naam)) throw new Error(`Onbekende gevel: ${naam}`);
  const url = `tex/bibliotheek/gevels/${naam}.jpg`;
  if (texCache.has(url)) return texCache.get(url);
  const t = new T.TextureLoader().load(url);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  texCache.set(url, t);
  return t;
}

/**
 * Laad een normal map uit de bibliotheek ('bricks' | 'metalsheet' | 'bump').
 */
export function laadNormal(naam) {
  const url = `tex/bibliotheek/normals/${naam}.jpg`;
  if (texCache.has(url)) return texCache.get(url);
  const t = new T.TextureLoader().load(url);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.NoColorSpace;
  texCache.set(url, t);
  return t;
}

/**
 * Laad de waternormals-textuur (three-sails, MIT).
 */
export function laadWaterNormal() {
  const url = BIBLIOTHEEK.waterNormal;
  if (texCache.has(url)) return texCache.get(url);
  const t = new T.TextureLoader().load(url);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.NoColorSpace;
  texCache.set(url, t);
  return t;
}

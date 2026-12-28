// Universele MIT/CC0 asset-bibliotheek voor alle steden (props, auto's, boot, gevels, normals, detect-gpu).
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
    'brick-1', 'brick-2', 'brick-3', 'brick-4',
    'stone-1', 'stone-2',
    'render-1', 'render-2',
    'modern-1', 'modern-2',
    'concrete-1', 'industrial-1',
    'house-brick-1', 'shop-1',
  ],
  normals: ['bricks', 'metalsheet', 'bump'],
  luts: {
    warm: 'tex/bibliotheek/luts/warm.cube',
    bleach: 'tex/bibliotheek/luts/bleach.cube',
  },
  waterNormal: 'tex/bibliotheek/waternormals.jpg',
};

const modelCache = new Map();
const texCache = new Map();
const gpuCache = new Map();

/**
 * Laad een 3D-model uit de bibliotheek (wordt gecached en gekloond bij hergebruik).
 */
export async function laadModel(id) {
  const pad = BIBLIOTHEEK.modellen[id];
  if (!pad) throw new Error(`Onbekend bibliotheekmodel: ${id}`);
  if (!modelCache.has(id)) {
    modelCache.set(id, laadGlb(pad).catch(e => { modelCache.delete(id); throw e; }));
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

/**
 * Offline GPU-kwaliteitsschatting op basis van de gebundelde detect-gpu JSON-tabellen (zonder CDN).
 */
export async function detectGpuOffline(gpuName = '') {
  const s = String(gpuName).toLowerCase();
  const file =
    /apple|m1|m2|m3|m4/.test(s) ? 'd-apple' :
    /nvidia|rtx|gtx|geforce/.test(s) ? 'd-nvidia' :
    /amd|radeon/.test(s) ? 'd-amd' :
    /intel|iris|uhd|arc/.test(s) ? 'd-intel' :
    /adreno/.test(s) ? 'd-adreno' : null;
  if (!file) return { tier: 2, gpu: s, bron: 'standaard' };
  try {
    if (!gpuCache.has(file)) {
      const r = await fetch(`data/bibliotheek/detect-gpu/${file}.json`);
      gpuCache.set(file, r.ok ? await r.json() : null);
    }
    const rows = gpuCache.get(file);
    if (!Array.isArray(rows)) return { tier: 2, gpu: s, bron: file };
    let bestTier = null;
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 2) continue;
      // detect-gpu v5 formaat: [model, vers, match, isMobile, [[w, h, fps], ...]]
      const name = String(row[0] || '').toLowerCase();
      if (name && s.includes(name)) {
        const res = Array.isArray(row[4]) ? row[4] : [];
        const fps = res.reduce((m, r) => Math.max(m, Number(r?.[2]) || 0), 0);
        bestTier = fps >= 60 ? 3 : fps >= 30 ? 2 : fps >= 15 ? 1 : 0;
        break;
      }
    }
    return { tier: bestTier ?? (file === 'd-apple' || file === 'd-nvidia' ? 3 : 2), gpu: s, bron: file };
  } catch {
    return { tier: 2, gpu: s, bron: 'fout-fallback' };
  }
}

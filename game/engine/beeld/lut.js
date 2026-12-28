// 3D-LUT (.cube) parser & live kleurgradatie (warm / bleach / neutraal) op basis van de MIT-assetbibliotheek.
import * as T from 'three';
import { BIBLIOTHEEK } from '../bouw/bibliotheek.js';
import { GR } from './render.js';

const lutCache = new Map();
let actieveLut = 'neutraal';
const BASIS_GR = { sa: 1.08, sc: .55, v: .20, miX: .86, miY: 0, miZ: 1.55, miW: .55 };

/**
 * Parse een Adobe .cube 3D-LUT tekstbestand.
 * In Node.js zonder WebGL/Texture-behoefte: geef `{ maakTexture: false }`.
 */
export function parseCubeLut(text, opt = {}) {
  const lines = String(text || '').split(/\r?\n/);
  let title = '';
  let size = 0;
  const nums = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('TITLE')) {
      title = line.slice(5).trim().replace(/^"|"$/g, '');
      continue;
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1], 10) || 0;
      continue;
    }
    if (/^(DOMAIN_MIN|DOMAIN_MAX|LUT_1D_SIZE)/.test(line)) continue;
    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      const r = parseFloat(parts[0]), g = parseFloat(parts[1]), b = parseFloat(parts[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        nums.push(r, g, b);
      }
    }
  }
  if (!size || nums.length < size * size * size * 3) {
    throw new Error(`Ongeldig .cube-bestand (size=${size}, waarden=${nums.length / 3})`);
  }
  const count = size * size * size;
  const data = new Float32Array(nums.slice(0, count * 3));

  // Bereken gemiddelde kleurverschuiving & contrast-karakteristiek van de LUT
  let sr = 0, sg = 0, sb = 0, minL = 1, maxL = 0;
  for (let i = 0; i < count; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    sr += r; sg += g; sb += b;
    const l = r * .2126 + g * .7152 + b * .0722;
    if (l < minL) minL = l;
    if (l > maxL) maxL = l;
  }
  const gemiddelde = [sr / count, sg / count, sb / count];
  const contrast = Math.max(.5, Math.min(1.6, maxL - minL));

  let texture = null;
  if (opt.maakTexture !== false && typeof T.Data3DTexture === 'function') {
    const rgba = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      rgba[i * 4] = Math.max(0, Math.min(255, Math.round(data[i * 3] * 255)));
      rgba[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(data[i * 3 + 1] * 255)));
      rgba[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(data[i * 3 + 2] * 255)));
      rgba[i * 4 + 3] = 255;
    }
    texture = new T.Data3DTexture(rgba, size, size, size);
    texture.format = T.RGBAFormat;
    texture.type = T.UnsignedByteType;
    texture.minFilter = texture.magFilter = T.LinearFilter;
    texture.needsUpdate = true;
  }

  return { title, size, data, texture, gemiddelde, contrast };
}

/**
 * Laad en cache een .cube-LUT uit de bibliotheek ('warm' | 'bleach').
 */
export async function laadLut(naam) {
  const url = BIBLIOTHEEK.luts[naam];
  if (!url) throw new Error(`Onbekende LUT: ${naam}`);
  if (!lutCache.has(naam)) {
    const p = fetch(url).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status} bij laden LUT ${naam}`);
      return r.text();
    }).then(txt => parseCubeLut(txt)).catch(e => { lutCache.delete(naam); throw e; });
    lutCache.set(naam, p);
  }
  return lutCache.get(naam);
}

/**
 * Pas de actieve kleurgradatie toe op GR ('neutraal' | 'warm' | 'bleach').
 */
export async function zetLut(naam = 'neutraal') {
  if (naam === 'neutraal' || !BIBLIOTHEEK.luts[naam]) {
    actieveLut = 'neutraal';
    GR.sa.value = BASIS_GR.sa;
    GR.sc.value = BASIS_GR.sc;
    GR.v.value = BASIS_GR.v;
    GR.mi.value.set(BASIS_GR.miX, BASIS_GR.miY, BASIS_GR.miZ, BASIS_GR.miW);
    return { naam: actieveLut, lut: null };
  }
  const lut = await laadLut(naam);
  actieveLut = naam;
  const [r, g, b] = lut.gemiddelde;
  const satShift = Math.max(.65, Math.min(1.45, Math.hypot(r - g, g - b) * 2.2 + (naam === 'bleach' ? -.30 : .08) + 1));
  if (naam === 'bleach') {
    GR.sa.value = Math.min(BASIS_GR.sa * .72, .80);
    GR.sc.value = Math.min(.88, BASIS_GR.sc * 1.28 * lut.contrast);
    GR.v.value = .28;
    GR.mi.value.set(.92, .35, 1.15, .68);
  } else {
    GR.sa.value = Math.min(1.32, BASIS_GR.sa * Math.max(1.04, satShift));
    GR.sc.value = Math.min(.78, BASIS_GR.sc * 1.08 * lut.contrast);
    GR.v.value = .22;
    GR.mi.value.set(.83, 0, 1.62, .58);
  }
  return { naam: actieveLut, title: lut.title, size: lut.size, gemiddelde: lut.gemiddelde, contrast: lut.contrast };
}

export const huidigeLut = () => actieveLut;

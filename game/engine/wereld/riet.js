// Riet en lisdodde langs de oevers, zoals langs bijna elke Nederlandse sloot: pollen op het gras dat aan water grenst, niet overal even
// dicht. De plek volgt uit de kaart van de tegel, dus het staat in elke stad en elke keer op dezelfde plek.
import { CLS, cls, ground, hash2, TG, TEGEL } from '../kern/core.js';
import { opTegel, afTegel } from './world.js';
import { GB, Scatter, maakPropMat } from '../bouw/geo.js';
/** in de herfst en winter is riet geel en dor */
const DOR =
  '{ float dor=clamp(max(1.-uLeaf,uAut*.75),0.,1.)*smoothstep(.0,.05,diffuseColor.g-diffuseColor.r*.85); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.30,.15)*(.55+2.2*lum(diffuseColor.rgb)),dor); }';
const GROEI = new Set([CLS.grass, CLS.shrub, CLS.bank, CLS.forest, CLS.yard]),
  NAT = CLS.water;

function pol(zaad) {
  const b = new GB().mat(0.9);
  let s = zaad;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 20; i++) {
    const a = r() * 6.283,
      d = Math.sqrt(r()) * 0.5,
      l = 0.75 + r() * 0.7;
    b.col(r() < 0.22 ? [0.36, 0.29, 0.12] : [0.09 + r() * 0.06, 0.19 + r() * 0.08, 0.035]);
    b.blad([Math.cos(a) * d, 0, Math.sin(a) * d], r() * 6.283, 1.25 + r() * 0.3, l, 0.034, 0.35 + r() * 0.5, 0.3, 3);
  }
  for (let i = 0; i < 3; i++) {
    const x = (r() - 0.5) * 0.5,
      z = (r() - 0.5) * 0.5,
      h = 1 + r() * 0.35;
    b.col([0.2, 0.24, 0.08]);
    b.at(x, h / 2, z).cyl(0.008, 0.012, h, 4, true);
    b.col([0.11, 0.055, 0.025]);
    b.at(x, h + 0.05, z).cyl(0.015, 0.017, 0.16, 7);
    b.at(x, h + 0.145, z).cyl(0.006, 0.014, 0.03, 7, true);
    b.col([0.3, 0.24, 0.11]);
    b.at(x, h + 0.2, z).cyl(0.002, 0.004, 0.1, 4, true); // de dunne punt boven de sigaar
  }
  return b.build();
}

/** strooit riet langs de waterkanten van elke geladen tegel */
export function buildRiet(scene) {
  const mat = maakPropMat('riet', null, DOR),
    sc = [pol(7), pol(1234)].map(g => new Scatter(scene, g, [], { R: 85, cap: 170, mat, shadow: false })),
    gezet = new Set();
  const maak = t => {
    if (gezet.has(t.k) || !t.klas) return;
    gezet.add(t.k);
    const x0 = t.ix * TEGEL,
      z0 = -(t.iy + 1) * TEGEL;
    for (let j = 0; j < TEGEL; j += 1.6)
      for (let i = 0; i < TEGEL; i += 1.6) {
        const x = x0 + i + (hash2(x0 + i, z0 + j) - 0.5) * 0.7,
          z = z0 + j + (hash2(z0 + j, x0 + i) - 0.5) * 0.7,
          c = cls(x, z);
        if (!GROEI.has(c)) continue;
        if (hash2(Math.floor(x / 14) * 3.1, Math.floor(z / 14) * 7.7) < 0.45 || hash2(x * 1.7, z * 2.3) < 0.3) continue; // in plukken
        if (cls(x + 0.9, z) !== NAT && cls(x - 0.9, z) !== NAT && cls(x, z + 0.9) !== NAT && cls(x, z - 0.9) !== NAT)
          continue;
        const h = hash2(x, z);
        sc[h < 0.5 ? 0 : 1].add([x, ground(x, z).h - 0.06, z, h * 6.283, 1.05 + hash2(z, x) * 0.65]);
      }
  };
  opTegel.push(maak);
  afTegel.push(t => {
    gezet.delete(t.k);
    for (const s of sc) s.wis(t);
  });
  for (const t of TG.values()) maak(t);
}

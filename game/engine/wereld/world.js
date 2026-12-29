// De wereld opbouwen: grond, gebouwen, water en de verre stad, en welke tegel klaarstaat.
import { stadsbestand, heeftLaag } from '../kern/stad.js';
import * as T from 'three';
import { texture, G, U, GEB, TNX, TNY, pak, textureArray, zetBasis, lapBasis, tk } from '../kern/core.js';
import { LAY, materialen } from './grond.js';
import { verreGrond, lapGrond, zetVer } from './verte.js';
import { water } from './water.js';
import { opVak, inVakken } from './vakken.js';
export { opTegel, afTegel, celDetail, opGat, bij, stroom, stroomKlaar } from './stroom.js';
export { straatkleur, straatvlak } from './straatvlak.js';
export { verreStad } from './verte.js';

export const BITS = /* glsl */ `vec2 s16(uint a){ return vec2(float(int(a<<16u)>>16),float(int(a)>>16)); } vec2 u16(uint a){ return vec2(float(a&65535u),float(a>>16u)); } vec4 s8(uint a){ return vec4(float(int(a<<24u)>>24),float(int(a<<16u)>>24),float(int(a<<8u)>>24),float(int(a)>>24)); } vec4 u8(uint a){ return vec4(float(a&255u),float((a>>8u)&255u),float((a>>16u)&255u),float(a>>24u)); } `;
export let scene, masker, basis;
export const bestaat = new Set();

const nevelTex = (r, g, b, a = 255, linear = false) => {
  const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace;
  t.minFilter = t.magFilter = T.LinearFilter;
  /* met het standaardfilter maakt WebGPU er een sampler van die niet bij de shader past: geen grond */ t.needsUpdate = true;
  return t;
};
const optTex = (url, opts, fb) => texture(url, opts).catch(() => fb());
/** de vier kleurkaarten per buurt: alleen als de stad ze heeft (stad.json, lagen: 'kleurkaarten') */
const kleurTex = (n, opts, fb) => (heeftLaag('kleurkaarten') ? optTex(stadsbestand(n), opts, fb) : fb());
/** laadt texturen en bouwt grond, verre stad en water op */
export async function buildWorld(sc) {
  scene = sc;
  const sz = G.licht ? 512 : 1024;
  const [tA, tN, ortho, gevel, gevelMat, straat, straatMat, B] = await Promise.all([
    textureArray(LAY, sz),
    textureArray(
      LAY.map(l => l + '_n'),
      sz,
      true
    ),
    // een telefoon toont de luchtfoto toch op 2048 punten: heeft de stad een kleine variant (lagen: 'kleinfoto'), haal dan die op
    (G.licht && heeftLaag('kleinfoto')
      ? texture(stadsbestand('ortho-klein.jpg'), { clamp: true, max: 2048 })
      : Promise.reject()
    )
      .catch(() => texture(stadsbestand('ortho.jpg'), { clamp: true, max: G.licht ? 2048 : 4096 }))
      .catch(() => nevelTex(98, 114, 82, 255, false)),
    kleurTex('gevelkleur.png', { clamp: true }, () => nevelTex(0, 0, 0, 0, false)),
    kleurTex('gevelmat.png', { clamp: true, linear: true }, () => nevelTex(0, 0, 0, 0, true)),
    kleurTex('straatkleur.png', { clamp: true }, () => nevelTex(0, 0, 0, 0, false)),
    kleurTex('straatmat.png', { clamp: true, linear: true }, () => nevelTex(0, 0, 0, 0, true)),
    pak('basis'),
  ]);
  basis = B;
  zetBasis(
    inVakken ? B.ruw('kaart').slice() /* daar komen de vakken in */ : B.ruw('kaart'),
    B.getallen('hoogte', (GEB.w * GEB.h) / 100),
    B.h.venster ? B.getallen('rand', (GEB.w * GEB.h) / 625) : null
  );
  if (B.h.venster && B.h.venster.some((v, i) => v !== [GEB.x, GEB.z, GEB.w, GEB.h][i]))
    throw Error('venster van de gegevens past niet bij staat.js');
  for (const [x, y] of B.h.tegels) bestaat.add(tk(x, y));
  masker = new T.DataTexture(new Uint8Array(TNX * TNY), TNX, TNY, T.RedFormat);
  masker.unpackAlignment = 1;
  masker.needsUpdate = true;
  U.uOrtho.value = ortho;
  /* dezelfde platen (volgorde: LAY) voor wie buiten de stad bouwt, zoals het land langs het spoor */ G.grondPlaten = {
    tA: { value: tA },
    tN: { value: tN },
  };
  const uni = {
    tA: { value: tA },
    tN: { value: tN },
    uOrtho: U.uOrtho,
    uGevel: { value: gevel },
    uGevelMat: { value: gevelMat },
    uStraat: { value: straat },
    uStraatMat: { value: straatMat },
    uMask: { value: masker },
  };
  materialen(uni);
  verreGrond(uni);
  if (inVakken)
    opVak.push(function* (v, P) {
      const [x, z, w, h] = P.h.lap,
        C = { x, z, w, h };
      lapBasis(C, P.h.tegels, P.ruw('kaart'), P.getallen('hoogte', (w * h) / 100));
      yield;
      for (const [ix, iy] of P.h.tegels) {
        lapGrond(ix * 250, -(iy + 1) * 250);
        yield;
      }
      if (!P.h.ver) return;
      let af = null,
        weg = false;
      zetVer(v.a, v.b).then(f => (weg ? f() : (af = f)));
      return () => {
        weg = true;
        af?.();
      };
    });
  await water();
  return { uni, basis: B };
}

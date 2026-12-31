// De binnenkant van je eigen auto: dak, raamlijsten en spiegel zoals je ze van de stoel af ziet.
// De modellen hebben alleen een buitenkant; van binnen kijk je daar doorheen. Hier krijgt het bovenste deel een donkere bekleding.
import * as T from 'three';

const STOF = [128, 126, 122, 240], // kleur (wortel van de helderheid) en ruwheid
  SOORT = 13, // eigen soort in aK.x: wagenlak.js geeft hem daglicht mee, want in de auto schijnt niets op het dak
  RUIT = [4, 5]; // soorten in aK.x die glas zijn

/** keert de vlakken van geometrie g om die hoger liggen dan `vanaf`; wielen en ruiten doen niet mee */
export function binnenkant(g, vanaf) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    K = g.attributes.aK,
    I = g.index.array,
    nieuw = new Map(),
    pos = [],
    nor = [],
    ix = [];
  const punt = i => {
    let k = nieuw.get(i);
    if (k === undefined) {
      nieuw.set(i, (k = pos.length / 3));
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      nor.push(-N.getX(i), -N.getY(i), -N.getZ(i));
    }
    return k;
  };
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i], I[i + 1], I[i + 2]];
    if ((P.getY(a) + P.getY(b) + P.getY(c)) / 3 < vanaf || K.getY(a) || RUIT.includes(K.getX(a) >> 4)) continue;
    ix.push(punt(a), punt(c), punt(b));
  }
  const n = pos.length / 3,
    uit = new T.BufferGeometry(),
    kleur = new Uint8Array(n * 4),
    k = K.itemSize;
  const soort = new K.array.constructor(n * k);
  for (let i = 0; i < n; i++) {
    kleur.set(STOF, i * 4);
    soort[i * k] = SOORT << 4;
  }
  uit.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  uit.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3));
  uit.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
  uit.setAttribute('aC', new T.BufferAttribute(kleur, 4, true));
  uit.setAttribute('aK', new T.BufferAttribute(soort, k, K.normalized));
  uit.setIndex(ix);
  uit.computeBoundingSphere();
  return uit;
}

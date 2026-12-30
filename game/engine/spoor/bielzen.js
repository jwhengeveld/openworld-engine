// Betonnen bielzen met klemmen vlak bij de kijker. Verder weg tekent stof.js ze plat op het grind, op precies dezelfde plek.
import { G, Veel } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';

/** meters tussen twee bielzen (ook in stof.js), en hoe ver ze naar voren en achteren liggen */
const MAAT = 0.6,
  VER = 54,
  SPOREN = 5;

/** één biels, dwars op het spoor, met de bovenkant van de staaf op hoogte 0 */
function vorm() {
  const b = new GB();
  b.col([0.2, 0.19, 0.172]).mat(0.9);
  for (const k of [-1, 1]) b.at(0, -0.185, k * 0.86).rbox(0.25, 0.11, 0.8, 0.018, 1);
  b.at(0, -0.2, 0).box(0.19, 0.09, 0.96);
  b.col([0.07, 0.055, 0.045]).mat(0.6, 0.5);
  for (const k of [-0.7535, 0.7535]) for (const e of [-0.115, 0.115]) b.at(0, -0.122, k + e).box(0.13, 0.035, 0.075);
  return b.build();
}
export class Bielzen {
  constructor(groep) {
    this.m = new Veel(vorm(), propMat(), G.q?.simpel ? 0 : Math.ceil((VER * 2) / MAAT) * SPOREN);
    this.m.castShadow = false;
    groep.add(this.m);
    this.was = null;
  }
  /** de bielzen rond meter s van de rit; plek(s, uit, v) geeft de plaats in de wereld */
  stap(s, sporen, plek, op, nieuw) {
    const n = Math.round(s / 6);
    if (!this.m.cap || (n === this.was && !nieuw)) return;
    this.was = n;
    let j = 0;
    const m = Math.round((n * 6) / MAAT),
      ver = Math.ceil(VER / MAAT);
    for (let i = m - ver; i < m + ver; i++) {
      const q = (i + 0.5) * MAAT,
        h = op(q).h;
      for (const v of sporen.op(q)) {
        if (j >= this.m.cap) break;
        const p = plek(q, {}, v);
        this.m.zet(j++, p.x, p.y, p.z, h);
      }
    }
    this.m.klaar(j);
  }
  weg() {
    this.was = null;
    this.m.klaar(0);
  }
}

// Verkeer dat opzij gaat voor zwaailicht en sirene, gedeeld door politie, brandweer en ambulance: wie voor je rijdt of je tegemoet komt
// stuurt naar de kant en wacht, wie van opzij komt wacht voor het kruispunt. Dat gaat met de
// ingangen van engine/leven/bijsturen.js; na een paar tellen rijden ze weer zoals ze zelf willen. Lijnbussen houden hun dienstregeling.
// Het idee (aan de kant tot de hulpdienst voorbij is) is geleerd van BrendanH18/jev_fsd en BrendanH18/OpenStreetDrive (MIT); de uitvoering is eigen.
import { G } from '../engine/kern/core.js';
import { ZIJ } from '../engine/kern/stad.js';
import { moving } from '../engine/leven/actors.js';
import { stuurBij, laatRijden, kanOpzij } from '../engine/leven/bijsturen.js';

const wijkers = new Map(); // auto -> { k: hoe ver naar de kant, tot: sirene, rem en remTot: stoppen voor een ongeluk }
const pak = c => wijkers.get(c) || wijkers.set(c, { k: null, tot: 0, rem: 1, remTot: 0 }).get(c);
const terug = (c, q) => {
  if (c.state === 'ai') laatRijden(c);
  wijkers.delete(c);
};

/** elk beeld aanroepen. w: de wagen met sirene aan (anders null); blok: een plek op de weg waar het verkeer voor stopt.
    Geeft het aantal auto's dat nu plaatsmaakt voor de sirene */
export function stapWijken(dt, w, blok) {
  if (w) {
    const fx = Math.cos(w.h),
      fz = -Math.sin(w.h);
    for (const c of moving) {
      if (c.state !== 'ai' || !c.R || c.rit || c === w) continue;
      const dx = c.x - w.x,
        dz = c.z - w.z,
        voor = dx * fx + dz * fz,
        zij = dx * -fz + dz * fx;
      if (voor < -6 || voor > 65 || Math.abs(zij) > 30 || Math.abs(c.y - w.y) > 3) continue;
      const gelijk = Math.cos(c.h - w.h);
      let k = null;
      if (Math.abs(gelijk) > 0.7 && Math.abs(zij) < 11) k = wijkers.get(c)?.k;
      else if (Math.abs(gelijk) <= 0.7 && voor > 7 && voor < 40 && Math.cos(c.h) * -dx - Math.sin(c.h) * -dz > 6)
        k = 0; // komt van opzij op je baan af: stoppen
      else continue;
      const q = pak(c);
      if (q.k == null) {
        const groot = c.type === 'bus' || c.type === 'hgv';
        q.k = k ?? (!groot && kanOpzij(c, -1.7 * ZIJ) ? -1.7 * ZIJ : kanOpzij(c, -0.8 * ZIJ) ? -0.8 * ZIJ : 0);
      }
      q.tot = G.time + 2.5;
    }
  }
  if (blok)
    for (const c of moving) {
      if (c.state !== 'ai' || !c.R || c.rit) continue;
      const dx = blok.x - c.x,
        dz = blok.z - c.z,
        d = Math.hypot(dx, dz);
      if (d < 34 && d > 3 && (dx * Math.cos(c.h) - dz * Math.sin(c.h)) / d > 0.75) {
        const q = pak(c);
        q.rem = d < 13 ? 0 : 0.25;
        q.remTot = G.time + 0.6;
      }
    }
  let n = 0;
  for (const [c, q] of wijkers) {
    const sirene = !!w && G.time < q.tot,
      rem = G.time < q.remTot;
    if ((!sirene && !rem) || c.state !== 'ai' || !c.R) {
      terug(c, q);
      continue;
    }
    let tempo = 1,
      opzij = 0;
    if (sirene) {
      n++;
      const klaar = Math.abs((c.uit || 0) - q.k) < 0.15;
      // al rijdend naar de kant; wie stilstaat schuift rustig op, anders blijft hij midden voor je wachten
      opzij = q.k || undefined;
      tempo = klaar || !q.k ? 0 : 0.35;
    } else q.k = null;
    stuurBij(c, { tempo: rem ? Math.min(tempo, q.rem) : tempo, opzij }, dt);
  }
  return n;
}
export function vergeetWijken() {
  for (const [c, q] of wijkers) terug(c, q);
}

// Verkeer dat opzij gaat voor zwaailicht en sirene. Auto's vlak voor de brandweerwagen sturen naar de kant en kruipen; wie van een zijstraat komt, wacht.
// Er wordt alleen aan bestaande velden van rijdende auto's gedraaid (uitK: zijwaarts om iets heen, pace: tempo); na een paar tellen krijgen ze hun eigen tempo terug.
// Het idee (naar de kant en stoppen, kruisend verkeer wacht) komt uit BrendanH18/OpenStreetDrive (MIT); de code is eigen.
import { G } from '../../engine/kern/core.js'; import { ZIJ } from '../../engine/kern/stad.js';
import { moving } from '../../engine/leven/actors.js';

const bezig = new Set();
function houd(c, pace, duur) { if (c.hulpPace === undefined) c.hulpPace = c.pace; c.pace = c.hulpPace * pace; c.hulpT = G.time + duur; bezig.add(c); }
/** wagen: de brandweerwagen als de sirene aan staat (anders null); blok: een plek op de weg waar het verkeer voor moet stoppen */
export function stapVerkeer(wagen, blok) {
  if (wagen) {
    const ux = Math.cos(wagen.h), uz = -Math.sin(wagen.h);
    for (const c of moving) {
      if (c.state !== 'ai' || !c.R || c === wagen) continue;
      const dx = c.x - wagen.x, dz = c.z - wagen.z, voor = dx * ux + dz * uz, dwars = Math.abs(dz * ux - dx * uz);
      if (voor < -6 || voor > 60 || dwars > 16 || Math.abs(c.y - wagen.y) > 3) continue;
      const mee = Math.cos(c.h - wagen.h);
      if (Math.abs(mee) > .6 && dwars < 9) { c.uitK = -2.5 * ZIJ; c.uitS = c.R.s + 55; houd(c, voor < 32 ? .2 : .5, 2.5); }
      else if (Math.abs(mee) <= .6 && dwars > 4.5 && voor > 4) houd(c, .04, 1.2);
    }
  }
  if (blok) for (const c of moving) { if (c.state !== 'ai' || !c.R) continue; const dx = blok.x - c.x, dz = blok.z - c.z, d = Math.hypot(dx, dz); if (d < 34 && d > 3 && (dx * Math.cos(c.h) - dz * Math.sin(c.h)) / d > .75) houd(c, d < 13 ? 0 : .25, .6); }
  for (const c of bezig) if (!(G.time < c.hulpT)) { c.pace = c.hulpPace; c.hulpPace = undefined; if (c.uitK) c.uitS = 0; bezig.delete(c); }
}
export function ruimVerkeer() { for (const c of bezig) { if (c.hulpPace !== undefined) c.pace = c.hulpPace; c.hulpPace = undefined; c.uitS = 0; } bezig.clear(); }

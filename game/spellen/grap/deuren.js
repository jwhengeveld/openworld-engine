// Voordeuren van huizen in de tegels om je heen, voor de bordjes ernaast. Eén tegel per keer, zodat er geen beeld te laat komt.
import { TG, tk } from '../../engine/kern/core.js';
import { opTegel } from '../../engine/wereld/world.js';
import { tegelDeuren } from '../../engine/wereld/deuren.js';
import { pl } from '../../engine/speler/player.js';

const gehad = new Set(),
  BUREN = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ];
let wacht = 0,
  meld = null;

/** het stuk muur naast de deur: liefst de kant zonder raam, dat is de kant waar het huis ophoudt */
function naast(d) {
  const nodig = d.deurbreed / 2 + 0.42;
  if (Math.max(d.links, d.rechts) < nodig) return null;
  const naarLinks = d.links >= nodig && (d.links <= d.rechts || d.rechts < nodig),
    o = (d.deurbreed / 2 + 0.24) * (naarLinks ? -1 : 1);
  return [d.x + d.nz * o, d.z - d.nx * o];
}
/** `f(x, y, z, kant, lot)` hoort van elke voordeur waar een bordje naast past, met een vast getal van 0 tot 1 per deur */
export function bouwDeuren(f) {
  meld = f;
  opTegel.push(() => (wacht = 0));
}
/** elk beeld; doet een tegel per twintig beelden en geeft waar als er net een klaar is */
export function stapDeuren() {
  if (wacht-- > 0) return false;
  wacht = 20;
  const cx = Math.floor(pl.x / 250),
    cy = Math.floor(-pl.z / 250);
  for (const [dx, dy] of BUREN) {
    const t = TG.get(tk(cx + dx, cy + dy));
    if (!t || gehad.has(t.k)) continue;
    gehad.add(t.k);
    for (const d of tegelDeuren(t)) {
      if (d.soort !== 'huis' || d.kant !== 'voor' || !d.open) continue;
      const p = naast(d);
      if (p) meld(p[0], d.y, p[1], d.richting, (d.zaad % 9973) / 9973);
    }
    return true;
  }
  wacht = 90;
  return false;
}

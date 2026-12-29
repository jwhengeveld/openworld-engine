// Werk dat niet meteen af hoeft: elk beeld een klein stukje, zodat het spel niet hapert.
import { G } from './staat.js';

// ---- werk in kleine stukjes: een taak is een generator, die per beeld een paar milliseconden krijgt
// Voorrang (naar johnfewell/slop-toronto, MIT): vastgezet eerst, dan detailniveau, dan afstand met 0,75× kijkkegel-bonus.
const taken = [];
/** zet een klus in de wachtrij die in kleine stukjes wordt uitgevoerd */
export const taak = (g, wie = null, opt = {}) => {
  taken.push({ g, wie, x: opt.x ?? wie?.ox, z: opt.z ?? wie?.oz, niveau: opt.niveau ?? 1, vast: !!opt.vast });
};
/** schrapt alle wachtende klussen van eigenaar wie */
export const weesTaak = wie => {
  for (let i = taken.length - 1; i >= 0; i--) if (taken[i].wie === wie) taken.splice(i, 1);
};
let nu = null;
const verte = t => {
  if (t.vast) return -1e9 + t.niveau * 1e3;
  if (t.x === undefined || t.z === undefined) return t.niveau * 1e6 + 150;
  const dx = t.x - G.eye.x,
    dz = t.z - G.eye.z,
    d = Math.hypot(dx, dz);
  const cd = G.camDir;
  const voor = cd && d > 1 ? ((dx * cd.x + dz * cd.z) / d > 0.7 ? 0.75 : 1) : 1;
  return t.niveau * 1e6 + d * voor;
};
const kies = () => {
  let b = taken[0];
  if (taken.length > 1) {
    let bd = verte(b);
    for (const t of taken) {
      const d = verte(t);
      if (d < bd - 1) {
        bd = d;
        b = t;
      }
    }
  }
  return b;
};
/** werk een paar milliseconden aan de rij; een begonnen taak wordt eerst afgemaakt */
/* tot: alleen wat binnen zoveel meter hoort, de rest komt later; geeft terug hoeveel er nog moet */
export function werk(ms = 2, tot = 0) {
  const t0 = performance.now(),
    hier = G.pl || G.eye,
    ver = t => tot && t.x !== undefined && Math.hypot(t.x - hier.x, t.z - hier.z) > tot;
  while (taken.length) {
    if (tot && !taken.some(t => !ver(t))) return 0;
    if (!nu || !taken.includes(nu) || ver(nu)) nu = tot ? taken.find(t => !ver(t)) : kies();
    if (nu.g.next().done) {
      taken.splice(taken.indexOf(nu), 1);
      nu = null;
    }
    if (performance.now() - t0 > ms) break;
  }
  return taken.length;
}

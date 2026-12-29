// Trillen: een korte duw in de controller bij wat je voelt. Een zachte tik onderbreekt nooit een harde klap.
import { actief, stelVan } from './pad.js';
const eind = new WeakMap(); // actuator -> [tot wanneer, hoe hard]
const klem = (v, a, b) => (v < a ? a : v > b ? b : v);
/** sterk en zwak 0..1, ms duur; trekker: ook de trekkers als de controller dat kan; p: welke controller */
export function tril(sterk = 0.4, zwak = 0.3, ms = 140, trekker = 0, p = actief()) {
  if (!p) return false;
  const a = p.g?.vibrationActuator,
    s = +stelVan(p.op).tril,
    nu = performance.now();
  if (!a?.playEffect || !(s > 0)) return false;
  const [tot, hard] = eind.get(a) || [0, 0],
    h = Math.max(sterk, zwak);
  if (nu < tot && h <= hard * 1.1) return false;
  ms = klem(ms, 20, 600);
  eind.set(a, [nu + Math.max(60, ms * 0.8), h]);
  const o = {
      startDelay: 0,
      duration: ms,
      strongMagnitude: klem(sterk * s, 0, 1),
      weakMagnitude: klem(zwak * s, 0, 1),
    },
    kan = trekker && a.effects?.includes?.('trigger-rumble');
  if (kan) o.leftTrigger = o.rightTrigger = klem(trekker * s, 0, 1);
  try {
    a.playEffect(kan ? 'trigger-rumble' : 'dual-rumble', o)?.catch?.(() => {});
  } catch {}
  return true;
}

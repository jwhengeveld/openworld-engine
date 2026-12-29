// Wat het spel doet als er een controller bij komt, wegvalt of (samen op één scherm) in- en uitstapt, en wat je ervan voelt.
import { G } from '../../engine/kern/core.js';
import { haak, roep } from '../../engine/kern/haken.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { pl } from '../../engine/speler/player.js';
import { input } from '../../engine/kern/input.js';
import { actief, bijPad, instappen, speler, vanSpeler, verdeel } from '../../engine/kern/invoer/pad.js';
import { SOORTNAAM } from '../../engine/kern/invoer/padtabel.js';
import { beginKnopbeeld } from '../../engine/kern/invoer/knopbeeld.js';
import { tril } from '../../engine/kern/invoer/tril.js';
import { laatLos } from '../../engine/kern/invoer/acties.js';
import { menu, open } from './menu.js';
import { help } from './uitleg.js';
import '../knoppen.js';
import './focuslagen.js';

beginKnopbeeld();
/** de controller van speler 1 als er meer op één scherm spelen */
G.splitPad = () => vanSpeler(0);
let wacht = 0; // even stil na het begin: controllers die er al waren hoef je niet te melden
bijPad((wat, p) => {
  const samen = (G.splitCount || 1) > 1;
  if (wat === 'erbij' && G.speelt?.() && performance.now() > wacht) {
    /* is er nog een plaats zonder controller, dan krijgt hij die meteen */
    if (samen) verdeel(G.splitCount);
    const i = samen ? speler.indexOf(p) : -1;
    ui.toast(
      i >= 0
        ? `Speler ${i + 1} doet mee met de controller`
        : samen
          ? 'Controller erbij. Houd L en R vast om mee te doen'
          : `Controller verbonden (${SOORTNAAM[p.op]})`,
      'pad'
    );
  }
  if (wat === 'weg' && G.speelt?.()) {
    laatLos();
    const bezig = p.wasActief || samen;
    ui.toast('Controller weg. Zet hem weer aan of speel verder met toetsen', 'pad');
    /* wie ermee speelde, staat niet ineens zonder besturing op de weg */
    if (bezig && !open && !document.querySelector('dialog[open]') && !G.kaart?.isOpen?.()) menu(true);
  } else if (wat === 'soort' && G.speelt?.()) help(9);
});
let t0 = performance.now(),
  meegedaan = 1;
/** meer spelers: L en R vasthouden is instappen of uitstappen */
haak('stap', () => {
  const nu = performance.now(),
    dt = Math.min(0.1, (nu - t0) / 1000);
  t0 = nu;
  voelen(dt);
  const n = G.splitCount || 1;
  if (n !== meegedaan) {
    meegedaan = n;
    if (n > 1) verdeel(n);
  }
  if (n < 2) return;
  const r = instappen(n, dt);
  if (!r) return;
  if (r.vol) {
    if (n < 4) {
      roep('spelerErbij', n + 1); // het spel dat loopt maakt plaats
      ui.toast(`Speler ${n + 1} erbij`, 'pad');
    } else ui.toast('Er spelen al vier spelers', 'pad');
  } else {
    ui.toast(
      r.uit ? `Speler ${r.speler + 1} legt de controller weg` : `Speler ${r.speler + 1} doet mee met de controller`,
      'pad'
    );
    tril(0.4, 0.4, 160, 0, r.p);
    sfx.ok?.();
  }
});

// ---- voelen: wat er met de auto gebeurt, en wat er lukt
let hoog = null,
  remT = 0,
  was = '';
function voelen(dt) {
  if (!actief()) return;
  if (was && was !== pl.mode && (was === 'car' || pl.mode === 'car')) tril(0.35, 0.25, 90); // portier
  was = pl.mode;
  if (pl.mode !== 'car' && pl.mode !== 'bike') {
    hoog = null;
    return;
  }
  const v = Math.abs(pl.v || 0);
  /* stoeprand of drempel: de weg springt een paar centimeter omhoog of omlaag */
  if (hoog !== null && v > 2.5 && !pl.fly) {
    const h = Math.abs(pl.y - hoog);
    if (h > 0.035 && h < 0.4 && h / dt > 1.6 + v * 0.09) tril(Math.min(0.55, 0.15 + h * 3), 0.25, 70);
  }
  hoog = pl.y;
  /* hard remmen: de trekker duwt terug */
  remT = v > 7 && (input.y < -0.85 || input.hb) ? remT + dt : 0;
  if (remT > 0.12 && remT % 0.16 < dt) tril(0.12, 0.22, 80, 0.35);
  if ((pl.skid || 0) > 0.5 && v > 6) tril(0.05, Math.min(0.35, pl.skid * 0.3), 80);
}
/* gehaald: hetzelfde moment als het geluid */
for (const [naam, a, b, ms] of [
  ['win', 0.5, 0.7, 320],
  ['doorT', 0.3, 0.15, 110],
]) {
  const f = sfx[naam];
  if (typeof f === 'function')
    sfx[naam] = (...x) => {
      tril(a, b, ms);
      return f.apply(sfx, x);
    };
}
wacht = performance.now() + 3000;

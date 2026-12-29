// Het gespreksvenster: een gesprek beginnen, een antwoord kiezen en afsluiten.
import { G } from '../../engine/kern/core.js';
import { say, bubbles } from '../../engine/leven/actors.js';
import { pl } from '../../engine/speler/player.js';
import { $, tik, vul } from './basis.js';
import { t } from './taal/index.js';

// ---- het gespreksvenster: de ballon staat boven wie praat, de antwoorden onderin
export let gesprek = null;
let paneel = null;
export function maakPaneel() {
  const c = document.createElement('link');
  c.rel = 'stylesheet';
  c.href = new URL('./praat.css', import.meta.url).href;
  document.head.append(c);
  paneel = document.createElement('div');
  paneel.id = 'praat';
  paneel.hidden = true;
  paneel.innerHTML = '<small></small><p hidden></p><div></div>';
  ($('hud') || document.body).append(paneel);
}
/**
 * begin een gesprek: wie = { h, naam }, m = geheugen voor deze figuur, g = { id, k } uit gesprekken.js (de zinnen staan in taal/),
 * of zonder id met de zinnen erin: { k: { a: ['zin', ['antwoord', 'b', m => effect]] } }
 */
export function praat(wie, g, m, na) {
  sluit(true);
  gesprek = { wie, g, m, na, knoop: 'a', tekst: '', t: 0 };
  toon();
}
function toon() {
  const q = gesprek,
    kn = q.g.k[q.knoop];
  if (!kn) return sluit();
  const Z = q.g.id && t.lijst(`gesprek.${q.g.id}.${q.knoop}`),
    [zin, ...keuzes] = Z ? [Z[0], ...kn.map((k, i) => [Z[i + 1], ...k])] : kn;
  q.tekst = vul(zin, { naam: q.wie.naam, ...q.g.vul });
  q.wie.h.said = G.time + 30;
  say(q.wie.h, q.tekst, 90);
  tik();
  const L = keuzes.length ? keuzes : [[t('totZiens'), null]];
  q.keuzes = L;
  paneel.children[0].textContent = q.wie.naam;
  paneel.children[2].replaceChildren(
    ...L.map((k, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      const n = document.createElement('kbd');
      n.textContent = i + 1;
      b.append(n, vul(k[0]));
      b.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        kies(i);
      };
      return b;
    })
  );
  paneel.children[1].textContent = '';
  paneel.children[1].hidden = true;
  q.t = 0.3;
  paneel.hidden = false;
  document.body.classList.add('praat');
}
export function kies(i) {
  const q = gesprek;
  if (!q || !q.keuzes[i]) return;
  const [, naar, effect] = q.keuzes[i];
  effect?.(q.m);
  if (gesprek !== q) return; // het effect begon iets anders
  if (naar) {
    q.knoop = naar;
    toon();
  } else sluit();
}
export function sluit(stil) {
  const q = gesprek;
  if (!q) return;
  gesprek = null;
  paneel.hidden = true;
  document.body.classList.remove('praat');
  const b = bubbles.find(o => o.h === q.wie.h);
  if (b) b.s = stil ? 0 : 1.2;
  q.wie.h.said = G.time;
  q.na?.();
}
export const bezig = () => !!gesprek;
export const metWie = () => gesprek?.wie;
/** zolang er antwoorden te kiezen zijn, hoort er geen knop 'Verder' onder */
export const kiezend = wie => gesprek?.wie === wie && gesprek.keuzes.length > 1;

/** elk beeld: tijdens een gesprek praat niemand erdoorheen, en het stopt als je wegloopt */
export function stapVenster(dt, aan) {
  if (gesprek) for (const o of bubbles) if (o.h !== gesprek.wie.h && o.h !== pl) o.s = Math.min(o.s, 0); // tijdens een gesprek praat er niemand doorheen
  if (gesprek) {
    const h = gesprek.wie.h,
      b = bubbles.find(o => o.h === h),
      p = paneel.children[1];
    if (!aan || Math.hypot(h.x - pl.x, h.z - pl.z) > 6) sluit();
    else {
      if (!b) say(h, gesprek.tekst, 90);
      /* valt de ballon buiten beeld, dan staat de zin ook onderin */ if ((gesprek.t -= dt) < 0) {
        gesprek.t = 0.25;
        const uit = [...($('bubbles')?.children || [])].find(e => e.textContent === gesprek.tekst);
        p.textContent = gesprek.tekst;
        p.hidden = !!uit && !uit.hidden;
      }
    }
  }
}
/** is het venster al gemaakt? */
export const klaar = () => !!paneel;

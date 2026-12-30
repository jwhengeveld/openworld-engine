// Plaatjes van knoppen in beeld: overal waar een toets staat (<kbd>), komt met een controller de knop van díe controller.
// De tekst van de <kbd> zelf blijft staan; de vorm komt uit knopbeeld.css. Geen merktekens, alleen vormen en letters.
import { rol, uitlegToets } from '../toetsen.js';
import { t as tekst } from '../../taal/index.js';
import { actief, apparaat, bijPad } from './pad.js';
import { indelingNu, plekBij } from './acties.js';
import { OPSCHRIFT, opschrift, plekVan } from './padtabel.js';
import { zetTekenaar } from './focus.js';

const NAAM = { Shift: 'ShiftLeft', Spatie: 'Space', Esc: 'Escape', Tab: 'Tab', Ctrl: 'ControlLeft' },
  PIJL = { '←': 'x', '→': 'x', '↑': 'y', '↓': 'y', Muis: 'kijk', Muiswiel: 'zoom', Muisknoppen: 'vuur' };
let eigenWoord = null; // hoe de toetsen in deze taal heten
/** de vorm bij een plek */
const vormVan = plek =>
  /^(onder|rechts|links|boven)$/.test(plek)
    ? 'rond'
    : /^(L|R)$/.test(plek)
      ? 'schouder'
      : /^Z/.test(plek)
        ? 'trekker'
        : /^stick|^[LR]S$/.test(plek)
          ? 'stick'
          : /^(op|neer|naarlinks|naarrechts|dpad)$/.test(plek)
            ? 'kruis'
            : 'klein';
const TEKEN = {
  kruis: 'x',
  rondje: 'o',
  vierkant: 'v',
  driehoek: 'd',
  Menu: 'menu',
  Options: 'menu',
  Weergave: 'beeld',
  Create: 'beeld',
};
/** zet op element e de knop `plek` van controller p */
export function zetKnop(e, plek, p = actief()) {
  const op = p?.op || 'xbox',
    vorm = vormVan(plek),
    t = OPSCHRIFT[op][plek] || '',
    d = e.dataset;
  d.pad = vorm === 'stick' ? (/R/.test(plek) ? 'R' : p?.los ? '' : 'L') : vorm === 'kruis' ? '' : t.length < 3 ? t : '';
  d.vorm = vorm;
  d.teken =
    vorm === 'kruis'
      ? plek
      : vorm === 'stick' && /S$/.test(plek)
        ? 'druk'
        : p?.los && vorm === 'rond'
          ? 'plek-' + plek
          : TEKEN[t] || '';
  d.merk = op;
  e.setAttribute('aria-label', plek === 'dpad' ? tekst('knopnaam.kruisje') : opschrift(op, plek));
  return e;
}
/** een los plaatje van een knop */
export const knopbeeld = (plek, p) => zetKnop(document.createElement('kbd'), plek, p);

/** welke plek hoort bij de tekst van een toets? '' = niet op de controller */
export function plekVanTekst(t, I = indelingNu()) {
  eigenWoord ||= Object.fromEntries(['Spatie', 'Muis', 'Muiswiel', 'Muisknoppen'].map(w => [uitlegToets(w), w]));
  t = eigenWoord[t] || t;
  const q = PIJL[t];
  if (q === 'kijk') return 'stickR';
  if (q === 'zoom') return plekBij('zoomIn', I) || '';
  if (q === 'vuur') return plekBij('vuur', I) || '';
  if (q === 'y' && I.stick === 'stuur') return plekBij(t === '↑' ? 'gas' : 'rem', I) || '';
  if (q) return 'stickL';
  const c = NAAM[t] || (/^[A-Z]$/.test(t) ? 'Key' + t : /^\d$/.test(t) ? 'Digit' + t : t);
  const r = rol(c);
  return plekBij(r, I) || (/^Key[WASD]$/.test(r) && I.stick !== 'stuur' ? 'stickL' : '');
}
/** de toets waar het om gaat. Brewser tekent geen plaatje als er ook tekst in staat: op de Switch verhuist die naar data-toets */
function toetsVan(e) {
  const t = e.textContent.trim();
  if (!globalThis.NG_SWITCH) return t;
  if (t) {
    e.dataset.toets = t;
    e.textContent = '';
  }
  return e.dataset.toets || '';
}
function versier(e, I, p) {
  if (e.dataset.vast !== undefined) return;
  const plek = plekVanTekst(toetsVan(e), I);
  if (!plek) {
    if (e.dataset.vorm) {
      delete e.dataset.vorm;
      delete e.dataset.pad;
      e.removeAttribute('aria-label');
    }
    e.dataset.geen = '';
    return;
  }
  delete e.dataset.geen;
  zetKnop(e, plek, p);
}
/** data-uitleg="ja:Kiezen,nee:Terug" wordt een regel met plaatjes; een losse Joy-Con heeft geen kruisje: daar is het L met de vier knoppen */
function uitleg(e, p) {
  if (e._p === p.op) return;
  e._p = p.op;
  e.replaceChildren(
    ...e.dataset.uitleg.split(',').map(r => {
      let [q, t] = r.split(':');
      if (p.los) q = { dpad: 'L', ZR: 'R', ZL: p.los === 'L' ? 'ZL' : 'ZR' }[q] || q;
      const s = document.createElement('span'),
        k = knopbeeld(plekVan(q, p.soort), p);
      k.dataset.vast = '';
      s.append(k, t);
      return s;
    })
  );
}
let gepland = 0,
  vorigeI = null,
  vorigeP = null;
function ververs() {
  gepland = 0;
  if (apparaat !== 'pad') return;
  const p = actief();
  if (!p) return;
  const I = indelingNu(p);
  for (const e of document.querySelectorAll('kbd')) versier(e, I, p);
  for (const e of document.querySelectorAll('[data-uitleg]')) uitleg(e, p);
}
export const plan = () => {
  if (!gepland && apparaat === 'pad') gepland = requestAnimationFrame(ververs);
};
/** houdt alle toetsen in beeld gelijk met de controller */
export function beginKnopbeeld() {
  zetTekenaar((q, p) => {
    const k = knopbeeld(q, p);
    k.dataset.vast = '';
    return k;
  });
  new MutationObserver(L => {
    if (apparaat !== 'pad') return;
    for (const m of L)
      if (m.type === 'characterData' ? m.target.parentElement?.tagName === 'KBD' : m.target.tagName === 'KBD' || [...m.addedNodes].some(n => n.tagName === 'KBD' || n.firstElementChild)) return plan(); // prettier-ignore
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  bijPad(plan);
  setInterval(() => {
    if (apparaat !== 'pad') return;
    const p = actief(),
      I = p && indelingNu(p);
    if (I !== vorigeI || p !== vorigeP) {
      vorigeI = I;
      vorigeP = p;
      plan();
    }
  }, 250);
}

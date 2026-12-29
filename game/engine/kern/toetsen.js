// Toetsen zelf instellen. Alles in het spel luistert naar de vaste toets; hier staat welke toets op jouw toetsenbord die rol speelt.
// Twee toetsen ruilen altijd van plek, zodat er nooit een functie zonder toets overblijft.
import { G } from './staat.js';
const NAAM = {
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift rechts',
  Space: 'Spatie',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl rechts',
  AltLeft: 'Alt',
  AltRight: 'Alt rechts',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  CapsLock: 'Caps Lock',
  Backspace: 'Backspace',
  IntlBackslash: '<',
};
const VAST = /^(Escape|Enter|Tab|F\d+|Arrow|Meta|Alt|Digit|ContextMenu|Numpad)/;
let letters = null;
navigator.keyboard
  ?.getLayoutMap?.()
  .then(m => {
    letters = m;
    G.toetsenAnders?.();
  })
  .catch(() => {});
/** hoe een toets heet op dit toetsenbord */
export const toetsNaam = c =>
  NAAM[c] && !(letters?.get(c)?.length === 1 && c !== 'Space')
    ? NAAM[c]
    : (letters?.get(c) || c.replace(/^(Key|Digit)/, '')).toUpperCase();
/** van de ingedrukte toets naar de rol in het spel */
export const rol = c => G.set?.eigen?.[c] ?? c;
/** welke toets nu deze rol heeft */
export const toetsVan = r => {
  const E = G.set?.eigen;
  if (E) for (const c in E) if (E[c] === r) return c;
  return r;
};
const LABEL = { Shift: 'ShiftLeft', Spatie: 'Space' };
/** een toets uit de uitleg ("E", "Shift", "Spatie") zoals hij bij deze speler heet; andere tekst blijft staan */
export const uitlegToets = t => {
  const r = LABEL[t] || (/^[A-Z]$/.test(t) ? 'Key' + t : null);
  return !r || !G.set?.eigen ? t : toetsVan(r) === r ? t : toetsNaam(toetsVan(r));
};
/** geef rol r aan toets c; false als die toets niet mag */
export function wissel(r, c) {
  if (VAST.test(c)) return false;
  const E = { ...(G.set.eigen || {}) },
    oud = toetsVan(r),
    had = E[c] ?? c;
  E[c] = r;
  E[oud] = had;
  for (const k in E) if (E[k] === k) delete E[k];
  G.set.eigen = Object.keys(E).length ? E : undefined;
  return true;
}
export const ROLLEN = [
  ['KeyW', 'Vooruit, gas'],
  ['KeyS', 'Achteruit, remmen'],
  ['KeyA', 'Naar links'],
  ['KeyD', 'Naar rechts'],
  ['ShiftLeft', 'Rennen, nitro'],
  ['Space', 'Springen, driften, noodrem'],
  ['KeyE', 'In- en uitstappen, winkel in, deuren'],
  ['KeyF', 'Schoppen, voorwerp, water, foto of schieten'],
  ['KeyH', 'Claxon, sirene, bel'],
  ['KeyV', 'Van buiten of uit eigen ogen'],
  ['KeyK', 'Terug op de weg'],
  ['KeyI', 'Keuzes bij het spel'],
  ['KeyM', 'Kaart'],
];

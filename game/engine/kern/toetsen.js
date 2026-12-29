// Toetsen zelf instellen. Alles in het spel luistert naar de vaste toets; hier staat welke toets op jouw toetsenbord die rol speelt.
// Twee toetsen ruilen altijd van plek, zodat er nooit een functie zonder toets overblijft.
import { G } from './staat.js';
import { t as tekst } from '../taal/index.js';
const NAAM = {
  ShiftLeft: 'Shift',
  get ShiftRight() {
    return tekst('toets.shiftRechts');
  },
  get Space() {
    return tekst('toets.spatie');
  },
  ControlLeft: 'Ctrl',
  get ControlRight() {
    return tekst('toets.ctrlRechts');
  },
  AltLeft: 'Alt',
  get AltRight() {
    return tekst('toets.altRechts');
  },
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
const WOORD = { Muis: 'muis', Muisknoppen: 'muisknoppen', Muiswiel: 'muiswiel', of: 'of' };
const LABEL = { Shift: 'ShiftLeft', Spatie: 'Space' };
/** een toets uit de uitleg ("E", "Shift", "Spatie") zoals hij bij deze speler heet; andere tekst blijft staan */
export const uitlegToets = t => {
  if (t in WOORD) return tekst('toets.' + WOORD[t]);
  const r = LABEL[t] || (/^[A-Z]$/.test(t) ? 'Key' + t : null);
  return !r ? t : G.set?.eigen && toetsVan(r) !== r ? toetsNaam(toetsVan(r)) : t === 'Spatie' ? NAAM.Space : t;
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
/** [de vaste toets, wat hij doet] */
export const ROLLEN = () => [
  ['KeyW', tekst('toets.vooruit')],
  ['KeyS', tekst('toets.achteruit')],
  ['KeyA', tekst('toets.links')],
  ['KeyD', tekst('toets.rechts')],
  ['ShiftLeft', tekst('toets.rennen')],
  ['Space', tekst('toets.springen')],
  ['KeyE', tekst('toets.uitstappen')],
  ['KeyF', tekst('toets.schoppen')],
  ['KeyH', tekst('toets.claxon')],
  ['KeyV', tekst('toets.zicht')],
  ['KeyZ', tekst('toets.hurken')],
  ['KeyK', tekst('toets.terug')],
  ['KeyI', tekst('toets.keuzes')],
  ['KeyM', tekst('toets.kaart')],
];

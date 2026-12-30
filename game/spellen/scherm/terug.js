// De terugknop (van een telefoon of app): sluit wat bovenop ligt, anders opent hij het menu. window.NG.terug().
import { G } from '../../engine/kern/core.js';
import { keuzes } from '../../engine/scherm/hud.js';
import { open, menu } from './menu.js';
import { bezig, sluit as sluitGesprek } from '../praat/praat.js';
import { sluitUitslag } from '../uitslag.js';

const $ = i => document.getElementById(i),
  zichtbaar = i => {
    const e = $(i);
    return e && !e.hidden ? e : null;
  };
/** een Esc alleen voor het scherm dat hem zelf afhandelt (kaart, code, rijbewijs) */
const esc = doel =>
  doel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
/** losse schermpjes boven het spel, bovenste eerst: [staat het open?, sluiten] */
const LOS = [
  [() => zichtbaar('code'), () => esc($('code-in'))],
  [() => $('ov-grens'), () => $('ov-grens').querySelector('button:not(.start)').click()], // 'hier blijven'
  [() => $('rl-menu'), () => esc($('rl-menu').querySelector('button') || $('rl-menu'))],
  [() => zichtbaar('mp-pop'), () => G.toggleMp?.(false)],
  [() => zichtbaar('tuner'), () => G.toggleTuner?.()],
  [() => zichtbaar('keuze'), () => keuzes(false)],
  [() => $('race-uit'), sluitUitslag],
  [
    () => zichtbaar('uitslag'),
    () => {
      $('uitslag').hidden = true;
    },
  ],
  [bezig, () => sluitGesprek()],
  [() => zichtbaar('phone'), () => $('ph-decline').click()],
  [() => zichtbaar('omroep'), () => ($('omroep').hidden = true)],
];

/** doet wat de terugknop hoort te doen: 'dicht' (een scherm gesloten), 'menu' (het menu geopend) of 'buiten' (hoofdmenu, de app mag sluiten) */
export function terug() {
  const d = [...document.querySelectorAll('dialog[open]')].pop();
  if (d) {
    if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
    return 'dicht';
  } // een dialoog kan zelf een stap terug doen
  if (document.body.classList.contains('start') || !G.speelt?.()) return 'buiten';
  if (G.kaart?.isOpen()) {
    esc(document.activeElement || document.body);
    return 'dicht';
  }
  if (open) {
    menu(false);
    return 'dicht';
  }
  for (const [staat, doe] of LOS)
    if (staat()) {
      doe();
      return 'dicht';
    }
  menu(true);
  return 'menu';
}

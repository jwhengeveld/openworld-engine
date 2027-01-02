// Het kleine menu tijdens het spelen: een smal paneel rechts, het spel blijft ernaast zichtbaar. Wat je zelden nodig hebt zit achter "Instellingen".
import { G } from '../../engine/kern/core.js';
import { keuzeLijst } from '../../engine/scherm/hud.js';
import { openFoto } from '../../engine/scherm/fotostand.js';
import { $, el } from './basis.js';
import { t as tekst } from '../taal/index.js';

let vak = null,
  doe = null;

const knop = (naam, f, kl = '', i = '') => {
  const b = el('button', { type: 'button', textContent: tekst('pauze.' + naam), className: kl, onclick: f });
  if (i) b.dataset.i = i;
  return b;
};
/** een schuif die meebeweegt met die in de instellingen */
function schuif(naam, id) {
  const echt = $(id),
    s = el('input', { type: 'range', min: echt.min, max: echt.max, step: echt.step, value: echt.value });
  s.oninput = () => {
    echt.value = s.value;
    echt.dispatchEvent(new Event('input'));
  };
  return el('label', {}, el('span', { textContent: tekst('pauze.' + naam) }), s);
}
function vul() {
  const spel = G.GAME_MODES?.find(m => m.id === G.gameMode),
    groepen = G.keuzes?.() || [],
    deel = [];
  if (groepen.length) {
    const lijst = el('div', { className: 'kz' });
    keuzeLijst(lijst, groepen, () => doe(false));
    deel.push(el('details', {}, el('summary', { textContent: tekst('pauze.keuzes') }), lijst));
  }
  if (!G.kijkVast?.()) {
    const rij = el('div', { className: 'op-keuzes' });
    for (const b of document.querySelectorAll('#styles button')) {
      const k = el('button', { type: 'button', textContent: b.textContent, onclick: () => b.click() });
      k.setAttribute('aria-pressed', b.getAttribute('aria-pressed'));
      rij.append(k);
    }
    deel.push(el('section', {}, el('h3', { textContent: tekst('pauze.camera') }), rij));
  }
  deel.push(el('section', { className: 'schuiven' }, schuif('geluid', 's-vol'), schuif('muziek', 's-muz')));
  vak.replaceChildren(
    el('h2', { textContent: spel?.name || spel?.naam || '' }),
    knop('verder', () => doe(false), 'op-hoofd'),
    el(
      'div',
      { className: 'pz-rij' },
      knop('kaart', () => (doe(false), G.kaart?.open()), '', 'kaart'),
      knop('foto', () => (doe(false), openFoto()), '', 'beeld'),
      knop('ander', () => doe(true, 'modus'), '', 'item'),
      knop('doen', () => doe(true, 'doen'), '', 'keuzes')
    ),
    ...deel,
    knop('instellingen', () => doe(true, 'stel'), 'op-rustig')
  );
}
/** aan: tonen of verbergen; menu: de functie die het menu opent of sluit (menu.js) */
export function pauze(aan, menu) {
  doe = menu;
  if (!vak) {
    if (!aan) return;
    vak = el('section', { id: 'pauze', hidden: true });
    document.body.append(vak);
  }
  if (aan) {
    vak.setAttribute('aria-label', tekst('pauze.kop'));
    vul();
  }
  vak.hidden = !aan;
  if (aan) vak.querySelector('.op-hoofd').focus({ preventScroll: true });
}

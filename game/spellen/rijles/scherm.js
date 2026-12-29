// De rijles op het scherm: onderin het bord, de instructeur en de twee richtingaanwijzers, en het rijbewijs. De lessen kies je op het startscherm.
import { NAAM } from './teksten.js';
import { t as taalT } from './taal/index.js';
const el = (t, x, c) => {
  const e = document.createElement(t);
  if (x !== undefined) e.textContent = x;
  if (c) e.className = c;
  return e;
};
let balk,
  bord,
  tekst,
  weg,
  links,
  rechts,
  menu,
  vorige = {};
export function maakBalk(knipper) {
  wisScherm();
  vorige = {};
  balk = el('div', undefined, 'rl-balk');
  balk.id = 'rl-balk';
  const midden = el('div', undefined, 'rl-midden'),
    pijl = (t, naam, n) => {
      const b = el('button', t, 'rl-knip');
      b.type = 'button';
      b.setAttribute('aria-label', naam);
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        knipper(n);
      });
      b.addEventListener('click', e => {
        if (!e.detail) knipper(n);
      });
      return b;
    };
  links = pijl('\u25C0', taalT('scherm.richtingAangevenNaar'), 1);
  rechts = pijl('\u25B6', taalT('scherm.richtingAangevenNaarRechts'), 2);
  bord = el('b', '50', 'rl-bord');
  tekst = el('p', '', 'rl-zegt');
  weg = el('span', '', 'rl-weg');
  const praat = el('div', undefined, 'rl-praat');
  praat.append(el('small', NAAM()), tekst, weg);
  midden.append(bord, praat);
  balk.append(links, midden, rechts);
  document.getElementById('hud').append(balk);
}
const zet = (k, e, v) => {
  if (vorige[k] !== v) {
    vorige[k] = v;
    e.textContent = v;
  }
};
/** s: { max, zeg, weg, knipper (0, 1 links, 2 rechts), tik, hard } */
export function zetBalk(s) {
  if (!balk) return;
  zet('max', bord, String(s.max));
  zet('zeg', tekst, s.zeg);
  zet('weg', weg, s.weg);
  bord.classList.toggle('hard', !!s.hard);
  links.classList.toggle('aan', s.knipper === 1);
  rechts.classList.toggle('aan', s.knipper === 2);
  links.classList.toggle('uit', !s.tik);
  rechts.classList.toggle('uit', !s.tik);
}
export const wisBalk = () => {
  balk?.remove();
  balk = null;
};
export function sluitMenu() {
  menu?.remove();
  menu = null;
  document.body.classList.remove('rl-kiest');
}
export const menuOpen = () => !!menu;
function venster(klas, label) {
  sluitMenu();
  menu = el('section', undefined, klas);
  menu.id = 'rl-menu';
  menu.setAttribute('aria-label', label);
  document.getElementById('hud').append(menu);
  document.body.classList.add('rl-kiest');
  return menu;
}
export function toonRijbewijs({ stad, datum, punten }, terug) {
  const m = venster('rl-pasvenster', taalT('rit.rijbewijs')),
    k = el('div', undefined, 'rl-pas'),
    R = el('dl');
  for (const [a, b] of [
    [taalT('scherm.houder'), taalT('scherm.uzelf')],
    [taalT('scherm.behaaldIn'), stad],
    [taalT('scherm.op'), datum],
    [taalT('scherm.categorie'), taalT('scherm.bPersonenauto')],
    [taalT('scherm.examen'), taalT('rit.van100', { punten })],
  ])
    R.append(el('dt', a), el('dd', b));
  k.append(el('header', taalT('rit.rijbewijs')), R, el('p', taalT('scherm.alleenGeldigIn')));
  const b = el('button', taalT('scherm.sluiten'));
  b.type = 'button';
  b.onclick = terug;
  m.addEventListener('keydown', e => {
    if (e.code === 'Escape') {
      e.stopPropagation();
      terug();
    }
  });
  m.append(k, b);
  b.focus({ preventScroll: true });
}
export function wisScherm() {
  wisBalk();
  sluitMenu();
}

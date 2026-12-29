// De rijles op het scherm: onderin het bord, de instructeur en de twee richtingaanwijzers; het lesmenu en het rijbewijs.
import { NAAM } from './teksten.js';
const el = (t, x, c) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; if (c) e.className = c; return e; };
let balk, bord, tekst, weg, links, rechts, menu, vorige = {};
export function maakBalk(knipper) {
  wisScherm(); vorige = {};
  balk = el('div', undefined, 'rl-balk'); balk.id = 'rl-balk'; const midden = el('div', undefined, 'rl-midden'), pijl = (t, naam, n) => { const b = el('button', t, 'rl-knip'); b.type = 'button'; b.setAttribute('aria-label', naam); b.addEventListener('pointerdown', e => { e.preventDefault(); knipper(n); }); b.addEventListener('click', e => { if (!e.detail) knipper(n); }); return b; };
  links = pijl('\u25C0', 'Richting aangeven naar links', 1); rechts = pijl('\u25B6', 'Richting aangeven naar rechts', 2); bord = el('b', '50', 'rl-bord'); tekst = el('p', '', 'rl-zegt'); weg = el('span', '', 'rl-weg');
  const praat = el('div', undefined, 'rl-praat'); praat.append(el('small', NAAM), tekst, weg); midden.append(bord, praat); balk.append(links, midden, rechts); document.getElementById('hud').append(balk);
}
const zet = (k, e, v) => { if (vorige[k] !== v) { vorige[k] = v; e.textContent = v; } };
/** s: { max, zeg, weg, knipper (0, 1 links, 2 rechts), tik, hard } */
export function zetBalk(s) {
  if (!balk) return; zet('max', bord, String(s.max)); zet('zeg', tekst, s.zeg); zet('weg', weg, s.weg); bord.classList.toggle('hard', !!s.hard);
  links.classList.toggle('aan', s.knipper === 1); rechts.classList.toggle('aan', s.knipper === 2); links.classList.toggle('uit', !s.tik); rechts.classList.toggle('uit', !s.tik);
}
export const wisBalk = () => { balk?.remove(); balk = null; };
export function sluitMenu() { menu?.remove(); menu = null; document.body.classList.remove('rl-kiest'); }
export const menuOpen = () => !!menu;
function venster(klas, label) { sluitMenu(); menu = el('section', undefined, klas); menu.id = 'rl-menu'; menu.setAttribute('aria-label', label); document.getElementById('hud').append(menu); document.body.classList.add('rl-kiest'); return menu; }
/** lessen: [{ titel, kort, sterren, examen, f }], onder: [[tekst, functie]] */
export function toonLessen(lessen, onder) {
  const m = venster('rl-lessen', 'Lessen'), L = el('div', undefined, 'rl-rooster'), O = el('div', undefined, 'rl-onder');
  for (const q of lessen) { const b = el('button', undefined, q.examen ? 'rl-examen' : ''); b.type = 'button'; b.append(el('strong', q.titel), el('span', q.kort), el('em', q.sterren)); b.onclick = q.f; L.append(b); }
  for (const [t, f] of onder) { const b = el('button', t); b.type = 'button'; b.onclick = f; O.append(b); }
  m.append(el('h2', 'Rijles'), el('p', 'Kies een les. Een fout kost punten, meer niet: je kunt altijd doorrijden.'), L, O); L.querySelector('button')?.focus({ preventScroll: true });
}
export function toonRijbewijs({ stad, datum, punten }, terug) {
  const m = venster('rl-pasvenster', 'Rijbewijs'), k = el('div', undefined, 'rl-pas'), R = el('dl');
  for (const [a, b] of [['Houder', 'Uzelf'], ['Behaald in', stad], ['Op', datum], ['Categorie', 'B, personenauto'], ['Examen', `${punten} van 100 punten`]]) R.append(el('dt', a), el('dd', b));
  k.append(el('header', 'Rijbewijs'), R, el('p', 'Alleen geldig in dit spel. De politie elders is niet onder de indruk.'));
  const b = el('button', 'Sluiten'); b.type = 'button'; b.onclick = terug; m.append(k, b); b.focus({ preventScroll: true });
}
export function wisScherm() { wisBalk(); sluitMenu(); }

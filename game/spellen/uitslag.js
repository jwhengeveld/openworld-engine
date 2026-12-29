// Het uitslagscherm na een race of ronde: wat je haalde, en met één knop nog een keer.
import { G } from '../engine/kern/core.js';
import { input } from '../engine/kern/input.js';
import { roep } from '../engine/kern/haken.js';
import { t as tekst2 } from './taal/index.js';
let e = null;
const css = c =>
  '#' +
  c
    .map(v =>
      Math.round(Math.min(1, v) ** (1 / 2.2) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
export function sluitUitslag() {
  if (!e) return;
  e.remove();
  e = null;
  input.enabled = true;
  document.body.classList.remove('uitslag-open');
}
/** rijen: [{ naam, kleur, tijd, ik }] op volgorde; zonder kleur is het een lijstje zonder plaatsen; kop: anders je plek; knoppen: [[tekst, functie]], de eerste is de grote; meta: extra's voor wie de uitslag meetelt (logboek) */
export function toonUitslag({ kop, baan, rijen, tekst, knoppen, meta }) {
  sluitUitslag();
  const el = (t, x, c) => {
    const q = document.createElement(t);
    if (x !== undefined) q.textContent = x;
    if (c) q.className = c;
    return q;
  };
  e = el('section');
  e.id = 'race-uit';
  e.setAttribute('aria-label', tekst2('uitslag.uitslag'));
  const L = el('ol'),
    K = el('div', undefined, 'knop');
  rijen.forEach((r, i) => {
    const li = el('li', undefined, r.ik ? 'ik' : '');
    if (r.kleur) {
      const dot = el('i');
      dot.style.background = css(r.kleur);
      li.append(el('b', i + 1), dot);
    }
    li.append(el('span', r.naam), el('strong', r.tijd));
    L.append(li);
  });
  knoppen.forEach(([t, f], i) => {
    const b = el('button', t, i ? '' : 'start');
    b.type = 'button';
    b.onclick = () => {
      sluitUitslag();
      f?.();
    };
    K.append(b);
  });
  e.append(
    el('h2', kop || tekst2.lijst('uitslag.plek')[rijen.findIndex(r => r.ik)]),
    el('p', baan, 'over'),
    L,
    el('p', tekst, 'uitleg'),
    K
  );
  roep('uitslag', { kop, baan, rijen, tekst, meta }, e, K);
  /* het logboek zet eronder wat de beurt opleverde */ document.getElementById('hud').append(e);
  document.body.classList.add('uitslag-open');
  input.enabled = false;
  G.losMuis?.();
  K.firstChild.focus({ preventScroll: true });
}

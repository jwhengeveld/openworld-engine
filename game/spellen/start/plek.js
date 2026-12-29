// Op het startscherm een beginplek kiezen: een lijst met wijken en een zoekveld voor straten (dezelfde zoeker als de grote kaart).
import { START } from '../../engine/speler/player.js';
import { straten, gebieden } from '../kaart/zoeken.js';
import { zoekIn } from '../kaart/treffers.js';
import { plekWaarde } from './keuzes.js';

const el = (n, t, c) => {
  const q = document.createElement(n);
  if (t !== undefined) q.textContent = t;
  if (c) q.className = c;
  return q;
};
/** het vak onder de knoppen; kies(waarde) zodra er iets gekozen is */
export function zoekPlek(kies) {
  const vak = el('div', undefined, 'sk-plek'),
    wijk = el('select'),
    veld = el('input'),
    lijst = el('ul', undefined, 'sk-treffers'),
    G = gebieden(),
    soort = G[0]?.s.toLowerCase() || 'gebied';
  wijk.append(new Option(`Kies een ${soort}`, ''), ...G.map(o => new Option(o.n, plekWaarde(o))));
  wijk.setAttribute('aria-label', `Kies een ${soort}`);
  wijk.hidden = !G.length;
  wijk.onchange = () => wijk.value && kies(wijk.value);
  veld.type = 'search';
  veld.placeholder = 'Zoek een straat';
  veld.autocomplete = 'off';
  veld.spellcheck = false;
  veld.enterKeyHint = 'search';
  veld.setAttribute('aria-label', 'Zoek een straat om te beginnen');
  lijst.setAttribute('aria-live', 'polite');
  veld.oninput = () => {
    const T = zoekIn(
      straten().filter(s => !s.buiten),
      veld.value,
      START,
      6
    );
    lijst.replaceChildren(
      ...T.map(o => {
        const li = el('li'),
          b = el('button', o.n);
        b.type = 'button';
        b.onclick = () => kies(plekWaarde(o));
        li.append(b);
        return li;
      })
    );
    if (!T.length && veld.value.trim()) lijst.append(el('li', 'Geen straat gevonden. Probeer een deel van de naam.'));
    lijst.scrollIntoView({ block: 'nearest' });
  };
  // het startscherm stuurt met de pijltjes en Enter; in dit vak horen die bij de lijst en het zoekveld
  vak.addEventListener('keydown', ev => {
    if (ev.target === wijk) return void ev.stopPropagation();
    const knoppen = [...lijst.querySelectorAll('button')],
      i = knoppen.indexOf(ev.target);
    if (ev.code === 'ArrowDown' || ev.code === 'ArrowUp') {
      const n = i + (ev.code === 'ArrowDown' ? 1 : -1);
      if (i < 0 && (n < 0 || !knoppen.length)) return; // terug naar de rij erboven, of door naar de volgende
      ev.preventDefault();
      (knoppen[n] || (n < 0 ? veld : ev.target)).focus();
    } else if (ev.code === 'Enter' || ev.code === 'NumpadEnter') {
      if (ev.target === veld) {
        ev.preventDefault();
        if (!ev.repeat) knoppen[0]?.click();
      }
    } else if (ev.code === 'Escape' && veld.value) {
      ev.preventDefault();
      veld.value = '';
      veld.oninput();
      veld.focus();
    }
    ev.stopPropagation();
  });
  vak.append(wijk, veld, lijst);
  return vak;
}

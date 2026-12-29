// Op het startscherm een beginplek kiezen: een lijst met wijken en een zoekveld voor straten (dezelfde zoeker als de grote kaart).
import { START } from '../../engine/speler/player.js';
import { straten, gebieden } from '../kaart/zoeken.js';
import { zoekIn } from '../kaart/treffers.js';
import { plekWaarde } from './keuzes.js';
import { t as tekst } from '../taal/index.js';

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
  wijk.append(
    new Option(tekst(G[0]?.s === tekst('zoek.wijk') ? 'start.kiesWijk' : 'start.kiesGebied'), ''),
    ...G.map(o => new Option(o.n, plekWaarde(o)))
  );
  wijk.setAttribute('aria-label', tekst(G[0]?.s === tekst('zoek.wijk') ? 'start.kiesWijk' : 'start.kiesGebied'));
  wijk.hidden = !G.length;
  wijk.onchange = () => wijk.value && kies(wijk.value);
  veld.type = 'search';
  veld.placeholder = tekst('start.zoekStraat');
  veld.autocomplete = 'off';
  veld.spellcheck = false;
  veld.enterKeyHint = 'search';
  veld.setAttribute('aria-label', tekst('start.zoekStraatBegin'));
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
    if (!T.length && veld.value.trim()) lijst.append(el('li', tekst('start.geenStraat')));
    lijst.scrollIntoView({ block: 'nearest' });
  };
  vak.addEventListener('keydown', ev => {
    if (ev.target === wijk) return void ev.stopPropagation();
    if (ev.code === 'Enter' || ev.code === 'NumpadEnter') {
      if (ev.target === veld) {
        ev.preventDefault();
        if (!ev.repeat) lijst.querySelector('button')?.click();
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

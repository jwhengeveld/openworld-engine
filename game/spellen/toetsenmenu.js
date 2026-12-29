// Het lijstje "Eigen toetsen" in het menu bij Besturing: klik op een toets en druk op de nieuwe.
import { G } from '../engine/kern/core.js';
import { ROLLEN, toetsNaam, toetsVan, wissel } from '../engine/kern/toetsen.js';
import { t as tekst } from './taal/index.js';
export function toetsenMenu(vak, bewaar, anders) {
  let wacht = null;
  const stop = () => {
    wacht = null;
    teken();
  };
  const teken = () => {
    const L = document.createElement('div');
    L.className = 'eigen-toetsen';
    for (const [r, t] of ROLLEN()) {
      const s = document.createElement('span'),
        b = document.createElement('button');
      s.textContent = t;
      b.type = 'button';
      b.textContent = wacht === r ? tekst('toetsen.druk') : toetsNaam(toetsVan(r));
      b.setAttribute('aria-label', tekst('toetsen.wijzig', { wat: t, toets: toetsNaam(toetsVan(r)) }));
      b.classList.toggle('wacht', wacht === r);
      b.onclick = () => {
        wacht = wacht === r ? null : r;
        teken();
        vak.querySelector('.wacht')?.focus();
      };
      L.append(s, b);
    }
    const h = document.createElement('button');
    h.type = 'button';
    h.textContent = tekst('toetsen.standaard');
    h.hidden = !G.set.eigen;
    h.onclick = () => {
      delete G.set.eigen;
      bewaar();
      stop();
      anders();
    };
    vak.replaceChildren(L, h);
  };
  addEventListener(
    'keydown',
    e => {
      if (!wacht) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape') return stop();
      const r = wacht;
      if (!wissel(r, e.code)) {
        const b = vak.querySelector('.wacht');
        if (b) b.textContent = tekst('toetsen.kanNiet');
        return;
      }
      bewaar();
      stop();
      anders();
    },
    true
  );
  G.toetsenAnders = () => {
    if (!wacht) teken();
    anders();
  };
  teken();
}

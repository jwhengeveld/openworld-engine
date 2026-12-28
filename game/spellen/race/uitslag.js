// Uitslag van een straatrace: wie waar eindigde, je beste tijd en meteen door naar de volgende race.
import { G } from '../../engine/kern/core.js'; import { input } from '../../engine/kern/input.js';
const PLEK = ['Gewonnen', 'Tweede', 'Derde', 'Vierde']; let e = null;
const css = c => '#' + c.map(v => Math.round(Math.min(1, v) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
export function sluitUitslag() { if (!e) return; e.remove(); e = null; input.enabled = true; }
/** rijen: [{ naam, kleur, tijd, ik }] op volgorde; knoppen: [[tekst, functie]], de eerste is de grote */
export function toonUitslag({ baan, rijen, tekst, knoppen }) {
  sluitUitslag(); const el = (t, x, c) => { const q = document.createElement(t); if (x !== undefined) q.textContent = x; if (c) q.className = c; return q; };
  e = el('section'); e.id = 'race-uit'; e.setAttribute('aria-label', 'Uitslag'); const L = el('ol'), K = el('div', undefined, 'knop');
  rijen.forEach((r, i) => { const li = el('li', undefined, r.ik ? 'ik' : ''), dot = el('i'); dot.style.background = css(r.kleur); li.append(el('b', i + 1), dot, el('span', r.naam), el('strong', r.tijd)); L.append(li); });
  knoppen.forEach(([t, f], i) => { const b = el('button', t, i ? '' : 'start'); b.type = 'button'; b.onclick = () => { sluitUitslag(); f?.(); }; K.append(b); });
  e.append(el('h2', PLEK[rijen.findIndex(r => r.ik)]), el('p', baan, 'over'), L, el('p', tekst, 'uitleg'), K); document.getElementById('hud').append(e); input.enabled = false; G.losMuis?.(); K.firstChild.focus({ preventScroll: true });
}

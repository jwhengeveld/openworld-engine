// Eerst kiezen, dan rijden: welke lijn, welke kant op en bij welke halte je begint. De vorige keuze staat alvast aangevinkt,
// maar de rit begint pas als je op de knop drukt.
import { G } from '../../engine/kern/core.js'; import { input } from '../../engine/kern/input.js'; import { eigenSleutel } from '../../engine/kern/stad.js'; import { ui } from '../../engine/kern/melding.js';
import { OV_SHIFTS, ovState, zetShifts, richtingen, beginHaltes, startOvSim, stopOvSim } from './ovsim.js';
let e = null;
const el = (n, t, c) => { const q = document.createElement(n); if (t !== undefined) q.textContent = t; if (c) q.className = c; if (n === 'button') q.type = 'button'; return q; };
const sleutel = () => eigenSleutel('ng-ovkeuze', 'ovkeuze');
export function sluitKies() { if (!e) return; e.remove(); e = null; input.enabled = true; document.body.classList.remove('ov-kiest'); }
G.ovSluitKies = sluitKies;
export function toonKies() {
  sluitKies(); stopOvSim(); let v = {}; try { v = JSON.parse(localStorage.getItem(sleutel()) || '{}'); } catch {}
  const K = { id: v.id, terug: v.terug, halte: v.halte || 0 };
  e = el('section'); e.id = 'ov-kies'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Kies je dienst');
  const lijnen = el('div', undefined, 'lijnen'), kant = el('div', undefined, 'kant'), halte = el('select'), start = el('button', 'Start de rit', 'start'), later = el('button', 'Later'), knoppen = el('div', undefined, 'knoppen');
  halte.setAttribute('aria-label', 'Beginnen bij'); knoppen.append(later, start);
  const kop = t => el('h3', t), hk = kop('Beginnen bij'); e.append(el('h2', 'Kies je dienst'), kop('Lijn'), lijnen, kop('Richting'), kant, hk, halte, knoppen); document.getElementById('hud').append(e); document.body.classList.add('ov-kiest'); input.enabled = false; G.losMuis?.();
  const teken = () => { if (!e) return; const sh = OV_SHIFTS.find(q => q.id === K.id);
    lijnen.replaceChildren(...['tram', 'bus'].flatMap(soort => { const L = OV_SHIFTS.filter(q => q.kind === soort); return L.length ? [el('p', soort === 'tram' ? 'Tram' : 'Bus'), ...L.map(q => { const b = el('button'); b.dataset.id = q.id; b.setAttribute('aria-pressed', q === sh); b.append(el('b', q.lijn), el('span', richtingen(q).join(' – ') || 'wordt geladen')); b.onclick = () => { if (K.id !== q.id) Object.assign(K, { id: q.id, terug: undefined, halte: 0 }); teken(); }; return b; })] : []; }));
    const R = sh ? richtingen(sh) : []; if (R.length === 1) K.terug = false;
    kant.replaceChildren(...(R.length ? R.map((n, i) => { const b = el('button', `naar ${n}`); b.setAttribute('aria-pressed', K.terug === i > 0); b.onclick = () => { if (K.terug !== i > 0) Object.assign(K, { terug: i > 0, halte: 0 }); teken(); }; return b; }) : [el('p', sh ? 'De dienstregeling wordt geladen' : 'Kies eerst een lijn')]));
    const H = sh && K.terug !== undefined ? beginHaltes(sh, K.terug) : []; hk.hidden = halte.hidden = !H.length; halte.replaceChildren(...H.map((n, i) => { const o = el('option', i ? n : `${n} (eerste halte)`); o.value = i; return o; })); if (H.length) { K.halte = Math.min(K.halte, H.length - 1); halte.value = K.halte; }
    start.disabled = !sh || K.terug === undefined || !H.length; lijnen.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); };
  halte.onchange = () => K.halte = +halte.value;
  start.onclick = () => { try { localStorage.setItem(sleutel(), JSON.stringify(K)); } catch {} sluitKies(); Object.assign(ovState, { terug: K.terug, halte: K.halte, gekozen: K.id }); startOvSim(K.id); };
  later.onclick = () => { sluitKies(); ui.toast('Kies je lijn bij Keuzes als je wilt rijden', 'ov'); };
  teken(); zetShifts().then(teken); (start.disabled ? lijnen.querySelector('button') : start)?.focus({ preventScroll: true });
}

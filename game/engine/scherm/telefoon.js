// Op een telefoon: bij het starten het hele scherm, liggend. Houd je hem toch rechtop, dan staat er een korte tip.
import { t as tekst } from '../taal/index.js';
const telefoon = () => matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;
/** zet op een telefoon het volle scherm liggend en toont een draaitip */
export function telefoonLiggend() {
  if (!telefoon()) return;
  const e = document.documentElement;
  try {
    if (!document.fullscreenElement)
      e.requestFullscreen?.({ navigationUI: 'hide' })
        ?.then(() => screen.orientation?.lock?.('landscape'))
        .catch(() => {});
  } catch {}
  const t = document.createElement('div');
  t.id = 'draai';
  t.innerHTML = `<b>${tekst('telefoon.draai')}</b><p>${tekst('telefoon.waarom')}</p><button type="button">${tekst('telefoon.rechtop')}</button>`;
  t.lastChild.onclick = () => t.remove();
  document.body.append(t);
}

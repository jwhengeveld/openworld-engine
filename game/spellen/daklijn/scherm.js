// Wat er van dit spel in beeld staat: de aanraakknoppen en het briefje "niets in bereik". Eén keer gemaakt.
import { t } from './taal/index.js';

/** wat er op het aanraakscherm ingedrukt is */
export const tik = { lijn: false, spring: false, springNet: false, trekNet: false };
let vak, niets, knoppen;
function maak() {
  vak = document.createElement('div');
  vak.id = 'dl-knoppen';
  knoppen = ['trek', 'spring', 'lijn'].map(naam => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'raak-knop dl-' + naam;
    b.dataset.i = { trek: 'snel', spring: 'spring', lijn: 'draad' }[naam];
    const neer = aan => e => {
      e.preventDefault();
      e.stopPropagation();
      b.classList.toggle('on', aan);
      if (naam === 'lijn') tik.lijn = aan;
      else if (naam === 'spring') {
        tik.spring = aan;
        if (aan) tik.springNet = true;
      } else if (aan) tik.trekNet = true;
      if (aan)
        try {
          b.setPointerCapture(e.pointerId);
        } catch {}
    };
    b.addEventListener('pointerdown', neer(true));
    for (const soort of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(soort, neer(false));
    b.addEventListener('touchend', e => e.cancelable && e.preventDefault());
    vak.append(b);
    return [b, naam];
  });
  niets = document.createElement('div');
  niets.id = 'dl-niets';
  niets.hidden = true;
  document.body.append(vak, niets);
}
export function toonScherm(aan) {
  if (!vak) {
    if (!aan) return;
    maak();
  }
  vak.hidden = !aan;
  niets.hidden = true;
  tik.lijn = tik.spring = tik.springNet = tik.trekNet = false;
  if (aan) {
    for (const [b, naam] of knoppen) b.textContent = t(naam);
    niets.textContent = t('geenAnker');
  }
}
export const zegNiets = aan => {
  if (niets && niets.hidden === aan) niets.hidden = !aan;
};

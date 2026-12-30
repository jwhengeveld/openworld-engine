// De schakelaar Kinderslot op de schermen waar je steden, spellen en extra's kiest. Eraf halen vraagt een geboortedatum en een som.
import { slotOpen } from '../../engine/kern/slot.js';
import { sluitPoort, vraagPoort } from '../../engine/scherm/poort.js';
import { el } from './basis.js';
import { t } from '../taal/index.js';

export function slotSchakelaar() {
  const v = el('input', { type: 'checkbox', checked: !slotOpen() }),
    tekst = el('span', { textContent: t('beheer.kinderslot') });
  v.onchange = () => {
    if (v.checked) return sluitPoort();
    v.checked = true; // pas eraf als de poort echt open is
    vraagPoort(() => {});
  };
  addEventListener('ng-poort', () => (v.checked = !slotOpen()));
  const l = el('label', { className: 'slot-knop' }, v, tekst);
  l.vertaal = () => (tekst.textContent = t('beheer.kinderslot'));
  return l;
}

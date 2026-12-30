// Leeftijdspoort voor modi die niet voor kinderen zijn: geboortedatum (18+) en een lastige keersom. Het kinderslot in de
// instellingen is dezelfde poort: slot eraf = poort open (ng-poort meldt elke verandering).
// De geboortedatum wordt alleen hier uitgerekend en nergens bewaard; de stand staat in kern/slot.js.
import { input } from '../kern/input.js';
import { meldSlot, slotOpen, zetSlot } from '../kern/slot.js';
import { t as tekst } from '../taal/index.js';

const SLOT = 'opencity-poort',
  WACHT = 10 * 60e3,
  JAAR = 18;
let som = null,
  fout = 0,
  dlg = null,
  klaar = null,
  eenmaal = false /* alleen deze ene vraag: het kinderslot zelf blijft dicht */,
  gewoon = null,
  wachtTot = 0; /* ook in het geheugen: met geblokkeerde opslag geldt de wachttijd dan toch */
const $ = i => document.getElementById(i),
  tot = () => {
    let s = 0;
    try {
      s = +localStorage.getItem(SLOT) || 0;
    } catch {}
    return Math.max(s, wachtTot);
  };
const opSlot = () => {
  wachtTot = Date.now() + WACHT;
  try {
    localStorage.setItem(SLOT, String(wachtTot));
  } catch {}
};
/** geeft aan of de leeftijdspoort nu openstaat */
export const poortOpen = slotOpen;
/** het kinderslot gaat er weer op: de spellen voor volwassenen zijn dicht tot de poort opnieuw opengaat */
export function sluitPoort() {
  if (slotOpen()) zetSlot(false);
}

/** hele jaren op vandaag, of null als de datum niet bestaat */
function leeftijd(d, m, j, nu = new Date()) {
  const g = new Date(j, m - 1, d);
  if (!(j > 1900) || g.getFullYear() !== j || g.getMonth() !== m - 1 || g.getDate() !== d || g > nu) return null;
  return nu.getFullYear() - j - (nu.getMonth() < m - 1 || (nu.getMonth() === m - 1 && nu.getDate() < d) ? 1 : 0);
}
/** twee getallen van twee cijfers, zonder makkelijke tientallen of 11 */
function nieuweSom() {
  const k = () => {
    let n;
    do n = (13 + Math.random() * 35) | 0;
    while (n % 10 === 0 || n % 11 === 0 || n % 5 === 0);
    return n;
  };
  const a = k();
  let b;
  do b = k();
  while (b === a);
  som = [a, b];
  $('poort-som').textContent = `${a} × ${b} =`;
  $('poort-uit').value = '';
}
const meld = t => {
  $('poort-fout').textContent = t;
};
function dicht(goed) {
  dlg.close();
  const k = document.body.classList;
  input.enabled = !k.contains('start') && !k.contains('paused');
  const f = klaar;
  klaar = null;
  if (goed) f?.();
  else meldSlot(); /* het vinkje van het kinderslot springt terug */
}
function bouw() {
  dlg = $('poort');
  dlg.addEventListener('keydown', e => e.stopPropagation());
  dlg.addEventListener('keyup', e => e.stopPropagation());
  dlg.addEventListener('cancel', e => {
    e.preventDefault();
    dicht(false);
  });
  $('poort-terug').onclick = () => dicht(false);
  $('poort-form').onsubmit = e => {
    e.preventDefault();
    if (tot() > Date.now()) return blokkeer();
    const l = leeftijd(+$('poort-d').value, +$('poort-m').value, +$('poort-j').value);
    if (l === null) return meld(tekst('poort.datum'));
    if (l < JAAR) {
      opSlot();
      return blokkeer();
    }
    if (+$('poort-uit').value !== som[0] * som[1] || !$('poort-uit').value.trim()) {
      if (++fout >= 3) {
        fout = 0;
        opSlot();
        return blokkeer();
      }
      nieuweSom();
      meld(tekst('poort.som'));
      $('poort-uit').focus();
      return;
    }
    if (!eenmaal) zetSlot(true);
    dicht(true);
  };
}
function blokkeer() {
  const min = Math.max(1, Math.ceil((tot() - Date.now()) / 60e3));
  $('poort-vak').disabled = true;
  meld(tekst('poort.later', { n: min }));
}
/** toont de poort en roept f aan als die open mag. Met { kop, tekst } is het één losse vraag aan een volwassene: het kinderslot blijft dan dicht */
export function vraagPoort(f, vraag = null) {
  if (slotOpen() && !vraag) return f();
  if (!dlg) bouw();
  if (dlg.open) return;
  const kop = $('poort-kop');
  gewoon ||= { kop: kop.textContent, tekst: kop.nextElementSibling.textContent };
  eenmaal = !!vraag;
  kop.textContent = (vraag || gewoon).kop;
  kop.nextElementSibling.textContent = (vraag || gewoon).tekst;
  klaar = f;
  setTimeout(() => {
    if (dlg.open) input.enabled = false;
  });
  document.exitPointerLock?.();
  for (const i of ['poort-d', 'poort-m', 'poort-j']) $(i).value = '';
  $('poort-vak').disabled = false;
  meld('');
  nieuweSom();
  dlg.showModal();
  if (tot() > Date.now()) blokkeer();
  else $('poort-d').focus();
}

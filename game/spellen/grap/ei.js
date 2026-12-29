// Een geheim vinden: het kaartje, de beloning en de lijst in het menu. Een stad met een eigen G.egg houdt die; elke andere stad krijgt deze.
import { G } from '../../engine/kern/core.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { pl } from '../../engine/speler/player.js';
import { startVuurwerk } from '../extra/vuurwerk.js';
import { EGGS } from '../klus.js';
import { t } from './taal/index.js';

const $ = i => document.getElementById(i);
let klok = 0;
function ei(id) {
  const e = EGGS.find(q => q[0] === id);
  if (!e || S.eggs.includes(id)) return false;
  S.eggs.push(id);
  addMoney(8);
  save();
  sfx.win();
  const c = $('egg');
  if (c) {
    c.children[0].textContent = t('geheimVan', { nr: S.eggs.length, tot: EGGS.length });
    c.children[1].textContent = e[1];
    c.classList.add('on');
    clearTimeout(klok);
    klok = setTimeout(() => c.classList.remove('on'), 5200);
  }
  return true;
}
let grootKlok = 0;
function groot(tekst, sub, k = '') {
  const b = $('big-txt');
  if (!b) return;
  b.className = 'on ' + k;
  b.children[0].textContent = tekst;
  b.children[1].textContent = sub;
  clearTimeout(grootKlok);
  grootKlok = setTimeout(() => (b.className = ''), 3400);
}
/** kleine extra's: sneller lopen of vuurwerk. Vuurwerk is er alleen als de stad er al materiaal voor klaar heeft staan */
const EXTRA = {
  vaart: () => (pl.boost = Math.max(pl.boost || 0, 90)),
  vuurwerk: () => startVuurwerk(pl.x, pl.z),
};
/** een geheim uit deze map gevonden: kaartje, eigen beloning en een zin erbij. Geeft false als je het al had */
export function gevonden(g) {
  if (!G.egg?.(g.id)) return false;
  setTimeout(() => {
    if (g.euro) addMoney(g.euro);
    if (g.extra) EXTRA[g.extra]?.();
    ui.toast(g.euro ? t('zinEuro', { zin: g.zin, e: g.euro }) : g.zin, 'geheim-' + g.id);
  }, 1500);
  return true;
}
/** een aanwijzing voor een geheim dat nog niet gevonden is, voor wie in de stad iets doorvertelt */
export const aanwijzing = () => {
  const L = EGGS.filter(e => !S.eggs.includes(e[0]));
  return L.length ? L[(Math.random() * L.length) | 0][2].replace(/\.$/, '') : t('allesGevonden');
};
export function bouwEi() {
  G.egg ||= ei;
  G.big ||= groot;
  G.aanwijzing = aanwijzing;
}

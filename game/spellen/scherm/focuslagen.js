// Welke schermen er in het spel kunnen openliggen, voor de bediening met kruisje, stick en pijltjes (engine/kern/invoer/focus.js).
// Van onder naar boven: wat lager in de lijst staat, ligt er bovenop. Dialogen en het beginscherm kent de engine zelf.
import { G } from '../../engine/kern/core.js';
import { laag, kandidaten } from '../../engine/kern/invoer/focus.js';
import { terug } from './terug.js';
import { menu } from './menu.js';

const zicht = id => () => {
  const e = document.getElementById(id);
  return e && !e.hidden && e.getClientRects().length ? e : null;
};
const metKnop = id => () => {
  const e = zicht(id)();
  return e && kandidaten(e).length ? e : null;
};
const doeTerug = () => void terug();
/* panelen naast het spel: rijden en lopen gaan door, het kruisje kiest */
for (const [id, direct] of [
  ['bz-bod', 0],
  ['uitslag', 0],
  ['phone', 0],
  ['zo-keus', 0],
  ['opd-vraag', 1],
  ['praat', 1],
  ['keuze', 1],
  ['tuner', 1],
  ['omroep', 1],
])
  laag({
    naam: id,
    el: metKnop(id),
    half: true,
    direct: !!direct,
    terug: /^(zo-keus|bz-bod|opd-vraag)$/.test(id) ? undefined : doeTerug,
  });
/* schermen die alles overnemen */
const eerste = id => () => document.querySelector(`#${id} :is(.start,.op-hoofd)`)?.click();
for (const id of ['mp-pop', 'code', 'bz-plan', 'rl-menu', 'ov-grens', 'race-uit'])
  laag({ naam: id, el: metKnop(id), terug: doeTerug, start: eerste(id) });
laag({ naam: 'pauze', el: metKnop('pauze'), terug: () => menu(false) });
laag({
  naam: 'menu',
  el: zicht('menu'),
  terug: () => menu(false),
  knop: k => k === 'min' && (menu(false), G.kaart?.open(), true),
});
laag({
  naam: 'kaart',
  el: zicht('kaartscherm'),
  stick: false,
  rust: true,
  terug: () => G.kaart?.sluit(),
  knop: (k, p, gekozen) => !!G.kaart?.padKnop?.(k, p, gekozen),
});
{
  const boek = metKnop('opd-boek');
  laag({ naam: 'opd-boek', el: boek, terug: () => [...boek().querySelectorAll('button')].pop().click() });
}

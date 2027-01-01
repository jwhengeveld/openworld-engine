// Het weer bij Keuzes, in elk spel hetzelfde: zon, wolken, regen of onweer, en regen of alleen het geluid ervan helemaal uit.
import { G } from '../../engine/kern/core.js';
import { W, DROOG, setWeather } from '../../engine/beeld/sky.js';
import { saveSet } from './menu.js';
import { t as tekst } from '../taal/index.js';

const wissel = k => () => {
  G.set[k] = G.set[k] === false;
  saveSet();
  if (k === 'regen' && G.set.regen === false && W.rain > 0) setWeather('bewolkt');
};
/** de rij knoppen voor de la; zet(naam) mag een spel zelf opgeven om de keuze te onthouden */
export const weerKeuze = zet => ({
  kop: tekst('weer.kop'),
  weer: true,
  opties: [
    ...['helder', 'wolken', ...(DROOG ? [] : ['regen', 'onweer'])].map(w => ({
      t: tekst('weer.kies.' + w),
      aan: W.name === w,
      blijf: 1,
      f: () => {
        if ((w === 'regen' || w === 'onweer') && G.set.regen === false) wissel('regen')();
        if (zet) zet(w);
        else {
          G.eigenTijd?.();
          G.set.wx = w;
          saveSet();
          setWeather(w);
        }
      },
    })),
    ...(DROOG
      ? []
      : [
          { t: tekst('weer.nooit'), aan: G.set.regen === false, blijf: 1, f: wissel('regen') },
          { t: tekst('weer.stil'), aan: G.set.regenKlank === false, blijf: 1, f: wissel('regenKlank') },
        ]),
  ],
});

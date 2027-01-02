// Wat het spel na de eerste golf bestanden nodig heeft, op volgorde van gebruik. Staat er iets te veel of te weinig in, dan werkt alles nog; het laadt alleen wat langzamer.
import { vooruit } from './core.js';
import { stadsbestand } from './stad.js';
import { WAGENS, FIETSEN } from '../leven/wagens.js';
import { EERST } from '../leven/mensen.js';
const KAAL = new Set(['bus', 'isetta', 'oma', 'motor']), // kleur in het model, geen platen
  d = n => `data/${n}.bin`,
  t = n => `tex/${n}.webp`,
  drie = n => ['c', 'n', 'm'].map(k => t(`${n}_${k}`)),
  W = [...Object.keys(WAGENS), ...Object.keys(FIETSEN)];
/** haalt alvast de bestanden op die na de eerste golf nodig zijn */
export const haalVooruit = () =>
  // van de SD-kaart is er niets te winnen: dan staat alles alleen maar tegelijk in het geheugen
  globalThis.NG_SWITCH ||
  vooruit([
    stadsbestand('water.bin'),
    ...['imp', 'imp_n', 'imp_kaal', 'blad', 'bast'].map(t),
    d('treegeo'),
    t('logos'),
    d('logos'),
    ...['etalage', 'plant', 'plant_n'].map(t),
    stadsbestand('parked.bin'),
    ...W.map(n => d('w_' + n)),
    d('beweeg'),
    ...EERST.map(n => d('m_' + n)),
    ...[...new Set(W.map(n => WAGENS[n]?.tex || n))].filter(n => !KAAL.has(n)).flatMap(n => drie('w_' + n)), // sommige wagens delen hun platen
    ...EERST.flatMap(n => drie('m_' + n)),
  ]);

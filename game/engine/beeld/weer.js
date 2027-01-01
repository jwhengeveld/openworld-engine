// Het weer en het seizoen: welke stand er geldt en hoe hij langzaam verandert.
import { G, U } from '../kern/staat.js';

export const W = { clouds: 0.38, dens: 0.42, wind: 0.5, rain: 0, wet: 0, fog: 1, storm: 0, flits: 0, name: 'helder' }; // storm: 0..1 onweer; flits: hoe fel de bliksem de wolken nu verlicht
/** voor welke lucht de spiegelomgeving het laatst is gemaakt; -9 = opnieuw maken */
export const omgeving = { stand: -9 };
const TARGET = {
  helder: { clouds: 0.3, dens: 0.38, wind: 0.35, rain: 0, fog: 0.12 },
  wolken: { clouds: 0.56, dens: 0.5, wind: 0.55, rain: 0, fog: 0.16 },
  bewolkt: { clouds: 0.93, dens: 0.75, wind: 0.7, rain: 0, fog: 0.3 },
  regen: { clouds: 1, dens: 0.95, wind: 1, rain: 1, fog: 0.55 },
  onweer: { clouds: 1, dens: 1, wind: 1.7, rain: 1, fog: 0.5, storm: 1 },
  mist: { clouds: 0.75, dens: 0.5, wind: 0.08, rain: 0, fog: 13 },
};
/** ?droog: nooit neerslag en geen sneeuw op de grond, voor apparaten waar regen en sneeuw te veel kosten (de Switch) */
export const DROOG = new URLSearchParams(globalThis.location?.search || '').has('droog');
export const WEATHERS = Object.keys(TARGET);
export let tgt = TARGET.helder;
export const SEASONS = {
  lente: { t: 'Lente', dec: 0.17, noon: 13.7, leaf: 0.82, aut: 0, snow: 0, spr: 1 },
  zomer: { t: 'Zomer', dec: 0.38, noon: 13.68, leaf: 1, aut: 0, snow: 0, spr: 0 },
  herfst: { t: 'Herfst', dec: -0.12, noon: 13.45, leaf: 0.66, aut: 1, snow: 0, spr: 0 },
  winter: { t: 'Winter', dec: -0.4, noon: 12.66, leaf: 0, aut: 0.4, snow: 1, spr: 0 },
};
export let sea = SEASONS.zomer;
export const season = { name: 'zomer', wit: false, kerst: false }; // wit: neerslag valt als sneeuw
/** kiest seizoen n, en zet met now de kleuren meteen zonder geleidelijke overgang */
export const setSeason = (n, now) => {
  sea = SEASONS[n] || SEASONS.zomer;
  if (DROOG && sea.snow) sea = { ...sea, n: sea.n || n, snow: 0 };
  season.name = sea.n || (SEASONS[n] ? n : 'zomer');
  season.wit = sea.snow > 0.5;
  season.kerst = sea.kerst ?? n === 'winter';
  omgeving.stand = -9;
  if (now) {
    U.uLeaf.value = sea.leaf;
    U.uAut.value = sea.aut;
    U.uSnow.value = sea.snow;
    U.uSpr.value = sea.spr;
  }
  if (G.kerst) G.kerst.visible = season.kerst;
};
/** n = naam van een weersoort, of een gemeten stand met dezelfde velden; nat = zo nat blijft de weg ook als het droog is */
export const setWeather = (n, now) => {
  /* wie bij Keuzes regen uitzet, krijgt wolken; sneeuw mag blijven */ if (
    DROOG ||
    (G.set?.regen === false && !season.wit)
  )
    n = n === 'regen' || n === 'onweer' ? 'bewolkt' : n.rain ? { ...n, rain: 0, name: 'bewolkt' } : n;
  tgt = n.name ? n : TARGET[n] || TARGET.helder;
  W.name = n.name || n;
  if (now) {
    Object.assign(W, { storm: 0 }, tgt);
    W.wet = tgt.nat ?? tgt.rain;
    omgeving.stand = -9;
  }
};

// Het weer en het seizoen: welke stand er geldt en hoe hij langzaam verandert.
import { G, U } from '../kern/staat.js';

export const W = { clouds: .38, dens: .42, wind: .5, rain: 0, wet: 0, fog: 1, name: 'helder' };
/** voor welke lucht de spiegelomgeving het laatst is gemaakt; -9 = opnieuw maken */
export const omgeving = { stand: -9 };
const TARGET = { helder: { clouds: .30, dens: .38, wind: .35, rain: 0, fog: .12 }, wolken: { clouds: .56, dens: .5, wind: .55, rain: 0, fog: .16 }, bewolkt: { clouds: .93, dens: .75, wind: .7, rain: 0, fog: .3 }, regen: { clouds: 1, dens: .95, wind: 1, rain: 1, fog: .55 }, mist: { clouds: .75, dens: .5, wind: .08, rain: 0, fog: 13 } };
export const WEATHERS = Object.keys(TARGET);
export let tgt = TARGET.helder;
export const SEASONS = { lente: { t: 'Lente', dec: .17, noon: 13.7, leaf: .82, aut: 0, snow: 0, spr: 1 }, zomer: { t: 'Zomer', dec: .38, noon: 13.68, leaf: 1, aut: 0, snow: 0, spr: 0 }, herfst: { t: 'Herfst', dec: -.12, noon: 13.45, leaf: .66, aut: 1, snow: 0, spr: 0 }, winter: { t: 'Winter', dec: -.40, noon: 12.66, leaf: 0, aut: .4, snow: 1, spr: 0 } };
export let sea = SEASONS.zomer;
export const season = { name: 'zomer', wit: false, kerst: false }; // wit: neerslag valt als sneeuw
/** kiest seizoen n, en zet met now de kleuren meteen zonder geleidelijke overgang */
export const setSeason = (n, now) => { sea = SEASONS[n] || SEASONS.zomer; season.name = sea.n || (SEASONS[n] ? n : 'zomer'); season.wit = sea.snow > .5; season.kerst = sea.kerst ?? n === 'winter'; omgeving.stand = -9; if (now) { U.uLeaf.value = sea.leaf; U.uAut.value = sea.aut; U.uSnow.value = sea.snow; U.uSpr.value = sea.spr; } if (G.kerst) G.kerst.visible = season.kerst; };
/** n = naam van een weersoort, of een gemeten stand met dezelfde velden */
export const setWeather = (n, now) => { tgt = n.name ? n : TARGET[n] || TARGET.helder; W.name = n.name || n; if (now) { Object.assign(W, tgt); W.wet = tgt.rain; omgeving.stand = -9; } };

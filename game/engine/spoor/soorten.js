import { t as tekst } from '../taal/index.js';
// De treinen in getallen, zonder beeld: wat voor dienst het is, welk type er rijdt, en hoe lang en zwaar dat type is.
// Lengtes, hoogtes en de plaats van de draaistellen volgen de treinen op het Nederlandse spoor (bron: de artikelen over dat materieel op Wikipedia).
export const SOORT = {
  sprinter: {
    get naam() {
      return tekst('trein.sprinter');
    },
    trek: 0.95,
    top: 140,
  },
  intercity: {
    get naam() {
      return tekst('trein.intercity');
    },
    trek: 0.72,
    top: 160,
  },
  goederen: {
    get naam() {
      return tekst('trein.goederen');
    },
    trek: 0.22,
    top: 95,
  },
};
/** kop, mid: lengte van een bak met en zonder cabine. n: hoeveel bakken een stel kan hebben.
 *  draai: plaats van de draaistellen onder de kop (voor, achter) en onder een tussenbak, vanaf het midden van de bak; `deelt`: twee bakken rusten samen op één draaistel onder de overgang.
 *  hoog en diep: zoveel hoger en verder van de punt dan gewoon zit de machinist. zit: zoveel hoger of lager dan gewoon zit de reiziger */
export const TYPE = {
  dubbeldekker: { soort: 'intercity', get naam() { return tekst('trein.dubbel'); }, get sub() { return tekst('trein.dubbelSub'); }, kop: 27.2, mid: 26.8, n: [4, 6], draai: [8.65, -9.7, 9.7], top: 160, trek: 0.7, hoog: 0.35, diep: 0.4, zit: { boven: 1.24, beneden: -0.72 }, nr: 9400 }, // prettier-ignore
  nieuw: { soort: 'intercity', get naam() { return tekst('trein.nieuw'); }, get sub() { return tekst('trein.nieuwSub'); }, kop: 27.5, mid: 18.3, n: [5, 8], draai: [7.6, 0, 0], deelt: true, top: 200, trek: 0.8, hoog: -0.12, diep: 1.9, nr: 3100 }, // prettier-ignore
  doorloop: { soort: 'intercity', get naam() { return tekst('trein.doorloop'); }, get sub() { return tekst('trein.doorloopSub'); }, kop: 27.05, mid: 26.5, n: [3, 4], draai: [8.9, -9.5, 9.5], top: 160, trek: 0.68, hoog: 0.98, diep: 1.9, nr: 4200 }, // prettier-ignore
  laagvloer: { soort: 'sprinter', get naam() { return tekst('trein.laagvloer'); }, get sub() { return tekst('trein.laagvloerSub'); }, kop: 21.7, mid: 16.2, n: [3, 4], draai: [6.3, 0, 0], deelt: true, top: 160, trek: 0.95, hoog: 0, diep: 0.9, nr: 2700 }, // prettier-ignore
  sprinter: { soort: 'sprinter', get naam() { return tekst('trein.sprinter'); }, get sub() { return tekst('trein.sprinterSub'); }, kop: 19.1, mid: 15.6, n: [4, 6], draai: [5.4, 0, 0], deelt: true, top: 160, trek: 1, hoog: 0, diep: 0.8, nr: 2400 }, // prettier-ignore
  regio: { soort: 'sprinter', get naam() { return tekst('trein.regio'); }, get sub() { return tekst('trein.regioSub'); }, kop: 20.6, mid: 16.4, n: [3, 4], draai: [6.2, 0, 0], deelt: true, top: 140, trek: 0.95, hoog: 0, diep: 0.8, nr: 500 }, // prettier-ignore
  goederen: { soort: 'goederen', get naam() { return tekst('trein.goederen'); }, kop: 19, mid: 19, n: [16], draai: [6.6, -6.6, 6.6], top: 95, trek: 0.22, hoog: 0 }, // prettier-ignore
};
/** lengte van een trein van n bakken: voor en achter een kop, bij de goederentrein alleen voor */
export const lengte = (type, n = TYPE[type].n[0]) => TYPE[type].kop * 2 + TYPE[type].mid * (n - 2);
/** de types die een dienst kan rijden */
export const typesVan = soort => Object.keys(TYPE).filter(t => TYPE[t].soort === soort);
/** het langste stel dat bij `ruimte` meter perron past; past niets, dan het kortste */
export const past = (type, ruimte) => TYPE[type].n.filter(n => lengte(type, n) <= ruimte).at(-1) ?? TYPE[type].n[0];
const som = t => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Welk type rijdt er op een lijn? `namen` zijn de stations van de dienst, `ritten` hoeveel treinen er op een dag gaan. Dezelfde dienst krijgt altijd hetzelfde type.
 *  De regionale lijnen hebben hun eigen trein. Over de hogesnelheidslijn (Schiphol en Rotterdam) rijdt de nieuwe intercity, naar het noorden en oosten vaak die met de hoge cabine. */
export function stelVoor(soort, lijn = '', namen = [], ritten = 0) {
  const heeft = r => namen.some(n => r.test(n)),
    h = som(lijn || namen.join());
  let type;
  if (soort === 'goederen') type = 'goederen';
  else if (soort === 'sprinter' || /^R/.test(lijn)) type = /^R/.test(lijn) ? 'regio' : h % 2 ? 'laagvloer' : 'sprinter';
  else if (
    /^(ICD|ICE|Eur|Nightjet|Intercity direct)/i.test(lijn) ||
    (heeft(/^Schiphol/) && heeft(/^(Rotterdam|Breda)/))
  )
    type = 'nieuw';
  else if (heeft(/^(Groningen|Leeuwarden|Enschede|Venlo|Deventer)/)) type = 'doorloop';
  else type = 'dubbeldekker';
  const L = TYPE[type].n;
  /* druk is een lijn met veel treinen of een lange rit */ return {
    type,
    n: ritten >= 30 || namen.length > 13 ? L.at(-1) : L[0],
  };
}
/** nummer op de bak, voor elke rit een ander */
export const stelnummer = (type, k = 0) => String((TYPE[type].nr || 1000) + 1 + ((Math.abs(Math.round(k)) * 37) % 89));

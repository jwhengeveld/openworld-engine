// Hoe elk type reizigerstrein eruitziet, in maten: de doorsnede, de neus, de deuren, de ramen en de kleuren. bak.js bouwt er de bakken van.
// Vorm en verhoudingen zijn die van de treinen op het Nederlandse spoor; zonder merk of bedrijfsnaam, en het regionale type heeft bedachte kleuren.
// Maten in meters: y boven de railkop, x langs de bak met de neus naar +x. Afstanden bij `neus` gaan vanaf de punt naar achteren.
import { LAND } from '../kern/land.js';

const _TK = LAND.treinen?.kleuren || {};
export const GEEL = _TK.geel || [0.8, 0.47, 0.01],
  BLAUW = _TK.blauw || [0.01, 0.04, 0.15],
  WIT = _TK.wit || [0.66, 0.67, 0.66],
  ZWART = _TK.zwart || [0.012, 0.013, 0.015],
  DAK = _TK.dak || [0.2, 0.205, 0.21],
  GRIJS = _TK.grijs || [0.3, 0.31, 0.32],
  LICHT = _TK.licht || [0.52, 0.54, 0.54],
  GROEN = _TK.groen || [0.03, 0.13, 0.12];

/* prof: [hoogte, halve breedte] van de onderrand tot de nok. `vrij`: tot die hoogte is de bak open rond een draaistel.
   vloer: vloerhoogte bij de deuren. deur: { b breedte, y0, y1, enkel, kop en mid: plaatsen, r1: bovenkant van het ruitje }.
   raam: rijen { y0, y1, b breedte, g tussenruimte, vloer }; `binnen`: tussen de deuren, `eind`: buiten de deuren.
   voor: zo ver achter de punt houden de reizigersramen op. banen: kleur tot die hoogte, van onder naar boven.
   neus: lang, n (2 is een ellips, hoger is platter met ronde hoeken), c: [hoogte, terug vanaf de punt] */
export const VORM = {
  dubbeldekker: {
    prof: [[0.34, 1.2], [0.5, 1.36], [0.8, 1.46], [1.2, 1.5], [2.4, 1.51], [3, 1.5], [3.4, 1.45], [3.75, 1.34], [4.05, 1.16], [4.3, 0.92], [4.48, 0.64], [4.6, 0.34], [4.65, 0.015]], // prettier-ignore
    vrij: 1.08,
    vloer: 1.16,
    deur: { b: 1.34, y0: 1.12, y1: 3.12, kop: [-10.7, 7.4], mid: [-10.6, 10.6], kl: BLAUW, om: BLAUW },
    raam: {
      binnen: [
        { y0: 1.06, y1: 1.78, b: 1.72, g: 0.26, vloer: 0.36, dak: 2.3 },
        { y0: 2.94, y1: 3.7, b: 1.72, g: 0.26, vloer: 2.44, dak: 4.3 },
      ],
      eind: [{ y0: 1.98, y1: 2.78, b: 1.1, g: 0.2, vloer: 1.16, dak: 3.2 }],
    },
    voor: 6.6,
    cab: { x0: 4.0, x1: 3.1, y0: 2.45, y1: 3.2 },
    banen: [
      [0.62, GRIJS],
      [3.92, GEEL],
      [9, DAK],
    ],
    neus: {
      lang: 3,
      n: 5.6,
      c: [[0.34, 0.34], [0.62, 0.12], [1, 0.02], [1.35, 0], [1.75, 0.08], [2.2, 0.36], [3.4, 1.22], [3.95, 1.62], [4.3, 1.92], [4.52, 2.22], [4.65, 2.6]], // prettier-ignore
      banen: [[0.62, GRIJS], [4.3, GEEL], [9, DAK]], // prettier-ignore
    },
    gezicht: {
      masker: { y0: 2.12, y1: 3.74, z0: 1.3, z1: 1.2, r: 0.26 },
      ruit: { y0: 2.24, y1: 3.3, z0: 1.16, z1: 1.1, r: 0.16, stijl: 0 },
      bord: { y: 3.53, h: 0.2, b: 1.6 },
      lamp: { y: 1.62, z: 1.0, b: 0.3, h: 0.17, r: 0.08 },
      top: { y: 3.9, z: 0 },
      nummer: [0.0, 1.9, 0.5],
    },
  },
  nieuw: {
    prof: [[0.42, 1.24], [0.6, 1.36], [0.95, 1.42], [1.6, 1.435], [2.6, 1.42], [3, 1.37], [3.3, 1.26], [3.55, 1.08], [3.74, 0.84], [3.86, 0.55], [3.93, 0.26], [3.95, 0.015]], // prettier-ignore
    vrij: 1.02,
    vloer: 0.82,
    deur: { b: 1.6, y0: 0.8, y1: 2.92, enkel: true, kop: [-5.4], mid: [-4.4], kl: GEEL, om: ZWART },
    raam: {
      binnen: [{ y0: 1.78, y1: 2.72, b: 1.95, g: 0.13, vloer: 1.05, dak: 3.1 }],
      eind: [{ y0: 1.78, y1: 2.72, b: 1.95, g: 0.13, vloer: 1.05, dak: 3.1 }],
    },
    voor: 6.0,
    cab: { x0: 5.4, x1: 4.35, y0: 1.98, y1: 2.72, wig: 0.3 },
    band: { y0: 1.62, y1: 3.02, kl: ZWART },
    banen: [
      [0.7, ZWART],
      [3.02, GEEL],
      [3.3, BLAUW],
      [9, DAK],
    ],
    neus: {
      lang: 4.2,
      n: 2.35,
      c: [[0.42, 0.55], [0.7, 0.14], [1, 0], [1.3, 0.08], [1.65, 0.42], [2.05, 1.0], [2.6, 1.72], [3.1, 2.38], [3.5, 3.0], [3.75, 3.5], [3.9, 3.85], [3.95, 4.05]], // prettier-ignore
      banen: [[0.7, ZWART], [1.86, GEEL], [3.3, ZWART], [9, BLAUW]], // prettier-ignore
    },
    gezicht: {
      ruit: { y0: 2.0, y1: 3.12, z0: 1.16, z1: 0.84, r: 0.18, stijl: 0 },
      bord: { y: 3.3, h: 0.17, b: 1.2 },
      lamp: { y: 1.58, z: 0.92, b: 0.42, h: 0.12, r: 0.05, scheef: 0.7 },
      top: null,
      opening: { y0: 0.72, y1: 1.24, z: 0.44, r: 0.14 },
      nummer: [0.0, 1.5, 0.42],
    },
  },
  doorloop: {
    prof: [[0.92, 1.3], [1.06, 1.38], [1.3, 1.415], [1.7, 1.42], [2.8, 1.41], [3.1, 1.37], [3.36, 1.26], [3.56, 1.08], [3.73, 0.82], [3.85, 0.5], [3.91, 0.24], [3.93, 0.015]], // prettier-ignore
    vrij: 0,
    vloer: 1.23,
    deur: { b: 1.3, y0: 1.18, y1: 3.12, kop: [-11.6, 7.6], mid: [-11.4, 11.4], kl: BLAUW, om: WIT },
    raam: {
      binnen: [{ y0: 2.0, y1: 2.86, b: 1.55, g: 0.4, vloer: 1.23, dak: 3.3 }],
      eind: [{ y0: 2.0, y1: 2.86, b: 0.9, g: 0.4, vloer: 1.23, dak: 3.3 }],
    },
    voor: 4.4,
    band: { y0: 1.86, y1: 3.0, kl: BLAUW },
    banen: [
      [1.12, GRIJS],
      [3.24, GEEL],
      [9, DAK],
    ],
    neus: {
      lang: 1.5,
      n: 5.5,
      c: [[0.92, 0.24], [1.1, 0.07], [1.35, 0], [2.8, 0.02], [3.1, 0.1], [3.28, 0.3], [3.5, 0.75], [3.75, 1.2], [3.93, 1.5]], // prettier-ignore
      banen: [[1.12, GRIJS], [9, GEEL]], // prettier-ignore
    },
    /* de cabine staat als een bult boven op de bak: eigen breedte, voorkant, lengte en schuine achterkant */ bult: {
      x: 0.3,
      recht: 2.1,
      prof: [[3, 1.33], [3.3, 1.28], [3.7, 1.2], [4.05, 1.07], [4.3, 0.88], [4.48, 0.62], [4.59, 0.32], [4.63, 0.015]], // prettier-ignore
      lang: 1.75,
      n: 5,
      c: [[3, 0], [3.25, 0.06], [3.42, 0.2], [4.14, 0.8], [4.35, 1.05], [4.52, 1.35], [4.63, 1.68]], // prettier-ignore
      achter: 1.7,
      ca: [[3, 0], [3.6, 0.28], [4.2, 0.9], [4.5, 1.35], [4.63, 1.62]], // prettier-ignore
      banen: [[4.22, GEEL], [9, DAK]], // prettier-ignore
      ruit: { y0: 3.42, y1: 4.16, z0: 1.12, z1: 0.92, r: 0.12, stijl: 1 },
      zij: { x0: 0.75, x1: 1.95, y0: 3.4, y1: 4.0 },
    },
    gezicht: {
      paneel: { y0: 1.16, y1: 2.9, z: 0.46 },
      bord: { y: 3.05, h: 0.17, b: 1.2 },
      lamp: { y: 1.62, z: 1.0, b: 0.3, h: 0.2, r: 0.05 },
      top: { y: 4.3, z: 0, bult: true },
      streep: true,
      nummer: [-0.95, 1.88, 0.42],
    },
  },
  laagvloer: {
    prof: [[0.4, 1.24], [0.6, 1.37], [0.95, 1.43], [1.6, 1.44], [2.65, 1.43], [3.02, 1.39], [3.3, 1.28], [3.5, 1.12], [3.65, 0.9], [3.76, 0.6], [3.82, 0.3], [3.84, 0.015]], // prettier-ignore
    vrij: 1.0,
    vloer: 0.78,
    deur: { b: 1.36, y0: 0.76, y1: 2.92, kop: [-5.9, 2.5], mid: [-3.75, 3.75], kl: BLAUW, om: WIT },
    raam: {
      binnen: [{ y0: 1.62, y1: 2.72, b: 1.75, g: 0.13, vloer: 0.85, dak: 3.0 }],
      eind: [{ y0: 1.62, y1: 2.72, b: 1.3, g: 0.13, vloer: 0.85, dak: 3.0 }],
    },
    voor: 4.5,
    cab: { x0: 4.0, x1: 2.85, y0: 1.82, y1: 2.72, wig: 0.16 },
    band: { y0: 1.42, y1: 2.98, kl: ZWART },
    banen: [
      [0.56, GRIJS],
      [1.42, WIT],
      [3.12, BLAUW],
      [9, DAK],
    ],
    strepen: true,
    neus: {
      lang: 2.6,
      n: 2.9,
      c: [[0.4, 0.4], [0.62, 0.14], [0.95, 0], [1.3, 0.02], [1.7, 0.16], [2.3, 0.52], [2.9, 0.96], [3.3, 1.34], [3.6, 1.74], [3.78, 2.12], [3.84, 2.4]], // prettier-ignore
      banen: [[0.56, GRIJS], [9, GEEL]], // prettier-ignore
    },
    gezicht: {
      masker: { y0: 1.62, y1: 3.38, z0: 1.24, z1: 1.1, r: 0.3 },
      ruit: { y0: 1.76, y1: 2.96, z0: 1.14, z1: 1.04, r: 0.2, stijl: 0 },
      bord: { y: 3.17, h: 0.2, b: 1.5 },
      lamp: { y: 1.36, z: 0.88, b: 0.36, h: 0.16, r: 0.075, scheef: 0.35 },
      top: { y: 3.5, z: 0 },
      nummer: [0.0, 1.38, 0.42],
    },
  },
  sprinter: {
    prof: [[0.46, 1.26], [0.66, 1.37], [1, 1.415], [1.6, 1.42], [2.7, 1.41], [3.05, 1.36], [3.32, 1.24], [3.52, 1.06], [3.66, 0.84], [3.76, 0.56], [3.81, 0.28], [3.83, 0.015]], // prettier-ignore
    vrij: 1.02,
    vloer: 0.85,
    deur: { b: 1.34, y0: 0.82, y1: 2.94, kop: [-0.7], mid: [-3.9, 3.9], kl: GEEL, om: BLAUW },
    raam: {
      binnen: [{ y0: 1.72, y1: 2.68, b: 1.5, g: 0.2, vloer: 0.95, dak: 3.0 }],
      eind: [{ y0: 1.72, y1: 2.68, b: 1.4, g: 0.2, vloer: 0.95, dak: 3.0 }],
    },
    voor: 4.0,
    cab: { x0: 3.5, x1: 2.5, y0: 1.9, y1: 2.68, wig: 0.22 },
    band: { y0: 1.54, y1: 2.94, kl: BLAUW },
    banen: [
      [0.6, GRIJS],
      [3.1, WIT],
      [9, DAK],
    ],
    neus: {
      lang: 2.2,
      n: 3.6,
      c: [[0.46, 0.3], [0.66, 0.1], [0.95, 0], [1.4, 0.03], [1.65, 0.12], [2.1, 0.42], [2.9, 1.02], [3.3, 1.36], [3.6, 1.68], [3.78, 1.95], [3.83, 2.1]], // prettier-ignore
      banen: [[0.6, GRIJS], [9, GEEL]], // prettier-ignore
    },
    gezicht: {
      masker: { y0: 1.74, y1: 3.36, z0: 1.3, z1: 1.14, r: 0.16 },
      ruit: { y0: 1.86, y1: 2.9, z0: 1.18, z1: 1.08, r: 0.12, stijl: 0 },
      bord: { y: 3.12, h: 0.2, b: 1.5 },
      lamp: { y: 1.4, z: 0.92, b: 0.2, h: 0.2, r: 0.1, twee: 0.25 },
      top: { y: 3.48, z: 0 },
      nummer: [0.0, 1.45, 0.42],
    },
  },
  regio: {
    prof: [[0.42, 1.24], [0.62, 1.37], [0.95, 1.42], [1.6, 1.43], [2.65, 1.42], [3.02, 1.38], [3.3, 1.26], [3.5, 1.08], [3.65, 0.86], [3.76, 0.58], [3.81, 0.3], [3.83, 0.015]], // prettier-ignore
    vrij: 1.0,
    vloer: 0.8,
    deur: { b: 1.32, y0: 0.78, y1: 2.9, kop: [-2.6], mid: [1.4], kl: GROEN, om: LICHT },
    raam: {
      binnen: [{ y0: 1.6, y1: 2.68, b: 1.7, g: 0.12, vloer: 0.9, dak: 3.0 }],
      eind: [{ y0: 1.6, y1: 2.68, b: 1.7, g: 0.12, vloer: 0.9, dak: 3.0 }],
    },
    voor: 4.3,
    cab: { x0: 3.7, x1: 2.45, y0: 1.8, y1: 2.68, wig: 0.2 },
    band: { y0: 1.44, y1: 2.9, kl: ZWART },
    banen: [
      [0.6, GRIJS],
      [1.02, GROEN],
      [3.1, LICHT],
      [9, DAK],
    ],
    neus: {
      lang: 2.1,
      n: 2.7,
      c: [[0.42, 0.34], [0.62, 0.1], [0.95, 0], [1.35, 0.03], [1.7, 0.2], [2.3, 0.6], [2.9, 1.0], [3.3, 1.3], [3.6, 1.6], [3.77, 1.86], [3.83, 2.0]], // prettier-ignore
      banen: [[0.6, GRIJS], [1.02, GROEN], [9, LICHT]], // prettier-ignore
    },
    gezicht: {
      masker: { y0: 1.5, y1: 3.4, z0: 1.12, z1: 1.02, r: 0.6 },
      ruit: { y0: 1.72, y1: 2.94, z0: 1.0, z1: 0.98, r: 0.4, stijl: 0 },
      bord: { y: 3.12, h: 0.18, b: 1.3 },
      lamp: { y: 1.3, z: 0.98, b: 0.24, h: 0.24, r: 0.12 },
      top: { y: 3.5, z: 0 },
      nummer: [0.0, 1.25, 0.42],
    },
  },
};

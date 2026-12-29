// Hoe een woning eruitziet en wie er woont: vast per adres, uit het zaad van de deur.
import { lot } from './kamers.js';

/** wand, accent, vloer (1 lichte planken, 2 tegels, 25 beton), bank, keuken; oud = meubels van vroeger, rommel = 0 tot 1 */
export const STIJLEN = [
  {
    naam: 'netjes',
    wand: 'e9e6df',
    accent: '3f5a66',
    vloer: 1,
    vk: [0.43, 0.325, 0.215],
    bank: [0.32, 0.34, 0.36],
    keuken: [0.72, 0.72, 0.71],
    rommel: 0,
  },
  {
    naam: 'gezin',
    wand: 'efe3cf',
    accent: 'b5653a',
    vloer: 1,
    vk: [0.36, 0.25, 0.15],
    bank: [0.16, 0.27, 0.36],
    keuken: [0.5, 0.58, 0.52],
    rommel: 0.5,
    kind: 1,
  },
  {
    naam: 'oud',
    wand: 'd9c7a3',
    accent: '6b4a2b',
    vloer: 1,
    vk: [0.19, 0.115, 0.07],
    bank: [0.32, 0.12, 0.08],
    keuken: [0.42, 0.29, 0.17],
    rommel: 0.2,
    oud: 1,
  },
  {
    naam: 'student',
    wand: 'd5dbdc',
    accent: '2f6f4f',
    vloer: 25,
    vk: [0.33, 0.33, 0.325],
    bank: [0.24, 0.17, 0.1],
    keuken: [0.6, 0.6, 0.58],
    rommel: 1,
  },
  {
    naam: 'kleurig',
    wand: 'cfdccb',
    accent: 'c08a1e',
    vloer: 1,
    vk: [0.4, 0.3, 0.2],
    bank: [0.5, 0.3, 0.05],
    keuken: [0.1, 0.2, 0.25],
    rommel: 0.25,
  },
  {
    naam: 'verbouwing',
    wand: 'c9c7c2',
    accent: '7a7a78',
    vloer: 25,
    vk: [0.36, 0.35, 0.34],
    bank: [0.3, 0.3, 0.3],
    keuken: [0.6, 0.6, 0.6],
    rommel: 0,
    leeg: 1,
  },
];
/** de stijl die bij dit adres hoort; ongeveer een op de vijftien woningen wordt verbouwd en staat leeg */
export function stijlVan(d) {
  const r = lot(d.zaad + 17);
  if (r() < 0.065) return STIJLEN[5];
  const u = r();
  // in een oud pand wonen vaker oude mensen, in een flat vaker studenten
  if (d.stijl === 0 && u < 0.4) return STIJLEN[2];
  if (d.soort === 'flat' && u < 0.35) return STIJLEN[3];
  return STIJLEN[(r() * 5) | 0];
}
/** Hoe het er nu voor staat achter deur d op `uur` van speeldag `dag`: 'thuis', 'weg', 'slaapt' of 'leeg' */
export function thuis(d, uur, dag = 0) {
  if (stijlVan(d).leeg) return 'leeg';
  const deel = Math.floor(uur / 4),
    r = lot(d.zaad + dag * 131 + deel * 7 + 3)();
  if (uur >= 23 || uur < 6.5) return stijlVan(d).naam === 'student' && uur > 20 ? 'thuis' : 'slaapt';
  return r < (uur > 9 && uur < 16 ? 0.38 : 0.15) ? 'weg' : 'thuis';
}

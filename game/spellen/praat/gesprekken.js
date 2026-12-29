// De vaste figuren en hun gesprekken. Aanvullen: zet een gesprek onder een figuur en de zinnen in taal/ onder gesprek.<id>.
// Een gesprek: { id, als?: m => waar, k: { a: [['b', m => effect], …], b: [] } }: per knoop waar elk antwoord heen gaat.
// In taal/: gesprek.<id>.<knoop> = ['wat de figuur zegt', 'antwoord', …], in dezelfde volgorde en evenveel antwoorden.
// Het begint bij a; een antwoord zonder volgende knoop (null) sluit af; een knoop zonder antwoorden sluit af na "Tot ziens".
// m = het geheugen van praat.js: m.keer (keren dat je deze figuur sprak), m.zet(naam, waarde), m.weet(naam), m.geef(euro), m.verzoek(soort).
// {stad}, {straat} en {naam} worden ingevuld. Elke keer komt het eerste gesprek dat je nog niet had en waarvan `als` klopt; daarna om de beurt.
import { BUURT } from './buurt.js';
import { BUURTPRAAT } from './buurtpraat.js';
import { MEER } from './meerpraat.js';
import { WERK } from './gesprekken-werk.js';
import { BUITEN } from './gesprekken-buiten.js';
import { t } from './taal/index.js';
export const FIGUREN = {
  koopman: { uren: [8, 19], fig: 'ma07' },
  bakker: { uren: [6, 18], fig: 'fa04' },
  visser: { uren: [0, 24], fig: 'ma14' },
  meeuw: { uren: [0, 24], vogel: 'meeuw' },
  postbode: {
    uren: [8, 20],
    fig: 'ma12',
    jas: [0.86, 0.34, 0.04],
    loopt: true,
  },
  kind: { uren: [7, 20], fig: 'fk01' },
  wachter: { uren: [6, 23], fig: 'ma05' },
  oma: { uren: [8, 21], fig: 'fa02', zit: true },
  muzikant: { uren: [10, 23], fig: 'ma09' },
  hondenbaas: {
    uren: [7, 22],
    fig: 'ma02',
    hond: true,
  },
  toerist: { uren: [9, 20], fig: 'fa06' },
  nachtbraker: { uren: [22, 5], fig: 'ma06' },
  ...BUURT,
};

// naam en groet in de taal van de speler
for (const [id, f] of Object.entries(FIGUREN))
  Object.defineProperties(f, {
    naam: { get: () => t(`wie.${id}.naam`), enumerable: true },
    zwaai: { get: () => t(`wie.${id}.zwaai`), enumerable: true },
  });

export const GESPREKKEN = { ...WERK, ...BUITEN };

for (const [id, L] of Object.entries({ ...BUURTPRAAT, ...MEER })) (GESPREKKEN[id] ||= []).push(...L);

/** bij het praatje van de wachter: hoe was je rit? comfort 0..1 uit het ov-spel */
export const OVOORDEEL = c => t(c > 0.8 ? 'rit.zacht' : c > 0.5 ? 'rit.ging' : 'rit.ruw');

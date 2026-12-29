// De vaste figuren en hun gesprekken. Aanvullen: zet een gesprek onder een figuur in GESPREKKEN.
// Een gesprek: { id, als?: m => waar, k: { a: ['wat de figuur zegt', ['antwoord', 'b', m => effect], …], b: ['…'] } }
// Het begint bij a; een antwoord zonder volgende knoop (null) sluit af; een knoop zonder antwoorden sluit af na "Tot ziens".
// m = het geheugen van praat.js: m.keer (keren dat je deze figuur sprak), m.zet(naam, waarde), m.weet(naam), m.geef(euro), m.verzoek(soort).
// {stad}, {straat} en {naam} worden ingevuld. Elke keer komt het eerste gesprek dat je nog niet had en waarvan `als` klopt; daarna om de beurt.
import { BUURT } from './buurt.js';
import { BUURTPRAAT } from './buurtpraat.js';
import { MEER } from './meerpraat.js';
import { WERK } from './gesprekken-werk.js';
import { BUITEN } from './gesprekken-buiten.js';
export const FIGUREN = {
  koopman: { naam: 'de marktkoopman', uren: [8, 19], fig: 'ma07', zwaai: 'Kom kijken! Kom ruiken!' },
  bakker: { naam: 'de bakker', uren: [6, 18], fig: 'fa04', zwaai: 'Ruik je dat? Kom eens!' },
  visser: { naam: 'de visser', uren: [0, 24], fig: 'ma14', zwaai: 'Psst. Niet de vissen wegjagen.' },
  meeuw: { naam: 'de meeuw', uren: [0, 24], vogel: 'meeuw', zwaai: 'Krrr. Jij daar.' },
  postbode: {
    naam: 'de postbode',
    uren: [8, 20],
    fig: 'ma12',
    jas: [0.86, 0.34, 0.04],
    loopt: true,
    zwaai: 'Pardon! Weet jij waar ik ben?',
  },
  kind: { naam: 'Noor', uren: [7, 20], fig: 'fk01', zwaai: 'Wist jij dat? Nee hè?' },
  wachter: { naam: 'meneer Visscher', uren: [6, 23], fig: 'ma05', zwaai: 'Wacht jij ook?' },
  oma: { naam: 'mevrouw Bakema', uren: [8, 21], fig: 'fa02', zit: true, zwaai: 'Kom je even zitten?' },
  muzikant: { naam: 'de muzikant', uren: [10, 23], fig: 'ma09', zwaai: 'Ik ken drie liedjes. Alle drie goed.' },
  hondenbaas: {
    naam: 'Sjaak en Bobbel',
    uren: [7, 22],
    fig: 'ma02',
    hond: true,
    zwaai: 'Bobbel wil je ruiken. Sorry.',
  },
  toerist: { naam: 'de toerist', uren: [9, 20], fig: 'fa06', zwaai: 'Excuse me! O nee, ik ben gewoon Nederlands.' },
  nachtbraker: { naam: 'de nachtbraker', uren: [22, 5], fig: 'ma06', zwaai: 'Sst. De sterren luisteren.' },
  ...BUURT,
};

export const GESPREKKEN = { ...WERK, ...BUITEN };

for (const [id, L] of Object.entries({ ...BUURTPRAAT, ...MEER })) (GESPREKKEN[id] ||= []).push(...L);

/** bij het praatje van de wachter: hoe was je rit? comfort 0..1 uit het ov-spel */
export const OVOORDEEL = c =>
  c > 0.8
    ? 'Nee hoor. Zo zacht dat mijn koffie van zichzelf stilstond.'
    : c > 0.5
      ? 'Het ging. Eén bocht heb ik nog in mijn knieën.'
      : 'Ik zat vooraan en ben nu achteraan. Zonder te lopen.';

/** bankjes met een naambordje: je vindt ze alleen als je dichtbij komt */
export const BORDJES = [
  'Op het bordje: ‘Voor Truus, die hier altijd de eendjes telde. Het waren er zeven.’',
  'Op het bordje: ‘Hier zat meneer Smit elke dinsdag. Woensdag kwam hij ook, maar niet om te zitten.’',
  'Op het bordje: ‘Gezocht: iemand die de duiven wil voeren. Salaris: koeren.’',
  'Op het bordje: ‘Dit bankje is er gekomen omdat iemand moe was. Dank aan iemand.’',
  'Op het bordje: ‘Voor wie even wil zitten. Niet voor lang nadenken, wel voor kort.’',
  'Op het bordje: ‘1974. Ik heb hier mijn vrouw leren kennen. Ze zat erop.’',
];
/** briefjes in een flessenpost aan het water */
export const FLESSEN = [
  'In de fles zit een briefje: ‘Hallo! Is de soep al klaar? Groeten van de overkant.’',
  'In de fles zit een briefje: ‘Wie dit leest, moet even zwaaien naar een eend. Verplicht.’',
  'In de fles zit een briefje: ‘Schat ligt hier niet. Wel een mooi steentje, maar dat hou ik zelf.’',
];

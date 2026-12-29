// Wat de instructeur zegt. Kort, droog en vriendelijk: een fout is iets om te oefenen, meer niet.
export const NAAM = 'Instructeur Bea';
const kies = a => a[(Math.random() * a.length) | 0];

/** per les: titel, uitleg in het lesmenu, lengte in meters, wat de route nodig heeft en wat de instructeur vooraf zegt */
export const LESSEN = [
  {
    id: 'start',
    titel: 'Optrekken en remmen',
    kort: 'Rustig wegrijden en precies voor de streep stoppen.',
    m: 280,
    wens: { recht: 4 },
    begin: 'Gas erbij, maar met gevoel. Bij elke witte streep wil ik stilstaan, met de neus ervoor.',
  },
  {
    id: 'bocht',
    titel: 'Bochten en richting aangeven',
    kort: 'Knipperlicht aan vóór de bocht, niet erna.',
    m: 620,
    wens: { bocht: 4 },
    begin: 'Vandaag bochten. Eerst knipperlicht, dan pas sturen. De anderen kunnen geen gedachten lezen.',
  },
  {
    id: 'voorrang',
    titel: 'Voorrang en zebrapaden',
    kort: 'Van rechts, haaientanden en mensen die willen oversteken.',
    m: 700,
    wens: { voorrang: 4, zebra: 2 },
    begin: 'Bij elk kruispunt even kijken. Rechts, haaientanden, zebrapad. In die volgorde schrik ik ook.',
  },
  {
    id: 'licht',
    titel: 'Verkeerslichten',
    kort: 'Rood is stoppen, groen is pas gaan als het kan.',
    m: 650,
    wens: { licht: 6 },
    lichten: true,
    begin: 'Verkeerslichten. Rood betekent stoppen. Oranje ook, als het nog netjes kan.',
  },
  {
    id: 'snel',
    titel: 'Snelheid',
    kort: 'De borden lezen en je daar aan houden.',
    m: 800,
    wens: { limiet: 5, recht: 2 },
    begin: 'Het ronde bordje linksonder is wat hier mag. Wat de auto kan, is een ander getal.',
  },
  {
    id: 'park',
    titel: 'Parkeren',
    kort: 'Langs de stoep en tussen twee auto\u2019s.',
    m: 200,
    wens: { recht: 3 },
    begin: 'Parkeren. Twee vakken. Langzaam is hier het hele geheim.',
  },
  {
    id: 'examen',
    titel: 'Rijexamen',
    kort: 'Een lange rit met alles erin, en parkeren aan het eind.',
    m: 1400,
    wens: { bocht: 2.5, voorrang: 2, licht: 2.5, zebra: 2, limiet: 1.5 },
    begin: 'Dit is het examen. Ik zeg alleen waar u heen moet. De rest weet u. Denk ik.',
  },
];

/** de soorten fouten: punten eraf, of het gevaarlijk is, de opmerking, en wat je ervan onthoudt */
export const FOUT = {
  hard: {
    kop: 'snelheid',
    min: 7,
    zeg: ['Iets te hard. Het bord was geen suggestie.', 'Rustiger. We hebben geen haast, de les duurt even lang.'],
    tip: 'Kijk naar het ronde bord en laat het gas eerder los.',
  },
  veelteHard: {
    kop: 'snelheid',
    min: 30,
    erg: true,
    zeg: ['Veel te hard. Voet van het gas, nu.'],
    tip: 'Houd je aan de maximumsnelheid, vooral in woonstraten.',
  },
  rood: {
    kop: 'licht',
    min: 30,
    erg: true,
    zeg: ['Dat was rood. Heel rood.', 'Door rood. Daar heb ik een rempedaal voor, maar ik was te verbaasd.'],
    tip: 'Laat bij een verkeerslicht op tijd los en stop vóór de streep.',
  },
  voorrang: {
    kop: 'voorrang',
    min: 30,
    erg: true,
    zeg: ['Die had voorrang. Gelukkig keek hij wel.', 'Voorrang geven, niet voorrang nemen.'],
    tip: 'Rem voor een kruispunt af en kijk naar rechts en naar de haaientanden.',
  },
  kruisSnel: {
    kop: 'voorrang',
    min: 5,
    zeg: ['Wel vlot, zo\u2019n kruispunt. Volgende keer eerst kijken.'],
    tip: 'Nader een kruispunt zonder voorrang zo langzaam dat je nog kunt stoppen.',
  },
  stopbord: {
    kop: 'voorrang',
    min: 12,
    zeg: ['Bij een stopbord staan we echt stil. Even, maar echt.'],
    tip: 'Bij een stopbord altijd helemaal stilstaan.',
  },
  zebra: {
    kop: 'zebra',
    min: 30,
    erg: true,
    zeg: ['Daar stond iemand bij het zebrapad. Die wacht nu nog.'],
    tip: 'Staat er iemand bij een zebrapad, dan stop je en laat je hem oversteken.',
  },
  knipper: {
    kop: 'richting',
    min: 8,
    zeg: [
      'Richting aangeven. Ik wist het, de rest van de straat niet.',
      'Geen knipperlicht. Spaart een lampje, kost een punt.',
    ],
    tip: 'Zet je richtingaanwijzer aan ruim vóór de bocht.',
  },
  verkeerd: {
    kop: 'richting',
    min: 8,
    zeg: ['Knipperlicht de ene kant, stuur de andere. Verrassend.'],
    tip: 'Controleer of je de goede kant aangeeft.',
  },
  spook: {
    kop: 'plek',
    min: 30,
    erg: true,
    zeg: ['Dit is eenrichtingsverkeer, en niet onze richting.'],
    tip: 'Let op het verbodsbord bij eenrichtingsverkeer.',
  },
  links: {
    kop: 'plek',
    min: 6,
    zeg: ['Iets meer naar rechts. Daar is de weg ook.', 'We rijden hier rechts. Ik controleerde het net nog.'],
    tip: 'Houd rechts, ook als de straat leeg lijkt.',
  },
  stoep: {
    kop: 'plek',
    min: 10,
    zeg: ['Dit is niet voor auto\u2019s. Terug de weg op.', 'De stoep is van voetgangers. Al jaren.'],
    tip: 'Neem bochten ruim genoeg, zodat je niet over stoep of fietspad gaat.',
  },
  bumper: {
    kop: 'afstand',
    min: 6,
    zeg: ['Meer afstand. We hoeven zijn kenteken niet uit het hoofd te leren.'],
    tip: 'Houd twee tellen afstand tot je voorganger.',
  },
  botsing: {
    kop: 'afstand',
    min: 10,
    zeg: ['Au. Dat zegt de auto, niet ik.', 'Dat was een aanraking. De verzekering noemt het anders.'],
    tip: 'Rijd in krappe plekken stapvoets en houd ruimte.',
  },
  remmen: {
    kop: 'gevoel',
    min: 4,
    zeg: ['Zachter remmen. Mijn koffie stond daar.', 'Dat was remmen met overtuiging.'],
    tip: 'Begin eerder met remmen, dan hoeft het niet zo hard.',
  },
  gas: {
    kop: 'gevoel',
    min: 3,
    zeg: ['Rustig optrekken. Het is geen wedstrijd.'],
    tip: 'Geef bij het wegrijden rustig gas.',
  },
  streep: {
    kop: 'gevoel',
    min: 8,
    zeg: ['De streep was daar. Nu achter ons.'],
    tip: 'Begin op tijd met remmen en kruip het laatste stukje.',
  },
};
export const KOPPEN = {
  snelheid: 'Snelheid',
  licht: 'Verkeerslichten',
  voorrang: 'Voorrang',
  zebra: 'Zebrapaden',
  richting: 'Richting aangeven',
  plek: 'Plaats op de weg',
  afstand: 'Afstand houden',
  gevoel: 'Optrekken en remmen',
  park: 'Parkeren',
};
export const GOED = {
  licht: ['Netjes gewacht.', 'Keurig bij rood.'],
  voorrang: ['Goed gekeken.', 'Zo hoort dat, voorrang geven.'],
  zebra: ['Netjes. Die zwaait nog even.', 'Goed gestopt voor het zebrapad.'],
  richting: ['Knipperlicht op tijd. Mooi.', 'Duidelijk aangegeven.'],
  gevoel: ['Zacht gestopt, precies goed.', 'Daar kan mijn koffie tegen.'],
  park: ['Die staat.', 'Netjes geparkeerd. Ik ben oprecht onder de indruk.'],
};
export const zegFout = k => kies(FOUT[k].zeg),
  zegGoed = k => kies(GOED[k] || ['Goed zo.']);
export const PRAAT = [
  'U rijdt. Ik kijk. Zo verdelen we het werk.',
  'Spiegels kijken mag ook als er niemand kijkt.',
  'Mooie straat. Kijk liever naar de weg.',
  'Ik heb vandaag al drie boterhammen op. Dit wordt een goede les.',
];

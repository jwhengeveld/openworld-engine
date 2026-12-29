import { t } from './taal/index.js';
// Wat de instructeur zegt. Kort, droog en vriendelijk: een fout is iets om te oefenen, meer niet.
export const NAAM = () => t('les.instructeur');
const kies = a => a[(Math.random() * a.length) | 0];

/** per les: titel, uitleg in het lesmenu, lengte in meters, wat de route nodig heeft en wat de instructeur vooraf zegt */
export const LESSEN = [
  {
    id: 'start',
    get titel() {
      return t('les.optrekkenEnRemmen');
    },
    get kort() {
      return t('les.rustigWegrijdenEn');
    },
    m: 280,
    wens: { recht: 4 },
    get begin() {
      return t('les.gasErbijMaar');
    },
  },
  {
    id: 'bocht',
    get titel() {
      return t('les.bochtenEnRichting');
    },
    get kort() {
      return t('les.knipperlichtAanVoor');
    },
    m: 620,
    wens: { bocht: 4 },
    get begin() {
      return t('les.vandaagBochtenEerst');
    },
  },
  {
    id: 'voorrang',
    get titel() {
      return t('les.voorrangEnZebrapaden');
    },
    get kort() {
      return t('les.vanRechtsHaaientanden');
    },
    m: 700,
    wens: { voorrang: 4, zebra: 2 },
    get begin() {
      return t('les.bijElkKruispunt');
    },
  },
  {
    id: 'licht',
    get titel() {
      return t('les.verkeerslichten');
    },
    get kort() {
      return t('les.roodIsStoppen');
    },
    m: 650,
    wens: { licht: 6 },
    lichten: true,
    get begin() {
      return t('les.verkeerslichtenRoodBetekent');
    },
  },
  {
    id: 'snel',
    get titel() {
      return t('les.snelheid');
    },
    get kort() {
      return t('les.deBordenLezen');
    },
    m: 800,
    wens: { limiet: 5, recht: 2 },
    get begin() {
      return t('les.hetRondeBordje');
    },
  },
  {
    id: 'park',
    get titel() {
      return t('les.parkeren');
    },
    get kort() {
      return t('les.langsDeStoep');
    },
    m: 200,
    wens: { recht: 3 },
    get begin() {
      return t('les.parkerenTweeVakken');
    },
  },
  {
    id: 'examen',
    get titel() {
      return t('les.rijexamen');
    },
    get kort() {
      return t('les.eenLangeRit');
    },
    m: 1400,
    wens: { bocht: 2.5, voorrang: 2, licht: 2.5, zebra: 2, limiet: 1.5 },
    get begin() {
      return t('les.ditIsHet');
    },
  },
];

/** de soorten fouten: punten eraf, of het gevaarlijk is, de opmerking, en wat je ervan onthoudt */
export const FOUT = {
  hard: {
    kop: 'snelheid',
    min: 7,
    get zeg() {
      return t.lijst('les.zeg.hard');
    },
    get tip() {
      return t('les.kijkNaarHet');
    },
  },
  veelteHard: {
    kop: 'snelheid',
    min: 30,
    erg: true,
    get zeg() {
      return t.lijst('les.zeg.veelTeHard');
    },
    get tip() {
      return t('les.houdJeAan');
    },
  },
  rood: {
    kop: 'licht',
    min: 30,
    erg: true,
    get zeg() {
      return t.lijst('les.zeg.rood');
    },
    get tip() {
      return t('les.laatBijEen');
    },
  },
  voorrang: {
    kop: 'voorrang',
    min: 30,
    erg: true,
    get zeg() {
      return t.lijst('les.zeg.voorrang');
    },
    get tip() {
      return t('les.remVoorEen');
    },
  },
  kruisSnel: {
    kop: 'voorrang',
    min: 5,
    get zeg() {
      return t.lijst('les.zeg.kruispunt');
    },
    get tip() {
      return t('les.naderEenKruispunt');
    },
  },
  stopbord: {
    kop: 'voorrang',
    min: 12,
    get zeg() {
      return t.lijst('les.zeg.stopbord');
    },
    get tip() {
      return t('les.bijEenStopbord');
    },
  },
  zebra: {
    kop: 'zebra',
    min: 30,
    erg: true,
    get zeg() {
      return t.lijst('les.zeg.zebra');
    },
    get tip() {
      return t('les.staatErIemand');
    },
  },
  knipper: {
    kop: 'richting',
    min: 8,
    get zeg() {
      return t.lijst('les.zeg.richting');
    },
    get tip() {
      return t('les.zetJeRichtingaanwijzer');
    },
  },
  verkeerd: {
    kop: 'richting',
    min: 8,
    get zeg() {
      return t.lijst('les.zeg.verkeerdeKant');
    },
    get tip() {
      return t('les.controleerOfJe');
    },
  },
  spook: {
    kop: 'plek',
    min: 30,
    erg: true,
    get zeg() {
      return t.lijst('les.zeg.eenrichting');
    },
    get tip() {
      return t('les.letOpHet');
    },
  },
  links: {
    kop: 'plek',
    min: 6,
    get zeg() {
      return t.lijst('les.zeg.links');
    },
    get tip() {
      return t('les.houdRechtsOok');
    },
  },
  stoep: {
    kop: 'plek',
    min: 10,
    get zeg() {
      return t.lijst('les.zeg.stoep');
    },
    get tip() {
      return t('les.neemBochtenRuim');
    },
  },
  bumper: {
    kop: 'afstand',
    min: 6,
    get zeg() {
      return t.lijst('les.zeg.afstand');
    },
    get tip() {
      return t('les.houdTweeTellen');
    },
  },
  botsing: {
    kop: 'afstand',
    min: 10,
    get zeg() {
      return t.lijst('les.zeg.botsing');
    },
    get tip() {
      return t('les.rijdInKrappe');
    },
  },
  remmen: {
    kop: 'gevoel',
    min: 4,
    get zeg() {
      return t.lijst('les.zeg.remmen');
    },
    get tip() {
      return t('les.beginEerderMet');
    },
  },
  gas: {
    kop: 'gevoel',
    min: 3,
    get zeg() {
      return t.lijst('les.zeg.optrekken');
    },
    get tip() {
      return t('les.geefBijHet');
    },
  },
  streep: {
    kop: 'gevoel',
    min: 8,
    get zeg() {
      return t.lijst('les.zeg.streep');
    },
    get tip() {
      return t('les.beginOpTijd');
    },
  },
};
export const KOPPEN = {
  get snelheid() {
    return t('les.snelheid');
  },
  get licht() {
    return t('les.verkeerslichten');
  },
  get voorrang() {
    return t('les.voorrang');
  },
  get zebra() {
    return t('les.zebrapaden');
  },
  get richting() {
    return t('les.richtingAangeven');
  },
  get plek() {
    return t('les.plaatsOpDe');
  },
  get afstand() {
    return t('les.afstandHouden');
  },
  get gevoel() {
    return t('les.optrekkenEnRemmen');
  },
  get park() {
    return t('les.parkeren');
  },
};
export const GOED = {
  get licht() {
    return t.lijst('les.goed.licht');
  },
  get voorrang() {
    return t.lijst('les.goed.voorrang');
  },
  get zebra() {
    return t.lijst('les.goed.zebra');
  },
  get richting() {
    return t.lijst('les.goed.richting');
  },
  get gevoel() {
    return t.lijst('les.goed.gevoel');
  },
  get park() {
    return t.lijst('les.goed.park');
  },
};
export const zegFout = k => kies(FOUT[k].zeg),
  zegGoed = k => kies(GOED[k] || [t('les.goedZo')]);
export const PRAAT = () => t.lijst('les.praat');

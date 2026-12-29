import { t } from './taal/index.js';
// Wat de kinderen roepen. Kort, droog en aardig.
export const NAMEN = [
  'Noor',
  'Sem',
  'Fien',
  'Bram',
  'Yara',
  'Teun',
  'Liv',
  'Daan',
  'Saar',
  'Mees',
  'Lotte',
  'Joep',
  'Ilse',
  'Siem',
];
export const ROEP = {
  get begin() {
    return t.lijst('roep.begin');
  },
  get tik() {
    return t.lijst('roep.tik');
  },
  get getikt() {
    return t.lijst('roep.getikt');
  },
  get moe() {
    return t.lijst('roep.moe');
  },
  get plagen() {
    return t.lijst('roep.plagen');
  },
  get buut() {
    return t.lijst('roep.buut');
  },
  get vast() {
    return t.lijst('roep.vast');
  },
  get los() {
    return t.lijst('roep.los');
  },
  get ketting() {
    return t.lijst('roep.ketting');
  },
  get verstopt() {
    return t.lijst('roep.verstopt');
  },
  get gevonden() {
    return t.lijst('roep.gevonden');
  },
  get buutvrij() {
    return t.lijst('roep.buutvrij');
  },
  get afgebuut() {
    return t.lijst('roep.afgebuut');
  },
  get zoeker() {
    return t.lijst('roep.zoeker');
  },
  get gezien() {
    return t.lijst('roep.gezien');
  },
  get opgeven() {
    return t.lijst('roep.opgeven');
  },
  get vlag() {
    return t.lijst('roep.vlag');
  },
  get terug() {
    return t.lijst('roep.terug');
  },
  get juich() {
    return t.lijst('roep.juich');
  },
};
export const kies = L => L[(Math.random() * L.length) | 0];

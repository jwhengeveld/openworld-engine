// Telefoonverhalen die bij echte plekken van Nieuwegein horen, naast die uit de gegevens van de stad (missies.js zet ze achter elkaar).
// De teksten staan in taal/, bij ng.<kort>; alles is een getter, want de taal is bij het laden nog niet binnen.
import { t } from './taal/index.js';

const rit = (kort, van, naar, langs) => ({
  id: 'ng-' + kort,
  get beller() {
    return t(`ng.${kort}.beller`);
  },
  get naam() {
    return t(`ng.${kort}.naam`);
  },
  get lijn() {
    return t(`ng.${kort}.lijn`);
  },
  get pickup() {
    return [...van, t(`ng.${kort}.van`)];
  },
  get deliver() {
    return [...naar, t(`ng.${kort}.naar`)];
  },
  get mid() {
    return langs && [...langs, t(`ng.${kort}.langs`)];
  },
  get opties() {
    return [
      { label: t(`ng.${kort}.rustig`), heat: 0 },
      { label: t(`ng.${kort}.snel`), heat: 0, snel: true },
    ];
  },
});
export default [
  rit('molen', [391, -580], [-228, 716]),
  rit('kom', [480, 184], [62, 84]),
  rit('sluis', [758, 2560], [1869, 1450]),
  rit('kasteel', [84, -57], [896, -1043]),
  rit('warsenhoeck', [-150, 588], [44, 38]),
  rit('toren', [-130, -20], [82, 101], [-1, 900]),
];

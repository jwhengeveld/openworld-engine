// Samen op één scherm: elke controller stuurt zijn eigen auto of kart. De indeling is voor iedereen gelijk en past ook op een losse Joy-Con.
import { menuStand, slik, stelVan, waarde } from './pad.js';
import { plekVan } from './padtabel.js';
import { radialDeadzone, steerCurve, trekker } from './gevoelig.js';
import { t } from '../../taal/index.js';

/** wat een speler met zijn controller kan, met dezelfde vorm als indeling.js */
export const SAMEN = () => ({
  ZR: ['gas', t('knop.gas')],
  ja: ['gas', t('knop.gas')],
  ZL: ['rem', t('knop.remmen')],
  nee: ['rem', t('knop.remmen')],
  R: ['Space', t('knop.drift')],
  L: ['KeyF', t('knop.turbo')],
  links: ['KeyF', t('knop.turbo')],
  boven: ['KeyC', t('knop.achterom')],
});
/** de stand van controller p; v = snelheid in m/s */
export function opSplit(p, v = 0) {
  if (menuStand.vol) {
    slik(p);
    return { x: 0, gas: 0, rem: 0, drift: false, item: false, boost: false, cam: false };
  }
  const st = stelVan(p.op),
    l = radialDeadzone(p.lx, p.ly, st.dz),
    w = q => waarde(p, plekVan(q, p.soort)),
    aan = q => w(q) > 0.45;
  return {
    x: steerCurve(l.x, v, st.gev),
    gas: Math.max(trekker(w('ZR')), aan('ja') ? 1 : 0),
    rem: Math.max(trekker(w('ZL')), aan('nee') ? 1 : 0),
    drift: aan('R'),
    item: aan('L') || aan('links'),
    boost: aan('LS'),
    cam: aan('boven'),
  };
}

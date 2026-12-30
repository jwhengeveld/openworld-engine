// Op het beginscherm en in het menu kijkt het spel zelf of er nieuwe versies van de pakketten zijn (engine/kern/bron/vanzelf.js). Tijdens het spelen niet:
// ophalen kost rekenkracht.
import { checkPakket, installCityPack, straksKlaar } from '../../engine/kern/updates.js';
import { pakketLijst } from '../../engine/kern/bron/pakket.js';
import { aanbodUit, haalAanbod } from '../../engine/kern/bron/aanbod.js';
import { aanDeBeurt, alleRegels, isZuinig, werkPakkettenBij } from '../../engine/kern/bron/vanzelf.js';
import { ui } from '../../engine/kern/melding.js';
import { $ } from './basis.js';
import { t } from '../taal/index.js';

/** pakketten waar iets nieuws van is dat een klik vraagt: id -> versie */
export const wachtOpKlik = new Map();
const inMenu = () => document.body.classList.contains('start') || !$('menu')?.hidden;

/** `mag` kan het tegenhouden of zuinig maken: de Android-app kent de keuze voor wifi */
export function begin({ mag = async () => ({}) } = {}) {
  if (globalThis.NG_SWITCH || new URLSearchParams(location.search).has('offline')) return; // op de Switch doet het startscherm dit
  let bezig = false;
  const kijk = async () => {
    if (bezig || !window.ready || document.hidden || navigator.onLine === false || !inMenu()) return;
    bezig = true;
    try {
      const pakketten = await pakketLijst(),
        hoe = pakketten.length ? await mag() : null;
      if (!hoe || !aanDeBeurt()) return;
      const r = await werkPakkettenBij({
        pakketten,
        aanbod: aanbodUit() ? [] : alleRegels(await haalAanbod()),
        straks: await straksKlaar(),
        zuinig: hoe.zuinig ?? isZuinig(),
        check: checkPakket,
        haal: m => installCityPack(m.updateUrl, null, { straks: true }),
      });
      wachtOpKlik.clear();
      for (const w of r.wacht) wachtOpKlik.set(w.id, w.versie);
      if (r.klaar.length)
        ui.toast(t('beheer.straksMelding', { lijst: r.klaar.map(k => k.naam).join(', ') }), 'bijwerken');
      if (r.klaar.length || r.wacht.length) dispatchEvent(new CustomEvent('ng-pakketten'));
    } catch (e) {
      console.warn('[bijwerken]', e);
    } finally {
      bezig = false;
    }
  };
  setInterval(kijk, 10e3);
}

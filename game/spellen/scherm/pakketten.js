// De wegen naar het beheerscherm (beheer.js) en de knoppen bij Instellingen om spel en stad bij te werken.
import { STAD } from '../../engine/kern/stad.js';
import {
  laadEngineInfo,
  checkEngineUpdate,
  checkCityUpdate,
  applyEngineUpdate,
  applyCityUpdate,
} from '../../engine/kern/updates.js';
import { toonBeheer, onthoudGeladen } from './beheer.js';
import { begin as beginVanzelf } from './vanzelf.js';
import { ui } from '../../engine/kern/melding.js';
import { $ } from './basis.js';
import { t as tekst2 } from '../taal/index.js';

/** steden, spellen en uitbreidingen beheren, en spel en stad bijwerken */
export function initPakketten() {
  onthoudGeladen();
  // de stadsnaam op het beginscherm en de knop bij Instellingen openen hetzelfde scherm
  for (const id of ['stad-kies', 'm-kies', 's-stad']) {
    const b = $(id);
    if (b) b.onclick = () => toonBeheer();
  }
  const uVer = $('upd-ver'),
    uMsg = $('upd-msg'),
    uEng = $('upd-engine'),
    uStad = $('upd-stad'),
    uApply = $('upd-apply');
  // de Android-app zoekt en bewaart zelf: één scherm voor engine, spellen, steden en pakketten in plaats van de twee knoppen
  // op Android begint bijwerken/scherm.js hier zelf mee, met de keuze voor wifi
  if (!globalThis.Capacitor?.isNativePlatform?.()) beginVanzelf();
  if (globalThis.Capacitor?.isNativePlatform?.())
    import('./bijwerken/scherm.js')
      .then(m => m.initBijwerken({ vernieuw: () => dispatchEvent(new CustomEvent('ng-pakketten')) }))
      .catch(e => {
        console.error(e);
        beginVanzelf();
      });
  laadEngineInfo().then(info => {
    if (uVer)
      uVer.textContent = tekst2('pak.versies', {
        naam: info.naam || 'Openworld Engine',
        v: info.versie,
        stad: STAD.naam,
        sv: STAD.versie || '1.0.0',
      });
  });
  const toonApply = (label, fn) => {
    if (!uApply) return;
    uApply.textContent = label;
    uApply.hidden = false;
    uApply.onclick = fn;
  };
  if (uEng)
    uEng.onclick = async () => {
      uEng.disabled = true;
      const r = await checkEngineUpdate();
      if (uMsg) uMsg.textContent = r.bericht;
      ui.toast(r.bericht);
      if (r.updateBeschikbaar) {
        toonApply(tekst2('pak.engineBij', { v: r.nieuw }), async () => {
          uApply.disabled = true;
          if (uMsg) uMsg.textContent = tekst2('pak.engineBezig');
          await applyEngineUpdate();
        });
      } else if (uApply) uApply.hidden = true;
      uEng.disabled = false;
    };
  if (uStad)
    uStad.onclick = async () => {
      uStad.disabled = true;
      const r = await checkCityUpdate(STAD);
      if (uMsg) uMsg.textContent = r.bericht;
      ui.toast(r.bericht);
      if (r.updateBeschikbaar && r.url) {
        toonApply(tekst2('pak.stadBij', { v: r.nieuw }), async () => {
          uApply.disabled = true;
          try {
            await applyCityUpdate(STAD, r.url, (a, b) => {
              if (uMsg) uMsg.textContent = tekst2('pak.bijwerkBezig', { a, b });
            });
          } catch (err) {
            if (uMsg) uMsg.textContent = tekst2('pak.mislukt', { fout: err?.message || err });
            uApply.disabled = false;
          }
        });
      } else if (uApply) uApply.hidden = true;
      uStad.disabled = false;
    };
}

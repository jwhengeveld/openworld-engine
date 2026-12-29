// Het aanbod in beeld: de goedgekeurde steden en spellen die nog niet op dit apparaat staan, in de keuzelijst met steden, bij Instellingen en in
// het venster om iets toe te voegen. Kiezen opent dat venster met het pakket erin; daar staat de grootte en haalt de speler het zelf op.
import { haalAanbod, nogNiet } from '../../engine/kern/bron/aanbod.js';
import { listAvailableCities } from '../../engine/kern/updates.js';
import { pakketLijst } from '../../engine/kern/bron/pakket.js';
import { taal } from '../../engine/kern/taal/taal.js';
import { el } from './basis.js';
import { t } from '../taal/index.js';

/** de beschrijving in de taal van de speler */
export const over = d => d.beschrijvingen?.[taal()] || d.beschrijving;

/** het aanbod zonder wat er al is: { steden, spellen, oud, fout } */
export async function openAanbod() {
  const [a, steden, pakketten] = await Promise.all([
    haalAanbod(),
    listAvailableCities().catch(() => []),
    pakketLijst().catch(() => []),
  ]);
  return {
    ...a,
    steden: nogNiet(
      a.steden,
      steden.map(s => s.id)
    ),
    spellen: nogNiet(
      a.spellen,
      pakketten.map(p => p.id)
    ),
  };
}

/** de keuzes voor de lijst met steden: één per goedgekeurde stad die er nog niet is, met het adres van het pakket als waarde achter 'a:' */
export const stadOpties = steden =>
  steden.map(d => el('option', { value: 'a:' + d.pakket, textContent: t('pak.aanbodStad', { naam: d.naam }) }));

/** regels voor de lijst bij Instellingen: wat er goedgekeurd is en nog niet op dit apparaat staat; `bekijk(adres)` opent het venster */
export function aanbodRijen({ steden, spellen }, bekijk) {
  return [...steden, ...spellen].map(d => {
    const knop = el('button', { type: 'button', textContent: t('pak.bekijken') });
    knop.onclick = () => bekijk(d.pakket);
    return el(
      'div',
      { className: 'pak' },
      el(
        'div',
        {},
        el('b', { textContent: d.naam }),
        el('small', { textContent: t(d.soort === 'spel' ? 'pak.aanbodSpel' : 'pak.aanbodNogNiet') }),
        ...(over(d) ? [el('small', { textContent: over(d) })] : [])
      ),
      knop
    );
  });
}

// Het aanbod in de taal van de speler: de goedgekeurde steden, spellen en uitbreidingen die nog niet op dit apparaat staan.
import { haalAanbod, nogNiet } from '../../engine/kern/bron/aanbod.js';
import { listAvailableCities } from '../../engine/kern/updates.js';
import { pakketLijst } from '../../engine/kern/bron/pakket.js';
import { landenHier } from '../../engine/kern/bron/landladen.js';
import { landPakket } from '../../engine/kern/bron/landkeuze.js';
import { magZien } from '../../engine/kern/slot.js';
import { taal } from '../../engine/kern/taal/taal.js';

/** de beschrijving in de taal van de speler */
export const over = d => d.beschrijvingen?.[taal()] || d.beschrijving;

/** het aanbod zonder wat achter het kinderslot zit */
export const metSlot = a =>
  Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Array.isArray(v) ? v.filter(magZien) : v]));

/** het aanbod zonder wat er al is: { steden, spellen, uitbreidingen, oud, fout } */
export async function openAanbod() {
  const [a, steden, pakketten] = await Promise.all([
    haalAanbod(),
    listAvailableCities().catch(() => []),
    pakketLijst().catch(() => []),
  ]);
  const ids = pakketten.map(p => p.id);
  return {
    ...a,
    landen: nogNiet(a.landen, [...ids, ...(await landenHier()).map(landPakket)]),
    steden: nogNiet(
      a.steden,
      steden.map(s => s.id)
    ),
    spellen: nogNiet(a.spellen, ids),
    uitbreidingen: nogNiet(a.uitbreidingen, ids),
  };
}

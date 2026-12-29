// Het keuzescherm van een spel zonder steden erin (de lichte app), bij de eerste start: de tab Steden van het beheerscherm, zonder terugknop.
// Draait voordat het spel geladen is (main.js).
import { laadEngineInfo } from '../../engine/kern/updates.js';
import { toonBeheer } from './beheer.js';

/** opent het keuzescherm; het sluit niet, want kiezen gaat naar een ander adres */
export async function toonStadkeuze() {
  // het laadscherm erachter is om één stad heen geschreven: nu staat er de naam van het spel
  const info = await laadEngineInfo().catch(() => null),
    kop = document.querySelector('#laden h1');
  if (kop && info?.naam) kop.textContent = document.title = info.naam;
  document.querySelector('#laden .bord')?.setAttribute('hidden', '');
  await toonBeheer({ eersteKeer: true });
}

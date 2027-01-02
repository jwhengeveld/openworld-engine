// Het eerste scherm van een spel zonder steden erin (de lichte app): in vier stappen naar een land, een stad, een spel en extra's (stappen.js).
// Draait voordat het spel geladen is (main.js).
import { laadEngineInfo } from '../../engine/kern/updates.js';
import { laadbeeld } from '../../engine/scherm/laadbeeld.js';
import { toonStappen } from './stappen.js';

/** opent het keuzescherm; het sluit niet, want kiezen gaat naar een ander adres */
export async function toonStadkeuze() {
  // het laadscherm erachter is om één stad heen geschreven: nu staat er de naam van het spel
  const info = await laadEngineInfo().catch(() => null),
    kop = document.querySelector('#laden h1');
  if (kop && info?.naam) kop.textContent = document.title = info.naam;
  laadbeeld('utrecht'); // er is nog geen stad gekozen: een mooi uitzicht
  document.querySelector('#laden .bord')?.setAttribute('hidden', '');
  await toonStappen({ eersteKeer: true });
  await new Promise(() => {}); // de laatste stap gaat naar een ander adres
}

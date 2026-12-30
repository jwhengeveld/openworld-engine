// Hulpdraad voor alles langs het spoor, zodat de trein soepel blijft rijden terwijl het land wordt gebouwd (landwerk.js).
import { landwerk } from './landwerk.js';

onmessage = async e => {
  const uit = await landwerk(e.data);
  if (uit) postMessage(...uit);
};

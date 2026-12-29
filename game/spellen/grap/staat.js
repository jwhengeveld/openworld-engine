// Wat deze map onthoudt: welke teksten je las, hoe vaak, en losse vlaggen. Zit in de gewone voortgang van de stad (S), dus bewaren en wissen gaan vanzelf mee.
import { S, save } from '../../engine/kern/voortgang.js';
import { haak } from '../../engine/kern/haken.js';

/** de stand van deze stad; bestaat hij nog niet, dan komt hij er leeg bij */
export const stand = () => {
  const g = (S.grap ||= {});
  g.gelezen ||= {};
  g.soort ||= {};
  g.vlag ||= {};
  return g;
};
export const bewaar = save;
haak('voortgangWissen', () => {
  S.grap = {};
  save();
});
/** kort vast kenmerk van een tekst, zodat een lijst aangevuld mag worden zonder dat de voortgang verschuift */
export const kenmerk = t => {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

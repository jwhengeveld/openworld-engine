// Wat alleen een IJsselsteiner zegt. Komt bij de regels die in elke stad gelden (spellen/praat/teksten.js); kort, droog en aardig houden.
import { REGELS } from '../../spellen/praat/teksten.js';
const BIJ = {
  stad: [
    'Wij heten Apenluiders. Lang verhaal. Er kwam een aap in voor',
    'Ze luidden hier ooit de grote klok voor een aap. Mooie dienst, zeggen ze',
    'De hele provincie ziet onze toren. Wij zien de hele provincie, als we omhoog mochten',
    'In december hebben wij de grootste kerstboom. Hij is van staal en hij prikt niet',
    'Kwijt? Zoek de zendmast. Dan weet je in elk geval waar die staat',
    'IJsselstein met een lange ij. Twee hoofdletters, daar zijn we zuinig op',
    'We hadden een heel kasteel. Nu nog een toren. De rest is uitgeleend, denk ik',
    'De tram stopt hier zes keer. Zo leuk vindt hij het',
    'Onze binnenstad is klein, maar je kunt er wel drie rondjes in lopen',
    'Fulco zong hier al liedjes voor er radio was. Nu hebben we een zendmast. Alles komt goed',
  ],
  water: [
    'Dit is de Hollandse IJssel. Hij kronkelt omdat het kan',
    'De gracht loopt helemaal rond. De eenden weten niet waar ze begonnen zijn',
    'Vroeger hield dit water de vijand buiten. Nu alleen mijn bal',
  ],
  markt: [
    'Vrijdag is marktdag. Donderdag is oefenen',
    'Ik kom elke vrijdag voor kaas en ga weg met een plant',
    'De markt duurt tot de avond. Mijn portemonnee tot vier uur',
  ],
  halte: [
    'Lijn 21. Zeg maar dat je naar het eind wilt, dan weet je zeker dat je er bent',
    'Als je hier zit, zie je de tram twee keer: heen en terug',
  ],
  zomer: ['Ik zit straks aan de gracht met mijn voeten er net boven'],
  winter: [
    'Ze doen straks de lampjes aan op de mast. 120 stuks. Ik tel ze elk jaar',
    'Die mast in kerstverlichting zie je tot ver. Ik zie hem tot in de badkamer',
  ],
  nacht: ['Die rode lampjes daarboven? Dat is de mast. Geen ruimteschip, ik heb het gevraagd'],
  wolken: ['De top van de mast zit in de wolken. Die heeft het beste weer'],
  park: ['In dit park stond een kasteel. Het gras weet er nog van'],
  autohard: ['Dit is een vestingstad! Hier reden karren, en die toeterden ook niet'],
};
for (const [k, L] of Object.entries(BIJ)) REGELS[k]?.push(...L);

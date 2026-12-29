// Een hele winkelkamer bouwen: gereedschap klaarzetten, de schil, en dan de inrichting die bij de winkel past.
import { maakGeo } from './vormen.js';
import { gereedschap } from './gereedschap.js';
import { meubels } from './meubels.js';
import { kleding } from './kleding.js';
import { vitrines } from './vitrines.js';
import { spullen } from './spullen.js';
import { schil } from './schil.js';
import { mode, schoen, tassen } from './mode.js';
import { parfum, juwelier, optiek, drogist, kapper } from './verzorging.js';
import { koffie, ijs, snack } from './horeca.js';
import { bakker, slager, snoep, slijter } from './vers.js';
import { telefoon, elektro, casino } from './techniek.js';
import { supermarkt, discount, warenhuis } from './warenhuis.js';
import { wonen, bloemen, speelgoed, dieren } from './huis.js';
import { kaarten, balie, leeg } from './balie.js';
import { gym, fietsen } from './sport.js';

/** de inrichtingen op naam */
const INR = {
  mode,
  schoen,
  tassen,
  parfum,
  juwelier,
  optiek,
  drogist,
  kapper,
  koffie,
  ijs,
  snack,
  bakker,
  slager,
  snoep,
  slijter,
  telefoon,
  elektro,
  casino,
  super: supermarkt,
  discount,
  warenhuis,
  wonen,
  bloemen,
  speelgoed,
  dieren,
  kaarten,
  balie,
  leeg,
  gym,
  fietsen,
};
/** welke inrichting bij welke soort winkel hoort; staat een soort hier niet, dan geldt zijn eigen naam */
const KIES = {
  kleding: 'mode',
  herenmode: 'mode',
  warenmode: 'mode',
  lingerie: 'mode',
  buiten: 'mode',
  schoenen: 'schoen',
  sportschoen: 'schoen',
  sport: 'schoen',
  schoenmaker: 'schoen',
  parfum: 'parfum',
  hoor: 'optiek',
  thee: 'koffie',
  cafe: 'koffie',
  eten: 'koffie',
  kroeg: 'koffie',
  boeken: 'kaarten',
  bieb: 'kaarten',
  reis: 'balie',
  servicepunt: 'balie',
  bank: 'balie',
  kantoor: 'balie',
  zorg: 'balie',
  politie: 'balie',
  theater: 'balie',
  garage: 'balie',
  auto: 'balie',
  naai: 'balie',
  ovwinkel: 'balie',
  bouw: 'wonen',
  bed: 'wonen',
  koken: 'wonen',
  kringloop: 'wonen',
  cadeau: 'wonen',
  winkel: 'wonen',
  schoonheid: 'kapper',
  nagels: 'kapper',
  pomp: 'super',
  kaas: 'slager',
  post: 'balie',
};

// ---- de bouwer. K: { S, W, D, da (midden van de deur), dw, op: [a0, a1] (opening van de pui), hg (hoogte glas), echt, licht } en krijgt geo[], glas, box[], npc[], till, lamp
// plek in de kamer: x langs de pui, z naar binnen. Een meubel wordt gemaakt met de rug op z = 0 en de voorkant naar +z, en dan met op(x, z, draai) neergezet.
/** bouwt kamer K in stappen (elke yield is een moment om adem te halen) en vult K.geo, K.glas, K.box, K.npc en K.till */
export function* bouwKamer(K) {
  const kamer = gereedschap(K),
    { S, sub, b, gl, af, spoel } = kamer;
  for (const deel of [meubels, kleding, vitrines, spullen]) Object.assign(kamer, deel(kamer));
  Object.assign(kamer, yield* schil(kamer));
  const naam = S.leeg ? 'leeg' : KIES[sub] || (INR[sub] ? sub : KIES[S.kind] || (INR[S.kind] ? S.kind : 'wonen'));
  K.recept = naam;
  if (af()) yield;
  try {
    yield* INR[naam](kamer);
  } catch (e) {
    console.warn('zaak', S.i, S.name, naam, e.stack?.split('\n').slice(0, 3).join(' | '));
  }
  spoel();
  yield;
  if (b.p.length) K.geo.push(maakGeo(b));
  if (gl.p.length) K.glas = maakGeo(gl);
  K.punten = K.geo.reduce((a, g) => a + g.attributes.position.count, 0);
  return K;
}

// Alle spellen, met de losse spelpakketten die de speler erbij heeft gezet. Een nieuw spel meld je hier aan.
import { STAD, STAD_ID } from '../engine/kern/stad.js';
import { alleExtraModi } from '../engine/kern/modi.js';
import vrij from './vrij/spel.js';
import race from './race/spel.js';
import kart from './kart/spel.js';
import split from './split/spel.js';
import ov from './ov/spel.js';
import trein from './trein/spel.js';
import politie from './politie/spel.js';
import brandweer from './brandweer/spel.js';
import buiten from './buiten/spel.js';
import ambulance from './ambulance/spel.js';
import vliegen from './vliegen/spel.js';
import drone from './drone/spel.js';
import sloop from './sloop/spel.js';
import zombie from './zombie/spel.js';
import gta from './gta/spel.js';
import vleugelpak from './vleugelpak/spel.js';
import daklijn from './daklijn/spel.js';
import rijles from './rijles/spel.js';
import bezorgen from './bezorgen/spel.js';
import voorbeeld from './voorbeeld/spel.js';
import { t } from './taal/index.js';

/** het voorbeeldspel voor wie zelf een spel maakt: alleen in de kale proefstad, of met ?voorbeeld in het adres */
const VOORBEELD = STAD_ID === 'kaal' || new URLSearchParams(location.search).has('voorbeeld');
/** alle spellen, in de volgorde van het menu. Een nieuw spel: een map met spel.js erbij en hier één regel */
export const SPELLEN = [
    vrij,
    buiten,
    race,
    kart,
    split,
    ov,
    trein,
    rijles,
    bezorgen,
    politie,
    brandweer,
    ambulance,
    vliegen,
    drone,
    vleugelpak,
    daklijn,
    sloop,
    zombie,
    gta,
    ...(VOORBEELD ? [voorbeeld] : []),
  ],
  SPEL = Object.fromEntries(SPELLEN.map(s => [s.id, s]));
/** heeft: zonder dit lijstje in stad.json kan een stad het spel niet aan en blijft het uit het menu; geheim: staat niet in het menu */
const ALLE = SPELLEN.filter(s => !s.geheim);
export const GAME_MODES = [];

/** het ingebouwde spel waar een pakket een nieuwe versie van heeft staat niet in het menu zolang dat pakket aan is; vrij rondlopen blijft altijd */
const vervangen = m => m.id !== 'vrij' && !m.pakket && ALLE.some(s => s.pakket && s.vervangt === m.id);
function basisModi() {
  return ALLE.filter(m => !vervangen(m)).filter(
    m => !m.heeft || (Array.isArray(STAD[m.heeft]) ? STAD[m.heeft].length : STAD[m.heeft])
  );
}

/** een spel uit een pakket heet hier <pakket>/<spel>: zo kan het nooit een spel van het spel zelf of van een ander pakket vervangen */
export const pakketSpel = (pakket, id) => `${pakket}/${id}`;
/** een spel uit een pakket erbij; geeft de reden als het niet kan. Aanroepen voor speel(), dan bouwt het gewoon mee */
export function voegSpelToe(s) {
  if (!s || typeof s !== 'object' || typeof s.start !== 'function') return t('pakket.geenStart');
  if (!/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/.test(s.id || '')) return t('pakket.geenId');
  if (SPEL[s.id]) return t('pakket.dubbel', { id: s.id });
  SPELLEN.push(s);
  SPEL[s.id] = s;
  if (!s.geheim) ALLE.push(s);
  herbouwModiLijst();
}

export function herbouwModiLijst() {
  const lijst = [...basisModi()];
  const ids = new Set(lijst.map(m => m.id));
  for (const m of alleExtraModi()) {
    if (ids.has(m.id)) {
      const i = lijst.findIndex(q => q.id === m.id);
      if (i >= 0) lijst[i] = m;
    } else {
      lijst.push(m);
      ids.add(m.id);
    }
  }
  GAME_MODES.length = 0;
  GAME_MODES.push(...lijst);
}
herbouwModiLijst();

// Modulaire stadsinhoud: verdeel stad.json in overzichtelijke deelbestanden onder inhoud/ zodat meerdere makers of agents
// naast elkaar aan dezelfde stad kunnen werken zonder samenvoegconflicten. Bestaande monolithische stad.json blijft 100% werken.
import { schoneStad } from './nakijken.js';

export const INHOUD_SCHEMA =
  'https://raw.githubusercontent.com/jwhengeveld/openworld-engine/main/docs/schema/inhoud.schema.json';

/** Canonieke indeling van stad.json-velden per deelbestand onder inhoud/. */
export const INH_GROEPEN = {
  'inhoud/plekken.json': ['plekken', 'fotoplekken', 'titelbeelden', 'wijzers'],
  'inhoud/wijken.json': ['wijken', 'lampen'],
  'inhoud/spellen.json': [
    'start',
    'startWeg',
    'races',
    'kartbanen',
    'ringen',
    'vliegstart',
    'sterren',
    'missies',
    'fietsrondes',
    'ziekenhuis',
    'boeven',
    'depots',
    'vleugelpak',
    'vuurwerk',
    'fontein',
    'markt',
    'brandkranen',
    'vaten',
  ],
  'inhoud/ov.json': ['ov', 'bussen', 'tram', 'drukkeHaltes'],
  'inhoud/gaten.json': ['gaten'],
  'inhoud/sfeer.json': ['inwoner', 'firmas', 'schepenNamen', 'kroos', 'dichtheid', 'automix'],
};

/** Verboden sleutels in een deelbestand onder inhoud/ (horen in pack.json of de kern van stad.json). */
const KERN_OF_VERBODEN = new Set([
  'id',
  'naam',
  'regio',
  'beschrijving',
  'beschrijvingen',
  'versie',
  'engineMin',
  'bron',
  'taal',
  'rd',
  'plek',
  'venster',
  'tegel',
  'data',
  'inhoud',
  'code',
  'hal',
  'spellen',
  'teksten',
  'basisUrl',
  'updateUrl',
  'liveApi',
  'live',
]);

/** Alleen vlakke JSON-bestanden rechtstreeks onder inhoud/ met veilige naam. */
export const geldigInhoudPad = pad => typeof pad === 'string' && /^inhoud\/[a-z0-9_-]+\.json$/.test(pad);

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Voegt de kern van stad.json samen met een lijst deelbestanden [{ pad, data }].
 * - `gaten` wordt per onderdeel samengevoegd (dubbele sub-sleutel is een fout).
 * - Dubbele top-level sleutels tussen deelbestanden (of al in stad.json) worden gemeld in `fouten`.
 * - Verboden sleutels (code, hal, basisUrl, _*, enz.) worden geweerd via `schoneStad`.
 */
export function samenvoegenStad(stad, delen = [], { schoon = false } = {}) {
  const fouten = [];
  const uit = { ...(isObject(stad) ? stad : {}) };
  delete uit.$schema;
  const gezetIn = new Map();
  const gatenUit = isObject(uit.gaten) ? { ...uit.gaten } : null;
  const gatenBron = new Map();
  if (gatenUit) for (const k of Object.keys(gatenUit)) gatenBron.set(k, 'stad.json');
  for (const k of Object.keys(uit)) if (k !== 'inhoud' && k !== 'gaten') gezetIn.set(k, 'stad.json');

  for (const deel of delen) {
    const pad = deel?.pad || 'inhoud/?.json';
    const data = deel?.data;
    if (!isObject(data)) {
      fouten.push(`${pad}: inhoud moet een JSON-object zijn`);
      continue;
    }
    for (const [k, v] of Object.entries(data)) {
      if (k === '$schema') continue;
      if (KERN_OF_VERBODEN.has(k) || k.startsWith('_')) {
        fouten.push(`${pad}: veld "${k}" hoort niet in inhoud/ (hoort in stad.json of pack.json)`);
        continue;
      }
      if (k === 'gaten') {
        if (!isObject(v)) {
          fouten.push(`${pad}: gaten moet een object zijn`);
          continue;
        }
        uit.gaten ||= {};
        for (const [gk, gv] of Object.entries(v)) {
          if (gatenBron.has(gk)) {
            fouten.push(`${pad}: gaten.${gk} staat ook al in ${gatenBron.get(gk)}`);
            continue;
          }
          gatenBron.set(gk, pad);
          uit.gaten[gk] = gv;
        }
        continue;
      }
      if (gezetIn.has(k)) {
        fouten.push(`${pad}: veld "${k}" staat ook al in ${gezetIn.get(k)}`);
        continue;
      }
      gezetIn.set(k, pad);
      uit[k] = v;
    }
  }

  if (schoon && uit.id) {
    const s = schoneStad(uit, uit.id);
    return { stad: s.stad, fouten: [...fouten, ...s.fouten] };
  }
  return { stad: uit, fouten };
}

/**
 * Laadt en voegt alle deelbestanden uit `stad.inhoud` samen via `leesJson(pad)`.
 * Zonder `stad.inhoud` keert `stad` ongewijzigd terug.
 */
export async function laadStadInhoud(stad, leesJson) {
  if (!stad || !Array.isArray(stad.inhoud) || !stad.inhoud.length) return stad;
  const delen = [];
  const gezien = new Set();
  for (const pad of stad.inhoud) {
    if (!geldigInhoudPad(pad)) throw new Error(`Ongeldig inhoudspad in stad.json: ${pad}`);
    if (gezien.has(pad)) continue;
    gezien.add(pad);
    const data = await leesJson(pad);
    if (data == null) throw new Error(`Inhoudsbestand ontbreekt of is onleesbaar: ${pad}`);
    delen.push({ pad, data });
  }
  const { stad: vol, fouten } = samenvoegenStad(stad, delen);
  if (fouten.length) console.warn('stad.inhoud waarschuwingen:', fouten.join('; '));
  return vol;
}

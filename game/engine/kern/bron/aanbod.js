// Het aanbod: de landen, steden, spellen en uitbreidingen die de maker van het spel heeft goedgekeurd. Eén klein bestand in de repository (aanbod.json), dat het spel
// zelf ophaalt: een commit daar werkt zonder nieuwe versie van het spel. Het zegt alleen wat er is en waar het pakket staat; ophalen, nakijken en
// bewaren doet het gewone pakketwerk (updates.js), en de versie komt uit het pakket zelf. Wat hier binnenkomt is tekst van buiten: nooit html.
import { leesAdres } from './adres.js';
import { geldigId } from './nakijken.js';

/** waar het aanbod staat: eerst de repository zelf (meteen na een push), dan de kopie die tools/site.mjs op de site zet */
export const AANBOD = [
  'https://raw.githubusercontent.com/jwhengeveld/openworld-engine/main/aanbod.json',
  'https://jwhengeveld.github.io/openworld-engine/aanbod.json',
];
export const AANBODGRENS = { bytes: 262144, aantal: 400 };
const SLEUTEL = 'opencity-aanbod',
  VERS = 10 * 60e3, // zo lang vragen we het niet opnieuw
  /** de soorten die deze versie kent, met de lijst waar ze in komen */
  SOORTEN = { land: 'landen', stad: 'steden', spel: 'spellen', uitbreiding: 'uitbreidingen' };
const leeg = () => Object.fromEntries(Object.values(SOORTEN).map(l => [l, []]));

const kort = (t, n) => (typeof t === 'string' ? t.replace(/\p{C}/gu, '').trim().slice(0, n) : ''),
  perTaal = o =>
    Object.fromEntries(
      Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {})
        .filter(([c, v]) => /^[a-z]{2}$/.test(c) && kort(v, 300))
        .slice(0, 12)
        .map(([c, v]) => [c, kort(v, 300)])
    );

/** het adres van een pakket zoals het in het aanbod mag staan: eigenaar/naam (met @label) of een map met https (bron/adres.js); anders '' */
function pakketAdres(v) {
  const t = kort(v, 400);
  try {
    if (!t || t !== v || /[<>"'\s]/.test(t)) return '';
    return leesAdres(t).length ? t : '';
  } catch {
    return '';
  }
}

/**
 * Kijkt het ingelezen aanbod na. Geeft { landen, steden, spellen, uitbreidingen, fouten, overgeslagen }; elk ding is { id, soort, naam, regio, beschrijving,
 * beschrijvingen, pakket, volwassen }. Een regel die niet deugt valt weg (met een reden in `fouten`), de rest blijft bruikbaar. Een regel van een soort
 * die deze versie niet kent wordt overgeslagen zonder fout: zo breekt een ouder spel niet als er later een soort bijkomt. Deugt het geheel
 * niet, dan zijn beide lijsten leeg.
 */
export function kijkAanbod(j) {
  const uit = { ...leeg(), fouten: [], overgeslagen: 0 };
  if (!j || typeof j !== 'object' || Array.isArray(j) || j.formaat !== 1) return (uit.fouten.push('formaat'), uit);
  const L = j.pakketten ?? [],
    gezien = new Set();
  if (!Array.isArray(L)) return (uit.fouten.push('pakketten'), uit);
  for (const [i, q] of L.slice(0, AANBODGRENS.aantal).entries()) {
    const waar = `pakketten[${i}]`,
      lijst = Object.hasOwn(SOORTEN, q?.soort) ? SOORTEN[q.soort] : '';
    if (!lijst) {
      if (typeof q?.soort === 'string' && /^[a-z]{2,20}$/.test(q.soort)) uit.overgeslagen++;
      else uit.fouten.push(`${waar}: soort`);
      continue;
    }
    const ding = {
      id: kort(q.id, 40),
      soort: q.soort,
      naam: kort(q.naam, 60),
      regio: kort(q.regio, 60),
      beschrijving: kort(q.beschrijving, 300),
      beschrijvingen: perTaal(q.beschrijvingen),
      pakket: pakketAdres(q.pakket),
      volwassen: q.volwassen === true, // alleen te zien met het kinderslot eraf (kern/slot.js)
    };
    if (!geldigId(ding.id) || ding.id !== q.id) uit.fouten.push(`${waar}: id`);
    else if (gezien.has(`${ding.soort}:${ding.id}`)) uit.fouten.push(`${waar}: dubbel`);
    else if (!ding.naam) uit.fouten.push(`${waar}: naam`);
    else if (!ding.pakket) uit.fouten.push(`${waar}: pakket`);
    else if (/[<>]/.test([ding.naam, ding.regio, ding.beschrijving, ...Object.values(ding.beschrijvingen)].join('')))
      uit.fouten.push(`${waar}: opmaak`);
    else {
      gezien.add(`${ding.soort}:${ding.id}`);
      uit[lijst].push(ding);
    }
  }
  if (L.length > AANBODGRENS.aantal) uit.fouten.push('pakketten: te veel');
  return uit;
}

/** wat er uit het aanbod nog niet op dit apparaat staat; `er` zijn de id's die er al zijn */
export const nogNiet = (lijst, er) => {
  const heeft = new Set(er);
  return lijst.filter(d => !heeft.has(d.id));
};

/** staat het aanbod op deze site uit? Een starter met pakketlijst 'uit' (site/bronnen) toont geen lijsten van buiten */
export const aanbodUit = (doc = globalThis.document) =>
  doc?.querySelector?.('meta[name=pakketlijst]')?.content === 'uit';

/** de adressen om te proberen. Om te testen mag ?aanbod= of <meta name="aanbod"> een ander adres geven, maar alleen op de eigen host of de eigen computer */
export function aanbodAdressen(loc = globalThis.location, doc = globalThis.document) {
  const eigen =
    new URLSearchParams(loc?.search || '').get('aanbod') || doc?.querySelector?.('meta[name=aanbod]')?.content;
  if (eigen)
    try {
      const u = new URL(eigen, loc.href);
      if (u.origin === loc.origin || ['localhost', '127.0.0.1'].includes(u.hostname)) return [u.href];
    } catch {}
  return AANBOD;
}

const kast = {
  lees() {
    try {
      return JSON.parse(localStorage.getItem(SLEUTEL));
    } catch {
      return null;
    }
  },
  zet(v) {
    try {
      localStorage.setItem(SLEUTEL, JSON.stringify(v));
    } catch {}
  },
};
/** haalt één adres op als tekst, met een grens aan de grootte en zonder gegevens van de speler */
async function haalTekst(adres) {
  const r = await fetch(adres, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout?.(9000),
  });
  if (!r.ok) throw new Error(String(r.status));
  const lezer = r.body.getReader(),
    delen = [];
  for (let n = 0; ;) {
    const { done, value } = await lezer.read();
    if (done) break;
    if ((n += value.length) > AANBODGRENS.bytes) {
      lezer.cancel().catch(() => {});
      throw new Error('te groot');
    }
    delen.push(value);
  }
  return new TextDecoder().decode(await new Blob(delen).arrayBuffer());
}

/**
 * Het aanbod van nu: { landen, steden, spellen, uitbreidingen, oud, fout }. Lukt ophalen niet (geen net, een kapot bestand), dan komt het vorige antwoord terug met
 * `oud`, en is dat er niet, dan lege lijsten met `fout`. Gooit nooit: zonder aanbod werkt alles gewoon door.
 */
export async function haalAanbod({
  adressen = aanbodAdressen(),
  opslag = kast,
  haal = haalTekst,
  nu = Date.now(),
} = {}) {
  const uit = v => Object.fromEntries(Object.values(SOORTEN).map(l => [l, v[l] || []]));
  if (aanbodUit()) return leeg();
  const oud = opslag.lees(),
    past = oud?.adres === adressen[0] && Array.isArray(oud.steden) && Array.isArray(oud.spellen);
  // een antwoord van een vorige versie kent de landen nog niet: dan opnieuw vragen
  if (past && oud.landen && nu - oud.t < VERS && nu >= oud.t) return uit(oud);
  // ?offline (toetsen): niets van het net, alleen wat er al bewaard was
  if (new URLSearchParams(globalThis.location?.search || '').has('offline')) adressen = [];
  for (const adres of adressen)
    try {
      const k = kijkAanbod(JSON.parse(await haal(adres)));
      if (k.fouten.length) console.warn('[aanbod]', k.fouten.join('; '));
      if (k.fouten[0] === 'formaat') continue;
      opslag.zet({ t: nu, adres: adressen[0], ...uit(k) });
      return uit(k);
    } catch (e) {
      console.warn('[aanbod]', adres, e?.message || e);
    }
  return past ? { ...uit(oud), oud: true } : { ...leeg(), fout: true };
}

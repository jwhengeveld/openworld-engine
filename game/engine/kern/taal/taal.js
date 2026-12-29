// De taal van de speler. Elk onderdeel (de engine, een spel, een stad) heeft een map taal/ met nl.js, en.js, de.js en fr.js, en een index.js die
// zijn eigen t() maakt: export const t = maakTaal('race', nl, import.meta.url). Nederlands is de bron en de terugval en zit altijd in het spel;
// van de andere talen wordt alleen de gekozen opgehaald. Uitleg voor makers: docs/TAAL.md.
// t() mag niet bovenin een module staan (de taal is dan nog niet binnen): gebruik een functie of een getter.
import { roep } from '../haken.js';

/** de talen van het spel, elk met zijn eigen naam. Een taal erbij: een regel hier en een catalogus per map taal/ */
export const TALEN = { nl: 'Nederlands', en: 'English', de: 'Deutsch', fr: 'Français' };
/** talen waarin alles vertaald is. Alleen die staan in de taalkeuze en volgen vanzelf de browser; een andere werkt met ?taal= en leent de rest van het Engels */
export const KLAAR = ['nl', 'en'];
/** mag het spel de taal van de browser volgen? */
export const VOLG_BROWSER = true;

const KEUZE = 'openworld-taal',
  R = new Map(), // naam van het onderdeel -> { naam, nl, woorden, hier }
  bezig = new Set();
let nu = 'nl';

const kan = c =>
  typeof c === 'string' && Object.hasOwn(TALEN, c.slice(0, 2).toLowerCase()) ? c.slice(0, 2).toLowerCase() : null;
const bewaard = () => {
  try {
    return localStorage.getItem(KEUZE);
  } catch {
    return null;
  }
};
/** ?taal=, dan de eigen keuze, dan de browser */
function kies() {
  const vraag = new URLSearchParams(globalThis.location?.search || '').get('taal');
  // een bewaarde taal die nog niet af is telt niet: dan stonden er losse Franse woorden tussen het Engels
  const eigen = kan(vraag) || KLAAR.find(c => c === kan(bewaard()));
  if (eigen || !VOLG_BROWSER) return eigen || 'nl';
  const L = globalThis.navigator?.languages || [];
  // wie een taal spreekt die er nog niet is, leest eerder Engels dan Nederlands
  return L.map(kan).find(c => KLAAR.includes(c)) || (L.length ? 'en' : 'nl');
}
/* een hulpdraad heeft geen adresbalk en geen opslag: die krijgt de taal mee als naam, new Worker(adres, { name: taal() }) */
if (globalThis.document) nu = kies();
else if (globalThis.WorkerGlobalScope) nu = kan(globalThis.name) || 'nl';

/** in de ontwikkelstand (je eigen computer) hoort de maker het als er iets ontbreekt, elk ding één keer */
const ONTWIKKEL = /^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname || ''),
  gemeld = new Set();
const meld = z => {
  if (!ONTWIKKEL || gemeld.has(z)) return;
  gemeld.add(z);
  console.warn('taal:', z);
};

/** { a: { b: 'x' } } wordt { 'a.b': 'x' }; een meervoud ({ one, other }) en een lijst blijven heel */
export function plat(o, voor = '', uit = {}) {
  for (const k in o) {
    const v = o[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && !('other' in v)) plat(v, voor + k + '.', uit);
    else uit[voor + k] = v;
  }
  return uit;
}

async function laad(w, taal) {
  if (taal === 'nl') return void (w.woorden = w.nl);
  const haal = async c => {
    try {
      if (typeof w.hier !== 'object') return plat((await import(new URL(`./${c}.js`, w.hier).href)).default);
      return w.hier[c] ? plat((await w.hier[c]()).default) : {};
    } catch (e) {
      meld(`${w.naam} heeft geen ${c} (${e.message})`);
      return {};
    }
  };
  // een taal die nog niet af is leent van het Engels, en dat weer van het Nederlands
  const [eigen, engels] = await Promise.all([haal(taal), KLAAR.includes(taal) ? {} : haal('en')]);
  if (nu === taal) w.woorden = { ...engels, ...eigen };
}
const start = w => {
  const p = laad(w, nu).finally(() => bezig.delete(p));
  bezig.add(p);
};
/** wacht tot de teksten van alle onderdelen binnen zijn. main.js doet dit vlak voor het spel begint */
export async function taalKlaar() {
  const wil = globalThis.document ? kies() : nu;
  if (wil !== nu) {
    nu = wil;
    for (const w of R.values()) start(w);
  }
  while (bezig.size) await Promise.all(bezig);
  if (globalThis.document) {
    document.documentElement.lang = nu;
    vulPagina();
  }
}

const vul = (s, met) =>
  s.includes('{')
    ? s.replace(/\{(\w+)(?::(\w+))?\}/g, (heel, k, vorm) =>
        met && k in met ? (vorm && VORM[vorm] ? VORM[vorm](met[k]) : String(met[k])) : heel
      )
    : s;

/** een waarde uit een catalogus als tekst: het goede meervoud, met alles ingevuld */
export function vulTekst(v, met) {
  if (v && typeof v === 'object') v = v[meervoud(met?.n ?? 0)] ?? v.other ?? '';
  return vul(String(v), met);
}

function zoek(w, k) {
  if (w.woorden && Object.hasOwn(w.woorden, k)) return w.woorden[k];
  if (nu !== 'nl')
    meld(w.woorden ? `${w.naam}: ${k} ontbreekt in ${nu}` : `${w.naam}: ${k} gevraagd voor de taal binnen was`);
  if (Object.hasOwn(w.nl, k)) return w.nl[k];
  meld(`${w.naam}: ${k} bestaat niet`);
  return k;
}

/**
 * Meldt een onderdeel aan en geeft zijn t(). `hier` is import.meta.url, of per taal hoe ze binnenkomt: { en: () => import('./en.js') }. Dat laatste is nodig
 * voor een stad of spel dat ook als pakket uitgaat: pakketcode draait uit het geheugen en heeft geen adres om naast te zoeken.
 * t('kop'), t('nog', { n: 3 }). In een tekst staat {n}, of {n:getal}, {d:afstand}, {e:geld}.
 * Een meervoud is { one: '{n} punt', other: '{n} punten' } en kiest op `n`. t.lijst('grappen') geeft een lijst; die mag per taal anders zijn.
 */
export function maakTaal(naam, nl, hier) {
  const w = { naam, nl: plat(nl), woorden: null, hier };
  R.set(naam, w);
  if (nu === 'nl') w.woorden = w.nl;
  else start(w);
  const t = (k, met) => vulTekst(zoek(w, k), met);
  t.lijst = k => {
    const v = zoek(w, k);
    return Array.isArray(v) ? v : [];
  };
  /** alle teksten onder één kop als { kort: tekst }, onthouden tot de taal wisselt. Voor wat elk beeld nodig is */
  t.groep = kop => {
    if (w.van !== w.woorden) ((w.van = w.woorden), (w.groepen = {}));
    return (w.groepen[kop] ||= Object.fromEntries(
      Object.keys(w.nl)
        .filter(k => k.startsWith(kop + '.'))
        .map(k => [k.slice(kop.length + 1), t(k)])
    ));
  };
  /** bestaat deze sleutel? Voor teksten bij gegevens, zoals t('auto.' + id) */
  t.heeft = k => Object.hasOwn(w.nl, k) || !!(w.woorden && Object.hasOwn(w.woorden, k));
  return t;
}

/** de taal van dit moment: 'nl', 'en', 'de' of 'fr' */
export const taal = () => nu;

/** wisselt zonder opnieuw te laden: haalt de teksten, vult de pagina en roept haak('taal'). Wie tekst bewaart of tekent vernieuwt die daar */
export async function zetTaal(code) {
  const c = kan(code);
  if (!c) return false;
  try {
    localStorage.setItem(KEUZE, c);
  } catch {}
  const u = globalThis.location && new URL(location.href);
  if (u?.searchParams.has('taal')) {
    u.searchParams.delete('taal'); // anders wint het adres het na opnieuw laden weer van de keuze
    history.replaceState(null, '', u);
  }
  if (c === nu) return true;
  nu = c;
  for (const w of R.values()) start(w);
  while (bezig.size) await Promise.all(bezig);
  document.documentElement.lang = nu;
  vulPagina();
  roep('taal', nu);
  return true;
}

// ---- getallen, afstanden, geld, tijd en opsommingen zoals de taal ze schrijft
const F = new Map(),
  vorm = (soort, opties) => {
    const k = nu + soort + JSON.stringify(opties);
    let f = F.get(k);
    if (!f) F.set(k, (f = new Intl[soort](nu === 'en' ? 'en-GB' : nu, opties)));
    return f;
  };
const meervoud = n => vorm('PluralRules', {}).select(+n || 0);
/** 1234.5 → 1234,5 (nl), 1234.5 (en); d is het aantal cijfers achter de komma, duizendtallen pas gescheiden met `groep` */
export const getal = (n, d = 0, groep = false) =>
  vorm('NumberFormat', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: groep }).format(n);
/** het teken voor de decimalen: 0:04,5 en 0:04.5 */
export const komma = () => (nu === 'en' ? '.' : ',');
/** 240 m of 1,3 km */
export const afstand = m => (m == null ? '' : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${getal(m / 1000, 1)} km`);
/** hele euro's zoals het spel ze schrijft: € 5 (nl), €5 (en), 5 € (de, fr) */
export const geld = n => (nu === 'nl' ? `€ ${n}` : nu === 'en' ? `${n < 0 ? '-' : ''}€${Math.abs(n)}` : `${n}\u00a0€`);
/** het stuk achter een rangnummer: 3e, 3rd, 3., 3e */
export const rang = n =>
  nu === 'de'
    ? '.'
    : nu === 'fr'
      ? n === 1
        ? 'er'
        : 'e'
      : nu === 'en'
        ? { one: 'st', two: 'nd', few: 'rd' }[vorm('PluralRules', { type: 'ordinal' }).select(n)] || 'th'
        : 'e';
/** km/u heet in de andere talen km/h */
export const KMU = () => (nu === 'nl' ? 'km/u' : 'km/h');
/** een snelheid in hele km per uur, met eenheid */
export const snelheid = v => `${Math.round(v)} ${KMU()}`;
export const datum = (d, opties = { day: 'numeric', month: 'long' }) => vorm('DateTimeFormat', opties).format(d);
/** a, b en c; met 'disjunction' a, b of c */
export const opsomming = (L, type = 'conjunction') => vorm('ListFormat', { type }).format(L);
const VORM = { getal, getal1: n => getal(n, 1), afstand, geld, snelheid };

// ---- vaste tekst in de pagina
const bron = new WeakMap(), // wat er in het Nederlands stond
  /** het stuk tekst van een element: staat er een invoerveld of iets anders naast, dan blijft dat staan */
  stuk = e => [...e.childNodes].find(n => n.nodeType === 3 && n.data.trim());
/** data-tekst="kop", of data-tekst="race:kop" van een ander onderdeel dan de engine */
const uitPagina = (s, terug) => {
  const i = s.indexOf(':'),
    w = R.get(i < 0 ? 'engine' : s.slice(0, i)),
    k = s.slice(i + 1);
  if (!w || nu === 'nl') return terug;
  const v = w.woorden?.[k];
  if (typeof v !== 'string') meld(`pagina: ${s} ontbreekt in ${nu}`);
  return typeof v === 'string' ? v : terug;
};
/**
 * Vult data-tekst, data-tekst-html (met opmaak uit de eigen catalogus) en data-tekst-attr="aria-label:sleutel;title:sleutel".
 * De Nederlandse tekst staat in de html zelf en komt terug als de speler weer Nederlands kiest.
 */
export function vulPagina(wortel = document) {
  for (const e of wortel.querySelectorAll('[data-tekst],[data-tekst-html],[data-tekst-attr]')) {
    const { tekst: s, tekstHtml, tekstAttr } = e.dataset;
    let b = bron.get(e);
    if ((b?.taal || 'nl') === nu) continue; // al gevuld: wat het spel er intussen neerzette blijft staan
    if (!b) bron.set(e, (b = { n: s && stuk(e), h: tekstHtml && e.innerHTML, a: {} }));
    b.taal = nu;
    if (b.n) {
      b.d ??= b.n.data;
      b.n.data = b.d.replace(b.d.trim(), () => uitPagina(s, b.d.trim()));
    } else if (tekstHtml) e.innerHTML = uitPagina(tekstHtml, b.h);
    for (const q of tekstAttr?.split(';') || []) {
      const i = q.indexOf(':'),
        a = q.slice(0, i).trim();
      b.a[a] ??= e.getAttribute(a) || '';
      e.setAttribute(a, uitPagina(q.slice(i + 1).trim(), b.a[a]));
    }
  }
}

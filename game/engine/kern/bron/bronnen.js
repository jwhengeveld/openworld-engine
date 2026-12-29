// Weet voor elk bestand van het spel uit welke bron het komt (bronnen.json) en haalt het daar, met de volgende bron als uitwijk.
// Zonder bronnen.json gebeurt hier niets en komt alles gewoon van de eigen host.
import { controlegetal } from './nakijken.js';

const WORTEL = new URL('../../../', import.meta.url).href; // de map waar index.html van het spel staat
let S = null; // { delen, bronnen, opslag, wacht, fetch, lopend }
let bezigP = null;

/** het basisadres van een bron uit bronnen.json. soort: 'pages' of 'adres' (adres), 'jsdelivr' en 'raw' (repo, label, map), 'eigen' */
export function bronAdres(b, eigen = WORTEL) {
  const map = (b.map || '').replace(/^\/|\/$/g, '') + (b.map ? '/' : '');
  if (b.soort === 'eigen') return eigen;
  if (b.soort === 'jsdelivr') return `https://cdn.jsdelivr.net/gh/${b.repo}@${b.label}/${map}`;
  if (b.soort === 'raw') return `https://raw.githubusercontent.com/${b.repo}/${b.label}/${map}`;
  if (b.adres) return b.adres.replace(/\/?$/, '/');
  throw new Error(`onbekende bron: ${b.soort}`);
}

/** neemt bronnen.json in gebruik; `opslag` heeft lees(pad, hash) en zet(pad, hash, bytes) */
export function zetBronnen(j, opslag = null) {
  if (!j) return void (S = null);
  if (j.formaat !== 1 || !Array.isArray(j.delen)) throw new Error('bronnen.json klopt niet');
  const bronnen = new Map(
    Object.entries(j.bronnen).map(([naam, b]) => [
      naam,
      { naam, basis: bronAdres(b), wortel: b.wortel || '', fouten: 0, straf: 0, laatst: 0 },
    ])
  );
  S = {
    bronnen,
    opslag,
    fetch: globalThis.fetch.bind(globalThis), // begin.js legt er daarna een laag overheen die hier weer uitkomt
    wacht: j.wacht || 6000,
    lopend: new Map(),
    // het langste pad eerst: 'steden/x/' gaat voor '' (de engine)
    delen: j.delen
      .map(d => ({ ...d, bronnen: d.bronnen.map(n => bronnen.get(n)).filter(Boolean), P: null }))
      .sort((a, b) => b.pad.length - a.pad.length),
  };
}

/** het pad binnen het spel van een adres, of null als het ergens anders heen gaat */
export function padVan(url) {
  try {
    const u = new URL(url, WORTEL);
    u.search = u.hash = '';
    return u.href.startsWith(WORTEL) ? decodeURIComponent(u.href.slice(WORTEL.length)) : null;
  } catch {
    return null;
  }
}
const deelVan = pad => S?.delen.find(d => pad.startsWith(d.pad) && d.mappen.some(m => pad.startsWith(d.pad + m)));
/** komt dit bestand uit een bron? Dan bewaren de bronnen het zelf, met het controlegetal */
export const uitBron = url => {
  const p = S && padVan(url);
  return !!p && !!deelVan(p);
};

/** alle lijsten die nu geladen zijn: [{ pad, regels }], om op te ruimen wat er niet meer in staat */
export const lijsten = async () =>
  S
    ? Promise.all(
        S.delen.map(async d => ({ pad: d.pad, lijst: d.lijst, hash: d.hash, regels: await d.P?.catch(() => null) }))
      )
    : [];

function lijstVan(d) {
  return (d.P ||= (async () => {
    const uit = await S.opslag?.lees(d.lijst, d.hash);
    if (uit) return JSON.parse(new TextDecoder().decode(uit));
    const r = await S.fetch(new URL(d.lijst, WORTEL));
    if (!r.ok) throw new Error(`${d.lijst} ${r.status}`);
    const b = new Uint8Array(await r.arrayBuffer());
    S.opslag?.zet(d.lijst, d.hash, b);
    return JSON.parse(new TextDecoder().decode(b));
  })().catch(e => {
    d.P = null;
    throw e;
  }));
}

/** eerst de bronnen die het doen; wie net faalde schuift een tijdje naar achteren */
const opVolgorde = (L, nu = Date.now()) => [...L].sort((a, b) => (a.straf > nu) - (b.straf > nu));
function mislukt(b, status) {
  b.fouten++;
  if (status === 429 || status === 403) b.straf = Date.now() + 6e5;
  else if (b.fouten >= 3) b.straf = Date.now() + 6e4;
}

/**
 * Haalt één bestand van één bron. Geeft op als de bron `wacht` ms helemaal stil is (op een trage lijn komt er bij een ander bestand nog wel
 * iets binnen, dan is de bron niet stuk), of als het bestand na een kwart minuut nog druppelt.
 */
async function vanEen(b, pad, [grootte, hash], wacht, tel) {
  const af = new AbortController(),
    t0 = performance.now();
  let n = 0,
    mijn = t0; // wanneer dit bestand zelf voor het laatst iets kreeg
  const klok = setInterval(
    () => {
      const nu = performance.now(),
        t = nu - t0;
      if (nu - Math.max(t0, b.laatst) > wacht || nu - mijn > wacht * 3 || (t > wacht * 2.5 && n < t * 2))
        af.abort(new Error('te traag'));
    },
    Math.min(500, wacht / 4)
  );
  try {
    const r = await S.fetch(b.basis + pad.slice(b.wortel.length), {
      signal: af.signal,
      cache: S.opslag ? 'no-store' : 'default', // het staat straks in onze eigen opslag, niet ook nog in die van de browser
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!r.ok) throw Object.assign(new Error(String(r.status)), { status: r.status });
    b.laatst = performance.now();
    const uit = new Uint8Array(grootte),
      rd = r.body.getReader();
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      if (n + value.length > grootte) throw new Error('groter dan de lijst zegt');
      uit.set(value, n);
      n += value.length;
      mijn = b.laatst = performance.now();
      tel?.(value.length);
    }
    if (n !== grootte) throw new Error('kleiner dan de lijst zegt');
    const h = await controlegetal(uit);
    if (h && !h.startsWith(hash)) throw new Error('een andere versie');
    b.fouten = b.straf = 0;
    return uit;
  } catch (e) {
    af.abort();
    if (n) tel?.(-n);
    mislukt(b, e.status);
    throw e;
  } finally {
    clearInterval(klok);
  }
}

async function zoek(d, pad, regel, tel) {
  const bewaard = await S.opslag?.lees(pad, regel[1]);
  if (bewaard) {
    tel?.(bewaard.length, true);
    return bewaard;
  }
  let laatste;
  // de tweede keer met meer geduld: misschien is niet de bron traag, maar de verbinding
  for (const wacht of [S.wacht, S.wacht * 4])
    for (const b of opVolgorde(d.bronnen)) {
      if (b.wortel && !pad.startsWith(b.wortel)) continue;
      try {
        const uit = await vanEen(b, pad, regel, wacht, tel);
        S.opslag?.zet(pad, regel[1], uit);
        return uit;
      } catch (e) {
        laatste = e;
        if (globalThis.navigator?.onLine === false) break;
      }
    }
  console.warn(`[bronnen] ${pad} lukt nergens:`, laatste?.message);
  return null;
}

/**
 * Een bestand uit de opslag of de bronnen, of null als het daar niet staat (dan is de eigen host aan de beurt).
 * tel(n, bewaard) telt mee wat er binnenkomt; n is negatief als een halve poging vervalt.
 */
export async function haalUitBron(url, tel) {
  const pad = S && padVan(url),
    d = pad && deelVan(pad);
  if (!d) return null;
  let regel;
  try {
    const L = await lijstVan(d);
    if (Object.hasOwn(L, pad.slice(d.pad.length))) regel = L[pad.slice(d.pad.length)];
  } catch (e) {
    console.warn('[bronnen]', e.message);
  }
  if (!regel) return null;
  const loopt = S.lopend.get(pad);
  if (loopt) {
    loopt.samen = true; // wie het krijgt mag er zelf in werken, dus ieder een eigen kopie
    return loopt.p.then(b => b && (tel?.(b.length, true), b.slice()));
  }
  const q = { samen: false, p: zoek(d, pad, regel, tel).finally(() => S.lopend.delete(pad)) };
  S.lopend.set(pad, q);
  return q.p.then(b => (q.samen && b ? b.slice() : b));
}

/** een hulpdraad heeft geen pagina om het in te lezen: het merkteken ?bron in het adres zegt dat bronnen.json er is */
export const metBron = url => (uitBron(url) ? url + '?bron' : url);
/** laadt bronnen.json in een hulpdraad, de eerste keer dat er een adres met ?bron langskomt */
export async function zorgVoorBronnen(url, opslag) {
  if (S || !/\?bron$/.test(url)) return;
  await (bezigP ||= (async () => {
    const r = await fetch(new URL('bronnen.json', WORTEL));
    if (r.ok) zetBronnen(await r.json(), opslag);
  })().catch(e => console.warn('[bronnen]', e.message)));
}

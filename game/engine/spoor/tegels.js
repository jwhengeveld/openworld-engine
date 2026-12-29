// Haalt de omgeving langs het spoor op, vak voor vak, rechtstreeks bij open diensten en alleen in de browser van de speler.
// Wat binnen is blijft op zijn eigen toestel staan: dezelfde rit nog eens vraagt niets meer. Geen sleutel, geen account, geen eigen server.
// Eerst de topografische kaart van het Kadaster (PDOK), lukt dat niet dan OpenFreeMap, en anders een verzonnen polder. De trein rijdt altijd door.
import { mvt } from '../maak/lezers.js';
import { naarRd, vanRd } from '../maak/bronnen.js';
import { VAK, hoekVan, leesTop10, leesWereld, verzin } from './bronnen.js';

const PDOK = (k, r) => `https://api.pdok.nl/kadaster/brt-top10nl/ogc/v1/tiles/NetherlandsRDNewQuad/9/${r}/${k}?f=mvt`,
  WERELD = 'https://tiles.openfreemap.org/planet',
  WIL10 = new Set([
    'terrein_vlak', 'waterdeel_vlak', 'waterdeel_lijn', 'wegdeel_vlak', 'wegdeel_hartlijn', 'gebouw_vlak', 'gebouw_punt',
    'inrichtingselement_lijn', 'inrichtingselement_punt',
  ]), // prettier-ignore
  WILW = new Set(['landcover', 'landuse', 'water', 'waterway', 'transportation', 'building']),
  /** hooguit zoveel verzoeken tegelijk, en zoveel vakken blijven bewaard (ongeveer 100 KB per vak) */
  TEGELIJK = 3,
  BEWAAR = 600;
/** wat er deze keer is opgehaald, voor wie het wil weten */
export const teller = { verzoeken: 0, bytes: 0, uitOpslag: 0, verzonnen: 0, wereld: 0 };

// ---- opslag op het toestel
let db = null;
const opslag = () =>
  (db ||= new Promise(goed => {
    try {
      const v = indexedDB.open('spoor-land', 1);
      v.onupgradeneeded = () => v.result.createObjectStore('vak').createIndex('t', 't');
      v.onsuccess = () => goed(v.result);
      v.onerror = v.onblocked = () => goed(null);
    } catch {
      goed(null);
    }
  }));
const vraag = (soort, f) =>
  opslag().then(
    d =>
      d &&
      new Promise(goed => {
        try {
          const v = f(d.transaction('vak', soort).objectStore('vak'));
          v.onsuccess = () => goed(v.result);
          v.onerror = () => goed(null);
        } catch {
          goed(null);
        }
      })
  );
const pers = async (b, soort) =>
  new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new soort('gzip'))).arrayBuffer());
async function uitOpslag(naam) {
  const o = await vraag('readonly', s => s.get(naam));
  if (!o) return null;
  try {
    return o.z ? await pers(o.b, DecompressionStream) : o.b;
  } catch {
    return null;
  }
}
let geteld = false;
async function inOpslag(naam, b) {
  const z = typeof CompressionStream === 'function';
  const o = { b: z ? await pers(b, CompressionStream) : b, z, t: Date.now() };
  await vraag('readwrite', s => s.put(o, naam));
  if (geteld) return;
  geteld = true;
  /* één keer per rit opruimen: het oudste gaat eerst weg */ const n = await vraag('readonly', s => s.count());
  if (n > BEWAAR)
    await vraag('readwrite', s => {
      let weg = n - BEWAAR + 60;
      const c = s.index('t').openCursor();
      c.addEventListener('success', () => {
        if (c.result && weg-- > 0) {
          c.result.delete();
          c.result.continue();
        }
      });
      return c;
    });
}

// ---- het net op, met geduld
const wacht = ms => new Promise(g => setTimeout(g, ms));
let bezig = 0;
const rij = [];
const plek = () =>
  bezig < TEGELIJK ? (bezig++, Promise.resolve()) : new Promise(g => rij.push(g)).then(() => void bezig++);
const vrij = () => {
  bezig--;
  rij.shift()?.();
};
/** per dienst: tot wanneer we hem met rust laten nadat hij niet antwoordde */
const rust = { pdok: 0, wereld: 0 },
  mis = { pdok: 0, wereld: 0 };
async function haal(dienst, url, keer = 3) {
  for (let i = 0; i < keer; i++) {
    if (Date.now() < rust[dienst]) return null;
    await plek();
    let na = 0;
    try {
      const st = new AbortController(),
        t = setTimeout(() => st.abort(), 9000 + i * 6000);
      teller.verzoeken++;
      const r = await fetch(url, { signal: st.signal }).finally(() => clearTimeout(t));
      if (r.ok || r.status === 404 || r.status === 204) {
        const b = r.status === 200 ? new Uint8Array(await r.arrayBuffer()) : new Uint8Array(0);
        teller.bytes += +r.headers.get('content-length') || b.length;
        mis[dienst] = 0;
        return b;
      }
      na = +r.headers.get('retry-after') || 0;
    } catch {
      /* geen verbinding, of te traag */
    } finally {
      vrij();
    }
    if (++mis[dienst] >= 5) {
      rust[dienst] = Date.now() + 120e3;
      mis[dienst] = 0;
      return null;
    }
    await wacht(Math.min(30e3, na ? na * 1000 : 1500 * 3 ** i) * (0.8 + Math.random() * 0.4));
  }
  return null;
}
/** bytes uit de opslag of van het net */
async function stuk(naam, dienst, url) {
  const b = await uitOpslag(naam);
  if (b) {
    teller.uitOpslag++;
    return b;
  }
  const n = await haal(dienst, await url());
  if (n) inOpslag(naam, n).catch(() => {});
  return n;
}
/** de tweede dienst zet zijn kaart elke week in een nieuwe map; waar die staat vragen we één keer */
let map = null;
const wereldMap = () =>
  (map ||= haal('wereld', WERELD, 2).then(b => {
    const u = b?.length ? JSON.parse(new TextDecoder().decode(b)).tiles?.[0] : null;
    if (!u) map = null;
    return /^https:\/\/tiles\.openfreemap\.org\//.test(u || '') ? u : null;
  }));
const N14 = 2 ** 14;
async function wereld(k, r) {
  const [x0, y0] = hoekVan(k, r),
    T = new Set();
  for (const u of [0.001, 0.5, 0.999])
    for (const v of [0.001, 0.5, 0.999]) {
      const [la, lo] = vanRd(x0 + VAK * u, y0 + VAK * v),
        s = Math.sin((la * Math.PI) / 180);
      T.add(
        Math.floor(((lo + 180) / 360) * N14) +
          ',' +
          Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N14)
      );
    }
  let uit;
  for (const t of T) {
    const [x, y] = t.split(',').map(Number),
      b = await stuk(`w14/${x}/${y}`, 'wereld', async () => {
        const u = await wereldMap();
        return u ? u.replace('{z}', 14).replace('{x}', x).replace('{y}', y) : 'about:blank';
      });
    if (!b) return null;
    if (!b.length) continue;
    uit = leesWereld(
      mvt(b, WILW),
      (u, v) => {
        const lo = ((x + u) / N14) * 360 - 180,
          la = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + v)) / N14))) * 180) / Math.PI,
          p = naarRd(la, lo);
        return [Math.max(-90, Math.min(VAK + 90, p[0] - x0)), Math.max(-90, Math.min(VAK + 90, p[1] - y0))];
      },
      uit
    );
  }
  if (uit) uit.vlak.push({ t: 'gras', r: [[0, 0, VAK, 0, VAK, VAK, 0, VAK]] });
  return uit || null;
}
/** een kaartvak: { F, bron: 'kadaster' | 'wereld' | 'verzonnen' } */
export async function haalVak(k, r) {
  const b = await stuk(`t10/${r}/${k}`, 'pdok', () => PDOK(k, r)).catch(() => null);
  if (b?.length)
    try {
      const F = leesTop10(mvt(b, WIL10));
      if (F.vlak.length) return { F, bron: 'kadaster' };
    } catch {
      /* onleesbaar: door naar de volgende */
    }
  const w = await wereld(k, r).catch(() => null);
  if (w) {
    teller.wereld++;
    return { F: w, bron: 'wereld' };
  }
  teller.verzonnen++;
  return { F: verzin(k, r), bron: 'verzonnen' };
}

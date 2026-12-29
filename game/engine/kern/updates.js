// Onafhankelijke update- en stadspakketbeheerder:
// Engine (game/engine/versie.json) en steden (steden/<id>/pack.json of stad.json) worden los van elkaar gecontroleerd en bijgewerkt.
import {
  setEngineCacheVersion,
  cacheClearCity,
  cacheClearEngine,
  cityPackPut,
  cityPackMetaPut,
  cityPackList,
  cityPackDelete,
  cityPackWissel,
  cityPackGet,
  haalNet,
  IN_APP,
} from './cache.js';
import { leesAdres } from './bron/adres.js';
import { GRENZEN, kijkLijst, inhoudFout, schoneStad } from './bron/nakijken.js';

// de lichte starter haalt de zware bestanden uit openbare bronnen; dat moet geregeld zijn voordat het spel iets ophaalt
const instelling = globalThis.document?.querySelector?.('meta[name=bronnen]')?.content;
if (typeof instelling === 'string' && instelling && !IN_APP) await (await import('./bron/begin.js')).begin(instelling);

export const ENGINE_INFO = {
  engine: 'open-city-engine',
  naam: 'Openworld Engine',
  versie: '2.4.0',
  apiVersie: 2,
  minStadVersie: 1,
  tegelVersie: 1,
  platformen: ['browser', 'mac', 'win', 'android', 'switch'],
};

let infoP = null;
/** haalt één keer de versie-informatie van de engine op en bewaart die */
export function laadEngineInfo() {
  if (infoP) return infoP;
  infoP = fetch('engine/versie.json')
    .then(r => (r.ok ? r.json() : null))
    .then(j => {
      if (j && typeof j === 'object') {
        Object.assign(ENGINE_INFO, j);
        setEngineCacheVersion(ENGINE_INFO.versie);
      }
      return ENGINE_INFO;
    })
    .catch(() => ENGINE_INFO);
  return infoP;
}

/** Vergelijk semver-strings (a > b => 1, a < b => -1, gelijk => 0). */
export function vergelijkVersie(a, b) {
  const pa = String(a || '0.0.0')
    .replace(/^v/, '')
    .split('.')
    .map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0')
    .replace(/^v/, '')
    .split('.')
    .map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

/** Pas een engine-update toe: op Desktop via electron-updater, in de browser door de engine-cache te legen en te herladen. */
export async function applyEngineUpdate() {
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.installUpdate) {
    return window.NG_DESKTOP.installUpdate();
  }
  await cacheClearEngine();
  if (instelling && !IN_APP) await (await import('./bron/begin.js')).nieuweStarter();
  if (typeof location !== 'undefined') {
    const u = new URL(location.href);
    u.searchParams.set('_u', String(Date.now()));
    location.replace(u.toString());
  }
  return { ok: true };
}

/** Een stad bijwerken. Hoort hij bij het spel, dan staat de nieuwe al op de server en hoeft alleen de cache leeg; een los pakket wordt opnieuw opgehaald. */
export async function applyCityUpdate(stad, url, onProgress) {
  if (stad?._uitPakket || globalThis.NG_DESKTOP?.installCityPack) await installCityPack(url, onProgress);
  else await cacheClearCity(stad.id);
  location.reload();
}

/** Controleer of er een nieuwere engine-versie beschikbaar is (los van de stad). */
export async function checkEngineUpdate(manifestUrl = 'engine/versie.json') {
  const info = await laadEngineInfo();
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.checkUpdates) {
    try {
      await window.NG_DESKTOP.checkUpdates();
      return {
        ok: true,
        huidig: info.versie,
        bron: 'desktop',
        bericht: `Desktop-updatecontrole gestart (v${info.versie})`,
      };
    } catch {}
  }
  try {
    const sep = manifestUrl.includes('?') ? '&' : '?';
    const r = await fetch(`${manifestUrl}${sep}t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return { ok: false, huidig: info.versie, bericht: `Geen engine-manifest (${r.status})` };
    const remote = await r.json();
    const nieuwer = vergelijkVersie(remote.versie, info.versie) > 0;
    return {
      ok: true,
      updateBeschikbaar: nieuwer,
      huidig: info.versie,
      nieuw: remote.versie,
      bericht: nieuwer
        ? `Engine-update beschikbaar: v${info.versie} → v${remote.versie}`
        : `Engine is up-to-date (v${info.versie})`,
    };
  } catch {
    return { ok: false, huidig: info.versie, bericht: `Offline of geen verbinding (huidig: v${info.versie})` };
  }
}

/** Controleer of er een nieuwere versie van een stadspakket is (los van de engine). */
export async function checkCityUpdate(stad = globalThis.STAD) {
  const id = stad?.id || 'nieuwegein';
  const huidig = stad?.versie || '1.0.0';
  const url =
    stad?.updateUrl ||
    (stad?._uitPakket && (await cityPackList()).find(s => s.id === id)?.updateUrl) ||
    `steden/${id}/pack.json`;
  try {
    const sep = url.includes('?') ? '&' : '?';
    const r = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok)
      return {
        ok: true,
        updateBeschikbaar: false,
        huidig,
        id,
        bericht: `${stad?.naam || id} v${huidig} (lokaal pakket)`,
      };
    const remote = await r.json();
    const nieuwer = vergelijkVersie(remote.versie, huidig) > 0;
    return {
      ok: true,
      updateBeschikbaar: nieuwer,
      id,
      huidig,
      nieuw: remote.versie,
      url,
      bericht: nieuwer
        ? `Stadsupdate voor ${stad?.naam || id}: v${huidig} → v${remote.versie}`
        : `${stad?.naam || id} is up-to-date (v${huidig})`,
    };
  } catch {
    return { ok: false, huidig, id, bericht: `Kan stadsupdate voor ${stad?.naam || id} nu niet controleren` };
  }
}

/** haalt pack.json op bij de eerste plek die hem heeft; geeft { lijst, bases } met die plek voorop */
async function haalLijst(bases) {
  let fout;
  for (const [i, basis] of bases.entries())
    try {
      const b = await haalNet(basis + 'pack.json', { ...BUITEN, cache: 'no-store' }, grens(GRENZEN.lijst), 20000);
      return { lijst: JSON.parse(new TextDecoder().decode(b)), bases: [basis, ...bases.filter((_, k) => k !== i)] };
    } catch (e) {
      fout ||= e;
    }
  throw new Error(`daar staat geen stadspakket (${fout?.message || 'geen pack.json'})`);
}
/** naar een vreemde bron gaat niets mee behalve de vraag om het bestand */
const BUITEN = { credentials: 'omit', referrerPolicy: 'no-referrer' };
/** telt mee tijdens het ophalen en breekt af zodra er meer binnenkomt dan mag */
const grens = max => {
  let n = 0;
  return k => {
    if ((n += k) > max) throw new Error('groter dan de lijst zegt');
  };
};

/**
 * Een stad van een ander erbij zetten of bijwerken. `invoer` is het adres van een pack.json (of stad.json, of de map), of een repository als
 * eigenaar/naam@label. Alleen gegevens gaan mee, nooit code, en elk bestand wordt nagekeken (bron/nakijken.js). Wat bij de vorige versie al
 * op het apparaat stond wordt niet opnieuw opgehaald. Op Mac en Windows doet de app het zelf en schrijft hem naar userData/cities/<id>/.
 */
export async function installCityPack(invoer, onProgress) {
  const plekken = leesAdres(invoer);
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.installCityPack) {
    let fout;
    for (const b of plekken)
      try {
        return await window.NG_DESKTOP.installCityPack(b + 'pack.json');
      } catch (e) {
        fout ||= e;
      }
    throw fout;
  }
  const { lijst, bases } = await haalLijst(plekken),
    info = await laadEngineInfo(),
    k = kijkLijst(lijst, { engine: info.versie, bezet: (await gebundeld()).map(s => s.id) });
  if (k.fouten.length) throw new Error(k.fouten.slice(0, 3).join('; '));
  const { id } = k.stad,
    updateUrl = bases[0] + 'pack.json',
    oud = (await cityPackList()).find(s => s.id === id);
  if (oud && !bases.some(b => b + 'pack.json' === oud.updateUrl))
    throw new Error(`er staat al een stad "${id}" van een ander adres; haal die eerst weg`);

  // eerst alles apart binnenhalen, dan pas in één keer wisselen: valt het net halverwege uit, dan blijft de oude stad werken
  const klaarzet = `${id}~nieuw`,
    rij = [...k.bestanden],
    vol = () => new Error('er is te weinig opslagruimte in de browser');
  let gedaan = 0,
    opgehaald = 0,
    stop = false;
  const haal = async b => {
    let fout;
    for (const basis of bases)
      try {
        // niet uit de tussenopslag van de browser: daar kan nog tien minuten het bestand van de vorige versie in staan
        const buf = await haalNet(basis + b.pad, { ...BUITEN, cache: 'no-store' }, grens(b.grootte), 30000);
        opgehaald += buf.length;
        const f = await inhoudFout(b, buf);
        if (f) throw new Error(f);
        return buf;
      } catch (e) {
        fout = e;
      }
    throw fout;
  };
  const werk = async () => {
    for (let b; !stop && (b = rij.shift());) {
      let buf = b.pad !== 'stad.json' && oud?.hashes?.[b.pad] === b.hash ? await cityPackGet(id, b.pad) : null;
      if (!buf) {
        buf = await haal(b);
        if (b.pad === 'stad.json') {
          const s = schoneStad(JSON.parse(new TextDecoder().decode(buf)), id);
          if (s.fouten.length) throw new Error(s.fouten.join('; '));
          buf = new TextEncoder().encode(JSON.stringify({ ...s.stad, versie: k.stad.versie }));
        }
      }
      if (!(await cityPackPut(klaarzet, b.pad, buf))) throw vol();
      gedaan++;
      onProgress?.(gedaan, k.bestanden.length, b.pad);
    }
  };
  await cityPackDelete(klaarzet);
  try {
    const uit = await Promise.allSettled(Array.from({ length: 6 }, () => werk().finally(() => (stop = true))));
    const mis = uit.find(u => u.status === 'rejected');
    if (mis) throw mis.reason;
    if (!(await cityPackWissel(klaarzet, id))) throw vol();
  } catch (e) {
    await cityPackDelete(klaarzet);
    throw e;
  }
  await cacheClearCity(id); // tegels van de vorige versie
  const meta = {
    id,
    naam: k.stad.naam,
    regio: k.stad.regio,
    bron: 'extern',
    versie: k.stad.versie,
    beschrijving: k.stad.beschrijving,
    maker: k.stad.maker,
    licentie: k.stad.licentie,
    updateUrl,
    extern: true,
    bestandenAantal: gedaan,
    bytes: k.totaal,
    hashes: Object.fromEntries(k.bestanden.map(b => [b.pad, b.hash])),
  };
  await cityPackMetaPut(id, meta);
  return { ok: true, id, meta, opgehaald, let: k.let };
}

/** verwijdert een gedownload stadspakket, via de desktopapp of de browseropslag */
export async function removeCityPack(id) {
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.deleteCityPack) {
    return window.NG_DESKTOP.deleteCityPack(id);
  }
  return cityPackDelete(id);
}

/** de steden die bij het spel zelf horen */
async function gebundeld() {
  try {
    const r = await fetch('steden/steden.json', { cache: 'no-store' });
    return r.ok ? (await r.json()).steden || [] : [];
  } catch {
    return [];
  }
}

/** Combineer gebundelde steden (steden.json), IndexedDB-pakketten en Desktop userData-steden. */
export async function listAvailableCities() {
  const byId = new Map();
  for (const s of await gebundeld())
    if (s?.id && (!s.proef || s.id === globalThis.STAD?.id))
      byId.set(s.id, { ...s, bronPakket: s.bronPakket || 'bundel' });
  try {
    if (typeof window !== 'undefined' && window.NG_DESKTOP?.listCities) {
      const list = await window.NG_DESKTOP.listCities();
      for (const s of list || []) if (s?.id) byId.set(s.id, { ...byId.get(s.id), ...s, bronPakket: 'desktop' });
    }
  } catch {}
  try {
    const idb = await cityPackList();
    for (const s of idb) if (s?.id) byId.set(s.id, { ...byId.get(s.id), ...s, bronPakket: 'pakket' });
  } catch {}
  return [...byId.values()];
}

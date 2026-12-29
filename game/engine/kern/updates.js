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
  haalNet,
} from './cache.js';

export const ENGINE_INFO = {
  engine: 'open-city-engine',
  naam: 'Openworld Engine',
  versie: '2.3.0',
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

/** klopt het bestand met de pakketlijst? Daarin staan de eerste 16 tekens van de SHA-256 (hash) of de hele (sha256) */
async function verifySha256(bytes, expectedHex) {
  if (!expectedHex || typeof expectedHex !== 'string') return true;
  if (!globalThis.crypto?.subtle?.digest) return true;
  const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const got = [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
  if (!got.startsWith(expectedHex.trim().toLowerCase())) {
    throw new Error('een bestand is beschadigd binnengekomen');
  }
  return true;
}

/** Pas een engine-update toe: op Desktop via electron-updater, in de browser door de engine-cache te legen en te herladen. */
export async function applyEngineUpdate() {
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.installUpdate) {
    return window.NG_DESKTOP.installUpdate();
  }
  await cacheClearEngine();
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
  const url = stad?.updateUrl || `steden/${id}/pack.json`;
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

/**
 * Installeer of update een extern stadspakket (pack.json) onafhankelijk van de engine.
 * Op Mac/Windows wordt het weggeschreven naar userData/cities/<id>/ via IPC.
 * In Browser/Android wordt het opgeslagen in IndexedDB (citypacks).
 */
export async function installCityPack(manifestUrl, onProgress) {
  const url = String(manifestUrl || '').trim();
  if (!url) throw new Error('Geen pakket-URL opgegeven');
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.installCityPack) {
    return window.NG_DESKTOP.installCityPack(url);
  }
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout?.(30000) });
  if (!r.ok) throw new Error(`Kan manifest niet ophalen (${r.status})`);
  const manifest = await r.json();
  const id = String(manifest.id || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
  if (!id) throw new Error('Ongeldige stad-id in pack.json');
  if ((await gebundeld()).some(s => s.id === id)) throw new Error(`${manifest.naam || id} hoort al bij het spel`);
  if (manifest.engineMin && vergelijkVersie(manifest.engineMin, ENGINE_INFO.versie) > 0)
    throw new Error(`Deze stad heeft engine v${manifest.engineMin} nodig`);
  const basis = url.replace(/[^/]*$/, '');
  const bestanden = Array.isArray(manifest.bestanden) ? manifest.bestanden : [{ pad: 'stad.json' }];

  // eerst alles apart binnenhalen, dan pas in één keer wisselen: valt het net halverwege uit, dan blijft de oude stad werken
  let gedaan = 0;
  const klaarzet = `${id}~nieuw`;
  await cityPackDelete(klaarzet);
  try {
    for (const item of bestanden) {
      const pad = typeof item === 'string' ? item : item?.pad;
      if (!pad || pad.includes('..') || /\.m?js$/i.test(pad)) continue; // code van buiten draaien we niet
      const buf = await haalNet(basis + pad, { cache: 'no-store' }, null, 30000).catch(() => {
        throw new Error(`${pad} ontbreekt in het pakket`);
      });
      await verifySha256(buf, item.sha256 || item.hash);
      if (!(await cityPackPut(klaarzet, pad, buf))) throw new Error('er is te weinig opslagruimte in de browser');
      gedaan++;
      onProgress?.(gedaan, bestanden.length, pad);
    }
    if (!(await cityPackWissel(klaarzet, id))) throw new Error('er is te weinig opslagruimte in de browser');
  } catch (e) {
    await cityPackDelete(klaarzet);
    throw e;
  }
  await cacheClearCity(id); // tegels van de vorige versie
  const meta = {
    id,
    naam: manifest.naam || id,
    regio: manifest.regio || '',
    bron: manifest.bron || 'extern',
    versie: manifest.versie || '1.0.0',
    beschrijving: manifest.beschrijving || '',
    updateUrl: url,
    extern: true,
    bestandenAantal: gedaan,
  };
  await cityPackMetaPut(id, meta);
  return { ok: true, id, meta };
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

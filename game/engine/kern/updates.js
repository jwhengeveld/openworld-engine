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
  IN_APP,
  STRAKS,
} from './cache.js';
import { leesAdres } from './bron/adres.js';
import { kijkLijst, inhoudFout, codeFout, schoneStad, metaVan } from './bron/nakijken.js';
import { haalLijst, haalBestand } from './bron/ophalen.js';
import { pakketMeta, codeBeleid } from './bron/pakket.js';
import { t } from '../taal/index.js';

// de lichte starter haalt de zware bestanden uit openbare bronnen; dat moet geregeld zijn voordat het spel iets ophaalt
const instelling = globalThis.document?.querySelector?.('meta[name=bronnen]')?.content;
if (typeof instelling === 'string' && instelling && !IN_APP) await (await import('./bron/begin.js')).begin(instelling);

// de Android-app: geluid stil op de achtergrond. Bijwerken doet zij via bron/app.js; checkEngineUpdate en applyEngineUpdate hieronder zijn voor het web en de desktop
if (globalThis.Capacitor?.isNativePlatform?.()) (await import('./bron/app.js')).stilOpAchtergrond();

export const ENGINE_INFO = {
  engine: 'open-city-engine',
  naam: 'Openworld Engine',
  versie: '3.0.2',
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
        bericht: t('bij.desktop', { v: info.versie }),
      };
    } catch {}
  }
  try {
    const sep = manifestUrl.includes('?') ? '&' : '?';
    const r = await fetch(`${manifestUrl}${sep}t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return { ok: false, huidig: info.versie, bericht: t('bij.geenManifest', { s: r.status }) };
    const remote = await r.json();
    const nieuwer = vergelijkVersie(remote.versie, info.versie) > 0;
    return {
      ok: true,
      updateBeschikbaar: nieuwer,
      huidig: info.versie,
      nieuw: remote.versie,
      bericht: nieuwer ? t('bij.engine', { a: info.versie, b: remote.versie }) : t('bij.engineOk', { v: info.versie }),
    };
  } catch {
    return { ok: false, huidig: info.versie, bericht: t('bij.offline', { v: info.versie }) };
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
        bericht: t('bij.lokaal', { stad: stad?.naam || id, v: huidig }),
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
        ? t('bij.stad', { stad: stad?.naam || id, a: huidig, b: remote.versie })
        : t('bij.stadOk', { stad: stad?.naam || id, v: huidig }),
    };
  } catch {
    return { ok: false, huidig, id, bericht: t('bij.stadFout', { stad: stad?.naam || id }) };
  }
}

/**
 * Kijkt wat er op een adres staat zonder iets te bewaren: { k (zie kijkLijst), bases, meta, al }. `al` is de versie die er al staat, of niets.
 * Bij een bundel staan de steden en spellen in k.delen; elk deel is een eigen pakket in de map ernaast. Gooit een fout met uitleg als het niet kan.
 */
export async function bekijkPakket(invoer) {
  const { lijst, bases } = await haalLijst(leesAdres(invoer)),
    info = await laadEngineInfo(),
    // op Mac en Windows staan toegevoegde steden ook in deze lijst; die mogen gewoon nog een keer
    k = kijkLijst(lijst, {
      engine: info.versie,
      bezet: (await gebundeld()).filter(s => !(s.extern && globalThis.NG_DESKTOP)).map(s => s.id),
    });
  if (k.fouten.length) throw new Error(k.fouten.slice(0, 3).join('; '));
  if (k.soort === 'bundel') return { k, bases, meta: null, al: null };
  return { k, bases, meta: await metaVan(k, bases), al: await pakketMeta(k.stad.id) };
}

/**
 * Een stad of spel van een ander erbij zetten of bijwerken. `invoer` is het adres van een pack.json (of stad.json, of de map), of een repository als
 * eigenaar/naam@label. Elk bestand wordt nagekeken (bron/nakijken.js), ook de eigen code van de stad, die meteen meekomt; een strenge starter
 * houdt haar tegen (codeBeleid). Heeft de speler de code uitgezet, dan blijft ze uit. Wat bij de vorige versie al op het apparaat stond wordt
 * niet opnieuw opgehaald. Met `straks` staat de nieuwe versie klaar en komt ze pas bij de volgende start in de plaats van de oude (zetPakkettenKlaar):
 * zo verandert er niets onder een spel dat loopt. Op Mac en Windows doet de app het zelf en schrijft hem naar userData/cities/<id>/.
 */
export async function installCityPack(invoer, onProgress, { straks = false } = {}) {
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.installCityPack) {
    let fout;
    for (const b of leesAdres(invoer))
      try {
        const r = await window.NG_DESKTOP.installCityPack(b + 'pack.json', { straks });
        return { let: [], ...r, meta: r.meta || (await pakketMeta(r.id)) };
      } catch (e) {
        fout ||= e;
      }
    throw fout;
  }
  const { k, bases, meta, al: oud } = await bekijkPakket(invoer),
    { id } = k.stad;
  if (k.soort === 'bundel') throw new Error(t('bij.bundel'));
  if (oud && !bases.some(b => b + 'pack.json' === oud.updateUrl)) throw new Error(t('bij.bezet', { id }));
  const beleid = codeBeleid(),
    zelfde = !!meta.stempel && oud?.stempel === meta.stempel,
    metCode = !!meta.stempel && (beleid === 'vrij' || (beleid === 'vragen' && zelfde && !!oud.vertrouwd));
  Object.assign(meta, { codeBinnen: metCode, codeUit: !!oud?.codeUit, vertrouwd: zelfde ? oud.vertrouwd : null });

  // eerst alles apart binnenhalen, dan pas in één keer wisselen: valt het net halverwege uit, dan blijft de oude stad werken
  const klaarzet = `${id}~nieuw`,
    rij = [...k.bestanden, ...(metCode ? k.codeBestanden : [])],
    paden = new Set([...k.code, ...k.bestanden.map(b => b.pad)]),
    aantal = rij.length,
    vol = () => new Error(t('bij.vol'));
  let gedaan = 0,
    opgehaald = 0,
    stop = false;
  const haal = async b => {
    const buf = await haalBestand(bases, b, (r, d) =>
      k.code.includes(b.pad) ? codeFout(r, d, id, paden) : inhoudFout(r, d)
    );
    opgehaald += buf.length;
    return buf;
  };
  const werk = async () => {
    for (let b; !stop && (b = rij.shift());) {
      const had = oud?.hashes?.[b.pad] || oud?.codeBestanden?.find(c => c.pad === b.pad)?.hash;
      let buf = b.pad !== 'stad.json' && had === b.hash ? await cityPackGet(id, b.pad) : null;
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
      onProgress?.(gedaan, aantal, b.pad);
    }
  };
  await cityPackDelete(klaarzet);
  try {
    const uit = await Promise.allSettled(Array.from({ length: 6 }, () => werk().finally(() => (stop = true))));
    const mis = uit.find(u => u.status === 'rejected');
    if (mis) throw mis.reason;
    if (!(await cityPackWissel(klaarzet, straks ? id + STRAKS : id))) throw vol();
  } catch (e) {
    await cityPackDelete(klaarzet);
    throw e;
  }
  if (straks) await cityPackMetaPut(id + STRAKS, meta);
  else {
    await cityPackDelete(id + STRAKS); // wat er klaarstond is nu ouder
    await cacheClearCity(id); // tegels van de vorige versie
    await cityPackMetaPut(id, meta);
  }
  return { ok: true, id, meta, opgehaald, let: k.let };
}

/** wat er klaarstaat voor de volgende start: [{ id, naam, versie }] */
export async function straksKlaar() {
  const L = globalThis.NG_DESKTOP ? await globalThis.NG_DESKTOP.straksKlaar?.() : await cityPackList(true);
  return (L || []).map(({ id, naam, versie }) => ({ id: id.replace(STRAKS, ''), naam, versie }));
}
/** bij de start, voordat er iets uit een pakket geladen is: wat klaarstaat komt in de plaats van de oude versie. Wat de speler intussen aan of uit zette blijft zo */
export async function zetPakkettenKlaar() {
  if (globalThis.NG_DESKTOP) return void (await globalThis.NG_DESKTOP.zetPakkettenKlaar?.());
  const L = await cityPackList(true);
  if (!L.length) return;
  const er = new Map((await cityPackList()).map(m => [m.id, m]));
  for (const { id: straks, t: _, ...meta } of L) {
    const id = straks.replace(STRAKS, ''),
      oud = er.get(id);
    if (oud && (await cityPackWissel(straks, id))) {
      await cacheClearCity(id);
      await cityPackMetaPut(id, { ...meta, codeUit: !!oud.codeUit });
    }
    await cityPackDelete(straks);
  }
}

/** kijkt bij de bron van een toegevoegd pakket of er iets nieuws is: { nieuw, versie } of { fout } */
export async function checkPakket(meta) {
  try {
    const { lijst } = await haalLijst(meta.bases || [meta.updateUrl.replace(/[^/]*$/, '')]);
    return { versie: lijst.versie, nieuw: vergelijkVersie(lijst.versie, meta.versie) > 0 };
  } catch (e) {
    return { fout: String(e?.message || e) };
  }
}

/** verwijdert een gedownload stadspakket, via de desktopapp of de browseropslag */
export async function removeCityPack(id) {
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.deleteCityPack) {
    return window.NG_DESKTOP.deleteCityPack(id);
  }
  await cityPackDelete(id + STRAKS);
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
      for (const s of list || [])
        if (s?.id && (s.soort || 'stad') === 'stad') byId.set(s.id, { ...byId.get(s.id), ...s, bronPakket: 'desktop' });
    }
  } catch {}
  try {
    const idb = await cityPackList();
    for (const s of idb)
      if (s?.id && (s.soort || 'stad') === 'stad') byId.set(s.id, { ...byId.get(s.id), ...s, bronPakket: 'pakket' });
  } catch {}
  return [...byId.values()];
}

// Begin: kies de stad (?stad=<id> of ?stadUrl=<pack.json>), haal haar gegevens op (lokaal pakket of server)
// en start dan pas het spel. De engine en stadspakketten kunnen los van elkaar worden bijgewerkt.
import { cityPackGet, cacheOpruimen, eigenAdres } from './engine/kern/cache.js';
import { laadEngineInfo } from './engine/kern/updates.js';

const P = new URLSearchParams(location.search);
const kaal = /^[a-z0-9-]+$/, vraag = P.get('stad'), vraagUrl = P.get('stadUrl');
// een link mag het spel geen stad van elders laten laden
const stadUrl = vraagUrl && eigenAdres(vraagUrl) ? vraagUrl : null;
if (vraagUrl && !stadUrl) console.warn('?stadUrl= genegeerd: alleen het eigen adres of localhost mag');
const id = vraag && kaal.test(vraag) ? vraag : 'nieuwegein';

async function haalStadJson(stadId) {
  if (stadUrl) {
    const r = await fetch(stadUrl, { cache: 'no-store', signal: AbortSignal.timeout?.(30000) });
    if (!r.ok) throw new Error('Kan stadspakket niet ophalen: ' + stadUrl);
    const j = await r.json();
    // Ondersteun zowel directe stad.json als pack.json met bestandenlijst
    if (Array.isArray(j.bestanden)) {
      const basis = stadUrl.replace(/[^/]*$/, '');
      const sr = await fetch(basis + 'stad.json', { cache: 'no-store' });
      if (!sr.ok) throw new Error('stad.json ontbreekt in ' + stadUrl);
      const sd = await sr.json();
      return { ...sd, _viaUrl: true, id: j.id || sd.id || id, versie: j.versie || sd.versie || '1.0.0', basisUrl: basis + (sd.data ? '' : 'data/'), updateUrl: stadUrl };
    }
    return { ...j, _viaUrl: true, id: j.id || id, basisUrl: j.basisUrl || stadUrl.replace(/[^/]*$/, '') + 'data/', updateUrl: j.updateUrl || stadUrl };
  }
  // een stad die bij het spel hoort komt van de server; staat hij daar niet (of is er geen verbinding), dan uit de los geïnstalleerde pakketten
  let r = null; try { r = await fetch(`steden/${stadId}/stad.json`, { signal: AbortSignal.timeout?.(30000) }); } catch {}
  if (r?.ok) return { ...await r.json(), id: stadId };
  const raw = await cityPackGet(stadId, 'stad.json');
  if (raw) return { ...JSON.parse(new TextDecoder().decode(raw)), id: stadId, _uitPakket: true };
  throw new Error('deze stad is er niet: ' + stadId);
}

try {
  const [stad] = await Promise.all([haalStadJson(id), laadEngineInfo()]); globalThis.STAD = stad;
  const vreemd = stad._uitPakket || stadUrl; // van buiten: alleen gegevens, nooit code
  if (stad.id !== 'nieuwegein') {
    document.title = stad.naam;
    for (const e of document.querySelectorAll('h1, .plaats')) {
      if (e.textContent.trim() === 'Nieuwegein') e.textContent = stad.naam;
    }
  }
  stad.hal = typeof stad.hal === 'string' && !vreemd ? (await import(`./steden/${stad.id}/${stad.hal}`)).default : null;
  const { speel } = await import('./spel.js');
  if (stad.code && !vreemd) await import(`./steden/${stad.id}/${stad.code}`);
  speel();
  setTimeout(cacheOpruimen, 30e3);
} catch (e) {
  console.error(e);
  window.ngErr = String(e?.stack || e);
  (await import('./engine/scherm/start.js')).laadFout('Er ging iets mis bij het ophalen van de stad.');
}

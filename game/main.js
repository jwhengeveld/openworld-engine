// Begin: kies de stad (?stad=<id> of ?stadUrl=<pack.json>), haal haar gegevens op (lokaal pakket of server)
// en start dan pas het spel. De engine en stadspakketten kunnen los van elkaar worden bijgewerkt.
import { cityPackGet, cityPackMetaPut } from './engine/kern/cache.js';
import { laadEngineInfo } from './engine/kern/updates.js';

const P = new URLSearchParams(location.search);
const kaal = /^[a-z0-9-]+$/, vraag = P.get('stad'), stadUrl = P.get('stadUrl');
const id = vraag && kaal.test(vraag) ? vraag : 'nieuwegein';

async function haalStadJson(stadId) {
  if (stadUrl) {
    const r = await fetch(stadUrl, { cache: 'no-store' });
    if (!r.ok) throw new Error('Kan stadspakket niet ophalen: ' + stadUrl);
    const j = await r.json();
    // Ondersteun zowel directe stad.json als pack.json met bestandenlijst
    if (Array.isArray(j.bestanden)) {
      const basis = stadUrl.replace(/[^/]*$/, '');
      const sr = await fetch(basis + 'stad.json', { cache: 'no-store' });
      if (!sr.ok) throw new Error('stad.json ontbreekt in ' + stadUrl);
      const sd = await sr.json();
      return { ...sd, id: j.id || sd.id || id, versie: j.versie || sd.versie || '1.0.0', basisUrl: basis + (sd.data ? '' : 'data/'), updateUrl: stadUrl };
    }
    return { ...j, id: j.id || id, basisUrl: j.basisUrl || stadUrl.replace(/[^/]*$/, '') + 'data/', updateUrl: j.updateUrl || stadUrl };
  }
  // Eerst kijken of er een lokaal geïnstalleerd/geüpdatet pakket in IndexedDB staat
  try {
    const raw = await cityPackGet(stadId, 'stad.json');
    if (raw) {
      const parsed = JSON.parse(new TextDecoder().decode(raw));
      return { ...parsed, id: stadId, _uitPakket: true };
    }
  } catch {}
  const r = await fetch(`steden/${stadId}/stad.json`);
  if (!r.ok) throw new Error('deze stad is er niet: ' + stadId);
  return { ...await r.json(), id: stadId };
}

try {
  await laadEngineInfo();
  const stad = globalThis.STAD = await haalStadJson(id);
  if (stad.id !== 'nieuwegein') {
    document.title = stad.naam;
    for (const e of document.querySelectorAll('h1, .plaats')) {
      if (e.textContent.trim() === 'Nieuwegein') e.textContent = stad.naam;
    }
  }
  if (stad._uitPakket) {
    cityPackMetaPut(stad.id, { id: stad.id, naam: stad.naam, versie: stad.versie || '1.0.0', extern: true }).catch(() => {});
  }
  if (typeof stad.hal === 'string' && !stad._uitPakket) {
    stad.hal = (await import(`./steden/${stad.id}/${stad.hal}`)).default;
  } else if (typeof stad.hal === 'string') {
    stad.hal = null;
  }
  const { speel } = await import('./spel.js');
  if (stad.code && !stad._uitPakket && !stadUrl) {
    await import(`./steden/${stad.id}/${stad.code}`);
  }
  speel();
} catch (e) {
  console.error(e);
  window.ngErr = String(e?.stack || e);
  (await import('./engine/scherm/start.js')).laadFout('Er ging iets mis bij het ophalen van de stad.');
}

// Begin: kies de stad (?stad=<id> of ?stadUrl=<pack.json>), haal haar gegevens op (lokaal pakket of server)
// en start dan pas het spel. De engine en stadspakketten kunnen los van elkaar worden bijgewerkt.
import { cityPackGet, cacheOpruimen, eigenAdres } from './engine/kern/cache.js';
import { laadEngineInfo } from './engine/kern/updates.js';
import { beginFocus } from './engine/kern/invoer/focus.js';

beginFocus(); // kruisje, stick en pijltjes werken al op het laadscherm

const P = new URLSearchParams(location.search);
const kaal = /^[a-z0-9-]+$/,
  vraag = P.get('stad'),
  vraagUrl = P.get('stadUrl');
// een link mag het spel geen stad van elders laten laden
const stadUrl = vraagUrl && eigenAdres(vraagUrl) ? vraagUrl : null;
if (vraagUrl && !stadUrl) console.warn('?stadUrl= genegeerd: alleen het eigen adres of localhost mag');
// zonder ?stad= eerst de stad van het adres (ijsselstein.voorbeeld.nl opent IJsselstein, als die stad bij de site zit), dan de stad van de site
// (tools/site.mjs zet beide in de pagina), anders Nieuwegein
const meta = n => document.querySelector(`meta[name=${n}]`)?.content,
  vast = meta('stad'),
  opAdres = (meta('steden') || '').split(',').find(s => s && s === location.hostname.split('.')[0]);
// ?plek=<breedte>,<lengte>: een stad die er nog niet is, gemaakt in de browser zelf (engine/maak)
const maak = P.has('plek') || /^live-/.test(vraag) ? await import('./engine/maak/live.js') : null,
  plek = maak?.leesPlek(P);
// ?pakket=<eigenaar/naam>: iemand deelt een stad of spel. Eerst laten zien wat het is; toevoegen doet de speler zelf, of hij gaat terug en speelt verder
if (P.has('pakket')) {
  await (await import('./spellen/scherm/toevoegen.js')).toonToevoegen(P.get('pakket'));
  const u = new URL(location.href);
  u.searchParams.delete('pakket');
  history.replaceState(null, '', u);
}
const id = plek?.id || [vraag, opAdres, vast].find(s => s && kaal.test(s)) || 'nieuwegein';

async function haalStadJson(stadId) {
  if (plek) return maak.maakPlek(plek);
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
      return {
        ...sd,
        _viaUrl: true,
        id: j.id || sd.id || id,
        versie: j.versie || sd.versie || '1.0.0',
        basisUrl: basis + (sd.data ? '' : 'data/'),
        updateUrl: stadUrl,
      };
    }
    return {
      ...j,
      _viaUrl: true,
      id: j.id || id,
      basisUrl: j.basisUrl || stadUrl.replace(/[^/]*$/, '') + 'data/',
      updateUrl: j.updateUrl || stadUrl,
    };
  }
  // een stad die bij het spel hoort komt van de server; staat hij daar niet (of is er geen verbinding), dan uit de los geïnstalleerde pakketten
  let r = null;
  try {
    r = await fetch(`steden/${stadId}/stad.json`, { signal: AbortSignal.timeout?.(30000) });
  } catch {}
  if (r?.ok) return { ...(await r.json()), id: stadId };
  const raw = await cityPackGet(stadId, 'stad.json');
  if (raw) return { ...JSON.parse(new TextDecoder().decode(raw)), id: stadId, _uitPakket: true };
  throw new Error('deze stad is er niet: ' + stadId);
}

/** index.html is voor Nieuwegein geschreven: haal weg wat alleen daarover gaat, de bronnen en licenties blijven staan */
function anderePagina(stad) {
  document
    .querySelector('meta[name=description]')
    ?.setAttribute('content', `${stad.naam} als openwereldspel in de browser.`);
  if (!stad.ov) document.querySelector('.trammetje')?.style.setProperty('display', 'none');
  const WEG = [
    [' van Cityplaza', ''],
    [/Plekinformatie:[\s\S]*$/, ''],
    ['De winkels en Cityplaza zijn', 'De winkels zijn'],
    [' Fort Jutphaas: beschrijving uit het Monumentenregister.', ''],
    ['gemeente Nieuwegein', 'gemeente'],
  ];
  for (const p of document.querySelectorAll('#t-over p'))
    for (const [a, b] of WEG)
      if (typeof a === 'string' ? p.innerHTML.includes(a) : a.test(p.innerHTML))
        p.innerHTML = p.innerHTML.replace(a, b);
}

try {
  const [stad] = await Promise.all([haalStadJson(id), laadEngineInfo()]);
  globalThis.STAD = stad;
  if (stadUrl) for (const k of ['code', 'hal', 'spellen', 'teksten']) delete stad[k]; // via ?stadUrl=: alleen gegevens, nooit code
  if (stad.id !== 'nieuwegein') {
    document.title = stad.naam;
    for (const e of document.querySelectorAll('h1, .plaats')) {
      if (e.textContent.trim() === 'Nieuwegein') e.textContent = stad.naam;
    }
    anderePagina(stad);
    if (stad.live) maak?.bronnen(stad);
  }
  // eigen code en spellen van de stad; een fout in de code van een toegevoegde stad houdt het spel niet tegen
  const eigen = await import('./spellen/pakket.js');
  stad.hal = (await eigen.hal()) || null;
  const { speel } = await import('./spel.js');
  await eigen.code();
  speel();
  setTimeout(cacheOpruimen, 30e3);
} catch (e) {
  console.error(e);
  window.ngErr = String(e?.stack || e);
  const weg = String(e?.message).startsWith('deze stad is er niet');
  (await import('./engine/scherm/start.js')).laadFout(
    plek && !globalThis.STAD
      ? maak.maakFout(e)
      : weg
        ? `Er is geen stad "${id}". Kijk of het adres klopt.`
        : 'Er ging iets mis bij het ophalen van de stad.'
  );
  // opnieuw proberen helpt niet bij een stad die niet bestaat: de knop gaat naar de gewone stad
  if (weg || (plek && /geen straten/.test(e?.message))) {
    const k = document.getElementById('l-weer');
    k.textContent = 'Naar de gewone stad';
    k.onclick = () => {
      location.search = '';
    };
  }
}

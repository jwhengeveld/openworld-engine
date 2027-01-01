// Begin: kies de stad (?stad=<id> of ?stadUrl=<pack.json>), haal haar gegevens op (lokaal pakket of server)
// en start dan pas het spel. De engine en stadspakketten kunnen los van elkaar worden bijgewerkt.
import { cityPackGet, cacheOpruimen, eigenAdres } from './engine/kern/cache.js';
import { laadEngineInfo, zetPakkettenKlaar } from './engine/kern/updates.js';
import { taalKlaar } from './engine/kern/taal/taal.js';
import { t } from './engine/taal/index.js';
import './taal/index.js';
import { toonTaalkeuze } from './engine/scherm/taalkeuze.js';
import { beginFocus } from './engine/kern/invoer/focus.js';
import { leesBegin, onthoudBegin, vergeetBegin, zonderStad } from './engine/kern/beginstad.js';
import { laadStadInhoud } from './engine/kern/bron/stadinhoud.js';

await taalKlaar(); // eerst de taal: ook het laadscherm en een foutmelding zijn al vertaald
toonTaalkeuze();
beginFocus(); // kruisje, stick en pijltjes werken al op het laadscherm

await zetPakkettenKlaar().catch(e => console.error('klaargezette pakketten:', e)); // nog voor er iets uit een pakket geladen is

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
// ?begin: in vier stappen naar een land, een stad, een spel en extra's, ook als er al een stad is
if (P.has('begin')) {
  window.ready = 'keuze';
  const keuze = await import('./spellen/scherm/kiesstad.js');
  await taalKlaar();
  await keuze.toonStadkeuze();
}
const id = plek?.id || [vraag, opAdres, vast].find(s => s && kaal.test(s)) || 'nieuwegein';

async function haalStadJson(stadId) {
  if (plek) return maak.maakPlek(plek);
  if (stadUrl) {
    const r = await fetch(stadUrl, { cache: 'no-store', signal: AbortSignal.timeout?.(30000) });
    if (!r.ok) throw new Error('Kan stadspakket niet ophalen: ' + stadUrl);
    const j = await r.json();
    // Ondersteun zowel directe stad.json als pack.json met bestandenlijst (incl. modulaire inhoud/*.json)
    if (Array.isArray(j.bestanden)) {
      const basis = stadUrl.replace(/[^/]*$/, '');
      const sr = await fetch(basis + 'stad.json', { cache: 'no-store' });
      if (!sr.ok) throw new Error('stad.json ontbreekt in ' + stadUrl);
      const sd = await laadStadInhoud(await sr.json(), async pad => {
        const dr = await fetch(basis + pad, { cache: 'no-store' });
        return dr.ok ? dr.json() : null;
      });
      return {
        ...sd,
        _viaUrl: true,
        id: j.id || sd.id || id,
        versie: j.versie || sd.versie || '1.0.0',
        basisUrl: basis + (sd.data ? '' : 'data/'),
        updateUrl: stadUrl,
      };
    }
    const basisDir = stadUrl.replace(/[^/]*$/, '');
    const vol = await laadStadInhoud(j, async pad => {
      const dr = await fetch(basisDir + pad, { cache: 'no-store' });
      return dr.ok ? dr.json() : null;
    });
    return {
      ...vol,
      _viaUrl: true,
      id: vol.id || id,
      basisUrl: vol.basisUrl || basisDir + 'data/',
      updateUrl: vol.updateUrl || stadUrl,
    };
  }
  if (globalThis.NG_SWITCH) return globalThis.NG_DESKTOP.stad(stadId); // op de Switch: van de SD-kaart (tools/switch/sd.js)
  // een stad die bij het spel hoort komt van de server; staat hij daar niet (of is er geen verbinding), dan uit de los geïnstalleerde pakketten
  let r = null;
  try {
    r = await fetch(`steden/${stadId}/stad.json`, { signal: AbortSignal.timeout?.(30000) });
  } catch {}
  if (r?.ok) {
    const s = await laadStadInhoud(await r.json(), async pad => {
      const dr = await fetch(`steden/${stadId}/${pad}`, { signal: AbortSignal.timeout?.(30000) });
      return dr.ok ? dr.json() : null;
    });
    return { ...s, id: stadId };
  }
  const raw = await cityPackGet(stadId, 'stad.json');
  if (raw) {
    const sd = JSON.parse(new TextDecoder().decode(raw));
    const s = await laadStadInhoud(sd, async pad => {
      const b = await cityPackGet(stadId, pad);
      return b ? JSON.parse(new TextDecoder().decode(b)) : null;
    });
    return { ...s, id: stadId, _uitPakket: true };
  }
  // een stad van deze site die er niet in zit (nieuwegein.jwh.app): ophalen als pakket, met de voortgang op het laadscherm
  if ((meta('steden') || '').split(',').includes(stadId)) {
    const { haalEigenStad } = await import('./spellen/scherm/eigenstad.js');
    const s = await haalEigenStad(stadId);
    if (s) return { ...s, id: stadId, _uitPakket: true };
  }
  throw new Error('deze stad is er niet: ' + stadId);
}

/** het land van de stad: een deel ervan gaat de shaders in, dus het moet er zijn voor het spel laadt. Zonder land werkt alles ook, met neutrale borden */
async function haalLand(stad) {
  try {
    const { laadLand } = await import('./engine/kern/bron/landladen.js');
    globalThis.LAND = await laadLand(stad);
  } catch (e) {
    console.error('het landpakket is niet geladen:', e);
  }
}

/** een andere stad dan Nieuwegein: de omschrijving en het trammetje van het laadscherm (de rest doet scherm/start.js) */
function anderePagina(stad) {
  document
    .querySelector('meta[name=description]')
    ?.setAttribute('content', t('begin.omschrijving', { stad: stad.naam }));
  if (!stad.ov) document.querySelector('.trammetje')?.style.setProperty('display', 'none');
}

try {
  const [stad] = await Promise.all([haalStadJson(id), laadEngineInfo()]);
  globalThis.STAD = stad;
  await haalLand(stad);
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
  await taalKlaar(); // de teksten in de taal van de speler
  speel();
  onthoudBegin(P); // een app zonder steden erin begint de volgende keer weer hier
  setTimeout(cacheOpruimen, 30e3);
} catch (e) {
  const weg = String(e?.message).startsWith('deze stad is er niet'),
    // zit er geen stad in het spel (de lichte app), dan is dat geen fout: terug naar de vorige stad, of kiezen
    wat = weg ? zonderStad({ vraag, anders: !!(vraagUrl || P.has('plek')), bewaard: leesBegin() }) : 'fout';
  if (wat.naar) {
    const u = new URL(location.href);
    for (const [k, v] of new URLSearchParams(wat.naar)) u.searchParams.set(k, v);
    location.replace(u);
  } else if (wat === 'kiezen') {
    window.ready = 'keuze'; // voor de schil van de app: deze versie is goed gestart, er is alleen nog geen stad
    const keuze = await import('./spellen/scherm/kiesstad.js');
    await taalKlaar(); // de teksten van dit scherm in de taal van de speler
    await keuze.toonStadkeuze();
  } else if (!(weg && kaal.test(vraag) && (await biedAan(vraag)))) await meldFout(e, weg);
}
/** een link naar een stad die hier nog niet staat: staat ze in het aanbod, dan kan de speler haar meteen ophalen */
async function biedAan(stadId) {
  const { haalAanbod } = await import('./engine/kern/bron/aanbod.js'),
    q = (await haalAanbod()).steden.find(s => s.id === stadId);
  if (!q) return false;
  window.ready = 'keuze';
  document.title = q.naam;
  for (const e of document.querySelectorAll('h1, .plaats'))
    if (e.textContent.trim() === 'Nieuwegein') e.textContent = q.naam;
  const { toonToevoegen } = await import('./spellen/scherm/toevoegen.js');
  await taalKlaar();
  await toonToevoegen(q.pakket, { alleenDeze: true });
  // toch niet: naar de gewone stad, of het keuzescherm
  vergeetBegin(P);
  const u = new URL(location.href);
  u.searchParams.delete('stad');
  location.replace(u);
  return true;
}
/** het laden is mislukt: zeg het op het laadscherm */
async function meldFout(e, weg) {
  console.error(e);
  window.ngErr = String(e?.stack || e);
  if (weg) vergeetBegin(P);
  (await import('./engine/scherm/start.js')).laadFout(
    plek && !globalThis.STAD ? maak.maakFout(e) : weg ? t('begin.geenStad', { id }) : t('begin.stadMis')
  );
  // opnieuw proberen helpt niet bij een stad die niet bestaat: de knop gaat naar de gewone stad
  if (weg || (plek && /geen straten/.test(e?.message))) {
    const k = document.getElementById('l-weer');
    k.textContent = t('begin.gewoneStad');
    k.onclick = () => {
      location.search = '';
    };
  }
}

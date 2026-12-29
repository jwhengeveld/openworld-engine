// Een stad die nog niet bestaat ter plekke maken: ?plek=<breedte>,<lengte> (de hele plaats; met &km=1 alleen een vierkant van 1 km, &naam=... voor de naam, &opnieuw=1 om hem opnieuw te bouwen), of kiezen met "Een andere plek".
// Dit draait op de hoofddraad voordat het spel geladen is; het werk zelf gebeurt in werker.js.
import { cityPackGet } from '../kern/cache.js';
import { zoek } from './zoeken.js';
/** hoger maken als de bouw verandert: dan worden bewaarde plekken bij ?plek= opnieuw gemaakt */ const VERSIE = 10;
/** Hoeveel tegels van 250 m een plaats hooguit krijgt. Computer: 25 km², genoeg voor een hele plaats als Veenendaal (21 km²); meer duurt langer dan een minuut en kost te veel geheugen. Tablet en telefoon: 2,5 km² */
const RUIM = 400,
  KLEIN = 40;
const $ = i => document.getElementById(i),
  kap = (v, a, b) => Math.max(a, Math.min(b, v));
/** ?plek= uit het adres, of null */
export function leesPlek(P) {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(P.get('plek') || '');
  if (!m || Math.abs(m[1]) > 80 || Math.abs(m[2]) > 180) return null;
  const la = Math.round(m[1] * 1e4) / 1e4,
    lo = Math.round(m[2] * 1e4) / 1e4,
    zuinig = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 8;
  const km = P.get('km') ? kap(Math.round(+P.get('km') * 2) / 2 || 1, 1, 2) : 0, // zonder km: de hele plaats
    g = v => (v < 0 ? 'm' : '') + Math.round(Math.abs(v) * 1e4);
  return {
    la,
    lo,
    m: km * 1000,
    max: zuinig ? KLEIN : RUIM, // een tablet krijgt een kleiner stuk: dat bouwt sneller en past beter in het geheugen
    zuinig,
    naam: (P.get('naam') || '')
      .replace(/[<>&"]/g, '')
      .trim()
      .slice(0, 40),
    id: `live-${g(la)}-${g(lo)}-${km ? km * 10 : zuinig ? 98 : 99}`,
    opnieuw: P.has('opnieuw'),
    px: zuinig ? 2048 : 4096,
  };
}
/** de stad van deze plek: uit de opslag, of nu gemaakt */
export async function maakPlek(o) {
  let oud = null;
  try {
    const b = await cityPackGet(o.id, 'stad.json');
    if (b) oud = JSON.parse(new TextDecoder().decode(b));
  } catch {}
  const af = oud && { ...oud, id: o.id, _uitPakket: true },
    half =
      oud?.mist?.length && Date.now() / 1000 - String(oud.versie).split('.')[2] > 600 && navigator.onLine !== false; // half: vorige keer antwoordde een bron niet, dus nog eens proberen
  if (af && !o.opnieuw && oud.live >= VERSIE && !half) return af;
  if (typeof indexedDB === 'undefined' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined')
    throw Error('Deze browser kan zelf geen stad maken. Probeer een nieuwere browser.');
  const kop = document.querySelector('#laden h1');
  if (kop) kop.textContent = o.naam || 'Een nieuwe plek';
  document.querySelector('.trammetje')?.style.setProperty('display', 'none');
  const H = ['Kaart ophalen', 'Straten en gebouwen', 'Wegen verbinden', 'Bewaren'],
    G = [0.25, 0.87, 0.9, 1.01];
  $('l-haltes')?.replaceChildren(...H.map(n => Object.assign(document.createElement('li'), { textContent: n })));
  const t0 = Date.now(),
    toon = (tekst, deel) => {
      $('l-wat').textContent = tekst;
      $('l-hoe').textContent =
        Date.now() - t0 > 80e3
          ? 'Het duurt iets langer dan anders. De kaart antwoordt traag.'
          : 'Deze stad bestaat nog niet en wordt nu voor je gemaakt. Dat duurt meestal ongeveer een minuut en hoeft maar één keer.';
      $('l-pct').textContent = Math.round(deel * 100) + '%';
      $('laden').style.setProperty('--p', deel.toFixed(3));
      const n = G.findIndex(g => deel < g);
      [...$('l-haltes').children].forEach((l, i) => {
        l.className = i < n ? 'af' : i === n ? 'nu' : '';
      });
    };
  toon('De kaart ophalen', 0);
  const r = await new Promise((ok, nee) => {
    const w = new Worker(new URL('./werker.js', import.meta.url), { type: 'module' }),
      stop = setTimeout(() => {
        w.terminate();
        nee(Error('traag'));
      }, 480e3),
      uit = f => {
        clearTimeout(stop);
        w.terminate();
        f();
      };
    w.onmessage = ({ data: d }) => {
      if (d.klaar) uit(() => ok(d.klaar));
      else if (d.fout)
        uit(() => {
          console.warn(d.spoor);
          nee(Error(d.fout));
        });
      else toon(d.tekst, d.deel);
    };
    w.onerror = e => uit(() => nee(Error(e.message || 'de bouwer start niet')));
    w.postMessage({ ...o, vervang: !!oud, versie: VERSIE });
  }).catch(e => {
    if (!af || o.opnieuw) throw e;
    return null;
  });
  if (!r) return af;
  if (kop) kop.textContent = r.stad.naam;
  window.ngLive = { ...r, stad: undefined, wacht: Date.now() - t0 };
  console.info(`${r.stad.naam} is gemaakt in ${((Date.now() - t0) / 1000).toFixed(1)} s`, r.tijd, r.aantal, r.mist);
  meldStraten(r.straten);
  return { ...r.stad, id: o.id, _uitPakket: true };
}
/** staat elke straat uit de bronnen ook in de stad? Wat ontbreekt komt in de console */
function meldStraten(s) {
  if (!s) return;
  console.info(`Straten: ${s.stad} van de ${s.bron} namen in dit gebied staan op de kaart (${s.gebied})`);
  if (s.naam.length || s.nieuw.length) console.info('Aangevuld uit de BAG:', { naam: s.naam, weg: s.nieuw });
  if (s.mist.length) console.warn('Deze straten ontbreken:\n' + s.mist.join('\n'));
}
/** wat er tegen de speler gezegd wordt als het maken mislukt */
export const maakFout = e => {
  const t = String(e?.message || e);
  return /opslag/.test(t)
    ? 'Er is te weinig ruimte in de browser om deze stad te bewaren. Verwijder een andere stad bij Instellingen, of maak ruimte vrij.'
    : /geen straten/.test(t)
      ? 'Op deze plek zijn geen straten gevonden. Kies een plek in een stad of dorp.'
      : /antwoordt|traag|fetch|network/i.test(t)
        ? 'De kaart antwoordt nu niet. Kijk of je internet hebt en probeer het over een minuutje nog eens.'
        : /browser/.test(t)
          ? t
          : 'Het maken van deze stad is niet gelukt. Probeer het nog eens, of kies een andere plek.';
};
/** het vak "Zo is dit gemaakt" klopt voor een live stad: alleen de bronnen die echt gebruikt zijn */
export function bronnen(stad) {
  const p = [...document.querySelectorAll('#t-over p')],
    i = p.findIndex(q => /^Wegen, stoepen, water/.test(q.textContent)),
    b = p.find(q => /^Kadaster en PDOK/.test(q.textContent)),
    nl = stad.bron === 'nl',
    /* bus en tram: zeggen waar de lijnen vandaan komen, en wat er geschat is */ ov = {
      echt: ' De lijnen en haltes van bus en tram komen uit OpenStreetMap, de vertrektijden uit Transitous.',
      deels:
        ' De lijnen en haltes van bus en tram komen uit OpenStreetMap, de vertrektijden uit Transitous. Van sommige lijnen, zoals nachtbussen, zijn de rijtijden geschat.',
      geschat: ' De lijnen en haltes van bus en tram komen uit OpenStreetMap. De rijtijden zijn geschat.',
    }[stad.ovTijden],
    tijden =
      stad.ovTijden && stad.ovTijden !== 'geschat'
        ? ' Vertrektijden: Transitous, uit <a href="https://transitous.org/sources/" target="_blank" rel="noopener">deze dienstregelingen</a>.'
        : '';
  if (i >= 0) {
    p[i].textContent = nl
      ? 'Deze stad is in je eigen browser gemaakt van open kaartgegevens: wegen, stoepen, water en groen (BGT), de vorm, hoogte en het bouwjaar van gebouwen (3D Basisvoorziening en BAG), hoogteverschillen en bomen (AHN), kleuren van daken en straten (luchtfoto), en straatnamen, wegennet en adressen (OpenStreetMap).'
      : 'Deze stad is in je eigen browser gemaakt van OpenStreetMap: straten, gebouwen, water, groen en adressen. Hoogteverschillen komen uit Terrain Tiles. Staat er geen hoogte of dakvorm bij een gebouw, dan is die geschat; ook de kleuren zijn ingevuld.';
    if (ov) p[i].textContent += ov;
  }
  if (b)
    b.innerHTML =
      (nl
        ? 'Kadaster en PDOK: BGT, BAG en 3D Basisvoorziening. Het Waterschapshuis: AHN. Luchtfoto: Beeldmateriaal Nederland via PDOK, CC BY 4.0. <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap-bijdragers</a>, ODbL. Zoeken: Locatieserver van PDOK en Nominatim.'
        : '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap-bijdragers</a>, ODbL, opgehaald via Overpass. Hoogte: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles</a> van Mapzen en Tilezen, met onder meer SRTM en EU-DEM. Zoeken: Nominatim.') +
      tijden;
}
/** venster om een andere plek te kiezen */
export function kiesPlek() {
  let d = $('plek');
  if (!d) {
    d = Object.assign(document.createElement('dialog'), { id: 'plek' });
    d.setAttribute('aria-labelledby', 'plek-kop');
    d.innerHTML =
      '<form method="dialog"><h2 id="plek-kop">Een andere plek</h2><p>Typ een plaats of een adres, waar ook ter wereld. De stad wordt daarna voor je gemaakt.</p><p class="plek-zoek"><input id="plek-in" type="search" autocomplete="off" enterkeyhint="search" maxlength="80" aria-label="Plaats of adres" placeholder="Bijvoorbeeld Vianen"><button type="submit" id="plek-zoek">Zoeken</button></p><div id="plek-uit" role="status"></div><p class="plek-bron">Zoeken met PDOK en <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>.</p><button type="button" id="plek-dicht">Terug</button></form>';
    const st = document.createElement('style');
    st.textContent =
      '#plek{width:min(480px,calc(100vw - 28px));max-height:calc(100dvh - 28px);overflow:auto;margin:auto;padding:22px 24px;border:0;border-radius:10px;background:#fff;color:#0b1f44;font:500 16px/1.45 Overpass,Arial,sans-serif}#plek::backdrop{background:rgba(5,12,26,.78)}#plek form{position:static;transform:none;display:block}#plek h2{margin:0 0 6px;font-size:24px;color:#0b1f44}#plek p{margin:0 0 12px}#plek a{color:#0b3f9e}#plek button{min-height:44px;padding:8px 16px;border-radius:6px;border:1.5px solid #0b3f9e;background:#fff;color:#0b3f9e;font:700 16px/1.2 Overpass,Arial,sans-serif;cursor:pointer}#plek .plek-zoek{display:flex;gap:8px}#plek-in{flex:1;min-width:0;min-height:44px;padding:0 .7em;border:1.5px solid #0b1f44;border-radius:6px;font:inherit;background:#fff;color:#0b1f44}#plek-uit button{display:block;width:100%;text-align:left;margin:0 0 8px;min-height:48px}#plek-uit small{display:block;font-weight:400}#plek .plek-bron{font-size:14px}';
    document.head.append(st);
    document.body.append(d);
    d.addEventListener('keydown', e => e.stopPropagation());
    $('plek-dicht').onclick = () => d.close();
    let bezig = false;
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const v = $('plek-in').value.trim(),
        U = $('plek-uit');
      if (v.length < 2 || bezig) return;
      bezig = true;
      U.textContent = 'Zoeken…';
      try {
        const L = await zoek(v);
        U.replaceChildren(
          ...L.map(p => {
            const b = Object.assign(document.createElement('button'), { type: 'button' });
            b.append(p.naam, Object.assign(document.createElement('small'), { textContent: p.uitleg }));
            b.onclick = () => {
              const u = new URL(location.href);
              for (const k of ['stad', 'stadUrl', 'plek', 'naam', 'km', 'opnieuw', 'kamer']) u.searchParams.delete(k);
              u.searchParams.set('plek', p.la.toFixed(4) + ',' + p.lo.toFixed(4));
              u.searchParams.set('naam', p.naam);
              location.href = u;
            };
            return b;
          })
        );
        if (!L.length) U.textContent = 'Niets gevonden. Probeer het met de naam van de plaats erbij.';
      } catch {
        U.textContent = 'Zoeken lukt nu niet. Kijk of je internet hebt.';
      }
      bezig = false;
    };
  }
  d.showModal();
  $('plek-in').focus();
}
/** een plek alvast maken terwijl er nog gespeeld wordt, zonder scherm; belofte met true als hij klaarstaat */
export async function bouwStil(o) {
  if (!o || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return false;
  try {
    if (await cityPackGet(o.id, 'stad.json')) return true;
  } catch {}
  return new Promise(ok => {
    const w = new Worker(new URL('./werker.js', import.meta.url), { type: 'module' }),
      uit = v => {
        clearTimeout(t);
        w.terminate();
        ok(v);
      },
      t = setTimeout(() => uit(false), 480e3);
    w.onmessage = ({ data: d }) => (d.klaar || d.fout) && uit(!!d.klaar);
    w.onerror = () => uit(false);
    w.postMessage({ ...o, stil: true, versie: VERSIE });
  });
}

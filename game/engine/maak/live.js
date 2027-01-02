// Een stad die nog niet bestaat ter plekke maken: ?plek=<breedte>,<lengte> (de hele plaats; met &km=1 alleen een vierkant van 1 km, &naam=... voor de naam, &opnieuw=1 om hem opnieuw te bouwen), of kiezen met "Een andere plek".
// Dit draait op de hoofddraad voordat het spel geladen is; het werk zelf gebeurt in werker.js.
import { cityPackGet } from '../kern/cache.js';
import { taal } from '../kern/taal/taal.js';
import { zoek } from './zoeken.js';
import { haalLandErbij, landAdres } from '../kern/bron/landladen.js';
import { inNederland, land as welkLand } from './bronnen.js';
import { laadbeeld } from '../scherm/laadbeeld.js';
import { t as tekst2 } from '../taal/index.js';
/** hoger maken als de bouw verandert: dan worden bewaarde plekken bij ?plek= opnieuw gemaakt */ const VERSIE = 14;
const $ = i => document.getElementById(i),
  kap = (v, a, b) => Math.max(a, Math.min(b, v));
/** buiten Nederland: het landpakket ophalen als dat in het aanbod staat, en aan de bouwer zeggen waar de bronnen van het land staan. Lukt dat niet, dan zonder */
async function metLand(o) {
  if (inNederland(o.la, o.lo)) return (laadbeeld('', '', 'nl'), o);
  const land = await welkLand(o.la, o.lo).catch(() => undefined);
  if (!land) return o;
  laadbeeld('', '', land);
  await haalLandErbij(land).catch(e => console.warn('[land]', e?.message || e));
  const landUrl = await landAdres(land, 'bronnen.js').catch(() => null);
  return { ...o, land, landUrl: landUrl || undefined };
}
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
    zuinig, // een tablet of telefoon begint met een kleiner stuk; de rest van de plaats komt er ook daar bij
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
    door = async stad => {
      if (!stad.vakken) return stad;
      const b = await cityPackGet(o.id, 'data/vakken.json').catch(() => null);
      stad.vakken.klaar = b ? JSON.parse(new TextDecoder().decode(b)).map(q => [q[0], q[1]]) : [];
      if (stad.vakken.klaar.length + stad.vakken.vast.length < stad.vakken.alle.length) koppel(stad);
      return stad;
    },
    half =
      oud?.mist?.length &&
      Date.now() / 1000 - String(oud.versie).split('.')[2] >
        (oud.vakken && oud.mist.every(n => n === 'ov') ? 86400 : 600) &&
      navigator.onLine !== false; // half: vorige keer antwoordde een bron niet, dus nog eens proberen; ontbreken alleen bus en tram, dan hooguit eens per dag
  if (af && !o.opnieuw && oud.live >= VERSIE && !half) return door(af);
  if (typeof indexedDB === 'undefined' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined')
    throw Error(tekst2('bouw.geenBrowser'));
  const kop = document.querySelector('#laden h1');
  if (kop) kop.textContent = o.naam || tekst2('bouw.nieuwePlek');
  document.querySelector('.trammetje')?.style.setProperty('display', 'none');
  const H = ['kaart', 'huizen', 'wegen', 'bewaren'].map(n => tekst2('bouw.halte.' + n)),
    G = [0.18, 0.86, 0.93, 1.01];
  $('l-haltes')?.replaceChildren(...H.map(n => Object.assign(document.createElement('li'), { textContent: n })));
  const t0 = Date.now(),
    toon = (tekst, deel) => {
      $('l-wat').textContent = tekst;
      $('l-hoe').textContent = Date.now() - t0 > 150e3 ? tekst2('bouw.traag') : tekst2('bouw.eerstStuk');
      $('l-pct').textContent = Math.round(deel * 100) + '%';
      $('laden').style.setProperty('--p', deel.toFixed(3));
      const n = G.findIndex(g => deel < g);
      [...$('l-haltes').children].forEach((l, i) => {
        l.className = i < n ? 'af' : i === n ? 'nu' : '';
      });
    };
  toon(tekst2('bouw.kaartOphalen'), 0);
  let w = null;
  const metBron = await metLand(o),
    r = await new Promise((ok, nee) => {
      w = new Worker(new URL('./werker.js', import.meta.url), { type: 'module', name: taal() });
      const stop = setTimeout(() => {
          w.terminate();
          nee(Error('traag'));
        }, 600e3),
        uit = f => {
          clearTimeout(stop);
          f();
        };
      w.onmessage = ({ data: d }) => {
        if (d.naam) {
          if (kop) kop.textContent = d.naam;
        } else if (d.klaar)
          uit(() => ok(d.klaar)); // bij een grotere plaats bouwt hij hierna door (koppel)
        else if (d.fout)
          uit(() => {
            w.terminate();
            console.warn(d.spoor);
            nee(Error(d.fout));
          });
        else toon(d.tekst, d.deel);
      };
      w.onerror = e => uit(() => nee(Error(e.message || 'de bouwer start niet')));
      w.postMessage({ ...metBron, vervang: !!oud, versie: VERSIE });
    }).catch(e => {
      if (!af || o.opnieuw) throw e;
      return null;
    });
  if (!r) return door(af);
  if (kop) kop.textContent = r.stad.naam;
  window.ngLive = { ...r, stad: undefined, wacht: Date.now() - t0 };
  console.info(`${r.stad.naam} is gemaakt in ${((Date.now() - t0) / 1000).toFixed(1)} s`, r.tijd, r.aantal, r.mist);
  meldStraten(r.straten);
  const stad = { ...r.stad, id: o.id, _uitPakket: true };
  if (r.later.length) {
    stad.vakken.klaar = [];
    koppel(stad, w, o.zuinig);
  } else w.terminate();
  return stad;
}
/** De bouwer aan het spel geven (wereld/vakken.js): die zegt welk stuk het eerst nodig is en hoort wat er klaar is. Zonder `w` gaat het bouwen verder waar het gebleven was */
function koppel(stad, w, zuinig = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 8) {
  const F = [],
    B = [],
    t0 = Date.now(),
    M = (window.ngBouw = { km2: stad.km2, vakken: stad.vakken.alle.length, klaar: stad.vakken.vast.length + stad.vakken.klaar.length, bytes: 0, aantal: {}, tijd: {}, ms: 0, af: false }), // prettier-ignore
    bericht = ({ data: d }) => {
      const q = d.vak || d.weg;
      if (d.vol) stad.bouwer.vol = true;
      if (d.fout) console.warn(d.fout, d.spoor);
      if (d.alles) {
        M.af = true;
        w.terminate();
        console.info(`${stad.naam} is helemaal klaar, ${Math.round((Date.now() - t0) / 1000)} s na het begin van het spel`, M); // prettier-ignore
      }
      if (!q) return;
      M.klaar += d.vak ? 1 : -1;
      M.bytes += d.bytes || 0;
      M.ms = Date.now() - t0;
      for (const [uit, bij] of [[M.aantal, d.aantal], [M.tijd, d.tijd]]) for (const n in bij) uit[n] = (uit[n] || 0) + bij[n]; // prettier-ignore
      F.length ? F.forEach(f => f(...q, !!d.weg)) : B.push([...q, !!d.weg]);
    };
  const nieuw = !w;
  w ??= new Worker(new URL('./werker.js', import.meta.url), { type: 'module', name: taal() });
  w.onmessage = bericht;
  w.onerror = e => console.warn('de bouwer stopt', e.message);
  if (nieuw) w.postMessage({ hervat: true, id: stad.id, zuinig });
  stad.bouwer = {
    vol: false,
    wil: (L, dichtbij, x, z) => w.postMessage({ wil: L, dichtbij, plek: [x, z] }),
    op: f => {
      F.push(f);
      for (const q of B.splice(0)) f(...q);
    },
  };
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
    ? tekst2('bouw.vol')
    : /geen straten/.test(t)
      ? tekst2('bouw.geenStraten')
      : /antwoordt|traag|fetch|network/i.test(t)
        ? tekst2('bouw.geenAntwoord')
        : /browser/.test(t)
          ? t
          : tekst2('bouw.mislukt');
};
/** het vak "Zo is dit gemaakt" klopt voor een live stad: alleen de bronnen die echt gebruikt zijn */
export function bronnen(stad) {
  const i = document.querySelector('#t-over [data-tekst-html="pagina:overWegen"]'),
    b = document.querySelector('#t-over [data-tekst-html="pagina:bronKaart"]'),
    nl = stad.bron === 'nl',
    /* bus en tram: zeggen waar de lijnen vandaan komen, en wat er geschat is */ ov = {
      echt: 'bouw.over.ovEcht',
      deels: 'bouw.over.ovDeels',
      geschat: 'bouw.over.ovGeschat',
    }[stad.ovTijden];
  if (i) i.textContent = tekst2(nl ? 'bouw.over.nl' : 'bouw.over.wereld') + (ov ? ' ' + tekst2(ov) : '');
  if (b)
    b.innerHTML =
      tekst2(nl ? 'bouw.over.bronNl' : 'bouw.over.bronWereld') +
      (stad.ovTijden && stad.ovTijden !== 'geschat' ? ' ' + tekst2('bouw.over.tijden') : '') +
      (stad.bronnen || []).map(q => ' ' + String(q.licentie).replace(/[<>&"]/g, '') + '.').join('');
}
/** venster om een andere plek te kiezen */
export function kiesPlek() {
  let d = $('plek');
  if (!d) {
    d = Object.assign(document.createElement('dialog'), { id: 'plek' });
    d.setAttribute('aria-labelledby', 'plek-kop');
    d.innerHTML = `<form method="dialog"><h2 id="plek-kop">${tekst2('plek.kop')}</h2><p>${tekst2('plek.uitleg')}</p><p class="plek-zoek"><input id="plek-in" type="search" autocomplete="off" enterkeyhint="search" maxlength="80" aria-label="${tekst2('plek.veld')}" placeholder="${tekst2('plek.hint')}"><button type="submit" id="plek-zoek">${tekst2('plek.zoeken')}</button></p><div id="plek-uit" role="status"></div><p class="plek-bron">${tekst2('plek.bron')}</p><button type="button" id="plek-dicht">${tekst2('plek.terug')}</button></form>`;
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
      U.textContent = tekst2('bouw.zoekt');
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
        if (!L.length) U.textContent = tekst2('bouw.nietsGevonden');
      } catch {
        U.textContent = tekst2('bouw.zoekFout');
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
  const metBron = await metLand(o);
  return new Promise(ok => {
    const w = new Worker(new URL('./werker.js', import.meta.url), { type: 'module', name: taal() }),
      uit = v => {
        clearTimeout(t);
        w.terminate();
        ok(v);
      },
      t = setTimeout(() => uit(false), 480e3);
    w.onmessage = ({ data: d }) => (d.klaar || d.fout) && uit(!!d.klaar);
    w.onerror = () => uit(false);
    w.postMessage({ ...metBron, stil: true, versie: VERSIE });
  });
}

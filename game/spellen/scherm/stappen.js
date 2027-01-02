// Beginnen in vier stappen: een land ophalen, een stad kiezen of laten bouwen, een spel, en extra's. Het eerste scherm van een spel zonder steden
// erin (scherm/kiesstad.js), en later te openen vanuit het beheerscherm. Voert niets in dat een stad nodig heeft.
import { installCityPack, listAvailableCities } from '../../engine/kern/updates.js';
import { pakketLijst, zetCode, codeBeleid } from '../../engine/kern/bron/pakket.js';
import { codeAan } from '../../engine/kern/bron/nakijken.js';
import { aanbodUit, haalAanbod } from '../../engine/kern/bron/aanbod.js';
import { LANG, landNaam, pakketVan, past, regioTekst, streekEnLand } from '../../engine/kern/bron/stadlijst.js';
import { landPakket, landVan } from '../../engine/kern/bron/landkeuze.js';
import { zoekPakketten } from '../../engine/kern/bron/zoeken.js';
import { landenKlaar } from '../../engine/kern/bron/landladen.js';
import { stadUitPakket, stadVanAdres } from '../../engine/kern/bron/stadlezen.js';
import { taal, taalKlaar } from '../../engine/kern/taal/taal.js';
import { toonTaalkeuze } from '../../engine/scherm/taalkeuze.js';
import { kleinBeeld } from '../../engine/scherm/laadbeeld.js';
import { magZien, slotOpen } from '../../engine/kern/slot.js';
import { slotSchakelaar } from './slot.js';
import { metNamen, pastBij } from '../overzicht.js';
import { metSlot, over } from './aanbod.js';
import { $, el } from './basis.js';
import { t } from '../taal/index.js';

const STAPPEN = ['land', 'stad', 'spel', 'extra'];
let d = null,
  slot = null,
  vast = false, // de eerste start: er is nog niets om naar terug te gaan
  stap = 0,
  bezig = false,
  beurt = 0,
  vraag = '', // wat er in het zoekveld staat
  spellen = null; // de ingebouwde spellen met hun naam
/** wat er gekozen is: land = code, of '' voor een land zonder pakket; stad = { id, naam } of { plek, naam } */
let keus = {};

const knop = (tekst, doe, p = {}) => {
    const b = el('button', { type: 'button', textContent: tekst, ...p });
    b.onclick = () => doe(b);
    return b;
  },
  meld = (tekst, fout) => {
    $('st-meld').textContent = tekst;
    $('st-meld').className = fout ? 'fout' : '';
  },
  /** waarom ophalen niet lukte, in gewone woorden */
  reden = e =>
    navigator.onLine === false ? t('stadkeuze.geenNet') : t('stadkeuze.mislukt', { fout: e?.message || e });

function bouw() {
  d = el('dialog', { id: 'stappen', className: 'op-venster' });
  d.setAttribute('aria-labelledby', 'st-kop');
  const spoor = el('ol', { id: 'st-spoor' });
  STAPPEN.forEach((_, i) => {
    spoor.append(
      el(
        'li',
        {},
        knop('', () => naar(i), { id: 'st-' + i })
      )
    );
  });
  const talen = el('div', { className: 'taalkeuze' }),
    status = el('p', { id: 'st-meld' });
  talen.dataset.taalkeuze = '';
  talen.setAttribute('role', 'group');
  status.setAttribute('role', 'status');
  d.append(
    el('header', {}, spoor, el('div', { id: 'st-rechts' }, (slot = slotSchakelaar()), talen)),
    el(
      'section',
      { id: 'st-vak' },
      el('h2', { id: 'st-kop', tabIndex: -1 }),
      el('p', { id: 'st-uitleg' }),
      status,
      el('u', { className: 'op-balk', id: 'st-balk', hidden: true }, el('s')),
      el('div', { id: 'st-inhoud' })
    ),
    el(
      'footer',
      {},
      knop('', () => (stap ? naar(stap - 1) : d.close()), { id: 'st-terug', className: 'op-rustig' }),
      knop('', verder, { id: 'st-verder', className: 'op-hoofd' })
    )
  );
  document.body.append(d);
  for (const n of ['keydown', 'keyup']) d.addEventListener(n, e => e.stopPropagation());
  d.addEventListener('cancel', e => (vast || bezig) && e.preventDefault());
  d.addEventListener('close', () => vast && d.showModal());
  toonTaalkeuze();
}

/** haalt een pakket op met de balk in beeld; geeft de id, of niets als het niet lukte */
async function haal(q) {
  if (bezig) return;
  bezig = true;
  const L = [...d.querySelectorAll('button,input')].filter(b => !b.disabled),
    balk = $('st-balk');
  for (const b of L) b.disabled = true;
  balk.hidden = false;
  balk.firstChild.style.transform = 'scaleX(0)';
  meld(t('stadkeuze.begint', { naam: q.naam }));
  try {
    navigator.storage?.persist?.().catch(() => {});
    const r = await installCityPack(q.pakket, (a, b) => {
      balk.firstChild.style.transform = `scaleX(${a / b})`;
      meld(t('stadkeuze.bezig', { naam: q.naam, a, b }));
    });
    meld('');
    return r.id;
  } catch (e) {
    meld(reden(e), true);
  } finally {
    bezig = false;
    balk.hidden = true;
    for (const b of L) b.disabled = false;
  }
}

/** mag de speler al naar deze stap? */
const open = i => i === 0 || (keus.land != null && (i === 1 || (!!keus.stad && (i === 2 || !!keus.spel))));
async function naar(i) {
  if (bezig || !open(i)) return;
  stap = i;
  vraag = '';
  meld('');
  await teken();
  $('st-vak').scrollTop = 0;
  begin();
}
/** de focus op wat al gekozen is, anders op de kop: daar leest een schermlezer verder */
const begin = () => ($('st-inhoud').querySelector('[aria-checked=true]') || $('st-kop')).focus();
function verder() {
  if (stap < 3) return void naar(stap + 1);
  const u = new URL(location.href);
  for (const k of ['stad', 'stadUrl', 'plek', 'naam', 'km', 'opnieuw', 'kamer', 'pakket', 'mode', 'begin'])
    u.searchParams.delete(k);
  if (keus.stad.plek) {
    u.searchParams.set('plek', keus.stad.plek);
    u.searchParams.set('naam', keus.stad.naam);
  } else u.searchParams.set('stad', keus.stad.id);
  u.searchParams.set('mode', keus.spel.id);
  location.href = u;
}

/** één regel om te kiezen: de naam en iets korts erover. `zoek` is wat het zoekveld verder nog mag vinden */
function regel(naam, onder, aan, kies, zoek = '') {
  const b = knop('', kies, { className: 'st-regel' });
  b.append(el('b', { textContent: naam }), el('small', { textContent: onder || '' }));
  b.dataset.zoek = [naam, onder, zoek].join(' ');
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', aan ? 'true' : 'false');
  return b;
}
/** een keuze op foto: met `onder` staat de naam op een bord in de foto en is dit de regel eronder */
function tegel(naam, beeld, aan, kies, onder) {
  const b = knop('', kies, { className: 'st-tegel' }),
    im = el('img', { alt: '', width: 320, height: 180, loading: 'lazy', src: beeld }),
    bord = el('b', { textContent: naam });
  im.onerror = () => im.remove();
  if (onder == null) b.append(el('i', {}, im), bord);
  else {
    bord.className = 'op-bord';
    b.append(el('i', {}, im, bord), el('small', { textContent: onder }));
  }
  b.dataset.zoek = [naam, onder].join(' ');
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', aan ? 'true' : 'false');
  return b;
}
const groep = (naam, L, soort = 'st-lijst') => {
    const g = el('div', { className: soort }, ...L);
    g.setAttribute('role', 'radiogroup');
    g.setAttribute('aria-label', naam);
    return g;
  },
  /** laat alleen zien wat bij het zoekveld past; een lijst zonder treffers verdwijnt met zijn kop */
  zeef = () => {
    for (const g of d.querySelectorAll('.st-lijst')) {
      let n = 0;
      for (const r of g.children) if (r.dataset.zoek != null) n += !(r.hidden = !past(r.dataset.zoek, vraag));
        else n++; // prettier-ignore
      g.hidden = !n;
      if (g.previousElementSibling?.matches('h3')) g.previousElementSibling.hidden = !n;
    }
  },
  /** het zoekveld boven een lijst; `altijd` ook als de lijst kort is */
  zoekveld = (tekst, n, altijd) => {
    if (n <= LANG && !altijd) return [];
    const v = el('input', { type: 'search', id: 'st-zoek', autocomplete: 'off', maxLength: 80, value: vraag, placeholder: tekst }); // prettier-ignore
    v.setAttribute('aria-label', tekst);
    v.oninput = () => {
      vraag = v.value;
      zeef();
    };
    return [v];
  },
  /** pakketten die anderen op GitHub hebben gezet: vindt ze op onderwerp, en opent bij een keuze eerst het venster met wat het is en van wie */
  vanAnderen = (soort, aanbod, er, hoort = () => true) => {
    const vak = el('div', {});
    if (aanbodUit() || navigator.onLine === false || new URLSearchParams(location.search).has('offline')) return vak;
    const bekend = new Set([...aanbod.map(q => q.pakket), ...er.map(m => pakketVan(m.updateUrl))].map(a => a.toLowerCase())); // prettier-ignore
    zoekPakketten(soort).then(({ lijst }) => {
      const L = lijst.filter(p => magZien(p) && hoort(p) && !bekend.has(p.adres.toLowerCase()));
      if (!L.length) return;
      vak.append(
        el('h3', { textContent: t('stappen.anderen') }),
        groep(
          t('stappen.anderen'),
          L.map(
            p =>
            regel(p.naam, t('pak.van', { wie: p.maker }), false, async () => {
              const { toonToevoegen } = await import('./toevoegen.js');
              await toonToevoegen(p.adres);
              await teken();
            }, p.descs?.[taal()] || p.desc) // prettier-ignore
          )
        )
      );
      zeef();
    });
    return vak;
  },
  opNaam = L => L.sort((a, b) => a.naam.localeCompare(b.naam, taal()));

const INHOUD = {
  async land(aanbod) {
    const klaar = await landenKlaar(),
      L = opNaam(
        [...new Set([...klaar, ...aanbod.landen.map(q => q.id.slice(5))])].map(code => ({
          code,
          naam: landNaam(code.toUpperCase(), taal()),
          q: aanbod.landen.find(q => q.id === landPakket(code)),
          er: klaar.includes(code),
        }))
      );
    if (!L.length && aanbod.fout)
      meld(t(navigator.onLine === false ? 'stadkeuze.geenNet' : 'stadkeuze.geenLijst'), true);
    const kies = async l => {
      if (!l.er && !(await haal({ ...l.q, naam: l.naam }))) return;
      if (keus.land !== l.code) keus = { land: l.code };
      await naar(1);
    };
    const steden = code => aanbod.steden.filter(s => streekEnLand(s.regio).land.toLowerCase() === code).length,
      ander = regel(t('stappen.anderLand'), t('stappen.anderLandUitleg'), keus.land === '', () =>
        kies({ code: '', er: true })
      );
    L.sort((a, b) => steden(b.code) - steden(a.code) || b.er - a.er); // landen met steden vooraan, dan wat er al is
    delete ander.dataset.zoek; // staat er altijd
    return [
      ...zoekveld(t('stappen.zoekLand'), L.length),
      groep(
        t('stappen.land'),
        L.map(l => {
          const n = steden(l.code);
          return regel(
            l.naam,
            n ? t(n === 1 ? 'stappen.eenStad' : 'stappen.steden', { n }) : t('stappen.geenStad'),
            keus.land === l.code,
            () => kies(l),
            l.code + ' ' + (l.q ? over(l.q) : '')
          );
        }).concat(ander),
        'st-lijst st-land'
      ),
      vanAnderen('land', aanbod.landen, await pakketLijst().catch(() => [])),
    ];
  },

  async stad(aanbod) {
    const er = (await listAvailableCities().catch(() => [])).filter(s => !/^live-/.test(s.id)),
      heeft = new Set(er.map(s => s.id)),
      klaar = await landenKlaar(),
      hoort = s => {
        const c = landVan(s.regio ? s : { bron: 'osm' });
        return keus.land ? c === keus.land : !c || !klaar.includes(c);
      },
      L = opNaam([...er, ...aanbod.steden.filter(q => !heeft.has(q.id))].filter(hoort)),
      kies = async s => {
        if (!heeft.has(s.id) && !(await haal(s))) return;
        keus.stad = { id: s.id, naam: s.naam };
        keus.spel = null;
        await naar(2);
      },
      [veld] = zoekveld(t('stappen.zoekPlaats'), 0, true),
      uit = el('div', { className: 'st-gevonden' }),
      vorm = el(
        'form',
        { className: 'st-zoek' },
        veld,
        el('button', { type: 'submit', textContent: t('stappen.zoek') })
      );
    vorm.onsubmit = async e => {
      e.preventDefault();
      const v = veld.value.trim(),
        ik = ++beurt;
      if (v.length < 2) return;
      uit.replaceChildren(el('p', { textContent: t('pak.zoeken') }));
      const { zoek } = await import('../../engine/maak/zoeken.js');
      const P = await zoek(v, keus.land).catch(() => null);
      if (ik !== beurt) return;
      uit.replaceChildren(
        ...(P?.length
          ? [
              groep(
                t('stappen.zelf'),
                P.map(p =>
                  regel(p.naam, p.uitleg, false, () => {
                    keus.stad = { plek: p.la.toFixed(4) + ',' + p.lo.toFixed(4), naam: p.naam };
                    keus.spel = null;
                    naar(2);
                  })
                )
              ),
              el('p', { textContent: t('stappen.zelfUitleg') }),
            ]
          : [el('p', { textContent: t(P ? 'stappen.nietGevonden' : 'stadkeuze.geenNet') })])
      );
    };
    return [
      vorm,
      uit,
      groep(
        t('stappen.kant'),
        L.map(s => {
          const { streek, land } = streekEnLand(s.regio),
            waar = heeft.has(s.id) ? t('beheer.opApparaat') : keus.land ? streek : regioTekst(s.regio, taal());
          return tegel(s.naam, kleinBeeld(s.id, land.toLowerCase()), keus.stad?.id === s.id, () => kies(s), waar);
        }),
        'st-tegels'
      ),
      vanAnderen('stad', aanbod.steden, er, hoort),
    ];
  },

  async spel(aanbod) {
    spellen ||= await metNamen();
    await taalKlaar();
    const pakketten = (await pakketLijst().catch(() => [])).filter(m => m.soort === 'spel'),
      raw = keus.stad.id && (await stadJson(keus.stad.id)),
      heeft = new Set(pakketten.map(m => m.id)),
      kies = s => {
        keus.spel = s;
        naar(3);
      },
      spel = (id, naam, beeld, volwassen) =>
        tegel(naam, beeld, keus.spel?.id === id, () => kies({ id, naam, volwassen })),
      tegels = groep(
        t('stappen.spel'),
        [
          ...spellen
            .filter(s => magZien(s) && pastBij(s, raw))
            .map(s => spel(s.id, s.tekst(keus.stad.naam), `tex/spel/${s.id}-klein.webp`, s.volwassen)),
          ...pakketten.flatMap(m =>
            (m.spellen || [])
              .filter(magZien)
              .map(s => spel(`${m.id}/${s.id}`, s.naam, m.bases[0] + (s.beeld || ''), s.volwassen))
          ),
        ],
        'st-tegels st-spellen'
      ),
      nieuw = opNaam(aanbod.spellen.filter(q => !heeft.has(q.id)));
    return [
      ...zoekveld(t('beheer.zoek'), nieuw.length),
      tegels,
      ...(nieuw.length
        ? [
            el('h3', { textContent: t('stappen.meerSpellen') }),
            groep(
              t('stappen.meerSpellen'),
              nieuw.map(q => regel(q.naam, over(q), false, async () => (await haal(q)) && teken()))
            ),
          ]
        : []),
      vanAnderen('spel', aanbod.spellen, pakketten),
    ];
  },

  async extra(aanbod) {
    const er = (await pakketLijst().catch(() => [])).filter(m => m.soort === 'uitbreiding' && magZien(m)),
      L = [...opNaam(er), ...opNaam(aanbod.uitbreidingen.filter(q => !er.some(m => m.id === q.id)))]; // wat er al is staat vooraan
    const ander = vanAnderen('uitbreiding', aanbod.uitbreidingen, er);
    if (!L.length) return [el('p', { textContent: t('stappen.geenExtra') }), ander];
    return [
      ...zoekveld(t('beheer.zoek'), L.length),
      el(
        'div',
        { className: 'st-lijst' },
        ...L.map(q => {
          const m = er.includes(q) ? q : null,
            v = el('input', { type: 'checkbox', checked: !!m && codeAan(m, codeBeleid()) });
          v.onchange = async () => {
            const aan = v.checked;
            try {
              if (m) await zetCode(m.id, aan);
              else await haal(q);
            } catch (e) {
              meld(reden(e), true);
            }
            const melding = $('st-meld').textContent;
            await teken();
            if (melding) meld(melding, true);
          };
          const r = el(
            'label',
            { className: 'st-regel' },
            v,
            el('b', { textContent: q.naam }),
            el('small', { textContent: over(q) || '' })
          );
          r.dataset.zoek = q.naam + ' ' + (over(q) || '');
          return r;
        })
      ),
      ander,
    ];
  },
};
/** stad.json van een stad die hier staat: bij het spel, of uit het opgehaalde pakket */
async function stadJson(id) {
  try {
    return (await stadUitPakket(id)) || (await stadVanAdres(`steden/${id}/`));
  } catch {
    return null;
  }
}

async function teken() {
  const ik = ++beurt,
    n = STAPPEN[stap],
    gekozen = [
      keus.land == null ? '' : keus.land ? landNaam(keus.land.toUpperCase(), taal()) : t('stappen.anderLand'),
      keus.stad?.naam || '',
      keus.spel?.naam || '',
      '',
    ];
  STAPPEN.forEach((s, i) => {
    const b = $('st-' + i);
    b.textContent = gekozen[i] || t('stappen.' + s);
    b.setAttribute('aria-label', [`${i + 1}. ${t('stappen.' + s)}`, gekozen[i]].filter(Boolean).join(': '));
    b.parentNode.className = i < stap ? 'af' : '';
    b.disabled = !open(i);
    if (i === stap) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
  $('st-kop').textContent = t('stappen.kop_' + n);
  $('st-uitleg').textContent = t('stappen.uitleg_' + n);
  $('st-terug').textContent = t(stap ? 'stappen.vorige' : 'pak.terug');
  $('st-terug').hidden = vast && !stap;
  $('st-verder').textContent = stap < 3 ? t('stappen.volgende') : t('stappen.start', { stad: keus.stad.naam });
  $('st-verder').hidden = !open(Math.min(3, stap + 1));
  slot.vertaal();
  const L = await INHOUD[n](metSlot(await haalAanbod()));
  if (ik !== beurt) return;
  $('st-inhoud').replaceChildren(...L);
  zeef();
}

/** opent de stappen. Met `eersteKeer` sluit het scherm niet: aan het eind gaat het naar de gekozen stad */
export async function toonStappen({ eersteKeer = false } = {}) {
  if (!d) {
    bouw();
    addEventListener('online', () => d.open && !bezig && teken());
    addEventListener('ng-poort', () => {
      if (!d.open || bezig) return;
      if (keus.spel?.volwassen && !slotOpen()) {
        keus.spel = null;
        stap = Math.min(stap, 2);
      }
      teken();
    });
    const { haak } = await import('../../engine/kern/haken.js');
    haak('taal', () => d.open && teken());
  }
  vast = eersteKeer;
  keus = {};
  vraag = '';
  stap = 0;
  if (!d.open) d.showModal();
  meld('');
  await teken();
  begin();
}

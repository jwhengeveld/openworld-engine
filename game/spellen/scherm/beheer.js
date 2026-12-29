// Het beheerscherm: steden, spellen en uitbreidingen op één schermvullend venster. Wisselen, ophalen, bijwerken, aan en uit, weghalen en erbij
// zetten. Werkt ook voordat er een stad geladen is (de lichte app, scherm/kiesstad.js): daarom voert het niets in dat een stad nodig heeft.
import {
  bekijkPakket,
  checkPakket,
  installCityPack,
  listAvailableCities,
  removeCityPack,
} from '../../engine/kern/updates.js';
import { pakketLijst, zetCode, codeBeleid } from '../../engine/kern/bron/pakket.js';
import { codeAan } from '../../engine/kern/bron/nakijken.js';
import { haalAanbod, nogNiet } from '../../engine/kern/bron/aanbod.js';
import { leesAdres } from '../../engine/kern/bron/adres.js';
import { opslagStand, wisOpgehaald } from '../../engine/kern/cache.js';
import { vergeetBegin } from '../../engine/kern/beginstad.js';
import { toonTaalkeuze } from '../../engine/scherm/taalkeuze.js';
import { toonToevoegen, bronNaam, naarStad, mb, SOORT } from './toevoegen.js';
import { over } from './aanbod.js';
import { $, el } from './basis.js';
import { t } from '../taal/index.js';

const TABS = ['steden', 'spellen', 'uitbreidingen'],
  SOORT_VAN = { steden: 'stad', spellen: 'spel', uitbreidingen: 'uitbreiding' };
let d = null,
  tab = 'steden',
  eerste = false, // de eerste start zonder stad: het scherm sluit niet
  beurt = 0,
  bezig = false,
  geladen = null; // wat er bij de start van het spel stond: verschilt het, dan moet er herladen worden
const zonderNet = () => globalThis.navigator?.onLine === false,
  hier = () => globalThis.STAD?.id,
  inSpel = () => !!globalThis.STAD;

/** wat alleen na opnieuw laden verandert: de spellen en uitbreidingen met hun versie en of ze aanstaan */
const stempel = L =>
  L.filter(m => m.soort === 'spel' || m.soort === 'uitbreiding')
    .map(m => `${m.id}@${m.versie}:${codeAan(m, codeBeleid())}`)
    .sort()
    .join();
/** bij de start van het spel: dit is wat er geladen wordt */
export const onthoudGeladen = async () => void (geladen ??= stempel(await pakketLijst().catch(() => [])));

const meld = (tekst, fout) => {
  $('bh-meld').textContent = tekst;
  $('bh-meld').className = fout ? 'fout' : '';
};
const knop = (tekst, doe, p = {}) => {
  const b = el('button', { type: 'button', textContent: tekst, ...p });
  b.onclick = () => doe(b);
  return b;
};

function bouw() {
  d = el('dialog', { id: 'beheer', className: 'op-venster' });
  d.setAttribute('aria-labelledby', 'bh-kop');
  d.dataset.tabs = '#beheer [role=tab]';
  const nav = el('nav', {});
  nav.setAttribute('role', 'tablist');
  for (const n of TABS) {
    const b = knop('', () => kiesTab(n), { id: 'bh-tab-' + n });
    b.setAttribute('role', 'tab');
    nav.append(b);
  }
  const talen = el('div', { className: 'taalkeuze', id: 'bh-taal' }),
    balk = el('u', { className: 'op-balk', id: 'sk-balk', hidden: true }, el('s')),
    status = el('p', { id: 'bh-meld' });
  talen.dataset.taalkeuze = '';
  talen.setAttribute('role', 'group');
  status.setAttribute('role', 'status');
  nav.append(
    talen,
    knop('', () => d.close(), { id: 'bh-terug', className: 'op-rustig' })
  );
  d.append(
    nav,
    el(
      'section',
      { id: 'bh-vak' },
      el('h2', { id: 'bh-kop' }),
      el('p', { id: 'bh-uitleg' }),
      status,
      balk,
      el('p', { id: 'bh-herlaad', hidden: true }),
      el('ul', { id: 'bh-lijst' }),
      el('div', { id: 'bh-onder' })
    )
  );
  document.body.append(d);
  for (const n of ['keydown', 'keyup']) d.addEventListener(n, e => e.stopPropagation());
  // bij de eerste start zit er niets achter: dan blijft het open
  d.addEventListener('cancel', e => eerste && e.preventDefault());
  d.addEventListener('close', () => eerste && d.showModal());
  addEventListener('ng-pakketten', () => d.open && teken());
  addEventListener('online', () => d.open && teken());
  toonTaalkeuze();
}

function kiesTab(n) {
  if (bezig) return;
  tab = n;
  meld('');
  teken();
}

/** is er genoeg plaats? Tijdens het wisselen staat een stad even twee keer in de opslag. Weet de browser het niet, dan proberen we het gewoon */
async function pastHet(bytes) {
  try {
    navigator.storage?.persist?.().catch(() => {}); // vraag de browser de opslag niet zelf op te ruimen
    const s = await navigator.storage?.estimate?.();
    return !s?.quota || s.quota - (s.usage || 0) > bytes * 2.2;
  } catch {
    return true;
  }
}
const balk = deel => {
  const b = $('sk-balk');
  b.hidden = deel == null;
  b.firstChild.style.transform = `scaleX(${deel || 0})`;
};

/** eerste start: haalt de gekozen stad meteen op en begint erin */
async function haal(q, maat) {
  if (bezig) return;
  bezig = true;
  const knoppen = [...d.querySelectorAll('button')];
  for (const b of knoppen) b.disabled = true;
  try {
    if (maat && !(await pastHet(maat))) throw new Error(t('stadkeuze.teVol', { maat: mb(maat * 2.2) }));
    balk(0);
    meld(t('stadkeuze.begint', { naam: q.naam }));
    const r = await installCityPack(q.pakket, (a, b) => {
      balk(a / b);
      meld(t('stadkeuze.bezig', { naam: q.naam, a, b }));
    });
    meld(t('stadkeuze.klaar', { naam: q.naam }));
    naarStad(r.id);
  } catch (e) {
    bezig = false;
    balk(null);
    for (const b of knoppen) b.disabled = false;
    meld(zonderNet() ? t('stadkeuze.geenNet') : t('stadkeuze.mislukt', { fout: e?.message || e }), true);
  }
}

async function bijwerken(m, b) {
  b.disabled = true;
  const r = await checkPakket(m);
  if (!r.nieuw) {
    meld(r.fout ? t('pak.gaatNiet', { fout: r.fout }) : t('pak.nieuwste', { naam: m.naam, v: m.versie }), !!r.fout);
    b.disabled = false;
    return;
  }
  try {
    await installCityPack(m.updateUrl, (a, n) => meld(t('pak.bezig', { naam: m.naam, a, n })));
    meld(t('pak.klaar', { naam: m.naam, v: r.versie }));
  } catch (e) {
    meld(t('pak.bijFout', { fout: e?.message || e }), true);
  }
  await teken();
}
async function verwijder(m, b) {
  b.disabled = true;
  await removeCityPack(m.id);
  if (m.id === hier()) {
    vergeetBegin(); // anders begint een spel zonder eigen steden de volgende keer weer bij deze
    const u = new URL(location.href);
    u.searchParams.delete('stad');
    location.href = u; // deze stad is weg: terug naar de gewone
    return;
  }
  meld(t('pak.weg', { naam: m.naam }));
  dispatchEvent(new CustomEvent('ng-pakketten'));
}
/** de schakelaar voor eigen code; bij een uitbreiding is dat de hele uitbreiding */
function schakelaar(m) {
  const v = el('input', { type: 'checkbox' }),
    beleid = codeBeleid();
  v.checked = codeAan(m, beleid);
  v.disabled = beleid === 'uit';
  const zet = async aan => {
    try {
      await zetCode(m.id, aan);
      meld('');
    } catch (e) {
      meld(t('pak.gaatNiet', { fout: e?.message || e }), true);
    }
    await teken();
  };
  v.onchange = async () => {
    if (!v.checked || beleid === 'vrij') return void zet(v.checked);
    v.checked = false;
    const { vraagPoort } = await import('../../engine/scherm/poort.js');
    vraagPoort(() => zet(true), {
      kop: t('pak.codeKop'),
      tekst: t('pak.codeVraag', { naam: m.naam, wie: m.maker || t('pak.maker'), waar: bronNaam(m.updateUrl) }),
    });
  };
  return el('label', {}, v, t(m.soort === 'uitbreiding' ? 'beheer.aan' : 'pak.eigenCode'));
}

function rij(naam, regels, acties) {
  const tekst = el('div', {}, el('b', { textContent: naam }));
  for (const r of regels.filter(Boolean)) tekst.append(el('small', { textContent: r }));
  return el('li', {}, tekst, el('div', { className: 'bh-acties' }, ...acties));
}
/** goedgekeurd, of zelf toegevoegd? */
const herkomst = (m, aanbod) => {
  const goed = aanbod.some(
    q => q.id === m.id && leesAdres(q.pakket).some(basis => basis + 'pack.json' === m.updateUrl)
  );
  return t(goed ? 'beheer.goedgekeurd' : 'beheer.zelf');
};
/** een rij voor iets dat als pakket op dit apparaat staat */
function pakketRij(m, aanbod, stand) {
  const st = stand.get(m.id),
    stad = (m.soort || 'stad') === 'stad';
  return rij(
    m.naam,
    [
      [
        t('pak.versie', { v: m.versie }),
        m.bytes && mb(m.bytes + (m.codeBinnen ? m.codeBytes || 0 : 0)),
        herkomst(m, aanbod),
        m.maker && t('pak.van', { wie: m.maker }),
        bronNaam(m.updateUrl),
      ]
        .filter(Boolean)
        .join(' · '),
      over(m),
      m.spellen?.length && t('pak.spellen', { lijst: m.spellen.map(s => s.naam).join(', ') }),
      ...Object.entries(st?.nietHier || {}).map(([id, r]) => `${m.spellen.find(s => s.id === id)?.naam || id}: ${r}`),
      st?.uitgezet && t('pak.overgeslagen'),
      st?.fout && t('pak.codeFout', { fout: st.fout }),
    ],
    [
      ...(m.stempel ? [schakelaar(m)] : []),
      ...(stad ? [stadKnop(m)] : []),
      knop(t('pak.bijwerken'), b => bijwerken(m, b)),
      knop(t('pak.verwijderen'), b => verwijder(m, b)),
    ]
  );
}
const stadKnop = s =>
  s.id === hier()
    ? el('em', { textContent: t('beheer.hierNu') })
    : knop(t(inSpel() ? 'beheer.wisselen' : 'pak.spelen'), () => naarStad(s.id), { className: 'bh-speel' });

/** iets uit het aanbod dat hier nog niet staat; de grootte staat in het pakket zelf */
function aanbodRij(q) {
  let maat = 0;
  const k = knop(t('beheer.ophalen'), () => {
      if (eerste && q.soort === 'stad') return void haal(q, maat);
      toonToevoegen(q.pakket).then(teken); // eerst zien wat het is en hoe groot
    }),
    r = rij(q.naam, [t('stadkeuze.maatKomt'), over(q)], [k]),
    klein = r.querySelector('small'),
    vast = [SOORT[q.soort], q.regio, t('beheer.goedgekeurd')].filter(Boolean);
  bekijkPakket(q.pakket)
    .then(
      ({ k: p }) => {
        if (p.soort !== q.soort || p.stad.id !== q.id) throw new Error(t('stadkeuze.andersDan'));
        maat = p.totaal + p.codeBestanden.reduce((n, b) => n + b.grootte, 0);
        klein.textContent = [...vast, mb(maat)].join(' · ');
      },
      e => {
        klein.textContent = zonderNet() ? t('stadkeuze.maatOnbekend') : String(e?.message || e);
        if (!zonderNet()) k.disabled = true;
      }
    )
    .catch(e => {
      klein.textContent = e.message;
      k.disabled = true;
    });
  return r;
}

/** de eenvoudige spellen zonder code (json), alleen als het spel draait */
async function modusRijen() {
  if (!inSpel()) return { rijen: [], onder: [] };
  const M = await import('../../engine/kern/modi.js'),
    { G } = await import('../../engine/kern/core.js'),
    rijen = M.alleExtraModi().map(m =>
      rij(
        m.naam,
        [[t('pak.versie', { v: m.versie || '1.0.0' }), t('beheer.zelf')].join(' · ')],
        [
          knop(t('pak.spelen'), async () => {
            const { ui } = await import('../../engine/kern/melding.js');
            d.close();
            G.switchMode?.(m.id);
            ui.menu?.(false);
          }),
          knop(t('pak.verwijderen'), async () => {
            await M.verwijderModus(m.id);
            G.verversModi?.();
            meld(t('pak.modusWeg', { naam: m.naam }));
            await teken();
          }),
        ]
      )
    ),
    adres = el('input', { type: 'url', id: 'upd-mode-url', placeholder: t('beheer.jsonAdres') }),
    haalKnop = knop(
      t('beheer.ophalen'),
      async b => {
        const url = adres.value.trim();
        if (!url) return;
        b.disabled = true;
        meld(t('pak.modusOphalen'));
        try {
          const res = await M.installeerModusPakket(url);
          G.verversModi?.();
          meld(t('pak.modusBij', { naam: res.def.naam }));
          await teken();
        } catch (e) {
          meld(t('pak.mislukt', { fout: e?.message || e }), true);
          b.disabled = false;
        }
      },
      { id: 'upd-mode-btn' }
    );
  adres.setAttribute('aria-label', t('beheer.jsonAdres'));
  return { rijen, onder: [el('div', { className: 'bh-url' }, adres, haalKnop)] };
}

/** vult het scherm opnieuw */
async function teken() {
  const ik = ++beurt,
    soort = SOORT_VAN[tab];
  if (bezig) return;
  for (const n of TABS) {
    const b = $('bh-tab-' + n);
    b.textContent = t('beheer.' + n);
    b.setAttribute('aria-selected', n === tab);
  }
  $('bh-terug').textContent = t('pak.terug');
  $('bh-terug').hidden = eerste;
  $('bh-taal').hidden = !eerste;
  $('bh-taal').setAttribute('aria-label', t('stadkeuze.taal'));
  $('bh-kop').textContent = eerste && tab === 'steden' ? t('stadkeuze.kop') : t('beheer.' + tab);
  $('bh-uitleg').textContent = eerste && tab === 'steden' ? t('stadkeuze.uitleg') : t('beheer.uitleg_' + tab);
  const [aanbod, pakketten, steden, modi, stand, opslag] = await Promise.all([
    haalAanbod(),
    pakketLijst().catch(() => []),
    listAvailableCities().catch(() => []),
    tab === 'spellen' ? modusRijen() : { rijen: [], onder: [] },
    inSpel() ? import('../pakket.js').then(m => m.codeStand) : new Map(),
    opslagStand().catch(() => null),
  ]);
  if (ik !== beurt) return;
  const alles = [...aanbod.steden, ...aanbod.spellen, ...aanbod.uitbreidingen],
    van = m => (m.soort || 'stad') === soort,
    er = pakketten.filter(van),
    rijen = [];
  if (tab === 'steden') {
    const opId = new Map(er.map(m => [m.id, m]));
    for (const s of steden) {
      const m = opId.get(s.id);
      opId.delete(s.id);
      rijen.push(
        m
          ? pakketRij(m, alles, stand)
          : rij(
              s.naam || s.id,
              [
                [s.versie && t('pak.versie', { v: s.versie }), s.regio, t('beheer.ingebouwd')]
                  .filter(Boolean)
                  .join(' · '),
                over(s),
              ],
              [stadKnop(s)]
            )
      );
    }
    for (const m of opId.values()) rijen.push(pakketRij(m, alles, stand));
  } else rijen.push(...er.map(m => pakketRij(m, alles, stand)), ...modi.rijen);
  const heeft = [...pakketten.filter(van).map(m => m.id), ...(tab === 'steden' ? steden.map(s => s.id) : [])];
  rijen.push(...nogNiet(aanbod[tab], heeft).map(aanbodRij));
  if (!rijen.length) rijen.push(el('li', { className: 'bh-leeg', textContent: t('beheer.leeg_' + tab) }));
  $('bh-lijst').replaceChildren(...rijen);

  const onder = [knop(t('beheer.github'), () => toonToevoegen().then(teken), { id: 'bh-github' })];
  if (tab === 'steden')
    onder.push(knop(t('stadkeuze.eigenPlek'), () => import('../../engine/maak/live.js').then(m => m.kiesPlek()), { id: 'sk-plek' })); // prettier-ignore
  onder.push(...modi.onder);
  if (opslag?.aantal && !eerste)
    onder.push(
      el(
        'div',
        { className: 'bh-url' },
        el('span', {
          textContent: t(opslag.bytes ? 'pak.bewaardMb' : 'pak.bewaard', {
            n: opslag.aantal,
            mb: mb(opslag.bytes || 0),
          }),
        }),
        knop(t('pak.wissen'), async () => {
          await wisOpgehaald();
          meld(t('pak.gewist'));
          await teken();
        })
      )
    );
  $('bh-onder').replaceChildren(...onder);

  const anders = geladen != null && inSpel() && stempel(pakketten) !== geladen;
  $('bh-herlaad').hidden = !anders;
  if (anders)
    $('bh-herlaad').replaceChildren(
      el('span', { textContent: t('beheer.herlaadNodig') }),
      knop(t('pak.herladen'), () => location.reload(), { className: 'op-hoofd' })
    );
  if (eerste) {
    const niets = tab === 'steden' && !aanbod.steden.length && !steden.length;
    if (zonderNet() && (aanbod.fout || niets)) meld(t('stadkeuze.geenNet'), true);
    else if (aanbod.fout) meld(t('stadkeuze.geenLijst'), true);
    else if (aanbod.oud) meld(t('stadkeuze.oud'));
  }
}

/** opent het scherm op een tab ('steden', 'spellen', 'uitbreidingen'). Met `eerste` sluit het niet: kiezen gaat naar een ander adres */
export async function toonBeheer({ kies = 'steden', eersteKeer = false } = {}) {
  if (!d) bouw();
  eerste = eersteKeer;
  tab = TABS.includes(kies) ? kies : 'steden';
  meld('');
  balk(null);
  if (!d.open) d.showModal();
  $('bh-tab-' + tab).focus();
  await teken();
}

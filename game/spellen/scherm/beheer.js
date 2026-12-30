// Het beheerscherm: landen, steden, spellen en uitbreidingen op één schermvullend venster. Wisselen, ophalen, bijwerken, aan en uit, weghalen en erbij
// zetten. Werkt ook voordat er een stad geladen is (de lichte app, scherm/kiesstad.js): daarom voert het niets in dat een stad nodig heeft.
import {
  bekijkPakket,
  checkPakket,
  installCityPack,
  listAvailableCities,
  removeCityPack,
  straksKlaar,
} from '../../engine/kern/updates.js';
import { pakketLijst, zetCode, codeBeleid } from '../../engine/kern/bron/pakket.js';
import { codeAan } from '../../engine/kern/bron/nakijken.js';
import { haalAanbod, nogNiet, aanbodUit } from '../../engine/kern/bron/aanbod.js';
import { LANG, deelLink, landNaam, pakketVan, past, perLand, regioTekst } from '../../engine/kern/bron/stadlijst.js';
import { isGoed } from '../../engine/kern/bron/vanzelf.js';
import { wachtOpKlik } from './vanzelf.js';
import { leesAdres } from '../../engine/kern/bron/adres.js';
import { opslagStand, wisOpgehaald } from '../../engine/kern/cache.js';
import { vergeetBegin } from '../../engine/kern/beginstad.js';
import { taal } from '../../engine/kern/taal/taal.js';
import { toonTaalkeuze } from '../../engine/scherm/taalkeuze.js';
import { toonToevoegen, bronNaam, naarStad, mb, SOORT } from './toevoegen.js';
import { metSlot, over } from './aanbod.js';
import { landenHier } from '../../engine/kern/bron/landladen.js';
import { landPakket } from '../../engine/kern/bron/landkeuze.js';
import { magZien } from '../../engine/kern/slot.js';
import { slotSchakelaar } from './slot.js';
import { $, el } from './basis.js';
import { t } from '../taal/index.js';

const TABS = ['landen', 'steden', 'spellen', 'uitbreidingen'],
  SOORT_VAN = { landen: 'land', steden: 'stad', spellen: 'spel', uitbreidingen: 'uitbreiding' };
let d = null,
  slot = null,
  tab = 'steden',
  eerste = false, // de eerste start zonder stad: het scherm sluit niet
  beurt = 0,
  bezig = false,
  klaar = new Map(), // nieuwe versies die bij de volgende start meedoen: id -> versie
  geladen = null; // wat er bij de start van het spel stond: verschilt het, dan moet er herladen worden
const zonderNet = () => globalThis.navigator?.onLine === false,
  hier = () => globalThis.STAD?.id,
  inSpel = () => !!globalThis.STAD;

/** wat alleen na opnieuw laden verandert: de spellen en uitbreidingen met hun versie en of ze aanstaan */
const stempel = L =>
  L.filter(m => ['land', 'spel', 'uitbreiding'].includes(m.soort))
    .map(m => `${m.id}@${m.versie}:${codeAan(m, codeBeleid()) && (m.soort !== 'uitbreiding' || magZien(m))}`)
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
    status = el('p', { id: 'bh-meld' }),
    zoek = el('input', { type: 'search', id: 'bh-zoek', hidden: true, autocomplete: 'off', maxLength: 60 });
  zoek.oninput = filter;
  talen.dataset.taalkeuze = '';
  talen.setAttribute('role', 'group');
  status.setAttribute('role', 'status');
  nav.append(
    (slot = slotSchakelaar()),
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
      zoek,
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
  addEventListener('ng-poort', () => d.open && teken());
  toonTaalkeuze();
}

function kiesTab(n) {
  if (bezig) return;
  tab = n;
  $('bh-zoek').value = '';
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
/** kijkt bij elk pakket op dit apparaat, en zet er meteen de nieuwste versie van neer */
async function allesBij(b) {
  b.disabled = true;
  meld(t('pak.kijken'));
  const gedaan = [],
    mis = [];
  for (const m of await pakketLijst().catch(() => [])) {
    const r = await checkPakket(m);
    if (r.fout) mis.push(m.naam);
    if (!r.nieuw) continue;
    try {
      await installCityPack(m.updateUrl, (a, n) => meld(t('pak.bezig', { naam: m.naam, a, n })));
      wachtOpKlik.delete(m.id);
      gedaan.push(`${m.naam} ${r.versie}`);
    } catch {
      mis.push(m.naam);
    }
  }
  await teken();
  if (mis.length) meld(t('beheer.nietBij', { lijst: mis.join(', ') }), true);
  else meld(gedaan.length ? t('beheer.welBij', { lijst: gedaan.join(', ') }) : t('beheer.allesNieuw'));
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

/**
 * Eén ding in de lijst: de naam, één korte regel en de knop die je het meest nodig hebt. De rest staat achter Meer.
 * meer: gewone regels die daar staan; let: meldingen die altijd in beeld blijven; rest: de overige knoppen
 */
function rij(naam, kort, acties, { meer = [], let: let_ = [], rest = [] } = {}) {
  const klein = r => el('small', { textContent: r }),
    vak = el('div', { className: 'bh-meer', hidden: true }, ...meer.filter(Boolean).map(klein)),
    li = el(
      'li',
      {},
      el('div', {}, el('b', { textContent: naam }), klein(kort || ''), ...let_.filter(Boolean).map(klein))
    );
  if (rest.length) vak.append(el('div', { className: 'bh-acties' }, ...rest));
  if (vak.childElementCount) {
    const b = knop(t('beheer.meer'), () => b.setAttribute('aria-expanded', !(vak.hidden = !vak.hidden)), { className: 'op-rustig' }); // prettier-ignore
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-label', t('beheer.meerOver', { naam }));
    acties = [...acties, b];
  }
  li.append(el('div', { className: 'bh-acties' }, ...acties));
  if (vak.childElementCount) li.append(vak);
  return li;
}
/** de regel met kleine gegevens van een stad waar de speler op kan zoeken: ook het land, in zijn eigen taal */
const zoekbaar = (li, s) => {
  li.dataset.zoek = [s.naam, regioTekst(s.regio, taal()), s.regio, over(s)].filter(Boolean).join(' ');
  return li;
};
const kopje = naam => el('li', { className: 'bh-land' }, el('h3', { textContent: naam }));
/** laat zien wat bij het zoekveld past; een kop zonder regels eronder verdwijnt mee */
function filter() {
  const v = $('bh-zoek').hidden ? '' : $('bh-zoek').value;
  let kop = null,
    n = 0;
  for (const li of $('bh-lijst').children) {
    if (li.id === 'bh-niets') continue;
    if (li.classList.contains('bh-land')) {
      kop = li;
      kop.hidden = true;
      continue;
    }
    li.hidden = !past(li.dataset.zoek ?? li.textContent, v);
    if (li.hidden) continue;
    n++;
    if (kop) kop.hidden = false;
  }
  const niets = $('bh-niets');
  if (niets) niets.hidden = n > 0;
}

/** deelt de link: op een telefoon met het deelvenster, anders naar het klembord, en kan dat niet dan staat hij in beeld om over te nemen */
async function deel(naam, url, b) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches)
    try {
      return await navigator.share({ title: naam, url });
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  try {
    await navigator.clipboard.writeText(url);
    b.textContent = t('beheer.gekopieerd');
    setTimeout(() => (b.textContent = t('beheer.deel')), 2500);
  } catch {
    meld(url);
  }
}
/** de knop om iets te delen, of niets als er geen link voor is */
function deelKnop(s, o) {
  const url = deelLink(s, { uit: aanbodUit(), ...o });
  if (!url) return [];
  const b = knop(t('beheer.deel'), b => deel(s.naam, url, b), { className: 'op-rustig' });
  b.setAttribute('aria-label', t('beheer.deelNaam', { naam: s.naam }));
  return [b];
}

/** de naam zoals de speler hem kent: een land heet zoals in zijn eigen taal */
const naamVan = q => (q.soort === 'land' ? landNaam(q.id.slice(5).toUpperCase(), taal()) : q.naam);

/** een rij voor iets dat als pakket op dit apparaat staat */
function pakketRij(m, aanbod, stand) {
  const st = stand.get(m.id),
    stad = (m.soort || 'stad') === 'stad',
    eigenCode = m.stempel && m.soort !== 'land';
  return rij(
    naamVan(m),
    stad ? regioTekst(m.regio, taal()) : over(m),
    [...(eigenCode && !stad ? [schakelaar(m)] : []), ...(stad ? [stadKnop(m)] : [])],
    {
      meer: [
        stad && over(m),
        [
          t('pak.versie', { v: m.versie }),
          m.bytes && mb(m.bytes + (m.codeBinnen ? m.codeBytes || 0 : 0)),
          t(isGoed(m, aanbod) ? 'beheer.goedgekeurd' : 'beheer.zelf'),
          m.maker && t('pak.van', { wie: m.maker }),
          bronNaam(m.updateUrl),
        ]
          .filter(Boolean)
          .join(', '),
        m.spellen?.length &&
          t('pak.spellen', {
            lijst: m.spellen
              .filter(magZien)
              .map(s => s.naam)
              .join(', '),
          }),
      ],
      let: [
        klaar.has(m.id)
          ? t('beheer.straks', { v: klaar.get(m.id) })
          : wachtOpKlik.has(m.id) && t('beheer.nieuwer', { v: wachtOpKlik.get(m.id) }),
        ...Object.entries(st?.nietHier || {}).map(([id, r]) => `${m.spellen.find(s => s.id === id)?.naam || id}: ${r}`),
        st?.uitgezet && t('pak.overgeslagen'),
        st?.fout && t('pak.codeFout', { fout: st.fout }),
      ],
      rest: [
        ...(eigenCode && stad ? [schakelaar(m)] : []),
        knop(t('pak.bijwerken'), b => bijwerken(m, b)),
        ...deelKnop({ ...m, pakket: pakketVan(m.updateUrl) }, { inAanbod: isGoed(m, aanbod) }),
        knop(t('pak.verwijderen'), b => verwijder(m, b)),
      ],
    }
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
    kort = regioTekst(q.regio, taal()) || over(q),
    r = rij(naamVan(q), kort, [k], {
      meer: [q.regio && over(q), `${t('beheer.goedgekeurd')}, ${bronNaam(leesAdres(q.pakket)[0] + 'pack.json')}`],
      rest: deelKnop(q, { inAanbod: true }),
    }),
    klein = r.querySelector('small');
  // elk pakket heeft zijn eigen lijst: die halen we pas op als de regel in beeld komt, anders zijn het er bij vijftig steden vijftig tegelijk
  alsInBeeld(r, () =>
    bekijkEens(q.pakket)
      .then(({ k: p }) => {
        if (p.soort !== q.soort || p.stad.id !== q.id) throw new Error(t('stadkeuze.andersDan'));
        maat = p.totaal + p.codeBestanden.reduce((n, b) => n + b.grootte, 0);
        if (q.regio) klein.textContent = `${kort}, ${mb(maat)}`;
        else r.querySelector('.bh-meer').firstChild.textContent += `, ${mb(maat)}`;
      })
      .catch(e => {
        if (zonderNet()) return;
        klein.textContent = t('beheer.nuNiet');
        r.querySelector('.bh-meer').prepend(el('small', { textContent: String(e?.message || e) }));
        k.disabled = true;
      })
  );
  return r;
}
let kijker = null;
const taken = new WeakMap(),
  bekeken = new Map();
/** doet iets één keer, zodra dit element (bijna) te zien is */
function alsInBeeld(e, doe) {
  kijker ||= new IntersectionObserver(
    L => {
      for (const { isIntersecting, target } of L)
        if (isIntersecting) {
          kijker.unobserve(target);
          taken.get(target)?.();
        }
    },
    { root: $('bh-vak'), rootMargin: '150px 0px' }
  );
  taken.set(e, doe);
  kijker.observe(e);
}
/** wat al bekeken is niet bij elk tekenen opnieuw ophalen */
function bekijkEens(adres) {
  if (!bekeken.has(adres)) {
    const p = bekijkPakket(adres);
    bekeken.set(adres, p);
    p.catch(() => bekeken.delete(adres));
  }
  return bekeken.get(adres);
}

/** de eenvoudige spellen zonder code (json), alleen als het spel draait */
async function modusRijen() {
  if (!inSpel()) return { rijen: [], onder: [] };
  const M = await import('../../engine/kern/modi.js'),
    { G } = await import('../../engine/kern/core.js'),
    rijen = M.alleExtraModi().map(m =>
      rij(m.naam, [t('pak.versie', { v: m.versie || '1.0.0' }), t('beheer.zelf')].join(', '), [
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
      ])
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
  slot.vertaal();
  $('bh-terug').textContent = t('pak.terug');
  $('bh-terug').hidden = eerste;
  $('bh-taal').hidden = !eerste;
  $('bh-taal').setAttribute('aria-label', t('stadkeuze.taal'));
  $('bh-kop').textContent = eerste && tab === 'steden' ? t('stadkeuze.kop') : t('beheer.' + tab);
  $('bh-uitleg').textContent = eerste && tab === 'steden' ? t('stadkeuze.uitleg') : t('beheer.uitleg_' + tab);
  const [aanbod, pakketten, steden, modi, stand, opslag, straks] = await Promise.all([
    haalAanbod().then(metSlot),
    pakketLijst().then(
      L => L.filter(m => magZien(m) || m.id === hier()),
      () => []
    ),
    listAvailableCities().catch(() => []),
    tab === 'spellen' ? modusRijen() : { rijen: [], onder: [] },
    inSpel() ? import('../pakket.js').then(m => m.codeStand) : new Map(),
    opslagStand().catch(() => null),
    straksKlaar().catch(() => []),
  ]);
  if (ik !== beurt) return;
  klaar = new Map(straks.map(s => [s.id, s.versie]));
  const alles = [...aanbod.landen, ...aanbod.steden, ...aanbod.spellen, ...aanbod.uitbreidingen],
    van = m => (m.soort || 'stad') === soort,
    er = pakketten.filter(van),
    rijen = [],
    inLijst = new Set(aanbod.steden.map(q => q.id));
  if (tab === 'steden') {
    const opId = new Map(er.map(m => [m.id, m]));
    for (const s of steden) {
      const m = opId.get(s.id);
      opId.delete(s.id);
      rijen.push(
        zoekbaar(
          m
            ? pakketRij(m, alles, stand)
            : rij(s.naam || s.id, regioTekst(s.regio, taal()), [stadKnop(s)], {
                meer: [
                  over(s),
                  [s.versie && t('pak.versie', { v: s.versie }), t('beheer.ingebouwd')].filter(Boolean).join(', '),
                ],
                rest: deelKnop(s, { ingebouwd: true, inAanbod: inLijst.has(s.id) }),
              }),
          m || s
        )
      );
    }
    for (const m of opId.values()) rijen.push(zoekbaar(pakketRij(m, alles, stand), m));
  } else rijen.push(...er.map(m => pakketRij(m, alles, stand)), ...modi.rijen);
  // een land dat bij het spel zelf zit; een opgehaald pakket gaat daarvoor
  const vast = tab === 'landen' ? (await landenHier()).filter(c => !er.some(m => m.id === landPakket(c))) : [];
  if (ik !== beurt) return;
  for (const c of vast) rijen.push(rij(landNaam(c.toUpperCase(), taal()), t('beheer.ingebouwd'), []));
  const heeft = [
    ...vast.map(landPakket),
    ...pakketten.filter(van).map(m => m.id),
    ...(tab === 'steden' ? steden.map(s => s.id) : []),
  ];
  const nieuw = nogNiet(aanbod[tab], heeft),
    lang = rijen.length + nieuw.length > LANG;
  if (tab === 'steden' && lang) {
    // een lange lijst: eerst wat er al is, dan per land
    if (rijen.length) rijen.unshift(kopje(t('beheer.opApparaat')));
    for (const g of perLand(nieuw, taal()))
      rijen.push(kopje(g.naam || t('beheer.overig')), ...g.steden.map(q => zoekbaar(aanbodRij(q), q)));
  } else rijen.push(...nieuw.sort((a, b) => naamVan(a).localeCompare(naamVan(b), taal())).map(aanbodRij));
  const zoek = $('bh-zoek');
  zoek.hidden = !lang;
  zoek.placeholder = t(tab === 'steden' ? 'beheer.zoekStad' : 'beheer.zoek');
  zoek.setAttribute('aria-label', zoek.placeholder);
  if (lang) rijen.push(el('li', { id: 'bh-niets', className: 'bh-leeg', hidden: true, textContent: t(tab === 'steden' ? 'beheer.nietsStad' : 'beheer.niets') })); // prettier-ignore
  if (!rijen.length) rijen.push(el('li', { className: 'bh-leeg', textContent: t('beheer.leeg_' + tab) }));
  $('bh-lijst').replaceChildren(...rijen);
  filter();

  const onder = [
    ...(['landen', 'steden'].includes(tab)
      ? [knop(t('stappen.openen'), () => import('./stappen.js').then(m => m.toonStappen()), { id: 'bh-stappen' })]
      : []),
    ...(pakketten.length ? [knop(t('beheer.allesBij'), allesBij, { id: 'bh-alles' })] : []),
    knop(t('beheer.github'), () => toonToevoegen().then(teken), { id: 'bh-github' }),
  ];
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

  const anders =
    (inSpel() && straks.length > 0) ||
    (geladen != null && inSpel() && stempel(await pakketLijst().catch(() => [])) !== geladen);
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

/** opent het scherm op een tab ('landen', 'steden', 'spellen', 'uitbreidingen'). Met `eerste` sluit het niet: kiezen gaat naar een ander adres */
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

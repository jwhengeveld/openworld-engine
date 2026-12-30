// Het venster om een stad of spel toe te voegen: adres invullen, of kiezen uit het goedgekeurde aanbod of uit wat er op GitHub staat, bekijken, toevoegen.
// Er gaat niets op het apparaat voordat de speler op toevoegen drukt. Werkt ook voordat het spel geladen is (?pakket= in main.js).
import { bekijkPakket, installCityPack } from '../../engine/kern/updates.js';
import { codeBeleid } from '../../engine/kern/bron/pakket.js';
import { zoekPakketten } from '../../engine/kern/bron/zoeken.js';
import { magZien } from '../../engine/kern/slot.js';
import { vraagPoort } from '../../engine/scherm/poort.js';
import { $, el } from './basis.js';
import { openAanbod, over } from './aanbod.js';
import { taal } from '../../engine/kern/taal/taal.js';
import { t as tekst } from '../taal/index.js';

export const mb = n =>
  n < 1e5
    ? `${Math.max(1, Math.round(n / 1e3))} kB`
    : `${(n / 1e6).toLocaleString('nl', { maximumFractionDigits: n < 1e7 ? 1 : 0 })} MB`;
/** waar een pakket vandaan komt, kort: eigenaar/naam op GitHub, anders het adres */
export function bronNaam(url) {
  const u = new URL(url),
    d = u.pathname
      .split('/')
      .filter(Boolean)
      .filter(p => !/\.json$/.test(p));
  if (/\.github\.io$/.test(u.hostname)) return [u.hostname.split('.')[0], ...d].join('/');
  if (u.hostname === 'raw.githubusercontent.com') return d.slice(0, 2).join('/');
  if (u.hostname === 'cdn.jsdelivr.net') return d.slice(1).join('/');
  return u.host + u.pathname.replace(/[^/]*$/, '').replace(/\/$/, '');
}
export const SOORT = {
  get land() {
    return tekst('pak.soort.land');
  },
  get stad() {
    return tekst('pak.soort.stad');
  },
  get spel() {
    return tekst('pak.soort.spel');
  },
  get uitbreiding() {
    return tekst('pak.soort.uitbreiding');
  },
  get bundel() {
    return tekst('pak.soort.bundel');
  },
};
/** naar een stad; alles in het adres dat bij de vorige hoort gaat eruit */
export function naarStad(id) {
  const u = new URL(location.href);
  for (const k of ['stadUrl', 'plek', 'naam', 'km', 'opnieuw', 'kamer', 'pakket', 'mode']) u.searchParams.delete(k);
  u.searchParams.set('stad', id);
  location.href = u;
}
const zoekenUit = () => document.querySelector('meta[name=pakketlijst]')?.content === 'uit';

let d = null,
  gezocht = false,
  meteen = false, // via een gedeelde link naar een stad uit het aanbod: alleen die stad, en na het ophalen begint het spel
  klaar = null, // na het sluiten
  beurt = 0;
const meld = (t, fout) => {
  $('pk-meld').textContent = t;
  $('pk-meld').className = fout ? 'fout' : '';
};
function bouw() {
  d = el('dialog', { id: 'pakket', className: 'op-venster' });
  d.setAttribute('aria-labelledby', 'pk-kop');
  d.innerHTML = `<h2 id="pk-kop">${tekst('pak.kop')}</h2>\n<p>${tekst('pak.uitleg')}</p>\n<form id="pk-form"><input id="pk-adres" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="400" aria-label="${tekst('pak.adres')}" placeholder="${tekst('pak.adresHint')}"><button>${tekst('pak.bekijken')}</button></form>\n<p id="pk-meld" role="status"></p><div id="pk-uit"></div><div id="pk-lijsten"><div id="pk-aanbod"></div></div>\n<div class="op-voet"><button type="button" id="pk-terug" class="op-rustig">${tekst('pak.terug')}</button></div>`;
  document.body.append(d);
  for (const n of ['keydown', 'keyup']) d.addEventListener(n, e => e.stopPropagation());
  $('pk-terug').onclick = () => d.close();
  $('pk-form').onsubmit = e => {
    e.preventDefault();
    bekijk($('pk-adres').value.trim());
  };
  d.addEventListener('close', () => {
    beurt++;
    klaar?.();
    klaar = null;
  });
}

/** haalt alleen pack.json op en laat zien wat het is, van wie en hoe groot */
async function bekijk(adres) {
  const ik = ++beurt,
    uit = $('pk-uit');
  uit.replaceChildren();
  if (!adres) return meld(tekst('pak.eerst'), true);
  $('pk-adres').value = adres;
  $('pk-lijsten').hidden = true;
  meld(tekst('pak.kijken'));
  let r;
  try {
    r = await bekijkPakket(adres);
  } catch (e) {
    if (ik !== beurt) return;
    $('pk-lijsten').hidden = false;
    return meld(tekst('pak.gaatNietPunt', { fout: e?.message || e }).replace(/([.!?)])\.$/, '$1'), true);
  }
  if (ik !== beurt) return;
  meld('');
  const { k, bases, al } = r,
    s = k.stad,
    waar = bronNaam(bases[0] + 'pack.json'),
    kaart = el('section', { className: 'pk-kaart' }),
    beeld = k.beelden?.tegel || k.beelden?.titel;
  if (beeld) {
    const im = el('img', { alt: '', referrerPolicy: 'no-referrer', src: bases[0] + beeld });
    im.onerror = () => im.remove();
    kaart.append(im);
  }
  const code = k.ingang?.length || k.spellen?.length || k.hal,
    maat =
      k.soort === 'bundel' ? '' : `, ${mb(k.totaal + (code ? k.codeBestanden.reduce((n, b) => n + b.grootte, 0) : 0))}`;
  kaart.append(
    el('h3', { textContent: s.naam }),
    el('p', {
      className: 'pk-klein',
      textContent:
        tekst('pak.wie', { soort: SOORT[k.soort], wie: s.maker || tekst('pak.onbekend'), waar, v: s.versie }) + maat,
    })
  );
  const over = s.beschrijvingen?.[taal()] || s.beschrijving;
  if (over) kaart.append(el('p', { textContent: over }));
  if (k.spellen?.length)
    kaart.append(
      el('p', {
        textContent: tekst('pak.spellenPunt', {
          lijst: k.spellen.map(q => q.naam + (q.volwassen ? ' (18+)' : '')).join(', '),
        }),
      })
    );
  if (code)
    kaart.append(
      el('p', {
        id: 'pk-code',
        textContent:
          tekst('pak.bevat', { wie: s.maker || tekst('pak.maker'), waar }) +
          {
            vrij: '',
            vragen: ' ' + tekst('pak.volwassene'),
            uit: ' ' + tekst('pak.blijftUit'),
          }[codeBeleid()],
      })
    );
  for (const t of k.let) kaart.append(el('p', { className: 'pk-klein', textContent: t }));
  for (const q of k.afhankelijk || [])
    kaart.append(
      el('p', {
        className: 'pk-klein',
        textContent: `${tekst(q.nodig ? 'pak.nodig' : 'pak.hoort')}: ${q.bron || q.id}${q.waarvoor ? `, ${q.waarvoor}` : ''}.`,
      })
    );
  uit.append(kaart);

  if (k.soort === 'bundel') {
    const rij = el('ul', { className: 'pk-rij' });
    for (const p of k.delen)
      rij.append(regel({ naam: p.naam, onder: SOORT[p.soort], desc: p.desc }, () => bekijk(bases[0] + p.map)));
    return void uit.append(rij);
  }
  const zelfde = al && al.versie === s.versie && al.updateUrl === bases[0] + 'pack.json',
    knop = el('button', {
      type: 'button',
      className: 'op-hoofd',
      id: 'pk-doe',
      textContent: zelfde
        ? tekst('pak.weerOphalen')
        : al
          ? tekst('pak.bijNaar', { v: s.versie })
          : tekst(meteen ? 'pak.ophaalSpeel' : 'pak.toevoegen'),
    }),
    balk = el('u', { className: 'op-balk', hidden: true }, el('s'));
  if (zelfde) meld(tekst('pak.alHier', { naam: s.naam }));
  balk.firstChild.style.transform = 'scaleX(0)';
  kaart.append(balk, el('div', { className: 'op-voet' }, ...(zelfde ? [speelKnop(k)] : []), knop));
  const doe = async () => {
    knop.disabled = $('pk-form').lastElementChild.disabled = true;
    balk.hidden = false;
    try {
      const u = await installCityPack(adres, (a, b) => {
        balk.firstChild.style.transform = `scaleX(${a / b})`;
        meld(tekst('pak.ophalen', { a, b }));
      });
      if (ik !== beurt) return;
      if (meteen && k.soort === 'stad') return naarStad(k.stad.id);
      meld(
        k.soort === 'stad'
          ? tekst('pak.inLijst', { naam: u.meta?.naam || s.naam })
          : tekst(k.soort === 'uitbreiding' ? 'pak.uitbreidingBij' : 'pak.toegevoegd')
      );
      kaart.lastElementChild.replaceChildren(speelKnop(k));
      balk.hidden = true;
      dispatchEvent(new CustomEvent('ng-pakketten'));
    } catch (e) {
      if (ik !== beurt) return;
      balk.hidden = true;
      knop.disabled = false;
      meld(tekst('pak.toeFout', { fout: e?.message || e }).replace(/([.!?)])\.$/, '$1'), true);
    } finally {
      $('pk-form').lastElementChild.disabled = false;
    }
  };
  // iets voor 18+ komt pas op het apparaat als het kinderslot eraf is
  knop.onclick = () => (magZien(k) ? doe() : vraagPoort(doe));
  knop.focus();
}
function speelKnop(k) {
  const b = el('button', { type: 'button', className: 'op-hoofd', id: 'pk-speel' });
  b.textContent = k.soort === 'stad' ? tekst('pak.naar', { stad: k.stad.naam }) : tekst('pak.herladen');
  b.onclick = () => {
    if (k.soort === 'stad') return naarStad(k.stad.id);
    const u = new URL(location.href);
    u.searchParams.delete('pakket');
    if (String(u) === location.href) location.reload();
    else location.href = u;
  };
  return b;
}
function regel({ naam, onder, desc }, kies) {
  const b = el('button', { type: 'button' }, el('b', { textContent: naam }), el('small', { textContent: onder }));
  if (desc) b.append(el('span', { textContent: desc }));
  b.onclick = kies;
  return el('li', {}, b);
}

async function vulLijsten() {
  const vak = $('pk-lijsten');
  vak.hidden = false;
  // eerst wat de maker van het spel heeft goedgekeurd en hier nog niet staat; elke keer opnieuw, want er kan net iets bijgekomen zijn
  const open = openAanbod();
  open.then(a => {
    const L = [...a.landen, ...a.steden, ...a.spellen, ...a.uitbreidingen].filter(magZien),
      rij = el('ul', { className: 'pk-rij' });
    for (const q of L)
      rij.append(
        regel({ naam: q.naam, onder: [SOORT[q.soort], q.regio].filter(Boolean).join(' · '), desc: over(q) }, () =>
          bekijk(q.pakket)
        )
      );
    $('pk-aanbod').replaceChildren(...(L.length ? [el('h3', { textContent: tekst('pak.goedgekeurd') }), rij] : []));
  });
  if (zoekenUit() || gezocht) return;
  gezocht = true;
  for (const [soort, kop] of [
    ['land', tekst('beheer.landen')],
    ['stad', tekst('pak.steden')],
    ['spel', tekst('pak.spellenAnder')],
    ['uitbreiding', tekst('pak.uitbreidingenAnder')],
  ]) {
    const uit = el('p', { className: 'pk-klein', textContent: tekst('pak.zoeken') }),
      rij = el('ul', { className: 'pk-rij' });
    vak.append(el('h3', { textContent: kop }), uit, rij);
    zoekPakketten(soort).then(async r => {
      // wat goedgekeurd is staat hierboven al
      const a = await open,
        goed = new Set([...a.landen, ...a.steden, ...a.spellen, ...a.uitbreidingen].map(q => q.pakket.toLowerCase()));
      r.lijst = r.lijst.filter(p => magZien(p) && !goed.has(p.adres.toLowerCase()));
      uit.textContent = r.lijst.length
        ? r.oud
          ? tekst('pak.oudeLijst')
          : tekst('pak.nietBekeken')
        : r.druk
          ? tekst('pak.druk')
          : r.fout
            ? tekst('pak.geenLijst')
            : tekst('pak.niets');
      rij.append(
        ...r.lijst.map(p =>
          regel(
            {
              naam: p.naam,
              onder: [p.maker, p.versie && tekst('pak.versie', { v: p.versie }), tekst('pak.sterren', { n: p.sterren })]
                .filter(Boolean)
                .join(' · '),
              desc: p.descs?.[taal()] || p.desc,
            },
            () => bekijk(p.adres)
          )
        )
      );
    });
  }
}

/** opent het venster; met een adres erbij staat dat pakket er meteen, maar toevoegen doet de speler zelf */
export function toonToevoegen(adres = '', { alleenDeze = false } = {}) {
  if (!d) bouw();
  meteen = alleenDeze;
  d.classList.toggle('pk-een', meteen);
  $('pk-kop').textContent = tekst(meteen ? 'pak.deelKop' : 'pak.kop');
  if (!d.open) d.showModal();
  $('pk-uit').replaceChildren();
  meld('');
  $('pk-adres').value = adres;
  if (!meteen) vulLijsten();
  if (adres) bekijk(adres);
  else $('pk-adres').focus();
  return new Promise(r => (klaar = r));
}

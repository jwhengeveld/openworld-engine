// Het venster om een stad of spel van iemand anders toe te voegen: adres invullen of kiezen uit wat er op GitHub staat, bekijken, toevoegen.
// Er gaat niets op het apparaat voordat de speler op toevoegen drukt. Werkt ook voordat het spel geladen is (?pakket= in main.js).
import { bekijkPakket, installCityPack } from '../../engine/kern/updates.js';
import { codeBeleid } from '../../engine/kern/bron/pakket.js';
import { zoekPakketten } from '../../engine/kern/bron/zoeken.js';
import { $, el } from './basis.js';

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
export const SOORT = { stad: 'Stad', spel: 'Spel', bundel: 'Bundel' };
/** naar een stad; alles in het adres dat bij de vorige hoort gaat eruit */
export function naarStad(id) {
  const u = new URL(location.href);
  for (const k of ['stadUrl', 'plek', 'naam', 'km', 'opnieuw', 'kamer', 'pakket', 'mode']) u.searchParams.delete(k);
  u.searchParams.set('stad', id);
  location.href = u;
}
const zoekenUit = () => document.querySelector('meta[name=pakketlijst]')?.content === 'uit';

let d = null,
  klaar = null, // na het sluiten
  beurt = 0;
const meld = (t, fout) => {
  $('pk-meld').textContent = t;
  $('pk-meld').className = fout ? 'fout' : '';
};
function bouw() {
  d = el('dialog', { id: 'pakket', className: 'op-venster' });
  d.setAttribute('aria-labelledby', 'pk-kop');
  d.innerHTML = `<h2 id="pk-kop">Stad of spel toevoegen</h2>
<p>Vul het adres in dat je van de maker kreeg, bijvoorbeeld <b>jouw-naam/mijn-stad</b>.</p>
<form id="pk-form"><input id="pk-adres" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="400" aria-label="Adres van een stad of spel" placeholder="eigenaar/naam op GitHub, of een adres"><button>Bekijken</button></form>
<p id="pk-meld" role="status"></p><div id="pk-uit"></div><div id="pk-lijsten"></div>
<div class="op-voet"><button type="button" id="pk-terug" class="op-rustig">Terug</button></div>`;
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
  if (!adres) return meld('Vul eerst een adres in.', true);
  $('pk-adres').value = adres;
  $('pk-lijsten').hidden = true;
  meld('Even kijken wat daar staat…');
  let r;
  try {
    r = await bekijkPakket(adres);
  } catch (e) {
    if (ik !== beurt) return;
    $('pk-lijsten').hidden = false;
    return meld(`Dat lukt niet: ${e?.message || e}.`.replace(/([.!?)])\.$/, '$1'), true);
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
      textContent: `${SOORT[k.soort]} van ${s.maker || 'een onbekende maker'} (${waar}), versie ${s.versie}${maat}`,
    })
  );
  if (s.beschrijving) kaart.append(el('p', { textContent: s.beschrijving }));
  if (k.spellen?.length)
    kaart.append(
      el('p', { textContent: `Spellen: ${k.spellen.map(q => q.naam + (q.volwassen ? ' (18+)' : '')).join(', ')}.` })
    );
  if (code)
    kaart.append(
      el('p', {
        id: 'pk-code',
        textContent:
          `Bevat eigen code van ${s.maker || 'de maker'} (${waar}). Zulke code kan alles wat het spel kan.` +
          {
            vrij: '',
            vragen: ' Op deze site zet een volwassene haar aan bij Instellingen.',
            uit: ' Op deze site blijft ze uit.',
          }[codeBeleid()],
      })
    );
  for (const t of k.let) kaart.append(el('p', { className: 'pk-klein', textContent: t }));
  for (const q of k.afhankelijk || [])
    kaart.append(
      el('p', {
        className: 'pk-klein',
        textContent: `${q.nodig ? 'Heeft ook nodig' : 'Hoort bij'}: ${q.bron || q.id}${q.waarvoor ? `, ${q.waarvoor}` : ''}.`,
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
      textContent: zelfde ? 'Opnieuw ophalen' : al ? `Bijwerken naar ${s.versie}` : 'Toevoegen',
    }),
    balk = el('u', { className: 'op-balk', hidden: true }, el('s'));
  if (zelfde) meld(`${s.naam} staat al op dit apparaat.`);
  balk.firstChild.style.transform = 'scaleX(0)';
  kaart.append(balk, el('div', { className: 'op-voet' }, ...(zelfde ? [speelKnop(k)] : []), knop));
  knop.onclick = async () => {
    knop.disabled = $('pk-form').lastElementChild.disabled = true;
    balk.hidden = false;
    try {
      const u = await installCityPack(adres, (a, b) => {
        balk.firstChild.style.transform = `scaleX(${a / b})`;
        meld(`Ophalen: ${a} van ${b} bestanden`);
      });
      if (ik !== beurt) return;
      meld(
        k.soort === 'stad'
          ? `${u.meta?.naam || s.naam} staat in de lijst met steden.`
          : 'Toegevoegd. Het spel staat in elke stad tussen de tegels, na opnieuw laden.'
      );
      kaart.lastElementChild.replaceChildren(speelKnop(k));
      balk.hidden = true;
      dispatchEvent(new CustomEvent('ng-pakketten'));
    } catch (e) {
      if (ik !== beurt) return;
      balk.hidden = true;
      knop.disabled = false;
      meld(`Toevoegen is niet gelukt: ${e?.message || e}.`.replace(/([.!?)])\.$/, '$1'), true);
    } finally {
      $('pk-form').lastElementChild.disabled = false;
    }
  };
  knop.focus();
}
function speelKnop(k) {
  const b = el('button', { type: 'button', className: 'op-hoofd', id: 'pk-speel' });
  b.textContent = k.soort === 'stad' ? `Naar ${k.stad.naam}` : 'Opnieuw laden';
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
  if (zoekenUit() || vak.childElementCount) return;
  for (const [soort, kop] of [
    ['stad', 'Steden van anderen'],
    ['spel', 'Spellen van anderen'],
  ]) {
    const uit = el('p', { className: 'pk-klein', textContent: 'Zoeken op GitHub…' }),
      rij = el('ul', { className: 'pk-rij' });
    vak.append(el('h3', { textContent: kop }), uit, rij);
    zoekPakketten(soort).then(r => {
      uit.textContent = r.lijst.length
        ? r.oud
          ? 'GitHub antwoordt nu niet; dit is de lijst van de vorige keer.'
          : 'Door anderen gemaakt en niet door ons bekeken.'
        : r.druk
          ? 'GitHub laat nu even geen zoekvragen meer toe. Probeer het later, of vul hierboven het adres in.'
          : r.fout
            ? 'De lijst is nu niet op te halen. Een adres invullen kan wel.'
            : 'Nog niets gevonden.';
      rij.append(
        ...r.lijst.map(p =>
          regel(
            {
              naam: p.naam,
              onder: [p.maker, p.versie && `versie ${p.versie}`, `${p.sterren} ${p.sterren === 1 ? 'ster' : 'sterren'}`]
                .filter(Boolean)
                .join(' · '),
              desc: p.desc,
            },
            () => bekijk(p.adres)
          )
        )
      );
    });
  }
}

/** opent het venster; met een adres erbij staat dat pakket er meteen, maar toevoegen doet de speler zelf */
export function toonToevoegen(adres = '') {
  if (!d) bouw();
  if (!d.open) d.showModal();
  $('pk-uit').replaceChildren();
  meld('');
  $('pk-adres').value = adres;
  vulLijsten();
  if (adres) bekijk(adres);
  else $('pk-adres').focus();
  return new Promise(r => (klaar = r));
}

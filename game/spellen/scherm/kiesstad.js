// Het keuzescherm van een spel zonder steden erin (de lichte app), bij de eerste start: een goedgekeurde stad ophalen, een eigen plaats bouwen, of
// een stad of spel van iemand anders toevoegen. Draait voordat het spel geladen is (main.js). Ophalen en bewaren doet het gewone pakketwerk.
import { haalAanbod } from '../../engine/kern/bron/aanbod.js';
import { bekijkPakket, installCityPack, listAvailableCities, laadEngineInfo } from '../../engine/kern/updates.js';
import { toonTaalkeuze } from '../../engine/scherm/taalkeuze.js';
import { $, el } from './basis.js';
import { over } from './aanbod.js';
import { mb, naarStad, toonToevoegen } from './toevoegen.js';
import { t } from '../taal/index.js';

let d = null,
  beurt = 0,
  bezig = false;
const meld = (tekst, fout) => {
  $('sk-meld').textContent = tekst;
  $('sk-meld').className = fout ? 'fout' : '';
};
const zonderNet = () => globalThis.navigator?.onLine === false;

function bouw() {
  d = el('dialog', { id: 'stadkeuze', className: 'op-venster' });
  d.setAttribute('aria-labelledby', 'sk-kop');
  const opnieuw = el('button', { type: 'button', id: 'sk-opnieuw', hidden: true, textContent: t('stadkeuze.opnieuw') }),
    plek = el('button', { type: 'button', id: 'sk-plek', textContent: t('stadkeuze.eigenPlek') }),
    ander = el('button', { type: 'button', id: 'sk-ander', textContent: t('stadkeuze.anderMaker') }),
    talen = el('div', { className: 'taalkeuze' }),
    balk = el('u', { className: 'op-balk', id: 'sk-balk', hidden: true }, el('s'));
  talen.dataset.taalkeuze = '';
  talen.setAttribute('role', 'group');
  talen.setAttribute('aria-label', t('stadkeuze.taal'));
  const status = el('p', { id: 'sk-meld' });
  status.setAttribute('role', 'status');
  d.append(
    el('h2', { id: 'sk-kop', textContent: t('stadkeuze.kop') }),
    el('p', { textContent: t('stadkeuze.uitleg') }),
    status,
    balk,
    el('ul', { className: 'pk-rij', id: 'sk-lijst' }),
    opnieuw,
    el('h3', { textContent: t('stadkeuze.ofAnders') }),
    el('div', { className: 'sk-anders' }, plek, ander),
    talen
  );
  document.body.append(d);
  for (const n of ['keydown', 'keyup']) d.addEventListener(n, e => e.stopPropagation());
  // er zit niets achter dit venster: het blijft open
  d.addEventListener('cancel', e => e.preventDefault());
  d.addEventListener('close', () => d.showModal());
  opnieuw.onclick = () => vul();
  plek.onclick = () => import('../../engine/maak/live.js').then(m => m.kiesPlek());
  ander.onclick = () => toonToevoegen().then(vul);
  toonTaalkeuze();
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

/** haalt de gekozen stad op en begint erin */
async function haal(q, maat) {
  if (bezig) return;
  bezig = true;
  const knoppen = [...d.querySelectorAll('#sk-lijst button, #sk-plek, #sk-ander')],
    balk = $('sk-balk');
  for (const b of knoppen) b.disabled = true;
  try {
    if (maat && !(await pastHet(maat))) throw new Error(t('stadkeuze.teVol', { maat: mb(maat * 2.2) }));
    balk.firstChild.style.transform = 'scaleX(0)';
    balk.hidden = false;
    meld(t('stadkeuze.begint', { naam: q.naam }));
    const r = await installCityPack(q.pakket, (a, b) => {
      balk.firstChild.style.transform = `scaleX(${a / b})`;
      meld(t('stadkeuze.bezig', { naam: q.naam, a, b }));
    });
    meld(t('stadkeuze.klaar', { naam: q.naam }));
    naarStad(r.id);
  } catch (e) {
    bezig = false;
    balk.hidden = true;
    for (const b of knoppen) b.disabled = false;
    meld(zonderNet() ? t('stadkeuze.geenNet') : t('stadkeuze.mislukt', { fout: e?.message || e }), true);
    $('sk-opnieuw').hidden = false;
  }
}

/** één stad in de lijst; `kies` wordt gezet zodra bekend is wat er achter het adres staat */
function rij(naam, onder, desc) {
  const klein = el('small', { textContent: onder }),
    b = el('button', { type: 'button' }, el('b', { textContent: naam }), klein);
  if (desc) b.append(el('span', { textContent: desc }));
  return { li: el('li', {}, b), b, klein };
}

/** vult de lijst: eerst wat er al op het apparaat staat, dan wat er goedgekeurd is */
async function vul() {
  const ik = ++beurt,
    lijst = $('sk-lijst');
  if (bezig) return;
  $('sk-opnieuw').hidden = true;
  meld(t('stadkeuze.zoeken'));
  const [a, er] = await Promise.all([haalAanbod(), listAvailableCities().catch(() => [])]);
  if (ik !== beurt) return;
  const rijen = [];
  for (const s of er) {
    const r = rij(s.naam || s.id, t('stadkeuze.staatEr'), over(s));
    r.b.onclick = () => naarStad(s.id);
    rijen.push(r.li);
  }
  for (const q of a.steden.filter(q => !er.some(s => s.id === q.id))) {
    const r = rij(q.naam, [q.regio, t('stadkeuze.maatKomt')].filter(Boolean).join(' · '), over(q));
    let maat = 0;
    r.b.onclick = () => haal(q, maat);
    rijen.push(r.li);
    // de grootte staat in het pakket zelf; staat daar iets anders dan het aanbod zegt, dan is deze regel niet te kiezen
    bekijkPakket(q.pakket).then(
      ({ k }) => {
        if (k.soort !== 'stad' || k.stad.id !== q.id) throw new Error(t('stadkeuze.andersDan'));
        maat = k.totaal + k.codeBestanden.reduce((n, b) => n + b.grootte, 0);
        r.klein.textContent = [q.regio, t('stadkeuze.ophalen', { maat: mb(maat) })].filter(Boolean).join(' · ');
      },
      e => {
        r.klein.textContent = zonderNet() ? t('stadkeuze.maatOnbekend') : String(e?.message || e);
        if (!zonderNet()) r.b.disabled = true;
        if (ik === beurt) $('sk-opnieuw').hidden = false;
      }
    );
  }
  lijst.replaceChildren(...rijen);
  const niets = !rijen.length;
  meld(
    a.fout || (niets && zonderNet())
      ? zonderNet()
        ? t('stadkeuze.geenNet')
        : t('stadkeuze.geenLijst')
      : a.oud
        ? t('stadkeuze.oud')
        : niets
          ? t('stadkeuze.leeg')
          : '',
    !!a.fout
  );
  $('sk-opnieuw').hidden = !(a.fout || a.oud);
  (lijst.querySelector('button') || $('sk-opnieuw')).focus?.();
}

/** opent het keuzescherm; het sluit niet, want kiezen gaat naar een ander adres */
export async function toonStadkeuze() {
  if (!d) bouw();
  // het laadscherm erachter is om één stad heen geschreven: nu staat er de naam van het spel
  const info = await laadEngineInfo().catch(() => null),
    kop = document.querySelector('#laden h1');
  if (kop && info?.naam) kop.textContent = document.title = info.naam;
  document.querySelector('#laden .bord')?.setAttribute('hidden', '');
  if (!d.open) d.showModal();
  await vul();
  addEventListener('online', () => vul());
}

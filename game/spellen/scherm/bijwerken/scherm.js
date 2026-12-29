// Bijwerken in de Android-app (Instellingen, Bijwerken): één lijst met het spel, de steden en wat de speler zelf toevoegde, met de
// versie van nu en de nieuwe, de grootte en de voortgang. Het werk zelf doet engine/kern/bron/app.js.
import { maakBijwerker, vindSchil } from '../../../engine/kern/bron/app.js';
import { APPGRENS } from '../../../engine/kern/bron/appversie.js';
import { pakketLijst } from '../../../engine/kern/bron/pakket.js';
import { checkPakket, installCityPack } from '../../../engine/kern/updates.js';
import { haak } from '../../../engine/kern/haken.js';
import { ui } from '../../../engine/kern/melding.js';
import { STAD_ID } from '../../../engine/kern/stad.js';
import { getal, taalKlaar } from '../../../engine/kern/taal/taal.js';
import { $, el } from '../basis.js';
import { t } from './taal/index.js';

const mb = n => (n < 1e5 ? `${Math.max(n ? 1 : 0, Math.round(n / 1e3))} kB` : `${getal(n / 1e6, n < 1e7 ? 1 : 0)} MB`);
/** ophalen mag op het beginscherm en in het menu, niet tijdens het spelen */
const inMenu = () => document.body.classList.contains('start') || !$('menu')?.hidden;

/** zet het scherm op als de app zichzelf kan bijwerken; in een oudere app blijft alles zoals het was. `vernieuw` tekent de lijst met pakketten opnieuw */
export async function initBijwerken({ vernieuw }) {
  const schil = vindSchil(),
    doos = $('upd-box');
  if (!schil || !doos) return;
  const r = await fetch('app-lijst.json');
  if (!r.ok) return;
  const apk = await r.json();
  await taalKlaar();

  const kop = el('p', { id: 'bij-stand', role: 'status' }),
    lijst = el('div', { id: 'bij-lijst' }),
    knoppen = el('div', { className: 'upd-btns' }),
    vink = (naam, tekst) => {
      const v = el('input', { type: 'checkbox', checked: B.instelling()[naam] }),
        l = el('span', { textContent: t(tekst) });
      v.onchange = () => B.zetInstelling({ [naam]: v.checked });
      return { rij: el('label', { className: 'chk' }, v, ' ', l), l, tekst };
    },
    knop = (sleutel, met, doe) => {
      const b = el('button', { type: 'button', textContent: t(sleutel, met) });
      b.onclick = async () => {
        b.disabled = true;
        await doe();
        b.disabled = false;
      };
      return b;
    };
  let pakketten = [], // [{ m, nieuw }]: wat de speler toevoegde, met de nieuwe versie als die er is
    pakketStand = '',
    herladen = false;

  const B = maakBijwerker({ schil, apk, magNu: inMenu, meld: () => teken() });

  function zin(s) {
    if (s.fase === 'zoeken') return t('zoeken');
    if (s.fase === 'geenNet') return t('geenNet');
    if (s.fase === 'halen') return t('halen', { gedaan: mb(s.gedaan), mb: mb(s.bytes) });
    if (s.fase === 'pauze') return t('pauze');
    if (s.fase === 'klaar') return t('klaar');
    if (s.fase === 'fout') return s.fout === 'ruimte' ? t('ruimte', { mb: mb(s.bytes) }) : t('ophalenFout');
    if (s.fase === 'nieuw')
      return s.vraag === 'geweigerd'
        ? t('geweigerd')
        : !s.bytes
          ? t('gevondenKlein')
          : t(s.vraag === 'mobiel' ? 'mobiel' : 'gevonden', { mb: mb(s.bytes) });
    if (s.fase === 'actueel') return pakketten.some(p => p.nieuw) ? '' : t('actueel');
    return '';
  }
  const rij = (naam, versie) => el('div', {}, el('b', { textContent: naam }), el('small', { textContent: versie }));
  function teken() {
    const s = B.stand;
    kop.textContent = [pakketStand || zin(s), s.nieuweApp && t('app')].filter(Boolean).join(' ');
    // tijdens het ophalen verandert alleen de zin: de knoppen en de lijst blijven dan staan, zodat een controller zijn plek houdt
    const beeld = JSON.stringify([
      s.fase,
      s.vraag,
      s.bytes,
      s.wissels,
      s.nieuweApp,
      s.delen.map(d => d.versie),
      pakketten,
      herladen,
      t('knopZoek'),
    ]);
    if (teken.vorig === beeld) return;
    teken.vorig = beeld;
    const wissel = id => s.wissels.find(w => w.id === id),
      delen = [...s.delen, ...s.wissels.filter(w => !s.delen.some(d => d.id === w.id))];
    lijst.replaceChildren(
      ...delen.map(d => {
        const w = wissel(d.id);
        return rij(
          d.id === 'spel' ? t('engine') : t('stad', { naam: d.naam }),
          !w ? t('versie', { v: d.versie }) : w.van ? t('naar', w) : t('erbij', w)
        );
      }),
      ...pakketten.map(({ m, nieuw }) =>
        rij(
          t('pakket', { naam: m.naam }),
          nieuw ? t('naar', { van: m.versie, naar: nieuw }) : t('versie', { v: m.versie })
        )
      )
    );
    const L = [];
    if (s.fase === 'klaar' || herladen) L.push(knop('knopStart', {}, () => location.reload()));
    if (s.fase === 'nieuw' || (s.fase !== 'halen' && pakketten.some(p => p.nieuw)))
      L.push(
        s.fase === 'nieuw' && s.bytes ? knop('knopHaal', { mb: mb(s.bytes) }, werkBij) : knop('knopZet', {}, werkBij)
      );
    if (!['zoeken', 'halen', 'pauze'].includes(s.fase)) L.push(knop('knopZoek', {}, () => zoek()));
    if (s.nieuweApp) L.push(knop('knopApp', {}, () => void (location.href = apk.bron.app))); // een ander adres opent de browser
    knoppen.replaceChildren(...L);
  }

  /** alles in één keer: het spel, de steden en de toegevoegde pakketten */
  async function zoek() {
    pakketStand = '';
    await B.zoek();
    const L = await pakketLijst().catch(() => []);
    pakketten = await Promise.all(
      L.map(async m => {
        const u = B.stand.fase === 'geenNet' ? {} : await checkPakket(m);
        return { m, nieuw: u.nieuw ? u.versie : '' };
      })
    );
    teken();
  }
  async function haalPakket(p) {
    const { naam } = p.m;
    try {
      await installCityPack(p.m.updateUrl, (n, tot) => {
        pakketStand = t('pakketHalen', { naam, n, tot });
        teken();
      });
      Object.assign(p, { m: { ...p.m, versie: p.nieuw }, nieuw: '' });
      pakketStand = t('pakketKlaar', { naam });
      if (p.m.id === STAD_ID || p.m.stempel) herladen = true;
      return true;
    } catch (e) {
      console.warn('[bijwerken]', naam, e);
      pakketStand = t('pakketFout', { naam });
      return false;
    } finally {
      teken();
    }
  }
  /** de knop: eerst de pakketten, dan het spel en de steden */
  async function werkBij() {
    let goed = true;
    for (const p of pakketten.filter(q => q.nieuw)) goed = (await haalPakket(p)) && goed;
    if (goed && B.stand.fase === 'nieuw') pakketStand = '';
    await vernieuw?.();
    if (B.stand.fase === 'nieuw') await B.haal();
    teken();
  }
  /** uit zichzelf: kleine updates binnenhalen, en van toegevoegde steden alleen wat nu niet in gebruik is en geen eigen code heeft */
  async function vanzelf() {
    const voor = B.stand.gezocht;
    await B.vanzelf();
    const s = B.stand;
    if (s.gezocht === voor || s.fase === 'geenNet') return;
    if (s.fase === 'klaar') ui.toast(t('tipKlaar'), 'bijwerken');
    else if (s.fase === 'nieuw' && s.vraag === 'groot') ui.toast(t('tipGroot', { mb: mb(s.bytes) }), 'bijwerken');
    const { mobiel } = await schil.stand();
    if (mobiel && B.instelling().wifi) return;
    for (const m of await pakketLijst().catch(() => [])) {
      const u = await checkPakket(m);
      if (!u.nieuw) continue;
      const p = { m, nieuw: u.versie };
      pakketten = [...pakketten.filter(q => q.m.id !== m.id), p];
      if (
        m.id !== STAD_ID &&
        (m.soort || 'stad') === 'stad' &&
        !m.stempel &&
        (m.bytes || 0) < APPGRENS.VANZELF &&
        inMenu()
      )
        await haalPakket(p);
    }
    pakketStand = '';
    await vernieuw?.();
    teken();
  }

  const vinken = [vink('vanzelf', 'vanzelf'), vink('wifi', 'wifi')];
  $('upd-ver').after(kop, lijst, knoppen, ...vinken.map(v => v.rij));
  for (const id of ['upd-ver', 'upd-engine', 'upd-stad']) $(id).hidden = true;
  $('upd-ver').style.display = 'none';
  haak('taal', () => {
    for (const v of vinken) v.l.textContent = t(v.tekst);
    teken();
  });
  await B.begin();
  const mis = B.stand.melding.split(' ')[0];
  if (mis === 'start' || mis === 'kwijt') {
    pakketStand = t(mis);
    ui.toast(t(mis), 'bijwerken');
  }
  teken();
  const klok = () => window.ready && !document.hidden && vanzelf().catch(e => console.warn('[bijwerken]', e));
  setInterval(klok, 10e3); // wacht tot het spel er staat; wie meteen gaat spelen krijgt het als hij weer in het menu is. Hoe vaak het echt zoekt staat in app.js
}

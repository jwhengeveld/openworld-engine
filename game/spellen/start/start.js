// Het startscherm: voor een spel begint kies je hoe je wilt spelen. Een spel geeft in zijn spel.js een lijst `instellingen` op;
// hier wordt daar een scherm van gemaakt, de laatste keuze per spel en per stad onthouden en teruggegeven aan start() van het spel.
//
// instelling: { sleutel, naam, opties, std?, toon?(waarden), sfeer?, onthoud? }
//   opties  lijst of functie(waarden) van { w: waarde, t: tekst, sub?: tweede regel, kleur?: '#rrggbb', uit?: waarom nog niet, kaart?: { lijn, punten } }
//   rooster zet de keuzes in twee kolommen onder elkaar (lijnen, lessen)
//   std     waarde of functie: wat het spel zonder keuze ook zou doen. Zonder std de eerste mogelijkheid
//   zoek    onder de knoppen kun je een wijk kiezen of een straat zoeken (beginBij in keuzes.js)
//   sfeer   hoort bij de tweede stap (tijd, weer, wie je bent); onthoud: false wordt niet bewaard
// Een waarde '' betekent "laat zoals het spel het doet" en komt niet bij start() aan.
// Op het spel zelf, allemaal optioneel: laad() (belofte; daarna tekent het scherm opnieuw), record(waarden) (regel onder het plaatje),
// extra() (knoppen [[tekst, functie]] onderaan), terug (tekst op de annuleerknop), loopt (de wereld staat niet stil achter het scherm)
import { haak } from '../../engine/kern/haken.js';
import { G } from '../../engine/kern/core.js';
import { STAD_ID } from '../../engine/kern/stad.js';
import { input } from '../../engine/kern/input.js';
import { sfx } from '../../engine/geluid/audio.js';
import { tekenKaartje } from '../ui.js';
import { UUR, WEER, lees, bewaar, lijstVan, vul, schoon, plekVan, kiesPlek, vorigePlek } from './keuzes.js';
import { zoekPlek } from './plek.js';
import { laadPlek } from '../kaart/reizen.js';
import { t as tekst2 } from '../taal/index.js';
export { WIE, politie, beginBij } from './keuzes.js';

let open = null; // het scherm dat nu openstaat
const el = (n, t, c) => {
  const q = document.createElement(n);
  if (t !== undefined) q.textContent = t;
  if (c) q.className = c;
  if (n === 'button') q.type = 'button';
  return q;
};
{
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = new URL('./start.css', import.meta.url).href;
  document.head.append(l);
}

export const startOpen = () => !!open;
/* voor de tests (NG.G.keuzeOpen() en NG.G.keuzeSpelen()): staat er een begin- of keuzescherm open, en begin met wat er gekozen staat */
G.keuzeOpen = () => !!open;
G.keuzeSpelen = () => {
  open?.speel();
};
export function sluitStart() {
  if (!open) return;
  const o = open;
  open = null;
  G.laadPlek = null;
  o.toetsenLos();
  input.enabled = o.input;
  G.startOpen = false;
  o.e.close();
  o.e.remove();
}

/** het scherm voor `spel`; spelen(waarden) als de speler kiest, annuleer() als hij teruggaat */
export function toonStart(spel, { spelen, annuleer } = {}) {
  sluitStart();
  const items = [...(spel.instellingen || []), ...(spel.vasteSfeer ? [] : [UUR, WEER])],
    oud = lees(spel.id);
  vorigePlek(oud?.vanaf);
  const w = vul(items, oud);
  // hooguit twee stappen: eerst het spel zelf, dan de sfeer. Is het samen weinig, dan alles op één scherm
  let paginas = [
    [tekst2('start.zoSpeel'), items.filter(q => !q.sfeer)],
    [tekst2('start.tijdWeer'), items.filter(q => q.sfeer)],
  ].filter(p => p[1].length);
  if (items.length <= 3 && !items.some(q => q.rooster))
    paginas = items.length ? [[paginas.length > 1 ? tekst2('start.zoSpeel') : paginas[0][0], items]] : [];
  let nr = 0;
  const e = el('dialog');
  e.id = 'startkeuze';
  e.setAttribute('aria-label', tekst2('start.zoWil', { naam: spel.naam }));
  const beeld = el('div', undefined, 'sk-beeld'),
    doek = el('canvas'),
    foto = el('img'),
    rec = el('p', undefined, 'sk-record'),
    dag = el('p', undefined, 'sk-dag'),
    info = el('div', undefined, 'sk-info');
  foto.alt = '';
  beeld.append(doek, foto);
  info.append(beeld, el('h2', spel.naam), el('p', spel.desc, 'sk-uitleg'), rec, dag);
  const stap = el('p', undefined, 'sk-stap'),
    rijen = el('div', undefined, 'sk-rijen'),
    keus = el('div', undefined, 'sk-keus');
  keus.append(stap, rijen);
  const terug = el('button', '', 'sk-terug op-rustig'),
    vorige = el('button', tekst2('start.zelfde'), 'sk-vorige'),
    ga = el('button', '', 'sk-ga op-hoofd'),
    voet = el('div', undefined, 'sk-voet');
  const meer = (spel.extra?.() || []).map(([t, f]) => {
    const b = el('button', t, 'sk-meer');
    b.onclick = () => {
      sluitStart();
      f();
    };
    return b;
  });
  voet.append(terug, el('span'), ...meer, vorige, ga);
  const vlak = el('div', undefined, 'sk-vlak');
  vlak.append(info, keus, voet);
  e.append(vlak);
  document.body.append(e);

  const kies = (q, v) => {
    w[q.sleutel] = v;
    for (const [k, x] of Object.entries(vul(items, w))) w[k] = x;
    teken([q.sleutel, v]);
  };
  let laadt = false;
  const speel = async keuze => {
    if (laadt) return;
    const plek = plekVan(keuze.vanaf);
    if (plek) {
      // eerst de stad daar laden: dan sta je er meteen goed
      laadt = true;
      ga.disabled = true;
      ga.textContent = tekst2('start.laden');
      for (const b of [vorige, ...meer]) b.disabled = true;
      keus.inert = true;
      await laadPlek(plek.x, plek.z);
      if (open?.e !== e) return; // intussen geannuleerd
    }
    bewaar(
      spel.id,
      Object.fromEntries(Object.entries(keuze).filter(([k]) => items.find(q => q.sleutel === k)?.onthoud !== false))
    );
    const houd = G.laadPlek;
    sluitStart();
    G.laadPlek = houd; // tot het spel begonnen is (modes.js)
    sfx.ok?.();
    spelen?.(schoon(keuze));
  };
  const verder = () => {
    if (laadt) return;
    if (nr < paginas.length - 1) {
      nr++;
      teken();
      ga.focus();
      sfx.menu?.();
    } else speel({ ...w });
  };
  const achteruit = () => {
    if (nr > 0 && !laadt) {
      nr--;
      teken();
      ga.focus();
      return;
    }
    sluitStart();
    annuleer?.();
  };
  ga.onclick = verder;
  terug.onclick = achteruit;
  vorige.onclick = () => speel(vul(items, oud));

  /** het kaartje precies zo groot als zijn vak, dan valt er niets van de baan buiten beeld */
  let nuKaart = null;
  const kaartje = k => {
    doek.width = beeld.clientWidth || 640;
    doek.height = beeld.clientHeight || 360;
    return tekenKaartje(doek, k);
  };
  new ResizeObserver(() => doek.hidden || beeld.hidden || !nuKaart || kaartje(nuKaart)).observe(beeld);
  /** plaatje: de baan of plek op de kaart, anders het beeld van het spel, anders de stad */
  function toonBeeld() {
    const kaart = items.map(q => lijstVan(q, w).find(o => o.w === w[q.sleutel])?.kaart).find(Boolean),
      eigen = typeof spel.beeld === 'string' && spel.beeld, // een spel uit een stadspakket
      plaat = !kaart && (eigen || (STAD_ID === 'nieuwegein' && !spel.geheim));
    foto.hidden = !plaat;
    doek.hidden = plaat;
    if (plaat) {
      const u = eigen || `tex/spel/${spel.id}-klein.webp`,
        v = spel.beeldGroot || eigen || `tex/spel/${spel.id}.webp`;
      if (!foto.getAttribute('src')) {
        foto.onerror = () => {
          foto.hidden = true;
          doek.hidden = false;
          kaartje((nuKaart = {}));
        };
        foto.src = innerHeight > 560 ? v : u;
      }
    } else beeld.hidden = !kaartje((nuKaart = kaart || {}));
    let r = '';
    try {
      r = spel.record?.(w) || '';
    } catch {}
    rec.textContent = r;
    rec.hidden = !r;
  }
  /** staat er onder nog meer? dan een streep, zodat je weet dat je kunt schuiven */
  const schuifStreep = () =>
    keus.classList.toggle('sk-door', keus.scrollHeight - keus.scrollTop - keus.clientHeight > 6);
  keus.addEventListener('scroll', schuifStreep, { passive: true });
  function teken(focus) {
    const [naam, L] = paginas[nr] || ['', []];
    stap.textContent =
      paginas.length > 1 ? tekst2('start.stap', { nr: nr + 1, tot: paginas.length, naam: naam.toLowerCase() }) : naam;
    stap.hidden = !naam;
    rijen.replaceChildren(
      ...L.filter(q => !q.toon || q.toon(w)).map(q => {
        const O = lijstVan(q, w),
          rij = el('div', undefined, 'sk-rij'),
          groep = el('div');
        rij.dataset.k = q.sleutel;
        groep.setAttribute('role', 'radiogroup');
        groep.dataset.volg = '';
        groep.setAttribute('aria-label', q.naam);
        rij.append(el('h3', q.naam), groep);
        const knop = o => {
          const b = el('button');
          b.setAttribute('role', 'radio');
          const aan = o.w === w[q.sleutel];
          b.setAttribute('aria-checked', aan);
          b.tabIndex = aan ? 0 : -1;
          b.dataset.w = o.w;
          if (o.kleur) {
            const i = el('i');
            i.style.background = o.kleur;
            b.append(i);
          }
          const tekst = el('span', o.t);
          b.append(tekst);
          if (o.sub) tekst.append(el('small', o.sub));
          if (o.uit) {
            b.disabled = true;
            tekst.append(el('small', o.uit));
          }
          b.onclick = () => {
            kies(q, o.w);
            sfx.menu?.();
          };
          return b;
        };
        if (q.rooster) groep.className = 'sk-rooster';
        if (O.length > 8 && !q.rooster) {
          // te veel om naast elkaar te zetten: bladeren
          const i = Math.max(
              0,
              O.findIndex(o => o.w === w[q.sleutel])
            ),
            blader = (d, t, label) => {
              const b = el('button', t, 'sk-blader');
              b.tabIndex = -1;
              b.dataset.vrij = ''; // met pijltjes en kruisje blader je vanaf de keuze zelf
              b.setAttribute('aria-label', label);
              b.onclick = () => {
                kies(q, buur(O, i, d).w);
                sfx.menu?.();
              };
              return b;
            };
          groep.className = 'sk-bladeren';
          groep.append(blader(-1, '‹', tekst2('start.vorige')), knop(O[i]), blader(1, '›', tekst2('start.volgende')));
        } else groep.append(...O.map(knop));
        if (q.zoek)
          rij.append(
            zoekPlek(v => {
              kiesPlek(v);
              kies(q, v);
              sfx.menu?.();
            })
          );
        return rij;
      })
    );
    const laatste = nr >= paginas.length - 1;
    ga.textContent = laatste ? tekst2('start.spelen') : tekst2('start.verder');
    terug.textContent = nr ? tekst2('start.terug') : spel.terug || tekst2('start.annuleren');
    vorige.hidden = !(
      oud &&
      nr === 0 &&
      (paginas.length > 1 || JSON.stringify(schoon(vul(items, oud))) !== JSON.stringify(schoon(w)))
    );
    toonBeeld();
    schuifStreep();
    if (focus) rijen.querySelector(`[data-k="${focus[0]}"] [role=radio][aria-checked=true]`)?.focus();
  }

  const buur = (O, i, d) => {
    for (let n = 1; n <= O.length; n++) {
      const o = O[(i + d * n + O.length * n) % O.length];
      if (!o.uit) return o;
    }
    return O[i];
  };
  /* pijltjes, kruisje en stick doet engine/kern/invoer/focus.js: links en rechts kiezen in een rij, bevestigen gaat verder */
  e.dataset.verder = '#startkeuze .sk-ga';
  e.addEventListener('keydown', ev => ev.stopPropagation());
  e.addEventListener('keyup', ev => ev.stopPropagation());
  e.addEventListener('cancel', ev => {
    ev.preventDefault();
    achteruit();
  });

  // zolang het scherm openstaat krijgt het spel geen toetsen en staat het stil
  open = { e, toetsenLos: haak('toets', () => true, true), input: input.enabled };
  input.enabled = false;
  G.startOpen = !!G.speelt?.() && !spel.loopt;
  G.losMuis?.();
  open.speel = () => speel({ ...w });
  e.showModal();
  teken();
  schuifStreep();
  (vorige.hidden ? ga : vorige).focus();
  spel
    .laad?.()
    .then(() => {
      if (open?.e !== e) return;
      for (const [k, x] of Object.entries(vul(items, { ...oud, ...schoon(w) }))) w[k] = x;
      teken();
      (vorige.hidden ? ga : vorige).focus();
    })
    .catch(() => {});
  // wat er vandaag voor dit spel te doen is, uit het logboek; gaat daar iets mis, dan staat het er gewoon niet
  dag.hidden = true;
  import('../groei/groei.js')
    .then(async m => {
      const d = m.dag().doelen.find(q => q.spel === spel.id && !q.klaar);
      if (d) {
        const wat = (await import('../groei/dagen.js')).dagTekst(d);
        dag.textContent =
          d.doel > 1 && d.nu
            ? tekst2('dagdoel.tel', { tekst: wat, nu: Math.floor(d.nu), doel: d.doel })
            : tekst2('dagdoel.los', { tekst: wat });
        dag.hidden = false;
      }
    })
    .catch(() => {});
}

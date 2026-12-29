// Het startscherm: voor een spel begint kies je hoe je wilt spelen. Een spel geeft in zijn spel.js een lijst `instellingen` op;
// hier wordt daar een scherm van gemaakt, de laatste keuze per spel en per stad onthouden en teruggegeven aan start() van het spel.
//
// instelling: { sleutel, naam, opties, std?, toon?(waarden), sfeer?, onthoud? }
//   opties  lijst of functie(waarden) van { w: waarde, t: tekst, sub?: tweede regel, kleur?: '#rrggbb', uit?: waarom nog niet, kaart?: { lijn, punten } }
//   rooster zet de keuzes in twee kolommen onder elkaar (lijnen, lessen)
//   std     waarde of functie: wat het spel zonder keuze ook zou doen. Zonder std de eerste mogelijkheid
//   sfeer   hoort bij de tweede stap (tijd, weer, wie je bent); onthoud: false wordt niet bewaard
// Een waarde '' betekent "laat zoals het spel het doet" en komt niet bij start() aan.
// Op het spel zelf, allemaal optioneel: laad() (belofte; daarna tekent het scherm opnieuw), record(waarden) (regel onder het plaatje),
// extra() (knoppen [[tekst, functie]] onderaan), terug (tekst op de annuleerknop), loopt (de wereld staat niet stil achter het scherm)
import { haak } from '../../engine/kern/haken.js';
import { G } from '../../engine/kern/core.js';
import { STAD_ID, sleutel } from '../../engine/kern/stad.js';
import { input } from '../../engine/kern/input.js';
import { sfx } from '../../engine/geluid/audio.js';
import { tekenKaartje } from '../ui.js';

// ---- keuzes die meer spellen delen
export const WIE = {
  sleutel: 'wie',
  naam: 'Speel als',
  sfeer: true,
  onthoud: false,
  std: () => document.querySelector('#s-wie [aria-pressed=true]')?.dataset.w || 'man',
  opties: [
    { w: 'man', t: 'Man' },
    { w: 'vrouw', t: 'Vrouw' },
  ],
};
export const politie = std => ({
  sleutel: 'politie',
  naam: 'Politie op straat',
  sfeer: true,
  std,
  opties: [
    { w: 'uit', t: 'Uit' },
    { w: 'aan', t: 'Aan' },
  ],
});
const UUR = {
  sleutel: 'uur',
  naam: 'Tijd',
  sfeer: true,
  opties: [
    { w: '', t: 'Zoals het spel' },
    { w: 8, t: 'Ochtend' },
    { w: 13, t: 'Middag' },
    { w: 19.8, t: 'Avond' },
    { w: 23, t: 'Nacht' },
  ],
};
const WEER = {
  sleutel: 'weer',
  naam: 'Weer',
  sfeer: true,
  opties: [
    { w: '', t: 'Zoals het spel' },
    { w: 'helder', t: 'Zon' },
    { w: 'wolken', t: 'Wolken' },
    { w: 'regen', t: 'Regen' },
  ],
};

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

const lees = id => {
  try {
    const v = JSON.parse(localStorage.getItem(sleutel('start-' + id)));
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
};
const bewaar = (id, v) => {
  try {
    localStorage.setItem(sleutel('start-' + id), JSON.stringify(v));
  } catch {}
};
const lijstVan = (q, w) => (typeof q.opties === 'function' ? q.opties(w) : q.opties) || [];
const stdVan = (q, L) => {
  const s = typeof q.std === 'function' ? q.std() : q.std;
  return L.some(o => o.w === s && !o.uit) ? s : (L.find(o => !o.uit)?.w ?? '');
};
/** elke instelling een geldige waarde: een bewaarde keuze die in deze stad (of nu) niet meer kan valt terug op de gewone */
function vul(items, keus) {
  const w = {};
  for (const q of items) {
    if (q.toon && !q.toon(w)) continue;
    const L = lijstVan(q, w),
      v = keus?.[q.sleutel];
    w[q.sleutel] = v !== undefined && L.some(o => o.w === v && !o.uit) ? v : stdVan(q, L);
  }
  return w;
}
const schoon = w => Object.fromEntries(Object.entries(w).filter(([, v]) => v !== ''));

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
  clearInterval(o.pad);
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
    oud = lees(spel.id),
    w = vul(items, oud);
  // hooguit twee stappen: eerst het spel zelf, dan de sfeer. Is het samen weinig, dan alles op één scherm
  let paginas = [
    ['Zo speel je', items.filter(q => !q.sfeer)],
    ['Tijd en weer', items.filter(q => q.sfeer)],
  ].filter(p => p[1].length);
  if (items.length <= 3 && !items.some(q => q.rooster))
    paginas = items.length ? [[paginas.length > 1 ? 'Zo speel je' : paginas[0][0], items]] : [];
  let nr = 0;
  const e = el('dialog');
  e.id = 'startkeuze';
  e.setAttribute('aria-label', `${spel.naam}: zo wil ik spelen`);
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
    vorige = el('button', 'Zelfde als vorige keer', 'sk-vorige'),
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
  const speel = keuze => {
    bewaar(
      spel.id,
      Object.fromEntries(Object.entries(keuze).filter(([k]) => items.find(q => q.sleutel === k)?.onthoud !== false))
    );
    sluitStart();
    sfx.ok?.();
    spelen?.(schoon(keuze));
  };
  const verder = () => {
    if (nr < paginas.length - 1) {
      nr++;
      teken();
      ga.focus();
      sfx.menu?.();
    } else speel({ ...w });
  };
  const achteruit = () => {
    if (nr > 0) {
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
      plaat = !kaart && STAD_ID === 'nieuwegein' && !spel.geheim;
    foto.hidden = !plaat;
    doek.hidden = plaat;
    if (plaat) {
      const u = `tex/spel/${spel.id}-klein.webp`,
        v = `tex/spel/${spel.id}.webp`;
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
    stap.textContent = paginas.length > 1 ? `Stap ${nr + 1} van ${paginas.length}: ${naam.toLowerCase()}` : naam;
    stap.hidden = !naam;
    rijen.replaceChildren(
      ...L.filter(q => !q.toon || q.toon(w)).map(q => {
        const O = lijstVan(q, w),
          rij = el('div', undefined, 'sk-rij'),
          groep = el('div');
        rij.dataset.k = q.sleutel;
        groep.setAttribute('role', 'radiogroup');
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
              b.setAttribute('aria-label', label);
              b.onclick = () => {
                kies(q, buur(O, i, d).w);
                sfx.menu?.();
              };
              return b;
            };
          groep.className = 'sk-bladeren';
          groep.append(blader(-1, '‹', 'Vorige'), knop(O[i]), blader(1, '›', 'Volgende'));
        } else groep.append(...O.map(knop));
        return rij;
      })
    );
    const laatste = nr >= paginas.length - 1;
    ga.textContent = laatste ? 'Spelen' : 'Verder';
    terug.textContent = nr ? 'Terug' : spel.terug || 'Annuleren';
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
  /** pijltjes en controller: op en neer tussen de rijen, links en rechts binnen een rij */
  function ga2(dx, dy) {
    const rij = [...rijen.children],
      knoppen = [...voet.querySelectorAll('button')].filter(b => !b.hidden),
      nu = document.activeElement,
      i = rij.findIndex(r => r.contains(nu)),
      r = i >= 0 ? i : rij.length;
    if (dy) {
      const n = (r + dy + rij.length + 1) % (rij.length + 1);
      (n === rij.length ? ga : rij[n].querySelector('[role=radio][aria-checked=true]'))?.focus();
      return;
    }
    if (i < 0) {
      const k = knoppen.indexOf(nu);
      knoppen[(k + dx + knoppen.length) % knoppen.length]?.focus();
      return;
    }
    const q = items.find(x => x.sleutel === rij[i].dataset.k),
      O = lijstVan(q, w);
    kies(
      q,
      buur(
        O,
        O.findIndex(o => o.w === w[q.sleutel]),
        dx
      ).w
    );
    sfx.menu?.();
  }
  /** Enter of A: op een keuze meteen door, op een knop die knop */
  const bevestig = () => {
    const b = document.activeElement;
    if (b && e.contains(b) && b.tagName === 'BUTTON' && b.getAttribute('role') !== 'radio') b.click();
    else verder();
  };
  e.addEventListener('keydown', ev => {
    ev.stopPropagation();
    const c = ev.code;
    if (c === 'ArrowLeft' || c === 'ArrowRight') {
      ev.preventDefault();
      ga2(c === 'ArrowLeft' ? -1 : 1, 0);
    } else if (c === 'ArrowUp' || c === 'ArrowDown') {
      ev.preventDefault();
      ga2(0, c === 'ArrowUp' ? -1 : 1);
    } else if (c === 'Enter' || c === 'NumpadEnter') {
      ev.preventDefault();
      if (!ev.repeat) bevestig();
    }
  });
  e.addEventListener('keyup', ev => ev.stopPropagation());
  e.addEventListener('cancel', ev => {
    ev.preventDefault();
    achteruit();
  });

  // zolang het scherm openstaat krijgt het spel geen toetsen (ook niet die een controller nadoet) en staat het stil
  open = { e, toetsenLos: haak('toets', () => true, true), input: input.enabled, pad: 0 };
  input.enabled = false;
  G.startOpen = !!G.speelt?.() && !spel.loopt;
  G.losMuis?.();
  // controller: knoppen werken bij het loslaten, zodat dezelfde druk niet ook het scherm erachter bedient
  let was = null;
  open.pad = setInterval(() => {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (!g) return;
    const p = i => !!g.buttons[i]?.pressed;
    const nu = {
        l: p(14) || g.axes[0] < -0.6,
        r: p(15) || g.axes[0] > 0.6,
        o: p(12) || g.axes[1] < -0.6,
        n: p(13) || g.axes[1] > 0.6,
        a: p(0),
        b: p(1),
        s: p(9),
      },
      oudP = was || nu;
    was = nu;
    if (nu.l && !oudP.l) ga2(-1, 0);
    if (nu.r && !oudP.r) ga2(1, 0);
    if (nu.o && !oudP.o) ga2(0, -1);
    if (nu.n && !oudP.n) ga2(0, 1);
    if (oudP.a && !nu.a) bevestig();
    else if (oudP.b && !nu.b) achteruit();
    else if (oudP.s && !nu.s) speel({ ...w });
  }, 60);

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
    .then(m => {
      const d = m.dag().doelen.find(q => q.spel === spel.id && !q.klaar);
      if (d) {
        dag.textContent = `Dagdoel: ${d.tekst}${d.doel > 1 && d.nu ? ` (${Math.floor(d.nu)} van ${d.doel})` : ''}`;
        dag.hidden = false;
      }
    })
    .catch(() => {});
}

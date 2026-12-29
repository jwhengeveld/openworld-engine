// Het stukje Voortgang bij de instellingen: alles bewaren als bestand, een bestand terugzetten, en wissen.
import { G } from '../../engine/kern/core.js';
import { STAD, STAD_ID } from '../../engine/kern/stad.js';
import { ENGINE_INFO } from '../../engine/kern/updates.js';
import { opSlot, houdVast, lees } from '../../engine/kern/bewaren.js';
import { save } from '../../engine/kern/voortgang.js';
import { bewaar as bewaarLogboek } from '../groei/opslag.js';
import { niveau } from '../groei/groei.js';
import { el } from '../scherm/basis.js';
import { keur, geleden } from './stand.js';
import { RESERVE, maakBestand, leesBestand, inhoud, zetTerug, verzamel } from './bestand.js';

/** de webweergave van de Android-app kan geen bestand opslaan: daar gaat het via kopiëren en plakken */
const IN_ANDROID = !!globalThis.Capacitor?.isNativePlatform?.();
let regel = null, // de zin onder de knoppen
  steden = null; // id → naam

const zeg = t => {
  regel.textContent = t;
};
/** de namen van de steden die bij het spel horen; lukt ophalen niet, dan alleen deze stad */
async function stadNamen() {
  if (steden) return steden;
  steden = { nieuwegein: 'Nieuwegein' };
  try {
    for (const s of (await (await fetch('steden/steden.json')).json()).steden) steden[s.id] = s.naam;
  } catch {}
  steden[STAD_ID] = STAD.naam || STAD_ID;
  return steden;
}
const opties = async () => ({ bekend: Object.keys(await stadNamen()), engine: ENGINE_INFO.versie });

/** alles wat nog in het geheugen zit eerst opschrijven, dan het bestand maken */
async function maak() {
  save();
  bewaarLogboek(true);
  G.bewaarNu?.();
  return maakBestand(localStorage, await opties());
}
const datum = t =>
  new Date(t).toLocaleString('nl-NL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

async function bewaarAlsBestand() {
  let tekst;
  try {
    tekst = await maak();
  } catch {
    return zeg('Dat lukt hier niet: dit apparaat laat het spel niets bewaren.');
  }
  houdVast(true);
  if (IN_ANDROID) return kopieerVenster(tekst);
  const d = new Date(),
    a = el('a', {
      href: URL.createObjectURL(new Blob([tekst], { type: 'application/json' })),
      download: `voortgang-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`,
    });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  zeg('Het bestand staat bij je downloads. Bewaar het op een plek die je terugvindt.');
}

// ---- het venster
function venster(kop, ...delen) {
  document.getElementById('bewaar')?.remove();
  const d = el('dialog', { id: 'bewaar' });
  d.setAttribute('aria-label', kop);
  d.append(el('h2', { textContent: kop }), ...delen);
  for (const s of ['keydown', 'keyup']) d.addEventListener(s, e => e.stopPropagation()); // het spel en het menu luisteren niet mee
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}
const knop = (textContent, onclick, className = '') =>
  el('button', { type: 'button', textContent, onclick, className });

function kopieerVenster(tekst) {
  const vak = el('textarea', { value: tekst, readOnly: true, rows: 5 }),
    uit = el('p', { role: 'status' });
  const d = venster(
    'Voortgang bewaren',
    el('p', {
      textContent:
        'Kopieer deze tekst en bewaar hem in een bericht of notitie. Bij Voortgang terugzetten plak je hem weer in.',
    }),
    vak,
    uit,
    el(
      'div',
      { className: 'bw-voet' },
      knop('Sluiten', () => d.close(), 'bw-terug'),
      knop(
        'Kopiëren',
        async () => {
          try {
            await navigator.clipboard.writeText(tekst);
            uit.textContent = 'Gekopieerd.';
          } catch {
            vak.select();
            uit.textContent = 'De tekst is geselecteerd. Houd hem ingedrukt en kies Kopiëren.';
          }
        },
        'bw-ga'
      )
    )
  );
}

/** "Nieuwegein: € 240, 12 plekken gevonden, niveau 4" */
function regels(sleutels) {
  const L = inhoud(sleutels, Object.keys(steden));
  if (!L.length) return el('p', { textContent: 'Nog geen voortgang, alleen instellingen.' });
  return el(
    'ul',
    {},
    ...L.map(s => {
      const stand = keur(s.stand),
        w = [`€ ${s.euro}`];
      if (s.plekken) w.push(`${s.plekken} ${s.plekken === 1 ? 'plek' : 'plekken'} gevonden`);
      if (s.xp) w.push(`niveau ${niveau(s.xp).n}`);
      if (stand) w.push(geleden(stand.t) ? `${geleden(stand.t)} gespeeld` : 'op een ander apparaat gespeeld');
      return el(
        'li',
        {},
        el('b', { textContent: steden[s.id] || stand?.stad || 'Zelfgemaakte stad' }),
        el('span', { textContent: w.join(', ') })
      );
    })
  );
}
/** eerst laten zien wat erin zit en wat het vervangt */
async function vraagTerug(tekst) {
  const o = await opties(),
    b = leesBestand(tekst, o.bekend);
  if (b.fout) return b.fout;
  let nu;
  try {
    save();
    bewaarLogboek(true);
    G.bewaarNu?.();
    nu = verzamel(localStorage, o.bekend);
  } catch {
    return 'Dat lukt hier niet: dit apparaat laat het spel niets bewaren.';
  }
  const uit = el('p', { role: 'status' });
  const ga = knop(
    'Terugzetten',
    () => {
      if (!zetTerug(localStorage, b.sleutels, o)) {
        uit.textContent = 'Het past niet in de opslag van deze browser. Er is niets veranderd.';
        return;
      }
      opSlot();
      location.reload();
    },
    'bw-ga'
  );
  const d = venster(
    'Voortgang terugzetten?',
    el(
      'div',
      { className: 'bw-twee' },
      el(
        'section',
        {},
        el('h3', { textContent: b.gemaakt ? `Bestand van ${datum(b.gemaakt)}` : 'In het bestand' }),
        regels(b.sleutels)
      ),
      el('section', {}, el('h3', { textContent: 'Dit komt in de plaats van' }), regels(nu))
    ),
    el('p', {
      textContent:
        'Het spel laadt daarna opnieuw. Wat er nu staat blijft bewaard: je kunt het bij de instellingen terughalen.',
    }),
    uit,
    el(
      'div',
      { className: 'bw-voet' },
      knop('Annuleren', () => d.close(), 'bw-terug'),
      ga
    )
  );
  return '';
}
function kiesBestand() {
  if (IN_ANDROID) return plakVenster();
  const i = el('input', { type: 'file', accept: '.json,application/json,text/plain' });
  i.onchange = async () => {
    const f = i.files[0];
    if (!f) return;
    let t = '';
    try {
      t = f.size > 8e6 ? 'x'.repeat(5e6) : await f.text();
    } catch {}
    zeg(await vraagTerug(t));
  };
  i.click();
}
function plakVenster() {
  const vak = el('textarea', { rows: 5, placeholder: 'Plak hier de tekst' }),
    uit = el('p', { role: 'status' });
  vak.setAttribute('aria-label', 'Bewaarde tekst');
  const d = venster(
    'Voortgang terugzetten',
    el('p', { textContent: 'Plak de tekst die je eerder kopieerde. Je ziet eerst wat erin zit.' }),
    vak,
    uit,
    el(
      'div',
      { className: 'bw-voet' },
      knop('Annuleren', () => d.close(), 'bw-terug'),
      knop(
        'Verder',
        async () => {
          uit.textContent = await vraagTerug(vak.value.trim());
        },
        'bw-ga'
      )
    )
  );
}

/** zet de knoppen bij de instellingen; de bestaande knop om te wissen verhuist mee */
export function initBewaar(wisKnop) {
  if (!wisKnop) return;
  const css = el('link', { rel: 'stylesheet', href: new URL('./bewaar.css', import.meta.url).href });
  document.head.append(css);
  regel = el('p', { role: 'status', className: 'bw-regel' });
  const reserve = lees(RESERVE),
    kop = wisKnop.parentElement.querySelectorAll('h3'),
    vak = el(
      'div',
      { id: 's-voortgang' },
      el('h3', { textContent: 'Voortgang' }),
      el('p', {
        textContent:
          'Waar je bent, je geld en je logboek worden vanzelf bewaard op dit apparaat. Wil je zeker zijn, of verder op een ander apparaat? Bewaar alles dan ook als bestand.',
      }),
      knop('Voortgang bewaren als bestand', bewaarAlsBestand),
      ' ',
      knop('Voortgang terugzetten', kiesBestand),
      ' '
    );
  if (reserve)
    vak.append(
      knop('Terug naar wat er eerst stond', async () => zeg(await vraagTerug(reserve))),
      ' '
    );
  vak.append(wisKnop, regel);
  kop[kop.length - 1].before(vak); // vóór Overig
}

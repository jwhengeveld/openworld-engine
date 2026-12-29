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
import { haak } from '../../engine/kern/haken.js';
import { datum, geld } from '../../engine/kern/taal/taal.js';
import { t as woord } from './taal/index.js';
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
const moment = t =>
  datum(new Date(t), {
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
    return zeg(woord('kanNiet'));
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
  zeg(woord('gedownload'));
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
    woord('bewaren'),
    el('p', {
      textContent: woord('kopieerUitleg'),
    }),
    vak,
    uit,
    el(
      'div',
      { className: 'bw-voet' },
      knop(woord('sluiten'), () => d.close(), 'bw-terug'),
      knop(
        woord('kopieren'),
        async () => {
          try {
            await navigator.clipboard.writeText(tekst);
            uit.textContent = woord('gekopieerd');
          } catch {
            vak.select();
            uit.textContent = woord('geselecteerd');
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
  if (!L.length) return el('p', { textContent: woord('leeg') });
  return el(
    'ul',
    {},
    ...L.map(s => {
      const stand = keur(s.stand),
        w = [geld(s.euro)];
      if (s.plekken) w.push(woord('plekken', { n: s.plekken }));
      if (s.xp) w.push(woord('niveau', { nr: niveau(s.xp).n }));
      if (stand) w.push(geleden(stand.t) ? woord('gespeeld', { wanneer: geleden(stand.t) }) : woord('anderApparaat'));
      return el(
        'li',
        {},
        el('b', { textContent: steden[s.id] || stand?.stad || woord('zelfgemaakt') }),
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
    return woord('kanNiet');
  }
  const uit = el('p', { role: 'status' });
  const ga = knop(
    woord('zetTerug'),
    () => {
      if (!zetTerug(localStorage, b.sleutels, o)) {
        uit.textContent = woord('pastNiet');
        return;
      }
      opSlot();
      location.reload();
    },
    'bw-ga'
  );
  const d = venster(
    woord('terugVraag'),
    el(
      'div',
      { className: 'bw-twee' },
      el(
        'section',
        {},
        el('h3', { textContent: b.gemaakt ? woord('bestandVan', { datum: moment(b.gemaakt) }) : woord('inBestand') }),
        regels(b.sleutels)
      ),
      el('section', {}, el('h3', { textContent: woord('inPlaatsVan') }), regels(nu))
    ),
    el('p', {
      textContent: woord('laadtOpnieuw'),
    }),
    uit,
    el(
      'div',
      { className: 'bw-voet' },
      knop(woord('annuleren'), () => d.close(), 'bw-terug'),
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
  const vak = el('textarea', { rows: 5, placeholder: woord('plakHier') }),
    uit = el('p', { role: 'status' });
  vak.setAttribute('aria-label', woord('bewaardeTekst'));
  const d = venster(
    woord('terugzetten'),
    el('p', { textContent: woord('plakUitleg') }),
    vak,
    uit,
    el(
      'div',
      { className: 'bw-voet' },
      knop(woord('annuleren'), () => d.close(), 'bw-terug'),
      knop(
        woord('verderKnop'),
        async () => {
          uit.textContent = await vraagTerug(vak.value.trim());
        },
        'bw-ga'
      )
    )
  );
}

const VAST = [];
/** een vaste tekst bij de instellingen: wisselt mee met de taal */
function vast(e, sleutel) {
  VAST.push([e, sleutel]);
  e.textContent = woord(sleutel);
  return e;
}
haak('taal', () => VAST.forEach(([e, sleutel]) => (e.textContent = woord(sleutel))));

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
      vast(el('h3'), 'kop'),
      vast(el('p'), 'uitleg'),
      vast(knop('', bewaarAlsBestand), 'alsBestand'),
      ' ',
      vast(knop('', kiesBestand), 'terugzetten'),
      ' '
    );
  if (reserve)
    vak.append(
      vast(
        knop('', async () => zeg(await vraagTerug(reserve))),
        'reserve'
      ),
      ' '
    );
  vak.append(wisKnop, regel);
  kop[kop.length - 1].before(vak); // vóór Overig
}

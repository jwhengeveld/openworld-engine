// Wat je van het logboek ziet tijdens het spelen: je niveau rechtsboven, een rustig kaartje bij iets nieuws, en onder elke uitslag wat de beurt opleverde.
import { G } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sluitUitslag } from '../uitslag.js';
import { menu } from '../ui.js';
import { GAME_MODES } from '../modes.js';
import { groei, niveau, dag, neemBeurt, spellen } from './groei.js';
import { S } from './opslag.js';

export const el = (t, x, c) => {
  const q = document.createElement(t);
  if (x !== undefined) q.textContent = x;
  if (c) q.className = c;
  return q;
};
export function balk(f) {
  const b = el('u', undefined, 'gr-balk'),
    s = el('s');
  s.style.transform = `scaleX(${Math.max(0, Math.min(1, f)).toFixed(3)})`;
  b.append(s);
  return b;
}
const getal = n => n.toLocaleString('nl-NL');

let pil,
  plus,
  kaart,
  rij = [],
  bezig = 0,
  plusSom = 0,
  plusT = 0;
function pilStand() {
  if (!pil) return;
  const N = niveau();
  pil.querySelector('b').textContent = `Niveau ${N.n}`;
  pil.querySelector('s').style.transform = `scaleX(${(N.in / N.nodig).toFixed(3)})`;
  pil.title = `Logboek: nog ${N.nodig - N.in} ervaring tot niveau ${N.n + 1}`;
}
function erbij(n) {
  plusSom += n;
  plus.textContent = `+${getal(plusSom)}`;
  plus.classList.add('aan');
  clearTimeout(plusT);
  plusT = setTimeout(() => {
    plus.classList.remove('aan');
    plusSom = 0;
  }, 2200);
}

/** kaartjes om de beurt; midden in een race of tegenover een uitslag wachten ze even */
const druk = () =>
  document.body.classList.contains('kartrit') ||
  document.body.classList.contains('uitslag-open') ||
  document.body.classList.contains('kartkies') ||
  document.body.classList.contains('paused') ||
  (G.gameMode === 'race' && G.pl?.v > 8);
function volgende() {
  if (bezig || !rij.length) return;
  if (druk()) {
    bezig = setTimeout(() => {
      bezig = 0;
      volgende();
    }, 1500);
    return;
  }
  if (rij.length > 4)
    rij = [...rij.slice(0, 2), ['Nog meer nieuws', `${rij.length - 2} dingen erbij`, 'Alles staat in je logboek']];
  const [kop, naam, regel, klank] = rij.shift();
  kaart.replaceChildren(el('small', kop), el('b', naam), el('span', regel || ''));
  kaart.classList.add('aan');
  if (klank) sfx[klank]?.();
  bezig = setTimeout(() => {
    kaart.classList.remove('aan');
    bezig = setTimeout(() => {
      bezig = 0;
      volgende();
    }, 350);
  }, 4200);
}
function kaartje(...k) {
  rij.push(k);
  setTimeout(volgende, 0);
}

const vrij = L =>
  L.length
    ? `Vrijgespeeld: ${L.map(b => b.naam.toLowerCase())
        .slice(0, 3)
        .join(', ')}`
    : '';
export function ingehaald(n, p) {
  kaartje(
    'Logboek',
    `Niveau ${n}`,
    `Wat je al deed telt mee${p ? `: ${p} ${p === 1 ? 'prestatie' : 'prestaties'}` : ''}. Kijk in het menu bij Logboek`,
    'ok'
  );
}
export function nieuweDag(D) {
  if (D.doelen.every(q => q.klaar)) return;
  ui.toast('Er staan nieuwe dagdoelen in je logboek', 'groeidag');
}

function hoor(wat, x) {
  if (wat === 'xp') erbij(x);
  else if (wat === 'niveau')
    kaartje('Niveau omhoog', `Niveau ${x.n}`, vrij(x.nieuw) || `Ga zo door in ${STAD.naam}`, 'win');
  else if (wat === 'prestatie') kaartje('Prestatie', x.p.naam, vrij(x.nieuw) || x.p.tekst, 'ok');
  else if (wat === 'dag') kaartje('Dagdoel gehaald', x.tekst, '+80 ervaring', 'ok');
  else if (wat === 'week') kaartje('Weekopdracht gehaald', x.tekst, '+300 ervaring', 'win');
  pilStand();
}

// ---- onder de uitslag
const NIET = ['zombie', 'gta', 'split'];
/** waar kun je nu heen: eerst een dagdoel dat nog open staat, dan een spel dat je nog niet speelde, anders iets anders */
function probeer() {
  const nu = G.gameMode,
    kan = spellen().filter(s => s !== nu && !NIET.includes(s)),
    naam = id => GAME_MODES.find(m => m.id === id)?.naam;
  const d = dag().doelen.find(q => !q.klaar && kan.includes(q.spel));
  if (d) return { id: d.spel, t: naam(d.spel), waarom: `Dagdoel: ${d.tekst.toLowerCase()}` };
  const nieuw = kan.filter(s => !S.tel['gespeeld_' + s]),
    L = nieuw.length ? nieuw : kan;
  if (!L.length) return null;
  const id = L[Math.floor(Math.random() * L.length)];
  return { id, t: naam(id), waarom: nieuw.length ? 'Deze speelde je nog niet' : '' };
}
export function uitslagBlok(paneel, knoppen) {
  const b = neemBeurt(),
    N = niveau(),
    D = dag(),
    blok = el('div', undefined, 'gr-uit');
  const kop = el('p', undefined, 'gr-xp');
  kop.append(
    el('b', `+${getal(b.xp)} ervaring`),
    el('span', b.niveau ? `Nu niveau ${b.niveau}` : `Niveau ${N.n}, nog ${getal(N.nodig - N.in)}`)
  );
  blok.append(kop, balk(N.in / N.nodig));
  const L = el('ul');
  for (const p of b.prest.slice(0, 2)) {
    const li = el('li');
    li.append(el('span', 'Prestatie'), el('b', p.naam));
    L.append(li);
  }
  if (b.prest.length > 2) L.append(el('li', `En nog ${b.prest.length - 2} in je logboek`));
  /* alleen wat er nu toe doet: wat deze beurt afkwam en het eerste dat nog open staat */ const open = D.doelen.find(
      q => !q.klaar
    ),
    toon = D.doelen.filter(q => b.dag.includes(q.tekst) || q === open || (!q.klaar && q.nu > 0)).slice(0, 3);
  for (const q of toon) {
    const li = el('li', undefined, q.klaar ? 'klaar' : '');
    li.append(el('span', q.klaar ? 'Dagdoel' : `${getal(Math.floor(q.nu))} van ${getal(q.doel)}`), el('b', q.tekst));
    L.append(li);
  }
  blok.append(L);
  /* bij races en karten staan de knoppen hoog: daar komt het eronder, zodat ze niet uit beeld schuiven */ paneel
    .querySelector('.gr-uit')
    ?.remove();
  if (paneel.id === 'uitslag' && knoppen?.parentNode === paneel) paneel.insertBefore(blok, knoppen);
  else paneel.append(blok);
  const v = probeer();
  if (v && knoppen) {
    const k = el('button', `Probeer nu: ${v.t}`, 'gr-probeer');
    k.type = 'button';
    if (v.waarom) k.title = v.waarom;
    k.onclick = () => {
      sluitUitslag();
      paneel.id === 'uitslag' && (paneel.hidden = true);
      G.switchMode?.(v.id);
    };
    knoppen.append(k);
  }
}

export function startMeld() {
  pil = el('button', undefined, '');
  pil.id = 'gr-pil';
  pil.type = 'button';
  const u = balk(0);
  pil.append(el('b'), u);
  pil.onclick = () => menu(true, 'logboek');
  plus = el('span');
  plus.id = 'gr-plus';
  pil.append(plus);
  const eur = document.getElementById('eur');
  eur ? eur.after(pil) : document.getElementById('hud')?.append(pil);
  kaart = el('div');
  kaart.id = 'gr-kaart';
  kaart.setAttribute('role', 'status');
  document.getElementById('hud')?.append(kaart);
  groei.luister.push(hoor);
  pilStand();
}

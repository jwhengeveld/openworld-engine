// Het logboek: een tabblad in het menu met je niveau, wat er vandaag te doen is, je prestaties, wat je vrijspeelde, records en plekken.
import { G } from '../../engine/kern/core.js';
import { STAD, STAD_ID, eigenSleutel, sleutel } from '../../engine/kern/stad.js';
import { haak } from '../../engine/kern/haken.js';
import { S as sv, fmt } from '../../engine/kern/voortgang.js';
import { pl } from '../../engine/speler/player.js';
import { menu } from '../ui.js';
import { PLACES, game, goTo } from '../game.js';
import { GAME_MODES } from '../modes.js';
import { streetRaces } from '../race/race.js';
import { PLEKKEN } from '../vleugelpak/spel.js';
import { BANEN } from '../kart/kartbaan.js';
import { lessenKeuze, bekijkRijbewijs } from '../rijles/rijles.js';
import { KLASSEN } from '../kart/kartrijden.js';
import { S, stad } from './opslag.js';
import { PRESTATIES } from './prestaties.js';
import { SOORTEN, BELONINGEN } from './beloningen.js';
import { groei, niveau, dag, week, haalbaar, heeft, spellen } from './groei.js';
import { gekozen, kies } from './beloon.js';
import { el, balk } from './meld.js';

const TABS = [
  ['vandaag', 'Vandaag'],
  ['prestaties', 'Prestaties'],
  ['vrij', 'Vrijspelen'],
  ['records', 'Records'],
  ['plekken', 'Plekken'],
];
let tab = 'vandaag',
  vak = null;
const getal = n => Math.floor(n).toLocaleString('nl-NL'),
  km = m => `${(m / 1000).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} km`;
const knop = (t, f, c) => {
  const b = el('button', t, c);
  b.type = 'button';
  b.onclick = f;
  return b;
};
const css = c =>
  '#' +
  c
    .map(v =>
      Math.round(Math.min(1, v) ** (1 / 2.2) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
const naamVan = id => GAME_MODES.find(m => m.id === id)?.naam || id;
const stand = (nu, doel, teller) =>
  teller?.endsWith('_m') || teller === 'meters'
    ? `${km(Math.min(nu, doel))} van ${km(doel)}`
    : `${getal(Math.min(nu, doel))} van ${getal(doel)}`;

function kop() {
  const N = niveau(),
    k = el('header', undefined, 'gr-kop'),
    bord = el('div', undefined, 'gr-bord');
  bord.append(el('b', gekozen('titel').naam), el('span', STAD.naam));
  const n = el('div', undefined, 'gr-niveau');
  n.append(el('b', `Niveau ${N.n}`), balk(N.in / N.nodig), el('span', `${getal(N.in)} van ${getal(N.nodig)} ervaring`));
  const behaald = PRESTATIES.filter(p => S.prest[p.id]).length,
    andere = Object.keys(S.steden).length > 1;
  if (lees(sleutel('rijbewijs')))
    n.append(
      knop('Rijbewijs op zak: bekijken', () => {
        menu(false);
        bekijkRijbewijs();
      })
    );
  n.append(
    el(
      'span',
      `${getal(stad().xp)} verdiend in ${STAD.naam}${andere ? `, ${getal(N.xp)} in alle steden samen` : ''}. ${behaald} ${behaald === 1 ? 'prestatie' : 'prestaties'}.`
    )
  );
  k.append(bord, n);
  return k;
}

/** een regel met een doel: tekst, stand, balk en eventueel een knop */
function doelRij(tekst, nu, doel, teller, klaar, loon, actie) {
  const li = el('li', undefined, klaar ? 'klaar' : ''),
    t = el('div');
  t.append(
    el('b', tekst),
    el('span', klaar ? 'Gehaald' : `${stand(nu, doel, teller)} · ${loon}`),
    balk(klaar ? 1 : nu / doel)
  );
  li.append(t);
  if (actie && !klaar) li.append(actie);
  return li;
}
function naarSpel(id) {
  return knop(id === G.gameMode ? 'Verder spelen' : `Speel ${naamVan(id).toLowerCase()}`, () => {
    menu(false);
    if (id !== G.gameMode) G.switchMode?.(id);
  });
}
function vandaagTab() {
  const u = el('div'),
    D = dag(),
    L = el('ul', undefined, 'gr-doelen'),
    W = week(),
    WL = el('ul', undefined, 'gr-doelen');
  for (const q of D.doelen)
    L.append(doelRij(q.tekst, q.nu, q.doel, q.teller, q.klaar, '80 ervaring', naarSpel(q.spel)));
  WL.append(doelRij(W.tekst, W.nu, W.doel, W.teller, W.klaar, '300 ervaring'));
  u.append(
    el('h3', 'Vandaag'),
    L,
    el('h3', 'Deze week'),
    WL,
    el(
      'p',
      D.doelen.every(q => q.klaar)
        ? 'Alles van vandaag is binnen. Morgen staat er weer iets nieuws.'
        : 'Morgen staan er drie andere. Sla je een dag over, dan mis je niets.',
      'gr-zacht'
    )
  );
  const dicht = PRESTATIES.filter(p => !S.prest[p.id] && !p.geheim && haalbaar(p))
    .map(p => [p, Math.min(1, (S.tel[p.teller] || 0) / p.doel)])
    .sort((a, b) => b[1] - a[1] || a[0].rang - b[0].rang)
    .slice(0, 3);
  if (dicht.length) {
    const P = el('ul', undefined, 'gr-doelen');
    for (const [p] of dicht)
      P.append(
        doelRij(
          `${p.naam}: ${p.tekst}`,
          S.tel[p.teller] || 0,
          p.doel,
          p.teller,
          false,
          ['', 'makkelijk', 'lastig', 'zeldzaam'][p.rang]
        )
      );
    u.append(el('h3', 'Bijna'), P);
  }
  return u;
}

function groep(p) {
  return p.stad
    ? 'Nieuwegein'
    : p.spel
      ? naamVan(p.spel)
      : /^(spellen|alle_spellen|dag_klaar|week_klaar|niveau)$/.test(p.teller)
        ? 'Doorzetten'
        : 'Rondlopen';
}
function prestatiesTab() {
  const u = el('div'),
    G_ = new Map();
  let verborgen = 0,
    totaal = 0,
    al = 0;
  for (const p of PRESTATIES) {
    const ja = !!S.prest[p.id];
    if (!ja && !haalbaar(p)) continue;
    totaal++;
    if (ja) al++;
    if (!ja && p.geheim) {
      verborgen++;
      continue;
    }
    const g = groep(p);
    (G_.get(g) || G_.set(g, []).get(g)).push(p);
  }
  u.append(
    el(
      'p',
      `${al} van ${totaal}${verborgen ? `. ${verborgen} zijn verborgen: die kom je vanzelf tegen` : ''}.`,
      'gr-zacht'
    )
  );
  for (const [g, L] of G_) {
    const ul = el('ul', undefined, 'gr-prest');
    for (const p of L) {
      const ja = S.prest[p.id],
        nu = S.tel[p.teller] || 0,
        li = el('li', undefined, `r${p.rang}${ja ? ' klaar' : ''}`),
        loon = Object.values(BELONINGEN)
          .flat()
          .find(b => b.prest === p.id);
      li.append(
        el('i'),
        el('b', p.naam),
        el('span', p.tekst),
        el(
          'small',
          ja
            ? `Gehaald op ${ja.split('-').reverse().join('-')}`
            : p.doel > 1 && p.teller !== 'stil'
              ? stand(nu, p.doel, p.teller)
              : ''
        )
      );
      if (loon) li.append(el('small', `${ja ? 'Gaf' : 'Geeft'}: ${loon.naam.toLowerCase()}`));
      ul.append(li);
    }
    u.append(el('h3', `${g} (${L.filter(p => S.prest[p.id]).length} van ${L.length})`), ul);
  }
  return u;
}

function vrijTab() {
  const u = el('div');
  for (const [soort, naam, uitleg] of SOORTEN) {
    const rij = el('div', undefined, 'gr-keus');
    rij.setAttribute('role', 'group');
    rij.setAttribute('aria-label', naam);
    for (const b of BELONINGEN[soort]) {
      const ja = heeft(b),
        k = knop('', () => {
          if (kies(soort, b.id)) teken(`${soort}:${b.id}`);
        });
      k.dataset.k = `${soort}:${b.id}`;
      const kleur = b.kleur || b.t1;
      if (kleur) {
        const i = el('i');
        i.style.background = b.t2 ? `linear-gradient(${css(b.t1)} 50%,${css(b.t2)} 50%)` : css(kleur);
        k.append(i);
      }
      k.append(el('b', b.naam));
      if (!ja) {
        k.disabled = true;
        k.append(
          el(
            'small',
            b.prest
              ? `Prestatie: ${PRESTATIES.find(p => p.id === b.prest)?.geheim ? 'verborgen' : PRESTATIES.find(p => p.id === b.prest)?.naam}`
              : `Vanaf niveau ${b.bij}`
          )
        );
      }
      k.setAttribute('aria-pressed', gekozen(soort).id === b.id);
      rij.append(k);
    }
    u.append(el('h3', naam), el('p', uitleg, 'gr-zacht'), rij);
  }
  return u;
}

const lees = k => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  json = k => {
    try {
      return JSON.parse(lees(k)) || null;
    } catch {
      return null;
    }
  };
function records() {
  const R = [],
    rij = (spel, wat, hoeveel) => hoeveel && R.push([spel, wat, hoeveel]);
  for (const r of streetRaces) rij('Straatrace', r.naam, sv.sr?.[r.id] && fmt(sv.sr[r.id]));
  for (const b of BANEN)
    for (const k of KLASSEN) {
      const q = json(eigenSleutel('ng-kart-', 'kart-') + `rec-${b.id}-${k.id}`);
      if (q?.race) rij('Karten', `${b.naam}, ${k.naam.toLowerCase()}`, fmt(q.race));
    }
  const d = json(eigenSleutel('ng-diensten', 'diensten')) || {};
  for (const [id, score] of Object.entries(d)) {
    const q = id.match(/^(tram|bus)(\w+?)([01ab])?$/);
    rij(
      'Tram en bus',
      q ? `${q[1] === 'tram' ? 'Tram' : 'Bus'} ${q[2]}${/[1b]/.test(q[3]) ? ', terug' : ''}` : id,
      `${score} punten`
    );
  }
  const rb = json(sleutel('rijbewijs'));
  rij('Rijles', 'Rijbewijs', rb && `${rb.datum}, ${rb.punten} punten`);
  const st = json(sleutel('rijles')) || {};
  for (const l of lessenKeuze()) rij('Rijles', l.t, st[l.w] && '\u2605'.repeat(st[l.w]) + '\u2606'.repeat(3 - st[l.w]));
  for (const [k, n] of [
    ['tik', 'Tikkertje'],
    ['bevries', 'Bevriestikkertje'],
    ['ketting', 'Kettingtikkertje'],
    ['verstop', 'Verstoppertje'],
    ['vlag', 'Vlaggenroof'],
    ['middag', 'Speelmiddag'],
  ]) {
    const v = Math.max(+lees(sleutel(`buiten-${k}0`)) || 0, +lees(sleutel(`buiten-${k}1`)) || 0);
    rij('Buitenspelen', n, v && `${getal(v)} punten`);
  }
  const pr = +lees(sleutel('politie-record'));
  rij('Politie', 'Beste dienst', pr && `€ ${getal(pr)}`);
  const br = +lees(sleutel('brandweer-cijfer'));
  rij('Brandweer', 'Beste cijfer', br && br.toFixed(1).replace('.', ','));
  const sl = +lees(sleutel('sloop-best'));
  rij('Slopen', 'Meeste punten', sl && getal(sl));
  const dr = +lees(eigenSleutel('ng-drone-race', 'drone-race'));
  rij('Fotodrone', 'Poortjes', dr && fmt(dr));
  for (const p of PLEKKEN) {
    const v = +lees(sleutel('vleugelpak-' + p.id));
    rij('Vleugelpak', p.naam, v && `${getal(v)} punten`);
  }
  for (const [t, n] of [
    ['sport', 'Sportvliegtuig'],
    ['jet', 'Straaljager'],
    ['heli', 'Helikopter'],
  ]) {
    const v = +lees(eigenSleutel('ng-vlucht-', 'vlucht-') + t);
    rij('Vliegen', `Ringen, ${n.toLowerCase()}`, v && fmt(v));
  }
  for (const r of game.races) rij('Rondlopen', r.naam, sv[r.id] && fmt(sv[r.id]));
  rij('Rondlopen', 'Sterrenronde', sv.speurtocht?.beste && fmt(sv.speurtocht.beste));
  rij('Rondlopen', 'Langste drift', sv.bestDrift && `${getal(sv.bestDrift)} punten`);
  rij('Rondlopen', 'Verste sprong', sv.bestJump && `${sv.bestJump.toFixed(1).replace('.', ',')} m`);
  rij('Rondlopen', 'Langst doorgefietst', S.tel.fiets_reeks > 100 && km(S.tel.fiets_reeks));
  rij('Rondlopen', 'Hoogste snelheid', S.tel.snelheid && `${S.tel.snelheid} km/u`);
  return R;
}
function recordsTab() {
  const u = el('div'),
    R = records();
  if (!R.length) u.append(el('p', 'Nog geen records. Elk spel dat je uitspeelt zet er een neer.', 'gr-zacht'));
  for (const spel of new Set(R.map(r => r[0]))) {
    const L = el('dl', undefined, 'gr-rec');
    for (const [, wat, hoeveel] of R.filter(r => r[0] === spel)) L.append(el('dt', wat), el('dd', hoeveel));
    u.append(el('h3', spel), L);
  }
  const T = S.tel,
    D = el('dl', undefined, 'gr-rec');
  for (const [n, v] of [
    ['Gelopen', T.loop_m],
    ['Gefietst', T.fiets_m],
    ['Gereden', T.auto_m],
    ['Gezwommen', T.zwem_m],
  ])
    if (v > 50) D.append(el('dt', n), el('dd', km(v)));
  if (D.children.length) u.append(el('h3', 'Onderweg, alle steden'), D);
  const steden = Object.entries(S.steden).filter(([, s]) => s?.xp > 0);
  if (steden.length > 1) {
    const L = el('dl', undefined, 'gr-rec');
    for (const [id, s] of steden)
      L.append(
        el('dt', id === STAD_ID ? STAD.naam : id.replace(/^./, c => c.toUpperCase())),
        el('dd', `${getal(s.xp)} ervaring`)
      );
    u.append(el('h3', 'Per stad'), L);
  }
  return u;
}

function plekkenTab() {
  const u = el('div'),
    al = PLACES.filter(p => sv.found.includes(p[0])).length;
  u.append(
    el(
      'p',
      PLACES.length
        ? `${al} van ${PLACES.length} plekken in ${STAD.naam} ontdekt.`
        : 'Deze stad heeft nog geen plekken om te ontdekken. Speel Rondlopen, dan komen ze.',
      'gr-zacht'
    )
  );
  const L = el('ul', undefined, 'gr-plekken'),
    ver = p => Math.hypot(p[2] - pl.x, p[3] - pl.z);
  for (const p of [...PLACES].sort((a, b) => sv.found.includes(a[0]) - sv.found.includes(b[0]) || ver(a) - ver(b))) {
    const ja = sv.found.includes(p[0]),
      li = el('li', undefined, ja ? 'klaar' : ''),
      d = ver(p);
    li.append(
      el('b', ja ? p[1] : 'Nog niet ontdekt'),
      el('span', d < 1000 ? `${Math.round(d / 10) * 10} m` : km(d)),
      knop('Route', () => {
        goTo(p[2], p[3], 1);
        menu(true, 'kaart');
      })
    );
    L.append(li);
  }
  u.append(L);
  return u;
}

const MAAK = {
  vandaag: vandaagTab,
  prestaties: prestatiesTab,
  vrij: vrijTab,
  records: recordsTab,
  plekken: plekkenTab,
};
/** opnieuw opbouwen; focus: de knop die de aandacht moet houden */
function teken(focus) {
  if (!vak?.classList.contains('on')) return;
  const nav = el('div', undefined, 'gr-tabs');
  nav.setAttribute('role', 'tablist');
  for (const [id, t] of TABS) {
    const b = knop(t, () => {
      tab = id;
      vak.scrollTop = 0;
      teken('tab:' + id);
    });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', id === tab);
    b.dataset.k = 'tab:' + id;
    nav.append(b);
  }
  const top = vak.scrollTop;
  vak.replaceChildren(el('h2', 'Logboek'), kop(), nav, MAAK[tab]());
  vak.scrollTop = top;
  if (focus) vak.querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
}

// ---- controller: stick of richtingsknoppen verplaatsen de aandacht, A drukt (B sluit het menu al)
let oud = {};
function pad() {
  if (!vak.classList.contains('on') || document.getElementById('menu').hidden) return;
  requestAnimationFrame(pad);
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!g) return;
  const k = i => !!g.buttons[i]?.pressed,
    nu = {
      voor: k(13) || k(15) || g.axes[1] > 0.6 || g.axes[0] > 0.6,
      terug: k(12) || k(14) || g.axes[1] < -0.6 || g.axes[0] < -0.6,
      a: k(0),
    };
  const L = [...document.querySelectorAll('#menu nav button, #t-logboek button:not(:disabled)')],
    i = L.indexOf(document.activeElement);
  if ((nu.voor && !oud.voor) || (nu.terug && !oud.terug)) {
    const q = L[i < 0 ? 0 : (i + (nu.voor ? 1 : L.length - 1)) % L.length];
    q?.focus();
    q?.scrollIntoView({ block: 'nearest' });
  }
  if (nu.a && !oud.a && i >= 0) document.activeElement.click();
  oud = nu;
}

export function startLogboek() {
  const nav = document.querySelector('#menu nav'),
    menuEl = document.getElementById('menu');
  if (!nav || !menuEl) return;
  const b = knop('Logboek', () => open());
  b.dataset.t = 'logboek';
  nav.insertBefore(b, nav.querySelector('[data-t="stel"]'));
  vak = el('div', undefined, 'tab');
  vak.id = 't-logboek';
  menuEl.append(vak);
  const open = () => menu(true, 'logboek');
  // het tabblad wordt ook door de andere knoppen aan- en uitgezet: daarom kijken wanneer het zichtbaar wordt
  let zicht = false;
  new MutationObserver(() => {
    const z = vak.classList.contains('on') && !menuEl.hidden;
    if (z === zicht) return;
    zicht = z;
    if (z) {
      oud = { a: true };
      teken();
      requestAnimationFrame(pad);
    }
  }).observe(menuEl, { attributes: true, subtree: true, attributeFilter: ['class', 'hidden'] });
  addEventListener('keydown', e => {
    if (e.code !== 'F2' || !G.speelt?.() || e.repeat) return;
    e.preventDefault();
    menu(!zicht, 'logboek');
  });
  groei.luister.push(w => {
    if (w === 'wis' && zicht) teken();
  });
}

// Het logboek: een tabblad in het menu met je niveau, wat er vandaag te doen is, je prestaties, wat je vrijspeelde, records en plekken.
import { G } from '../../engine/kern/core.js';
import { STAD, STAD_ID, eigenSleutel, sleutel } from '../../engine/kern/stad.js';
import { haak } from '../../engine/kern/haken.js';
import { getal as cijfers, snelheid, datum } from '../../engine/kern/taal/taal.js';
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
import { dagTekst, weekTekst } from './dagen.js';
import { t } from './taal/index.js';
import { getal, km, euro, klein } from './taal/index.js';

const TABS = ['vandaag', 'prestaties', 'vrij', 'records', 'plekken'];
let tab = 'vandaag',
  vak = null;
const knop = (tekst, f, c) => {
  const b = el('button', tekst, c);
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
    ? t('van', { nu: km(Math.min(nu, doel)), doel: km(doel) })
    : t('van', { nu: getal(Math.min(nu, doel)), doel: getal(doel) });

function kop() {
  const N = niveau(),
    k = el('header', undefined, 'gr-kop'),
    bord = el('div', undefined, 'gr-bord');
  bord.append(el('b', gekozen('titel').naam), el('span', STAD.naam));
  const n = el('div', undefined, 'gr-niveau');
  n.append(
    el('b', t('niveau', { n: N.n })),
    balk(N.deel),
    el('span', t('ervaring', { n: t('van', { nu: getal(N.in), doel: getal(N.nodig) }) }))
  );
  const behaald = PRESTATIES.filter(p => S.prest[p.id]).length,
    andere = Object.keys(S.steden).length > 1;
  if (lees(sleutel('rijbewijs')))
    n.append(
      knop(t('kop.rijbewijs'), () => {
        menu(false);
        bekijkRijbewijs();
      })
    );
  n.append(
    el(
      'span',
      `${t(andere ? 'kop.verdiendAlle' : 'kop.verdiend', { xp: getal(stad().xp), stad: STAD.naam, alles: getal(N.xp) })} ${t('kop.prestaties', { n: behaald })}`
    )
  );
  k.append(bord, n);
  return k;
}

/** een regel met een doel: tekst, stand, balk en eventueel een knop */
function doelRij(tekst, nu, doel, teller, klaar, loon, actie) {
  const li = el('li', undefined, klaar ? 'klaar' : ''),
    vak = el('div');
  vak.append(
    el('b', tekst),
    el('span', klaar ? t('gehaald') : `${stand(nu, doel, teller)} · ${loon}`),
    balk(klaar ? 1 : nu / doel)
  );
  li.append(vak);
  if (actie && !klaar) li.append(actie);
  return li;
}
function naarSpel(id) {
  return knop(id === G.gameMode ? t('verder') : t('speel', { spel: klein(naamVan(id)) }), () => {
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
    L.append(doelRij(dagTekst(q), q.nu, q.doel, q.teller, q.klaar, t('ervaring', { n: 80 }), naarSpel(q.spel)));
  WL.append(doelRij(weekTekst(W), W.nu, W.doel, W.teller, W.klaar, t('ervaring', { n: 300 })));
  u.append(
    el('h3', t('dagKop')),
    L,
    el('h3', t('weekKop')),
    WL,
    el('p', D.doelen.every(q => q.klaar) ? t('allesBinnen') : t('morgen'), 'gr-zacht')
  );
  const dicht = PRESTATIES.filter(p => !S.prest[p.id] && !p.geheim && haalbaar(p))
    .map(p => [p, Math.min(1, (S.tel[p.teller] || 0) / p.doel)])
    .sort((a, b) => b[1] - a[1] || a[0].rang - b[0].rang)
    .slice(0, 3);
  if (dicht.length) {
    const P = el('ul', undefined, 'gr-doelen');
    for (const [p] of dicht)
      P.append(doelRij(`${p.naam}: ${p.tekst}`, S.tel[p.teller] || 0, p.doel, p.teller, false, t(`rang.${p.rang}`)));
    u.append(el('h3', t('bijna')), P);
  }
  return u;
}

/** 2026-12-29 zoals de taal een dag schrijft: 29-12-2026 */
const dagMaand = d => {
  const [j, m, dag] = d.split('-').map(Number);
  return datum(new Date(j, m - 1, dag), { day: '2-digit', month: '2-digit', year: 'numeric' });
};
function groep(p) {
  return p.stad
    ? 'Nieuwegein'
    : p.spel
      ? naamVan(p.spel)
      : /^(spellen|alle_spellen|dag_klaar|week_klaar|niveau)$/.test(p.teller)
        ? t('doorzetten')
        : t('rondlopen');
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
  u.append(el('p', t(verborgen ? 'standVerborgen' : 'stand', { al, totaal, n: verborgen }), 'gr-zacht'));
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
            ? t('gehaaldOp', { datum: dagMaand(ja) })
            : p.doel > 1 && p.teller !== 'stil'
              ? stand(nu, p.doel, p.teller)
              : ''
        )
      );
      if (loon) li.append(el('small', t(ja ? 'gaf' : 'geeft', { wat: klein(loon.naam) })));
      ul.append(li);
    }
    u.append(el('h3', t('groepKop', { groep: g, nu: L.filter(p => S.prest[p.id]).length, doel: L.length })), ul);
  }
  return u;
}

function vrijTab() {
  const u = el('div');
  for (const { id: soort, naam, uitleg } of SOORTEN) {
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
        const prest = PRESTATIES.find(p => p.id === b.prest);
        k.disabled = true;
        k.append(
          el(
            'small',
            b.prest
              ? t('nodig', { naam: prest?.geheim ? t('verborgen') : prest?.naam })
              : t('vanafNiveau', { n: b.bij })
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
    rij = (spel, wat, hoeveel) => hoeveel && R.push([spel, wat, hoeveel]),
    lopen = t('rondlopen');
  for (const r of streetRaces) rij(t('record.race'), r.naam, sv.sr?.[r.id] && fmt(sv.sr[r.id]));
  for (const b of BANEN)
    for (const k of KLASSEN) {
      const q = json(eigenSleutel('ng-kart-', 'kart-') + `rec-${b.id}-${k.id}`);
      if (q?.race) rij(t('record.kart'), `${b.naam}, ${klein(k.naam)}`, fmt(q.race));
    }
  const d = json(eigenSleutel('ng-diensten', 'diensten')) || {};
  for (const [id, score] of Object.entries(d)) {
    const q = id.match(/^(tram|bus)(\w+?)([01ab])?$/),
      lijn = q ? t(q[1] === 'tram' ? 'record.tram' : 'record.bus', { lijn: q[2] }) : id;
    rij(t('record.ov'), q && /[1b]/.test(q[3]) ? t('record.terug', { lijn }) : lijn, t('punten', { n: score }));
  }
  const rb = json(sleutel('rijbewijs'));
  rij(
    t('record.rijles'),
    t('record.rijbewijs'),
    rb &&
      t('record.pas', {
        // een ouder rijbewijs heeft alleen de Nederlandse tekst
        datum: rb.dag ? datum(new Date(rb.dag), { day: 'numeric', month: 'long', year: 'numeric' }) : rb.datum,
        n: rb.punten,
      })
  );
  const st = json(sleutel('rijles')) || {};
  for (const l of lessenKeuze())
    rij(t('record.rijles'), l.t, st[l.w] && '\u2605'.repeat(st[l.w]) + '\u2606'.repeat(3 - st[l.w]));
  for (const k of ['tik', 'bevries', 'ketting', 'verstop', 'vlag', 'middag']) {
    const v = Math.max(+lees(sleutel(`buiten-${k}0`)) || 0, +lees(sleutel(`buiten-${k}1`)) || 0);
    rij(t('record.buiten'), t(`record.${k}`), v && t('punten', { n: getal(v) }));
  }
  const pr = +lees(sleutel('politie-record'));
  rij(t('record.politie'), t('record.dienst'), pr && euro(pr));
  const br = +lees(sleutel('brandweer-cijfer'));
  rij(t('record.brandweer'), t('record.cijfer'), br && cijfers(+br.toFixed(1), 1));
  const sl = +lees(sleutel('sloop-best'));
  rij(t('record.sloop'), t('record.meeste'), sl && getal(sl));
  const dr = +lees(eigenSleutel('ng-drone-race', 'drone-race'));
  rij(t('record.drone'), t('record.poortjes'), dr && fmt(dr));
  for (const p of PLEKKEN) {
    const v = +lees(sleutel('vleugelpak-' + p.id));
    rij(t('record.vleugelpak'), p.naam, v && t('punten', { n: getal(v) }));
  }
  for (const k of ['sport', 'jet', 'heli']) {
    const v = +lees(eigenSleutel('ng-vlucht-', 'vlucht-') + k);
    rij(t('record.vliegen'), t(`record.${k}`), v && fmt(v));
  }
  for (const r of game.races) rij(lopen, r.naam, sv[r.id] && fmt(sv[r.id]));
  rij(lopen, t('record.sterren'), sv.speurtocht?.beste && fmt(sv.speurtocht.beste));
  rij(lopen, t('record.drift'), sv.bestDrift && t('punten', { n: getal(sv.bestDrift) }));
  rij(lopen, t('record.sprong'), sv.bestJump && `${cijfers(+sv.bestJump.toFixed(1), 1)} m`);
  rij(lopen, t('record.fiets'), S.tel.fiets_reeks > 100 && km(S.tel.fiets_reeks));
  rij(lopen, t('record.snelheid'), S.tel.snelheid && snelheid(S.tel.snelheid));
  return R;
}
function recordsTab() {
  const u = el('div'),
    R = records();
  if (!R.length) u.append(el('p', t('record.geen'), 'gr-zacht'));
  for (const spel of new Set(R.map(r => r[0]))) {
    const L = el('dl', undefined, 'gr-rec');
    for (const [, wat, hoeveel] of R.filter(r => r[0] === spel)) L.append(el('dt', wat), el('dd', hoeveel));
    u.append(el('h3', spel), L);
  }
  const T = S.tel,
    D = el('dl', undefined, 'gr-rec');
  for (const [n, v] of [
    [t('record.gelopen'), T.loop_m],
    [t('record.gefietst'), T.fiets_m],
    [t('record.gereden'), T.auto_m],
    [t('record.gezwommen'), T.zwem_m],
  ])
    if (v > 50) D.append(el('dt', n), el('dd', km(v)));
  if (D.children.length) u.append(el('h3', t('record.onderweg')), D);
  const steden = Object.entries(S.steden).filter(([, s]) => s?.xp > 0);
  if (steden.length > 1) {
    const L = el('dl', undefined, 'gr-rec');
    for (const [id, s] of steden)
      L.append(
        el('dt', id === STAD_ID ? STAD.naam : id.replace(/^./, c => c.toUpperCase())),
        el('dd', t('ervaring', { n: getal(s.xp) }))
      );
    u.append(el('h3', t('record.perStad')), L);
  }
  return u;
}

function plekkenTab() {
  const u = el('div'),
    al = PLACES.filter(p => sv.found.includes(p[0])).length;
  u.append(
    el(
      'p',
      PLACES.length ? t('plek.stand', { al, totaal: PLACES.length, stad: STAD.naam }) : t('plek.geen'),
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
      el('b', ja ? p[1] : t('plek.dicht')),
      el('span', d < 1000 ? `${Math.round(d / 10) * 10} m` : km(d)),
      knop(t('plek.route'), () => {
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
  for (const id of TABS) {
    const b = knop(t(`tab.${id}`), () => {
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
  vak.replaceChildren(el('h2', t('logboek')), kop(), nav, MAAK[tab]());
  vak.scrollTop = top;
  if (focus) vak.querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
}

export function startLogboek() {
  const nav = document.querySelector('#menu nav'),
    menuEl = document.getElementById('menu');
  if (!nav || !menuEl) return;
  const b = knop(t('logboek'), () => open());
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
      teken();
    }
  }).observe(menuEl, { attributes: true, subtree: true, attributeFilter: ['class', 'hidden'] });
  addEventListener('keydown', e => {
    if (e.code !== 'F2' || !G.speelt?.() || e.repeat) return;
    e.preventDefault();
    menu(!zicht, 'logboek');
  });
  haak('taal', () => {
    b.textContent = t('logboek');
    if (zicht) teken();
  });
  groei.luister.push(w => {
    if (w === 'wis' && zicht) teken();
  });
}

// Een vriend uitdagen met je eigen rit: de link maken en aannemen, zijn auto in de race, het verschil in beeld en de uitslag.
import * as T from 'three';
import { G } from '../../engine/kern/core.js';
import { STAD, STAD_ID, sleutel } from '../../engine/kern/stad.js';
import { S } from '../../engine/kern/voortgang.js';
import { pl } from '../../engine/speler/player.js';
import { input } from '../../engine/kern/input.js';
import { haak } from '../../engine/kern/haken.js';
import { ui } from '../../engine/kern/melding.js';
import { loadRaceGhost } from '../../engine/samen/records.js';
import { klok, spelLink, deelLink } from '../deel.js';
import { verpak, pakUit, schoonNaam, opTijd, tijdBij } from './uitdaagcode.js';
import { volgPunt, hoogteLijn } from './racelijn.js';

const NIET = 'Deze uitdaging is niet te lezen';

let banen = null, // de banen van deze stad (race.js)
  auto = null, // de auto van de ander
  bord = null, // zijn naam erboven
  bordVlak = null,
  uitdaging = null, // wat er uit de link kwam
  melding = '', // de regel op het startscherm
  gekozen = false, // baan en auto van de uitdaging zijn al voorgezet
  rijdt = null, // de uitdaging in de race die nu loopt
  regel = null,
  laatsteBaan = '';

const el = (n, t, c) => {
  const q = document.createElement(n);
  if (t !== undefined) q.textContent = t;
  if (c) q.className = c;
  if (n === 'button') q.type = 'button';
  return q;
};
const stijl = () => {
  const l = el('link');
  l.rel = 'stylesheet';
  l.href = new URL('./uitdaging.css', import.meta.url).href;
  document.head.append(l);
};
/** 83,4 → "1:23,4" */
const tijdTekst = t => klok(t + 0.001, true);
const sec = v => `${Math.abs(v).toFixed(1).replace('.', ',')} s`;
/** een stad die in de browser is gemaakt of van elders komt heeft een ander niet */
const eigenMaak = () => !!(STAD.live || STAD._viaUrl || STAD._uitPakket || /^live-/.test(STAD_ID));

/** bij het bouwen van de race: de tweede schim en het naambordje staan meteen klaar (geen nieuwe materialen onderweg) */
export function bouwUitdaging(scene, routes, mesh) {
  banen = routes;
  auto = mesh;
  const cv = document.createElement('canvas');
  cv.width = 320;
  cv.height = 72;
  bordVlak = new T.CanvasTexture(cv);
  bordVlak.colorSpace = T.SRGBColorSpace;
  bord = new T.Sprite(new T.SpriteMaterial({ map: bordVlak, transparent: true, depthTest: false, depthWrite: false }));
  bord.scale.set(4.6, 1.035, 1);
  bord.renderOrder = 7;
  bord.visible = false;
  scene.add(auto, bord);
}
function zetNaam(naam) {
  const c = bordVlak.image,
    g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.font = 'italic 900 46px Sofia, Overpass, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 9;
  g.strokeStyle = '#14161c';
  g.strokeText(naam, c.width / 2, c.height / 2, c.width - 16);
  g.fillStyle = '#ffb45e';
  g.fillText(naam, c.width / 2, c.height / 2, c.width - 16);
  bordVlak.needsUpdate = true;
}

/** kijkt of het adres een uitdaging draagt; zo ja, dan na het laden meteen naar het startscherm van de race */
export async function leesAdres(autos) {
  stijl();
  addEventListener('hashchange', () => location.hash.startsWith('#u=') && location.reload());
  if (!location.hash.startsWith('#u=')) return;
  const u = await pakUit(location.hash.slice(3));
  // de banen van de stad en het laden van het spel afwachten
  await new Promise(klaar => {
    const t = setInterval(() => {
      if (window.ready && G.kiesSpel && !document.getElementById('play')?.disabled) {
        clearInterval(t);
        setTimeout(klaar, 50);
      }
    }, 100);
  });
  const baan = u && u.stad === STAD_ID && autos.includes(u.auto) && banen?.find(r => r.id === u.baan);
  if (!baan) melding = NIET;
  else if (Math.abs(u.len - baan.wegLen) > Math.max(60, baan.wegLen * 0.05))
    melding = 'De baan is sinds deze uitdaging veranderd, dus die gaat niet door';
  else {
    uitdaging = u;
    melding = `${u.naam} daagt je uit: ${tijdTekst(u.tijd)} op ${baan.naam}`;
  }
  if (!banen?.length) return void ui.toast(NIET, 'mode'); // een stad zonder races heeft ook geen startscherm
  if (!G.speelt?.()) G.kiesSpel('race');
}

/** het startscherm van de race tekent (opnieuw): de regel van de uitdaging erbij, en de eerste keer zijn baan en auto voor */
export function opStartscherm(w) {
  laatsteBaan = w.baan;
  if (!melding) return;
  queueMicrotask(() => {
    const e = document.getElementById('startkeuze'),
      keus = e?.querySelector('.sk-keus');
    if (!keus) return;
    if (!keus.querySelector('#uitdaag-melding')) {
      const p = el('p', melding);
      p.id = 'uitdaag-melding';
      if (uitdaging && !uitdaging.rit) p.append(el('small', 'Alleen zijn tijden kwamen mee: je rijdt tegen de klok.'));
      if (uitdaging?.onmogelijk) p.append(el('small', 'Die tijd is sneller dan kan, dus verslaan telt niet mee.'));
      keus.prepend(p);
    }
    if (uitdaging && !gekozen) {
      gekozen = true;
      for (const [k, v] of [
        ['baan', uitdaging.baan],
        ['auto', uitdaging.auto],
      ])
        e.querySelector(`[data-k="${k}"] [data-w="${v}"]`)?.click();
    }
  });
}

/** een race begint: hoort de uitdaging bij deze baan, zet dan zijn auto klaar */
export function startDuel(a) {
  stopDuel();
  if (uitdaging?.baan !== a.r.id) return;
  const u = uitdaging,
    l = a.l,
    d = (rijdt = { u, k: 0, verschil: null, t: 0, tekst: '' });
  if (u.rit) {
    // per punt van zijn rit: waar op de racelijn, en hoeveel meter hij dan gereden heeft
    d.I = [];
    d.M = [];
    let i = 0,
      vorige = 0,
      m = 0,
      y = 98;
    d.Y = [];
    u.rit.P.forEach(([x, z], k) => {
      i = volgPunt(l, x, z, i, 100);
      let q = i - vorige;
      if (!k) q = l.rond && i > l.n * 0.8 ? i - l.n : i;
      else if (l.rond && q < -l.n / 2) q += l.n;
      else if (l.rond && q > l.n / 2) q -= l.n;
      vorige = i;
      m += q;
      d.I.push(i);
      d.M.push(Math.max(k ? d.M[k - 1] : -1e9, (m / l.n) * l.len));
      y = hoogteLijn(l, i, x, z, y);
      d.Y.push(y);
    });
    d.h = a.r.h0;
    zetNaam(u.naam);
  }
  regel ||= (() => {
    const p = el('p');
    p.id = 'duel-stand';
    p.setAttribute('role', 'status');
    p.append(el('b'), el('span'));
    document.getElementById('hud').append(p);
    return p;
  })();
  regel.hidden = false;
  toon(u.rit ? 0 : null, `${u.naam}: ${tijdTekst(u.tijd)}`);
}
/** het verschil bovenin: min = jij ligt voor */
function toon(v, anders) {
  const [b, s] = regel.children;
  const tekst =
    v === null
      ? anders
      : Math.abs(v) < 0.05
        ? `gelijk met ${rijdt.u.naam}`
        : (v < 0 ? 'voor op ' : 'achter op ') + rijdt.u.naam;
  const getal = v === null || Math.abs(v) < 0.05 ? '' : sec(v) + ' ';
  if (b.textContent !== getal) b.textContent = getal;
  if (s.textContent !== tekst) s.textContent = tekst;
  regel.className = v < -0.05 ? 'voor' : v > 0.05 ? 'achter' : '';
}

/** elk beeld tijdens de race; `meters` is wat de speler heeft afgelegd (race.js) */
export function stapDuel(a, dt, meters) {
  if (!rijdt) return;
  const d = rijdt,
    u = d.u;
  if (!u.rit) {
    // zonder rit: per tussenpunt, met zijn tussentijd
    const k = a.tussen.length - 1;
    if (k >= 0 && u.tussen[k] !== undefined) toon((d.verschil = a.tussen[k] - u.tussen[k]));
    return;
  }
  const p = a.cd > 0 ? opTijd(u.rit, 0) : opTijd(u.rit, a.t);
  if (p) {
    const [x, z, i] = p,
      f = Math.min(1, (a.cd > 0 ? 0 : a.t - u.rit.T[i]) / (u.rit.T[i + 1] - u.rit.T[i])),
      dx = x - (d.x ?? x),
      dz = z - (d.z ?? z);
    if (Math.hypot(dx, dz) > 0.05) d.h = Math.atan2(-dz, dx);
    d.x = x;
    d.z = z;
    auto.position.set(x, d.Y[i] + (d.Y[i + 1] - d.Y[i]) * f, z);
    auto.rotation.y = d.h;
    // vlak bij je vervaagt hij, net als je eigen schim
    const ver = Math.hypot(x - pl.x, z - pl.z),
      k = Math.max(0, Math.min(1, (ver - 4) / 8)),
      groot = Math.max(1, Math.min(4, ver / 25)); // ver weg blijft zijn naam te lezen
    auto.children[0].material.opacity = 0.55 * k;
    auto.children[2].material.opacity = 0.9 * k;
    auto.visible = k > 0.02;
    bord.position.set(x, auto.position.y + 2.1 + groot * 0.45, z);
    bord.scale.set(4.6 * groot, 1.035 * groot, 1);
    bord.material.opacity = 0.35 + 0.65 * k;
    bord.visible = true;
  } else auto.visible = bord.visible = false;
  if (a.cd > 0 || (d.t -= dt) > 0) return;
  d.t = 0.1;
  // zijn tijd op de meters waar jij nu bent; verder dan zijn laatste punt is hij al binnen
  d.verschil = a.t - (tijdBij(d.M, u.rit.T, meters) ?? u.tijd);
  toon(d.verschil);
}

export function stopDuel() {
  rijdt = null;
  if (auto) auto.visible = false;
  if (bord) bord.visible = false;
  if (regel) regel.hidden = true;
}

/** aan de finish (vóór stopDuel): wie won, of null als er geen uitdaging reed */
export function eindDuel(a) {
  if (!rijdt) return null;
  const u = rijdt.u,
    verschil = Math.round(a.t * 10) / 10 - u.tijd,
    uit = { u, verschil, gewonnen: verschil < -0.05 };
  // voor het logboek; een tijd die niet kan telt niet
  if (uit.gewonnen && !u.onmogelijk)
    dispatchEvent(new CustomEvent('ng-uitdaging', { detail: { stad: STAD_ID, baan: u.baan, verschil } }));
  return uit;
}

/** onder de uitslag: gewonnen of verloren, en de knop om (terug) uit te dagen. `rit` is deze race */
export function naUitslag(res, rit) {
  const e = document.getElementById('race-uit');
  if (!e) return;
  if (res) {
    const { u, verschil: v } = res,
      p = el(
        'p',
        Math.abs(v) < 0.05
          ? `Gelijk met ${u.naam}: allebei ${tijdTekst(u.tijd)}.`
          : v < 0
            ? `Gewonnen van ${u.naam}: ${sec(v)} sneller.`
            : `${u.naam} wint: je kwam ${sec(v)} tekort.`
      );
    p.id = 'duel-uit';
    if (u.onmogelijk) p.append(el('small', ' Die tijd is sneller dan kan, dus dit telt niet mee.'));
    e.querySelector('ol').before(p);
  }
  const b = el('button', res ? 'Daag terug uit' : 'Daag iemand uit');
  b.id = 'duel-knop';
  b.onclick = () => deelScherm(rit, () => b.focus());
  // onder de tekst, niet bij de knoppen onderaan: die rij is op een tablet al vol
  (e.querySelector('.uitleg') || e.querySelector('ol')).after(b);
}

/** vanaf het startscherm: je beste tijd op de baan die daar gekozen is */
export async function daagUitMetBeste() {
  const id = laatsteBaan,
    r = banen?.find(q => q.id === id),
    tijd = S.sr?.[id],
    terug = () => (!G.speelt?.() || G.gameMode === 'race' ? G.kiesSpel('race') : null);
  if (!r || !tijd) {
    ui.toast('Rijd eerst een tijd op deze baan, dan kun je iemand uitdagen', 'mode');
    return terug();
  }
  const g = await loadRaceGhost(id).catch(() => null);
  deelScherm(
    {
      baan: id,
      auto: S.sra?.[id] || 'mustang',
      tijd,
      len: Math.round(r.wegLen),
      tussen: S.srt?.[id] || [],
      samples: g && Math.abs(g.time - tijd) < 0.2 ? g.samples : null,
    },
    terug
  );
}

const NAAMSLEUTEL = sleutel('uitdaagnaam');
/** het venster: je naam, en de link delen of kopiëren. Er wordt niets naar een server gestuurd */
export function deelScherm(rit, klaar) {
  if (eigenMaak()) {
    ui.toast('In een stad die je zelf hebt laten maken kun je niemand uitdagen: een ander heeft die stad niet', 'mode');
    return void klaar?.();
  }
  document.getElementById('uitdaag')?.remove();
  const baan = banen.find(q => q.id === rit.baan),
    e = el('dialog'),
    naam = el('input'),
    link = el('input'),
    status = el('p', '', 'ud-status'),
    deel = el('button', navigator.share ? 'Delen' : 'Kopieer de link', 'ud-deel'),
    dicht = el('button', 'Sluiten'),
    knoppen = el('div', undefined, 'ud-knoppen'),
    label = el('label', 'Je naam');
  e.id = 'uitdaag';
  naam.maxLength = 14;
  naam.autocomplete = 'off';
  naam.spellcheck = false;
  try {
    naam.value = schoonNaam(localStorage.getItem(NAAMSLEUTEL) || '');
  } catch {}
  link.readOnly = true;
  link.hidden = true;
  link.setAttribute('aria-label', 'De link');
  status.setAttribute('role', 'status');
  label.append(naam);
  knoppen.append(deel, dicht);
  e.append(
    el('h2', 'Daag iemand uit'),
    el('p', `${baan?.naam || ''}, jouw tijd ${tijdTekst(rit.tijd)}`),
    label,
    el('p', 'Alleen letters, cijfers en spaties. Je naam en je rit staan in de link zelf.', 'ud-klein'),
    knoppen,
    link,
    status
  );
  naam.oninput = () => {
    const v = naam.value.replace(/[^\p{L}\p{N} ]/gu, '');
    if (v !== naam.value) naam.value = v;
    link.hidden = true;
    status.textContent = '';
  };
  const was = input.enabled,
    los = haak('toets', () => true, true);
  input.enabled = false;
  const sluit = () => {
    los();
    input.enabled = was;
    e.close();
    e.remove();
    klaar?.();
  };
  deel.onclick = async () => {
    const n = schoonNaam(naam.value);
    if (!n) {
      status.textContent = 'Vul eerst je naam in';
      return naam.focus();
    }
    try {
      localStorage.setItem(NAAMSLEUTEL, n);
    } catch {}
    const u = { ...rit, stad: STAD_ID, naam: n },
      { code, stap } = await verpak(u, 1990 - spelLink('race', 'u=').length),
      url = spelLink('race', 'u=' + code);
    link.value = url;
    link.hidden = false;
    const hoe = await deelLink(url, `${n} daagt je uit: ${tijdTekst(rit.tijd)} op ${baan?.naam}`);
    status.textContent =
      (hoe === 'gedeeld'
        ? 'Gedeeld.'
        : hoe === 'gekopieerd'
          ? 'De link is gekopieerd. Plak hem in een bericht.'
          : hoe === 'gestopt'
            ? 'Niet gedeeld. De link staat hierboven.'
            : 'Kopiëren lukt hier niet. Selecteer de link hierboven en kopieer hem zelf.') +
      (stap ? '' : ' Je rit paste er niet bij: je vriend rijdt tegen je tijden.');
    if (!hoe) link.select();
  };
  dicht.onclick = sluit;
  e.addEventListener('keydown', ev => {
    ev.stopPropagation();
    if (ev.code === 'Enter' && ev.target === naam) deel.click();
  });
  e.addEventListener('keyup', ev => ev.stopPropagation());
  e.addEventListener('cancel', ev => {
    ev.preventDefault();
    sluit();
  });
  document.body.append(e);
  G.losMuis?.();
  e.showModal();
  (naam.value ? deel : naam).focus();
}

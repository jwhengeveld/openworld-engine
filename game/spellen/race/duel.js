// Wat bij elke uitdaging hetzelfde is, op straat en op de kartbaan: de link lezen, de regel op het startscherm,
// het naambordje, het verschil bovenin, de zin onder de uitslag en het venster om een link te delen.
import * as T from 'three';
import { G } from '../../engine/kern/core.js';
import { STAD, STAD_ID, sleutel } from '../../engine/kern/stad.js';
import { input } from '../../engine/kern/input.js';
import { haak } from '../../engine/kern/haken.js';
import { ui } from '../../engine/kern/melding.js';
import { klok, spelLink, deelLink } from '../deel.js';
import { verpak, pakUit, schoonNaam } from './uitdaagcode.js';

export const NIET = 'Deze uitdaging is niet te lezen';

export const el = (n, t, c) => {
  const q = document.createElement(n);
  if (t !== undefined) q.textContent = t;
  if (c) q.className = c;
  if (n === 'button') q.type = 'button';
  return q;
};
{
  const l = el('link');
  l.rel = 'stylesheet';
  l.href = new URL('./uitdaging.css', import.meta.url).href;
  document.head.append(l);
}
/** 83,4 → "1:23,4" */
export const tijdTekst = t => klok(t + 0.001, true);
export const sec = v => `${Math.abs(v).toFixed(1).replace('.', ',')} s`;
/** een stad die in de browser is gemaakt of van elders komt heeft een ander niet */
const eigenMaak = () => !!(STAD.live || STAD._viaUrl || STAD._uitPakket || /^live-/.test(STAD_ID));

let link = null;
addEventListener('hashchange', () => location.hash.startsWith('#u=') && location.reload());
/** wat er in het adres staat: null zonder uitdaging, anders { soort, u } (u is null als de link niet klopt) */
export function leesLink() {
  if (!location.hash.startsWith('#u=')) return Promise.resolve(null);
  return (link ||= pakUit(location.hash.slice(3)).then(u => ({
    u,
    soort: u?.soort || (new URLSearchParams(location.search).get('mode') === 'kart' ? 'kart' : 'race'),
  })));
}
/** de banen van de stad en het laden van het spel afwachten */
export const geladen = () =>
  new Promise(klaar => {
    const t = setInterval(() => {
      if (window.ready && G.kiesSpel && !document.getElementById('play')?.disabled) {
        clearInterval(t);
        setTimeout(klaar, 50);
      }
    }, 100);
  });

/** het startscherm tekent (opnieuw): de regel van de uitdaging erbij, en eenmalig zijn keuzes voorzetten */
export function opScherm(melding, u, keuzes) {
  queueMicrotask(() => {
    const e = document.getElementById('startkeuze'),
      keus = e?.querySelector('.sk-keus');
    if (!keus) return;
    if (!keus.querySelector('#uitdaag-melding')) {
      const p = el('p', melding);
      p.id = 'uitdaag-melding';
      if (u && !u.rit) p.append(el('small', 'Alleen zijn tijden kwamen mee: je rijdt tegen de klok.'));
      if (u?.onmogelijk) p.append(el('small', 'Die tijd is sneller dan kan, dus verslaan telt niet mee.'));
      keus.prepend(p);
    }
    const voor = keuzes?.() || [];
    for (const [k, v] of voor) e.querySelector(`[data-k="${k}"] [data-w="${v}"]`)?.click();
    if (voor.length) requestAnimationFrame(() => (keus.scrollTop = 0)); // de regel van de uitdaging blijft in beeld
  });
}

/** het bordje met zijn naam boven zijn auto: meteen klaar, bij de start alleen de letters erop (geen nieuwe materialen onderweg) */
export function maakNaambord() {
  const cv = document.createElement('canvas');
  cv.width = 320;
  cv.height = 72;
  const vlak = new T.CanvasTexture(cv);
  vlak.colorSpace = T.SRGBColorSpace;
  const bord = new T.Sprite(
    new T.SpriteMaterial({ map: vlak, transparent: true, depthTest: false, depthWrite: false })
  );
  bord.scale.set(4.6, 1.035, 1);
  bord.renderOrder = 7;
  bord.visible = false;
  return {
    bord,
    zet(naam) {
      const g = cv.getContext('2d');
      g.clearRect(0, 0, cv.width, cv.height);
      g.font = 'italic 900 46px Sofia, Overpass, Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 9;
      g.strokeStyle = '#14161c';
      g.strokeText(naam, cv.width / 2, cv.height / 2, cv.width - 16);
      g.fillStyle = '#ffb45e';
      g.fillText(naam, cv.width / 2, cv.height / 2, cv.width - 16);
      vlak.needsUpdate = true;
    },
    /** bij (x, y, z): ver weg blijft zijn naam te lezen, vlak bij (helder 0 tot 1) vervaagt hij mee */
    volg(x, y, z, ver, helder) {
      const groot = Math.max(1, Math.min(4, ver / 25));
      bord.position.set(x, y + 1.6 + groot * 0.45, z);
      bord.scale.set(4.6 * groot, 1.035 * groot, 1);
      bord.material.opacity = 0.35 + 0.65 * helder;
      bord.visible = true;
    },
  };
}

/** de regel met het verschil, in `ouder`: toon(v) met min = jij ligt voor, toon(null, tekst) voor de start */
export function maakStand(ouder, klas) {
  const p = el('p', undefined, klas);
  p.id = 'duel-stand';
  p.setAttribute('role', 'status');
  p.append(el('b'), el('span'));
  ouder.append(p);
  return {
    p,
    toon(v, naam, anders) {
      const [b, s] = p.children;
      const tekst =
        v === null ? anders : Math.abs(v) < 0.05 ? `gelijk met ${naam}` : (v < 0 ? 'voor op ' : 'achter op ') + naam;
      const getal = v === null || Math.abs(v) < 0.05 ? '' : sec(v) + ' ';
      if (b.textContent !== getal) b.textContent = getal;
      if (s.textContent !== tekst) s.textContent = tekst;
      p.classList.toggle('voor', v !== null && v < -0.05);
      p.classList.toggle('achter', v !== null && v > 0.05);
    },
  };
}

/** wie won van wie, als de rit klaar is; meldt een overwinning aan het logboek (een tijd die niet kan telt niet) */
export function uitkomst(u, tijd) {
  const verschil = Math.round(tijd * 10) / 10 - u.tijd,
    gewonnen = verschil < -0.05;
  if (gewonnen && !u.onmogelijk)
    dispatchEvent(new CustomEvent('ng-uitdaging', { detail: { stad: STAD_ID, baan: u.baan, verschil } }));
  return { u, verschil, gewonnen };
}
/** de zin onder de uitslag */
export function uitkomstRegel({ u, verschil: v }) {
  const p = el(
    'p',
    Math.abs(v) < 0.05
      ? `Gelijk met ${u.naam}: allebei ${tijdTekst(u.tijd)}.`
      : v < 0
        ? `Gewonnen van ${u.naam}: ${sec(v)} sneller.`
        : `${u.naam} wint: je kwam ${sec(v)} tekort.`
  );
  p.id = 'duel-uit';
  if (u.onmogelijk) p.append(el('small', ' Die tijd is sneller dan kan, dus dit telt niet mee.'));
  return p;
}
export function uitdaagKnop(terug, rit) {
  const b = el('button', terug ? 'Daag terug uit' : 'Daag iemand uit');
  b.id = 'duel-knop';
  b.onclick = () => deelScherm(rit, () => b.focus());
  return b;
}

const NAAMSLEUTEL = sleutel('uitdaagnaam');
/** het venster: je naam, en de link delen of kopiëren. Er wordt niets naar een server gestuurd.
 *  rit: { soort, baan, baanNaam, auto, tijd, len, tussen, samples } */
export function deelScherm(rit, klaar) {
  if (eigenMaak()) {
    ui.toast('In een stad die je zelf hebt laten maken kun je niemand uitdagen: een ander heeft die stad niet', 'mode');
    return void klaar?.();
  }
  document.getElementById('uitdaag')?.remove();
  const soort = rit.soort || 'race',
    e = el('dialog', undefined, 'op-venster'),
    naam = el('input'),
    link = el('input'),
    status = el('p', '', 'ud-status'),
    deel = el('button', navigator.share ? 'Delen' : 'Kopieer de link', 'ud-deel op-hoofd'),
    dicht = el('button', 'Sluiten', 'op-rustig'),
    voet = el('div', undefined, 'op-voet'),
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
  voet.append(dicht, deel);
  e.append(
    el('h2', 'Daag iemand uit'),
    el('p', `${rit.baanNaam || ''}, jouw tijd ${tijdTekst(rit.tijd)}`),
    label,
    el('p', 'Alleen letters, cijfers en spaties. Je naam en je rit staan in de link zelf.', 'ud-klein'),
    link,
    status,
    voet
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
      { code, stap } = await verpak(u, 1990 - spelLink(soort, 'u=').length),
      url = spelLink(soort, 'u=' + code);
    link.value = url;
    link.hidden = false;
    const hoe = await deelLink(url, `${n} daagt je uit: ${tijdTekst(rit.tijd)} op ${rit.baanNaam}`);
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

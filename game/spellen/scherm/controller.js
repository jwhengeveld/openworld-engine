// Het scherm Controller bij Instellingen: kijken of alles werkt, gevoeligheid en trillen instellen, en knoppen zelf indelen.
// Alles wordt per soort controller bewaard: wat je op een Switch-controller verandert, geldt niet voor een Xbox-controller.
import { G } from '../../engine/kern/core.js';
import { actief, bijPad, stelVan, wisStel, zetStel, STEL0 } from '../../engine/kern/invoer/pad.js';
import { maakIndeling } from '../../engine/kern/invoer/acties.js';
import { BASIS, vakVan, wisselKnop } from '../../engine/kern/invoer/indeling.js';
import { SOORTNAAM, plekVan } from '../../engine/kern/invoer/padtabel.js';
import { radialDeadzone } from '../../engine/kern/invoer/gevoelig.js';
import { wijsAan } from '../../engine/kern/invoer/focus.js';
import { zetKnop } from '../../engine/kern/invoer/knopbeeld.js';
import { tril } from '../../engine/kern/invoer/tril.js';
import { knoppen as eigenKnoppen, voorSpel } from '../knoppen.js';
import { t as tekst } from '../taal/index.js';

const el = (n, p = {}, ...c) => {
  const e = Object.assign(document.createElement(n), p);
  if (n === 'button') e.type = 'button';
  e.append(...c);
  return e;
};
const beeld = (plek, p) => {
  const k = zetKnop(el('kbd'), plek, p);
  k.dataset.vast = '';
  return k;
};
const VOLGORDE = 'ZR ZL onder rechts links boven L R LS RS op naarrechts neer naarlinks min plus'.split(' ');
/** alle indelingen die er zijn: eerst de gewone, dan die van de spellen */
function lijst() {
  const B = BASIS(),
    L = Object.keys(B).map(v => ({ vak: v, eigen: null, id: v, naam: B[v].naam }));
  for (const s of Object.values(eigenKnoppen().KNOPPEN))
    for (const [vak, eigen] of Object.entries(s))
      if (!L.some(q => q.id === eigen.id))
        L.push({ vak: vak === 'alles' ? 'auto' : vak, eigen, id: eigen.id, naam: eigen.naam });
  return L;
}
let d = null;
export function toonController() {
  if (d) return;
  d = el('dialog', { id: 'pad-scherm', className: 'op-venster' });
  d.setAttribute('aria-labelledby', 'pad-kop');
  d.addEventListener('keydown', e => e.stopPropagation());
  d.onclose = () => {
    d.remove();
    d = null;
  };
  d.oncancel = e => {
    e.preventDefault();
    if (d.padVast) stopVast();
    else d.close();
  };
  document.body.append(d);
  const nu = vakVan(G.pl, false),
    eigen = voorSpel(nu);
  keus = eigen?.id || nu;
  teken();
  d.showModal();
  requestAnimationFrame(stap);
}
let keus = 'lopen',
  proef = null, // de onderdelen die live meebewegen
  opKnop = null, // wat er met de volgende knop gebeurt
  teVast = 0;
const pad = () => actief();
function stopVast() {
  d.padVast = false;
  opKnop = null;
  teken();
}
function teken(naar) {
  if (!d) return;
  const p = pad(),
    was = d.scrollTop;
  proef = null;
  const dicht = el('button', { textContent: tekst('pad.klaar'), className: 'op-hoofd', onclick: () => d.close() }),
    voet = el('div', { className: 'op-voet' });
  if (!p) {
    d.replaceChildren(
      el('h2', { id: 'pad-kop', textContent: tekst('pad.kop') }),
      el('p', { textContent: tekst('pad.geen') }),
      voet
    );
    voet.append(dicht);
    return;
  }
  const st = stelVan(p.op),
    zet = w => zetStel(p.op, w);
  const schuif = (naam, k, min, max, step) => {
    const i = el('input', { type: 'range', min, max, step });
    i.value = st[k];
    i.dataset.k2 = k;
    i.oninput = () => zet({ [k]: +i.value });
    return el('label', {}, naam, i);
  };
  const vink = (naam, k) => {
    const i = el('input', { type: 'checkbox', checked: !!st[k] });
    i.onchange = () => zet({ [k]: i.checked });
    return el('label', { className: 'chk' }, naam, i);
  };
  const ril = el('select', {}, ...[['0', tekst('pad.uit')], ['0.5', tekst('pad.zacht')], ['1', tekst('pad.gewoon')]].map(([v, t]) => el('option', { value: v, textContent: t }))); // prettier-ignore
  ril.value = String(st.tril);
  ril.onchange = () => {
    zet({ tril: +ril.value });
    tril(0.7, 0.5, 220);
  };
  // ---- proberen
  const stick = n => {
    const i = el('i'),
      e = el('div', { className: 'pd-stick' }, el('u'), i);
    e.setAttribute('aria-label', n);
    e.punt = i;
    e.rand = e.firstChild;
    return e;
  };
  proef = { l: stick(tekst('pad.stickL')), r: p.los ? null : stick(tekst('pad.stickR')), k: {}, p };
  const knoppen = el('div', { className: 'pd-knoppen' });
  for (const plek of VOLGORDE)
    if (!p.los || !/^(op|neer|naar|RS)/.test(plek)) knoppen.append((proef.k[plek] = beeld(plek, p)));
  const probeer = el('button', {
    textContent: d.padVast && !opKnop ? tekst('pad.houdVast') : tekst('pad.probeer'),
  });
  probeer.onclick = () => {
    d.padVast = true;
    teVast = 0;
    teken('probeer');
  };
  probeer.dataset.k2 = 'probeer';
  // ---- indelen
  const L = lijst(),
    q = L.find(o => o.id === keus) || L[0],
    I = maakIndeling(q.vak, q.eigen, p.soort, p.los, p.op),
    wat = el('select', {}, ...L.map(o => el('option', { value: o.id, textContent: o.naam })));
  wat.value = q.id;
  wat.setAttribute('aria-label', tekst('pad.indeling'));
  wat.dataset.k2 = 'wat';
  wat.onchange = () => {
    keus = wat.value;
    teken('wat');
  };
  const rijen = el(
    'div',
    { className: 'pd-rijen' },
    ...VOLGORDE.filter(s => I.k[s]).map(s => {
      const b = el(
        'button',
        {},
        beeld(s, p),
        el('span', { textContent: opKnop?.plek === s ? tekst('pad.drukKnop') : I.k[s][1] })
      );
      b.dataset.k2 = 'rij-' + s;
      b.className = opKnop?.plek === s ? 'wacht' : '';
      b.onclick = () => {
        d.padVast = true;
        teVast = 0;
        opKnop = { plek: s, id: I.id };
        teken('rij-' + s);
      };
      return b;
    })
  );
  const gewoon = el('button', { textContent: tekst('pad.terug'), className: 'op-rustig' });
  gewoon.hidden = JSON.stringify(st) === JSON.stringify(STEL0);
  gewoon.onclick = () => {
    wisStel(p.op);
    teken('wat');
  };
  voet.append(gewoon, dicht);
  d.replaceChildren(
    el('h2', { id: 'pad-kop', textContent: `Controller: ${SOORTNAAM[p.op]}` }),
    el('div', { className: 'pd-proef' }, proef.l, ...(proef.r ? [proef.r] : []), knoppen),
    probeer,
    el('h3', { textContent: tekst('pad.gevoel') }),
    schuif(tekst('pad.sturen'), 'gev', 0.5, 2, 0.1),
    schuif(tekst('pad.rondkijken'), 'kijk', 0.3, 2.5, 0.1),
    schuif(tekst('pad.dodeZone'), 'dz', 0.04, 0.4, 0.02),
    el('label', {}, tekst('pad.trillen'), ril),
    vink(tekst('pad.kijkOm'), 'inv'),
    vink(tekst('pad.vliegOm'), 'invVlieg'),
    el('h3', { textContent: tekst('pad.knoppen') }),
    el('p', {
      className: 'klein',
      textContent: tekst('pad.knoppenWat'),
    }),
    el('label', {}, tekst('pad.indeling'), wat),
    rijen,
    voet
  );
  d.scrollTop = was;
  const f = naar && d.querySelector(`[data-k2="${naar}"]`);
  if (f) wijsAan(f, d);
}
let oud = {},
  klok = 0;
function stap(t) {
  if (!d) return;
  requestAnimationFrame(stap);
  const dt = Math.min(0.1, (t - klok) / 1000 || 0),
    p = pad();
  klok = t;
  if (!p || !proef || proef.p !== p) return;
  const dz = stelVan(p.op).dz;
  for (const [e, x, y] of [
    [proef.l, p.lx, p.ly],
    [proef.r, p.rx, p.ry],
  ]) {
    if (!e) continue;
    e.punt.style.transform = `translate(${(x * 26).toFixed(1)}px,${(y * 26).toFixed(1)}px)`;
    e.rand.style.transform = `scale(${dz.toFixed(2)})`;
    const v = radialDeadzone(x, y, dz);
    e.classList.toggle('aan', !!(v.x || v.y));
  }
  const nu = {};
  let vast = false;
  for (const k in proef.k) {
    const v = p.k[k] || 0;
    if (v > 0.5) nu[k] = vast = true;
    proef.k[k].style.setProperty('--v', v.toFixed(2));
    proef.k[k].classList.toggle('pd-aan', v > 0.1);
  }
  if (d.padVast) {
    const net = Object.keys(nu).find(k => !oud[k]);
    if (opKnop && net) {
      const { plek, id } = opKnop,
        st = stelVan(p.op);
      zetStel(p.op, { eigen: { ...st.eigen, [id]: wisselKnop(st.eigen?.[id], plek, net) } });
      d.padVast = false;
      opKnop = null;
      teken('rij-' + net);
    } else if (!opKnop) {
      teVast = vast ? teVast + dt : 0;
      if (teVast > 1) {
        d.padVast = false;
        teken('probeer');
      }
    }
  }
  oud = nu;
}
bijPad(wat => {
  if (!d) return;
  if (wat === 'erbij' || wat === 'weg' || (wat === 'soort' && proef?.p !== pad())) {
    d.padVast = false;
    opKnop = null;
    teken();
  }
});

/** de lijst met knoppen die nu gelden, voor het tabblad Besturing */
export function knoppenLijst(vak) {
  const teken2 = () => {
    const p = pad();
    vak.hidden = !p;
    if (!p) return;
    const v = vakVan(G.pl, false),
      I = maakIndeling(v, voorSpel(v), p.soort, p.los, p.op);
    vak.replaceChildren(
      el('h3', { textContent: tekst('pad.met', { waar: I.naam.toLowerCase() }) }),
      el(
        'dl',
        { className: 'pd-lijst' },
        ...[
          ['stickL', I.stick === 'loop' ? tekst('pad.lopenSturen') : tekst('pad.sturen2')],
          ...(p.los || I.kijk === false ? [] : [['stickR', tekst('pad.rondkijken')]]),
          ...VOLGORDE.filter(s => I.k[s]).map(s => [s, I.k[s][1]]),
        ].flatMap(([s, t]) => [el('dt', {}, beeld(s, p)), el('dd', { textContent: t })])
      ),
      el('button', { textContent: tekst('pad.instellen'), onclick: toonController })
    );
  };
  teken2();
  return teken2;
}

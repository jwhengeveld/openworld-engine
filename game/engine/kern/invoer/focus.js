// Menu's bedienen zonder muis: het kruisje, de stick en de pijltjestoetsen gaan naar het dichtstbijzijnde element in die richting.
// Werkt op gewone knoppen, velden en links; een scherm hoeft er niets voor te doen. Wat een scherm wel mag zeggen:
//   data-begin    hier begint de aandacht          data-volg      in deze keuzerij verandert links/rechts meteen de keuze
//   data-verder   (op het scherm) selector van de knop die 'bevestigen' indrukt als je op een gekozen keuze staat
//   data-tabs     (op het scherm) selector van de tabbladen voor L en R
//   data-vrij     dit element slaat de aandacht over
//   data-eerst    (op een keuze) pas kiezen bij bevestigen: er zit een poort of vraag achter
// Schermen meldt een spel aan met laag(); dialogen, het beginscherm en de eigen lijst en het toetsenbord kent deze module zelf.
import { actief, alle, apparaat, begin as beginPad, bijPad, menuStand, slik, stelVan, zetApparaat } from './pad.js';
import { plekVan } from './padtabel.js';
import { radialDeadzone } from './gevoelig.js';
import { t as tekst } from '../../taal/index.js';

const KAN = 'button,select,input:not([type=hidden]),textarea,summary,a[href],[tabindex]',
  $ = id => document.getElementById(id);
const L = [];
/**
 * Meldt een scherm aan. o: { naam, el(): het element of null, half?: het spel loopt door, direct?: dan toch meteen een rand, terug?(): wat 'terug' doet,
 *   stick?: false als de stick iets anders doet (kaart), rust?: pas een rand als je het kruisje gebruikt, start?(): wat de
 *   startknop doet, knop?(plek, pad, gekozen): eigen knoppen; true = gebruikt }
 * Wie later komt, ligt bovenop.
 */
export function laag(o) {
  L.push(o);
  return () => L.splice(L.indexOf(o), 1);
}
const los = {
  naam: 'los',
  el: () => {
    const q = document.querySelectorAll('.fk-laag');
    return q[q.length - 1] || null;
  },
  terug: () => los.el()?.sluit(),
};
const dialoog = {
  naam: 'dialoog',
  el: () => {
    const d = document.querySelectorAll('dialog[open]');
    return d[d.length - 1] || null;
  },
  terug: () => {
    const d = dialoog.el();
    if (d?.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
  },
  start: () => dialoog.el()?.querySelector('.sk-ga,.op-hoofd:not(:disabled)')?.click(),
};
const begin = {
  naam: 'begin',
  el: () => {
    if (!document.body.classList.contains('start')) return null;
    const i = $('intro');
    if (!i || i.hidden) return null;
    return i.classList.contains('laadt') ? ($('l-weer')?.hidden === false ? $('laden') : null) : $('kies');
  },
  start: () => $('play')?.click(),
  /* ligt er opzij niets, dan bladeren links en rechts door de spellen */
  rest: d => {
    const e = $('kies')?.querySelector('[data-volg] [role=radio][aria-checked=true]');
    if (e && RI[d][0]) verander(e, RI[d][0], $('kies'), false);
  },
};
/** het bovenste scherm: { o, el } of null */
export function boven() {
  for (const o of [los, dialoog]) {
    const e = o.el();
    if (e) return { o, el: e };
  }
  for (let i = L.length - 1; i >= 0; i--) {
    const e = L[i].el();
    if (e) return { o: L[i], el: e };
  }
  const e = begin.el();
  return e ? { o: begin, el: e } : null;
}

// ---- wat is er te kiezen
const label = e => e.closest('label');
/** het vlak dat je ziet: bij een verstopt rondje is dat het woord ernaast */
function vlakVan(e) {
  let r = e.getBoundingClientRect();
  if (r.width < 6 || r.height < 6 || getComputedStyle(e).opacity === '0') {
    const s = e.nextElementSibling || label(e);
    if (s) r = s.getBoundingClientRect();
  }
  return r;
}
function zichtbaar(e) {
  if (e.disabled || e.closest('[inert],[data-vrij],[hidden]') || e.matches(':disabled')) return false;
  if (e.checkVisibility && !e.checkVisibility({ visibilityProperty: true })) return false;
  const r = vlakVan(e);
  return r.width > 1 && r.height > 1;
}
/** alles wat je in dit scherm kunt aanwijzen */
export function kandidaten(el) {
  const uit = [];
  for (const e of el.querySelectorAll(KAN)) {
    if (e.getAttribute('tabindex') === '-1' && !/^(BUTTON|SELECT|INPUT|A)$/.test(e.tagName)) continue;
    if (e.tagName === 'INPUT' && e.readOnly) continue;
    if (zichtbaar(e)) uit.push(e);
  }
  return uit;
}
/** de rij keuzes waar dit element in zit en waar links en rechts de keuze verandert */
const rijVan = e => (e.getAttribute('role') === 'radio' ? e.closest('[data-volg]') : null);
const schuiver = (e, tot) => {
  for (let q = e.parentElement; q && q !== tot.parentElement; q = q.parentElement) {
    const s = getComputedStyle(q);
    if (
      /auto|scroll/.test(s.overflowY + s.overflowX) &&
      (q.scrollHeight > q.clientHeight + 4 || q.scrollWidth > q.clientWidth + 4)
    )
      return q;
  }
  return null;
};
const RI = { l: [-1, 0], r: [1, 0], o: [0, -1], n: [0, 1] };
/** het vlak zoals het telt: wat buiten zijn schuifvak ligt, ligt net achter de rand daarvan */
function telVlak(e, el) {
  const r = vlakVan(e),
    q = { l: r.left, r: r.right, o: r.top, n: r.bottom, s: schuiver(e, el) };
  if (q.s) {
    const s = q.s.getBoundingClientRect(),
      k = (v, a, b) => Math.min(b, Math.max(a, v));
    q.binnen = r.bottom > s.top + 2 && r.top < s.bottom - 2 && r.right > s.left + 2 && r.left < s.right - 2;
    q.k = {
      l: k(q.l, s.left, s.right),
      r: k(q.r, s.left, s.right),
      o: k(q.o, s.top, s.bottom),
      n: k(q.n, s.top, s.bottom),
    };
  } else {
    q.binnen = true;
    q.k = q;
  }
  return q;
}
/** hoe ver ligt b van a in richting (dx, dy)? Infinity = niet die kant op. Rekent met randen; opzij telt zwaarder */
export function afstandNaar(a, b, dx, dy) {
  const h = dx !== 0,
    [a0, a1, b0, b1] = h ? [a.l, a.r, b.l, b.r] : [a.o, a.n, b.o, b.n],
    [c0, c1, d0, d1] = h ? [a.o, a.n, b.o, b.n] : [a.l, a.r, b.l, b.r],
    s = dx + dy,
    voor = s > 0 ? b0 - a1 : a0 - b1,
    midden = (s * (b0 + b1 - a0 - a1)) / 2;
  if (midden < 3 || voor < -0.55 * Math.min(a1 - a0, b1 - b0)) return Infinity;
  const opzij = Math.max(0, d0 - c1, c0 - d1),
    scheef = Math.abs(d0 + d1 - c0 - c1) / 2;
  if (h && opzij > 4 && opzij > Math.max(0, voor) * 0.9 + 12) return Infinity;
  return Math.max(0, voor) + opzij * (h ? 3 : 2) + scheef * 0.12 + (opzij > 0 ? 40 : 0);
}
/** het dichtstbijzijnde element vanaf vlak a; eerst binnen hetzelfde schuifvak, dan daarbuiten */
function zoek(el, van, a, d) {
  const [dx, dy] = RI[d],
    K = kandidaten(el),
    beste = (lijst, uitVak) => {
      let b = null,
        bd = Infinity;
      for (const e of lijst) {
        const q = telVlak(e, el),
          v = afstandNaar(uitVak ? a.k || a : a, uitVak ? q.k : q, dx, dy) + (uitVak && !q.binnen ? 400 : 0);
        if (v < bd) {
          bd = v;
          b = e;
        }
      }
      return b;
    };
  const rest = K.filter(e => e !== van);
  if (a.s) {
    const b = beste(
      rest.filter(e => a.s.contains(e)),
      false
    );
    if (b) return b;
    // onderaan een kolom: verder bovenaan de volgende, en andersom
    if (dy) {
      const B = K.filter(e => a.s.contains(e) || e === van),
        n = B[B.indexOf(van) + dy],
        q = n && telVlak(n, el);
      if (q && (dy > 0 ? q.o < a.o - 40 : q.o > a.o + 40)) return n;
    }
    // binnen het vak is er niets meer: eerst doorschuiven als er nog tekst staat
    const v = dy && a.s.scrollTop,
      max = a.s.scrollHeight - a.s.clientHeight;
    if (dy > 0 && v < max - 4 && !rest.some(e => !a.s.contains(e))) return schuif(a.s, 1);
    if (dy < 0 && v > 4) return schuif(a.s, -1);
    return beste(
      rest.filter(e => !a.s.contains(e)),
      true
    );
  }
  return beste(rest, true);
}
const schuif = (s, d) => {
  s.scrollBy({ top: d * Math.max(80, s.clientHeight * 0.35), behavior: 'instant' });
  return 'geschoven';
};

// ---- waar is de aandacht
let nu = null, // het element met de rand
  nuEl = null, // het scherm waar dat bij hoort
  plek = null; // waar het stond, voor als het scherm opnieuw getekend is
const terugNaar = new WeakMap(); // scherm -> waar je was
function merk(e) {
  if (nu && nu !== e) {
    nu.removeAttribute('data-fk');
    nu.removeAttribute('data-fk-in');
  }
  nu = e;
  if (e) e.setAttribute('data-fk', '');
}
export function wijsAan(e, el = boven()?.el) {
  if (!e) return;
  merk(e);
  nuEl = el;
  /* een veld krijgt met een controller niet de cursor: anders springt op een tablet het schermtoetsenbord open */
  const code = $('code'); // dit veld gaat dicht zodra het de cursor kwijt is
  if (code && !code.hidden && code.contains(document.activeElement));
  else if (apparaat !== 'pad' || !tekstveld(e)) e.focus({ preventScroll: true });
  else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  const doel = vlakVan(e).width < 6 ? label(e) || e : e;
  if (e.tagName === 'INPUT' && label(e)) label(e).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  doel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  onthoudPlek();
  if (el) terugNaar.set(el, e);
}
const onthoudPlek = () => {
  if (nu?.isConnected) plek = telVlak(nu, nuEl || document.body);
};
const tekstveld = e =>
  e.tagName === 'TEXTAREA' ||
  (e.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|color|file)$/.test(e.type));
/** het gekozen element van dit scherm; is het weg, dan wat er nu het dichtst bij staat, en anders waar het scherm begint */
function huidig(el, zet = true) {
  if (nu && nuEl === el && nu.isConnected && zichtbaar(nu)) {
    const a = document.activeElement;
    if (a && a !== nu && a !== document.body && el.contains(a) && a.matches(KAN) && !tekstveld(nu)) {
      if (zet) wijsAan(a, el);
      return a;
    }
    return nu;
  }
  let e = null;
  const a = document.activeElement;
  if (a && el.contains(a) && a.matches(KAN) && zichtbaar(a)) e = a;
  if (!e) {
    const t = terugNaar.get(el);
    if (t?.isConnected && zichtbaar(t)) e = t;
  }
  if (!e && nuEl === el && plek) {
    let bd = Infinity;
    for (const q of kandidaten(el)) {
      const r = telVlak(q, el),
        d = Math.hypot(r.l + r.r - plek.l - plek.r, r.o + r.n - plek.o - plek.n);
      if (d < bd) {
        bd = d;
        e = q;
      }
    }
  }
  e ||= eersteVan(el);
  if (zet && e) wijsAan(e, el);
  return e;
}
function eersteVan(el) {
  const K = kandidaten(el),
    s = q => K.find(e => e.matches(q));
  return (
    s('[data-begin]') ||
    s('[autofocus]') ||
    s('[role=radio][aria-checked=true]') ||
    s('.op-hoofd,.start') ||
    s('input:checked') ||
    K[0] ||
    null
  );
}
/** haalt de rand weg */
export function laatGaan() {
  merk(null);
  nuEl = null;
}

// ---- bewegen en indrukken
const stuurIn = (e, soort) => e.dispatchEvent(new Event(soort, { bubbles: true }));
const naast = (e, d) => {
  const r = vlakVan(e);
  return kandidaten(e.parentElement).some(q => {
    const v = vlakVan(q);
    return (
      q !== e && v.top < r.bottom - 4 && v.bottom > r.top + 4 && (d > 0 ? v.left >= r.right - 2 : v.right <= r.left + 2)
    );
  });
};
/** verandert de waarde van een schuif, keuzelijst of keuzerij; true als dat hier kon */
function verander(e, d, el, mee = true) {
  if (e.tagName === 'INPUT' && e.type === 'range') {
    const min = +e.min || 0,
      max = e.max === '' ? 100 : +e.max,
      st = +e.step || (max - min) / 100,
      s = Math.max(st, Math.round((max - min) / 20 / st) * st),
      v = Math.min(max, Math.max(min, +(Math.round((+e.value - min + d * s) / st) * st + min).toFixed(6)));
    if (v !== +e.value) {
      e.value = v;
      stuurIn(e, 'input');
      stuurIn(e, 'change');
    }
    return true;
  }
  if (e.tagName === 'SELECT') {
    /* staat er in hetzelfde vakje iets naast, dan loop je daarheen: anders kwam je er nooit; bevestigen opent de lijst */
    if (naast(e, d)) return false;
    if (loert(e)) return (keuzelijst(e), true); // hier zit opnieuw laden aan vast: eerst laten zien wat er te kiezen is
    let i = e.selectedIndex;
    do i += d;
    while (e.options[i]?.disabled);
    if (e.options[i]) kiesOptie(e, i);
    return true;
  }
  if (e.tagName === 'INPUT' && e.type === 'radio') {
    const R = [...el.querySelectorAll('input[type=radio]')].filter(q => q.name === e.name && zichtbaar(q)),
      q = R[R.indexOf(e) + d];
    if (q) {
      q.click();
      wijsAan(q, el);
    }
    return !!q || R.length > 1;
  }
  const rij = rijVan(e);
  if (rij) {
    const R = [...rij.querySelectorAll('button:not(:disabled)')],
      q = R[(R.indexOf(e) + d + R.length) % R.length];
    if (q && q !== e) {
      if (!loert(q) && !isGekozen(q)) q.click();
      if (mee) wijsAan(loert(q) ? q : naKeus(rij, q, el), el);
    }
    return true;
  }
  return false;
}
const loert = e => e.dataset.eerst !== undefined,
  isGekozen = e => e.getAttribute('aria-checked') === 'true'; // nog een keer indrukken zou beginnen
/** na een keuze kan de rij opnieuw getekend zijn: wat is er nu gekozen? */
function naKeus(rij, q, el) {
  const k = rij.closest('[data-k]')?.dataset.k,
    n = rij.isConnected ? rij : (k && el.querySelector(`[data-k="${k}"]`)) || el.querySelector('[data-volg]');
  return n?.querySelector('[role=radio][aria-checked=true]') || q;
}
function kiesOptie(e, i) {
  if (e.selectedIndex === i) return;
  e.selectedIndex = i;
  stuurIn(e, 'input');
  stuurIn(e, 'change');
}
/** een stap in richting 'l', 'r', 'o' of 'n' */
export function stap(d, b = boven()) {
  if (!b) return false;
  const el = b.el,
    a = document.activeElement,
    had = (nu && nuEl === el && nu.isConnected) || (a !== el && el.contains(a) && a.matches(KAN)),
    e = huidig(el),
    ri = RI[d];
  if (!e) {
    const s = [el, ...el.querySelectorAll('*')].find(
      q => q.scrollHeight > q.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(q).overflowY)
    );
    if (s && ri[1]) schuif(s, ri[1]);
    return true;
  }
  if (!had) return true; // de eerste druk laat zien waar je bent
  if (ri[0] && verander(e, ri[0], el)) return true;
  onthoudPlek();
  let q = zoek(el, e, plek, d);
  if (q === 'geschoven') {
    onthoudPlek();
    return true;
  }
  /* een keuzerij kom je binnen op wat er gekozen is; binnen een raster loop je gewoon door */
  const rij = q && rijVan(q);
  if (rij && !rij.contains(e)) q = [...rij.querySelectorAll('[role=radio][aria-checked=true]')].find(zichtbaar) || q;
  else if (rij && rij.contains(e) && ri[1] && !loert(q)) {
    if (!isGekozen(q)) q.click();
    q = naKeus(rij, q, el);
  }
  if (q && q.type === 'radio' && q.tagName === 'INPUT' && q.name !== e.name)
    q = [...el.querySelectorAll('input[type=radio]:checked')].find(x => x.name === q.name && zichtbaar(x)) || q;
  if (q) wijsAan(q, el);
  else b.o.rest?.(d);
  return true;
}
/** de knop om te bevestigen */
export function druk(b = boven()) {
  if (!b) return false;
  const had = nu && nuEl === b.el && nu.isConnected,
    e = huidig(b.el);
  if (!e) return true;
  if (!had && b.o.half) return true; // in het spel eerst laten zien wat er gekozen wordt
  if (e.tagName === 'SELECT') keuzelijst(e);
  else if (tekstveld(e)) toetsenbord(e);
  else if (e.getAttribute('role') === 'radio' && rijVan(e) && e.getAttribute('aria-checked') === 'true') {
    const v = b.el.dataset.verder || b.el.querySelector('[data-verder]')?.dataset.verder;
    (v ? document.querySelector(v) : e)?.click();
  } else if (e.type === 'range') return true;
  else {
    e.click();
    onthoudPlek();
  }
  return true;
}
function tabs(d, el) {
  const s = el.dataset.tabs || el.querySelector('[data-tabs]')?.dataset.tabs;
  const T = (s ? [...el.querySelectorAll(s)] : []).filter(zichtbaar);
  if (!T.length) return false;
  const i = T.findIndex(t => t.matches('.on,[aria-selected=true]')),
    t = T[(i + d + T.length) % T.length];
  t.click();
  terugNaar.delete(el);
  wijsAan(t, el);
  return true;
}

// ---- een lijst in plaats van het uitklapmenu van de browser, en een toetsenbord
const maak = (n, t, c) => {
  const e = document.createElement(n);
  if (t !== undefined) e.textContent = t;
  if (c) e.className = c;
  if (n === 'button') e.type = 'button';
  return e;
};
/** opent een laag boven het scherm waar `van` in staat; een open dialoog ligt altijd bovenop, dus dan komt hij daarin */
function openLaag(van, klas, naam) {
  const e = maak('div', undefined, 'fk-laag ' + klas),
    vak = maak('div', undefined, 'fk-vak'),
    b = boven();
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-label', naam);
  vak.append(maak('h2', naam));
  e.append(vak);
  (van.closest('dialog') || document.body).append(e);
  e.sluit = () => {
    e.remove();
    if (van.isConnected) wijsAan(van, b?.el);
    else huidig(boven()?.el || document.body);
  };
  e.addEventListener('pointerdown', ev => ev.target === e && e.sluit());
  /* toetsen in deze laag horen niet bij het scherm eronder */
  for (const s of ['keydown', 'keyup'])
    e.addEventListener(s, ev => {
      ev.stopPropagation();
      if (s === 'keydown' && ev.code === 'Escape') {
        ev.preventDefault();
        e.sluit();
      }
    });
  return { e, vak };
}
const naamVan = e =>
  e.getAttribute('aria-label') ||
  [...(label(e)?.childNodes || [])]
    .filter(n => n.nodeType === 3 || n.tagName === 'SPAN')
    .map(n => n.textContent)
    .join(' ')
    .trim() ||
  e.placeholder ||
  tekst('typ.invullen');
export function keuzelijst(s) {
  const { e, vak } = openLaag(s, 'fk-kies', naamVan(s)),
    l = maak('div', undefined, 'fk-lijst');
  let eerste = null;
  [...s.options].forEach((o, i) => {
    if (o.disabled || o.hidden) return;
    const b = maak('button', o.textContent);
    b.setAttribute('aria-pressed', i === s.selectedIndex);
    b.onclick = () => {
      e.sluit();
      kiesOptie(s, i);
    };
    if (i === s.selectedIndex) eerste = b;
    l.append(b);
  });
  vak.append(l);
  wijsAan(eerste || l.firstChild, e);
}
const RIJEN = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
export function toetsenbord(v) {
  const cijfers = v.inputMode === 'numeric' || v.type === 'number',
    adres = v.type === 'url' || /adres|address|https|github/i.test(v.placeholder + naamVan(v)),
    { e, vak } = openLaag(v, 'fk-typ' + (cijfers ? ' cijfers' : ''), naamVan(v)),
    t = maak('div', '', 'fk-tekst'),
    k = maak('div', undefined, 'fk-toetsen'),
    max = v.maxLength > 0 ? v.maxLength : 999,
    toon = () => (t.textContent = v.value),
    zet = w => {
      v.value = w;
      stuurIn(v, 'input');
      toon();
    };
  let hoofd = false;
  const T = {
    typ: c => v.value.length < max && zet(v.value + c),
    wis: () => zet(v.value.slice(0, -1)),
    klaar: () => {
      e.sluit();
      /* is dit het enige veld van een formulier, dan is Klaar ook meteen Verzenden */
      if (v.form && [...v.form.elements].filter(tekstveld).length === 1) v.form.requestSubmit();
    },
  };
  e.typ = T;
  e.sluit = (oud => () => {
    stuurIn(v, 'change');
    oud();
  })(e.sluit);
  const teken = () => {
    const rij = L =>
      L.map(([x, f, c]) => {
        const b = maak('button', x, c);
        b.onclick = f;
        return b;
      });
    const letters = s => [...s].map(c => [hoofd ? c.toUpperCase() : c, () => T.typ(hoofd ? c.toUpperCase() : c)]);
    const R = cijfers
      ? [
          letters('123'),
          letters('456'),
          letters('789'),
          [[tekst('typ.wis'), T.wis], ...letters('0'), [tekst('typ.klaar'), T.klaar]],
        ]
      : [
          ...RIJEN.map(letters),
          [
            [hoofd ? 'abc' : 'ABC', () => ((hoofd = !hoofd), teken(), wijsAan(k.lastChild.firstChild, e)), 'breed'],
            ...letters(adres ? '/-.:' : '-.'),
            [tekst('typ.spatie'), () => T.typ(' '), 'breed'],
            [tekst('typ.wis'), T.wis, 'breed'],
            [tekst('typ.klaar'), T.klaar, 'breed'],
          ],
        ];
    k.replaceChildren(
      ...R.map(L => {
        const d = maak('div');
        d.append(...rij(L));
        return d;
      })
    );
  };
  teken();
  toon();
  const u = maak('p', undefined, 'fk-uitleg'),
    p = actief();
  if (p && apparaat === 'pad')
    for (const [q, x] of [
      [plekVan('nee', p.soort), tekst('typ.terug')],
      ['links', tekst('typ.letterWissen')],
      ['boven', tekst('typ.spatie')],
      ['plus', tekst('typ.klaar')],
    ]) {
      if (cijfers && q === 'boven') continue;
      const s = maak('span');
      s.append(beeld(q, p), x);
      u.append(s);
    }
  vak.append(t, k, u);
  wijsAan(k.firstChild.firstChild, e);
}
/** knopbeeld.js geeft hier zijn tekenaar af, zodat deze module zonder de rest werkt */
let beeld = p => maak('kbd', p);
export const zetTekenaar = f => (beeld = f);

// ---- controller
const oud = new Map(); // controller -> knoppen van het vorige beeld
let bovenNu = null, // wat er bovenop ligt; opnieuw zoeken kost tijd, dus alleen bij een andere knop en verder om de vier beelden
  bovenBeurt = 0,
  bovenKnop = '';
let vast = null, // richting die ingedrukt blijft
  vastT = 0,
  laatsteLaag = null,
  beurt = 0,
  klok = 0;
const RICHT = { op: 'o', neer: 'n', naarlinks: 'l', naarrechts: 'r' };
let halfAan = false; // in een paneel naast het spel is er iets aangewezen
/** L ingedrukt op een losse Joy-Con: dan zijn de vier knoppen het kruisje */
const wissel = new Map();
function stapPads(t) {
  requestAnimationFrame(stapPads);
  const dt = Math.min(0.1, (t - klok) / 1000 || 0);
  klok = t;
  const P = alle();
  if (!P.length) {
    menuStand.vol = menuStand.half = menuStand.aan = false;
    return;
  }
  let knop = '';
  for (const p of P) for (const k in p.k) if (p.k[k] > 0.5) knop += p.op + k;
  if (knop !== bovenKnop || ++bovenBeurt % 4 === 0 || (bovenNu && !bovenNu.el.isConnected)) bovenNu = boven();
  bovenKnop = knop;
  const b = bovenNu;
  if (b?.el !== laatsteLaag) {
    laatsteLaag = b?.el || null;
    halfAan = false;
    vast = null;
    if (!b) laatGaan();
    else if (!b.o.half && !b.o.rust && apparaat === 'pad') huidig(b.el);
    else if (b.o.half) {
      laatGaan();
      halfAan = !!b.o.direct && apparaat === 'pad';
      if (halfAan) huidig(b.el);
    }
    if (b && !b.o.half) slik();
  } else if (b && apparaat === 'pad' && ++beurt % 6 === 0 && (b.o.half ? halfAan : !b.o.rust || (nu && nuEl === b.el)))
    huidig(b.el); // het scherm is opnieuw getekend: de rand komt mee
  menuStand.vol = !!b && !b.o.half;
  menuStand.half = !!b?.o.half;
  let ri = null;
  for (const p of P) {
    const was = oud.get(p) || {},
      is = {};
    for (const k in p.k) if (p.k[k] > 0.5) is[k] = true;
    oud.set(p, is);
    if (!b) continue;
    const net = k => is[k] && !was[k],
      ja = plekVan('ja', p.soort),
      nee = plekVan('nee', p.soort);
    let r = null;
    for (const k in RICHT) if (is[k]) r = RICHT[k];
    const half = b.o.half;
    if (p.los && !half) {
      /* losse Joy-Con: SL ingedrukt houden maakt van de vier knoppen het kruisje; los zonder richting is het een tabblad terug */
      if (is.L) {
        const q = { boven: 'o', onder: 'n', links: 'l', rechts: 'r' };
        for (const k in q) if (is[k]) r = q[k];
        if (r) wissel.set(p, true);
      } else if (was.L && !wissel.get(p)) tabs(-1, b.el);
      if (!is.L) wissel.delete(p);
    }
    if (!half && !r && b.o.stick !== false) {
      const s = radialDeadzone(p.lx, p.ly, Math.max(0.3, stelVan(p.op).dz));
      if (Math.hypot(s.x, s.y) > 0.35) r = Math.abs(s.x) > Math.abs(s.y) ? (s.x > 0 ? 'r' : 'l') : s.y > 0 ? 'n' : 'o';
    }
    if (r) ri ||= r;
    if (half) {
      if (r) halfAan = true;
      if (!halfAan) continue;
      if (is[ja]) p.slik.add(ja); // blijft weg uit het spel tot je loslaat, ook als het paneel nu dichtgaat
      if (is[nee]) p.slik.add(nee);
      if (net(ja)) druk(b);
      else if (net(nee)) {
        halfAan = false;
        laatGaan();
        b.o.terug?.();
      }
      continue;
    }
    slik(p);
    if (b.el.padVast) continue; // het scherm Controller luistert zelf naar elke knop
    if (p.los && is.L) continue;
    const eigen = b.o.knop && Object.keys(is).find(k => net(k) && b.o.knop(k, p, nu && nuEl === b.el));
    if (eigen) continue;
    const typ = b.el.typ;
    if (net(ja)) druk(b);
    else if (net(nee)) b.o.terug?.();
    else if (typ && net('links')) typ.wis();
    else if (typ && net('boven')) typ.typ(' ');
    else if (net('plus')) typ ? typ.klaar() : (b.o.start || b.o.terug)?.();
    else if (net('L') && !p.los) tabs(-1, b.el);
    else if (net('R')) tabs(1, b.el);
    /* de rechterstick schuift lange teksten */
    if (Math.abs(p.ry) > 0.25 && b.o.stick !== false) {
      const e = nu && nuEl === b.el ? schuiver(nu, b.el) : null,
        s = e || [b.el, ...b.el.querySelectorAll('*')].find(q => q.scrollHeight > q.clientHeight + 8 && q.clientHeight && /auto|scroll/.test(getComputedStyle(q).overflowY)); // prettier-ignore
      s?.scrollBy(0, p.ry * Math.abs(p.ry) * 1400 * dt);
    }
  }
  menuStand.aan = halfAan;
  if (!b) return;
  if (!ri || b.el.padVast) vast = null;
  else if (ri !== vast) {
    vast = ri;
    vastT = 0.38;
    stap(ri, b);
  } else if ((vastT -= dt) < 0) {
    vastT = 0.085;
    stap(ri, b);
  }
}

// ---- toetsenbord: dezelfde weg met de pijltjes en Enter
const PIJL = { ArrowUp: 'o', ArrowDown: 'n', ArrowLeft: 'l', ArrowRight: 'r' };
function toets(ev) {
  const d = PIJL[ev.code],
    enter = ev.code === 'Enter' || ev.code === 'NumpadEnter';
  if ((!d && !enter) || ev.ctrlKey || ev.metaKey || ev.altKey || ev.defaultPrevented) return;
  const b = boven();
  if (!b) return;
  const a = document.activeElement,
    in_ = a && b.el.contains(a) && a !== b.el;
  /* loopt het spel door, of ligt er een kaart, dan zijn de pijltjes pas van het menu als je erin staat */
  if ((b.o.half || b.o.stick === false) && !(in_ && (a === nu || a.matches(':focus-visible')) && a.matches(KAN)))
    return;
  if (in_ && tekstveld(a)) {
    if (enter || d === 'l' || d === 'r') return; // typen en verzenden zoals altijd
    if (b.o.stick === false && !kandidaten(b.el).length) return;
  }
  if (enter) {
    /* een knop met de aandacht doet zelf wat Enter hoort te doen; alleen keuzes hebben hulp nodig */
    if (!in_ && !(nu && nuEl === b.el)) {
      if (b.o !== begin) return;
    } else if (in_ && a.tagName !== 'SELECT' && a.getAttribute('role') !== 'radio') return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (!ev.repeat) !in_ && b.o === begin && !(nu && nuEl === b.el) ? $('play')?.click() : druk(b);
    return;
  }
  ev.preventDefault();
  ev.stopImmediatePropagation();
  zetApparaat('toets');
  stap(d, b);
}
/** aanzetten: één keer, zo vroeg mogelijk */
export function beginFocus() {
  if (beginFocus.klaar) return;
  beginFocus.klaar = true;
  beginPad();
  if (!document.querySelector('link[href*="knopbeeld.css"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = new URL('./knopbeeld.css', import.meta.url).href;
    document.head.append(l);
  }
  addEventListener('keydown', toets, true);
  addEventListener('pointerdown', laatGaan, true);
  bijPad(wat => {
    if (wat !== 'soort') return;
    const b = boven();
    if (apparaat === 'pad' && b && !b.o.half && !b.o.rust) huidig(b.el);
    else if (apparaat === 'raak') laatGaan();
  });
  requestAnimationFrame(stapPads);
}
/** voor de tests: welk element is er nu gekozen? */
export const gekozen = () => (nu?.isConnected ? nu : null);

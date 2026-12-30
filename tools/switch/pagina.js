// Vult aan wat een pagina in Brewser mist en wat onze menu's nodig hebben: welk vak de aandacht heeft, zoeken met :is(), en een paar kleine eigenschappen.
// Alleen wat er niet is komt erbij; gaat Brewser het zelf kunnen, dan doet dit vanzelf niets meer. sd.js voert dit als eerste in.
import { selectors } from './brewsercss.js';

const D = document,
  soorten = ['div', 'button', 'input', 'canvas'].map(n => D.createElement(n)),
  wortel = (() => {
    // de gedeelde klasse van alle elementen
    let p = Object.getPrototypeOf(soorten[0]);
    while (p && !Object.hasOwn(p, 'querySelector')) p = Object.getPrototypeOf(p);
    return p || Object.getPrototypeOf(soorten[0]);
  })(),
  erbij = (naam, d) => {
    if (!soorten.some(e => naam in e)) Object.defineProperty(wortel, naam, { configurable: true, ...d });
  },
  doe = (naam, value) => erbij(naam, { value, writable: true }),
  attr = (naam, a = naam, leeg = '') => erbij(naam, { get() { return this.getAttribute(a) ?? leeg; }, set(v) { this.setAttribute(a, String(v)); } }); // prettier-ignore

// ---- zoeken: :is(), :where() en :focus-visible kent hij niet
for (const doel of [wortel, D, Object.getPrototypeOf(D)])
  for (const naam of ['querySelector', 'querySelectorAll', 'matches', 'closest']) {
    if (!doel || !Object.hasOwn(doel, naam)) continue;
    const eerst = doel[naam],
      klaar = new Map();
    doel[naam] = function (s) {
      let v = klaar.get(s);
      if (v === undefined) {
        v = /:(is|where|not|focus|only)\b/.test(s) ? split(s) : s;
        klaar.set(s, v);
      }
      return eerst.call(this, v);
    };
  }
function split(s) {
  const heeft = new Map(),
    uit = [];
  let diep = 0,
    van = 0;
  for (let i = 0; i <= s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '[') diep++;
    else if (c === ')' || c === ']') diep--;
    else if ((c === ',' && !diep) || i === s.length) (uit.push(...selectors(s.slice(van, i).trim(), heeft)), (van = i + 1));
  }
  return uit.join(',');
}

// ---- een element bij zijn naam: hij loopt daarvoor telkens de hele pagina door, en het spel vraagt het bij elk beeld
{
  const van = Object.hasOwn(D, 'getElementById') ? D : Object.getPrototypeOf(D),
    eerst = van.getElementById,
    bekend = new Map();
  van.getElementById = function (id) {
    let e = bekend.get(id);
    if (e?.isConnected && e.getAttribute('id') === id) return e;
    e = eerst.call(this, id);
    if (e?.isConnected) bekend.set(id, e);
    else bekend.delete(id);
    return e;
  };
}

// ---- aandacht
let nu = null;
const meld = (e, soort) => {
  for (const [n, bubbles] of soort) {
    try {
      e.dispatchEvent(new Event(n, { bubbles }));
    } catch (x) {
      console.error(`[openworld] ${n}: ${x.message}`);
    }
  }
};
if (!('activeElement' in D)) {
  Object.defineProperty(D, 'activeElement', { configurable: true, get: () => (nu?.isConnected ? nu : D.body) });
  const veld = e => /^(INPUT|TEXTAREA)$/.test(e.tagName) && !/^(checkbox|radio|range|button|submit|color|file)$/.test(e.type),
    eerst = wortel.focus;
  wortel.focus = function (...a) {
    if (nu === this) return;
    nu?.blur();
    nu = this;
    this.classList.add('ng-focus');
    meld(this, [['focus', false], ['focusin', true]]); // prettier-ignore
    if (veld(this)) eerst?.apply(this, a);
  };
  wortel.blur = function () {
    this.classList.remove('ng-focus');
    if (nu !== this) return;
    nu = null;
    meld(this, [['blur', false], ['focusout', true]]); // prettier-ignore
  };
}
D.hasFocus ||= () => true;
for (const [n, v] of [['visibilityState', 'visible'], ['hidden', false], ['title', '']]) if (!(n in D)) Object.defineProperty(D, n, { configurable: true, writable: true, value: v }); // prettier-ignore

// ---- kleine eigenschappen
doe('checkVisibility', function () {
  for (let e = this; e && e !== D; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (e.hidden || s.display === 'none' || (+s.opacity === 0 && s.pointerEvents === 'none')) return false;
  }
  return true;
});
doe('getClientRects', function () {
  const r = this.getBoundingClientRect();
  return r.width || r.height ? [r] : [];
});
doe('scrollTo', function (x, y) {
  this.scrollTop = (typeof x === 'object' ? x.top : y) ?? this.scrollTop;
});
doe('hasChildNodes', function () {
  return this.childNodes.length > 0;
});
doe('animate', () => ({ finished: Promise.resolve(), cancel() {}, finish() {}, play() {}, pause() {}, onfinish: null }));
doe('getAnimations', () => []);
erbij('innerText', { get() { return this.textContent; }, set(v) { this.textContent = v; } }); // prettier-ignore
erbij('offsetParent', { get() { return this.checkVisibility() ? this.parentElement : null; } }); // prettier-ignore
erbij('inert', { get() { return this.hasAttribute('inert'); }, set(v) { this.toggleAttribute('inert', !!v); } }); // prettier-ignore
erbij('tabIndex', { get() { return +(this.getAttribute('tabindex') ?? -1); }, set(v) { this.setAttribute('tabindex', v); } }); // prettier-ignore
for (const n of ['title', 'name', 'type', 'lang', 'dir', 'role']) attr(n);
attr('ariaLabel', 'aria-label', null);
globalThis.CSS ??= { escape: s => String(s).replace(/[^\w-]/g, c => '\\' + c), supports: () => false };
for (const n of ['KeyboardEvent', 'PointerEvent', 'MouseEvent', 'FocusEvent'])
  globalThis[n] ??= class extends Event {
    constructor(soort, o = {}) {
      super(soort, o);
      for (const k in o) if (!(k in this)) this[k] = o[k];
    }
  };

// ---- een stijlblad dat het spel later toevoegt laadt hij niet: dan komt de tekst ervan in de pagina
for (const naam of ['append', 'appendChild']) {
  const eerst = wortel[naam];
  wortel[naam] = function (...L) {
    const uit = eerst.apply(this, L);
    for (const l of L) if (l?.tagName === 'LINK' && /stylesheet/.test(l.rel || l.getAttribute('rel') || '')) stijlblad(l);
    return uit;
  };
}
async function stijlblad(l) {
  try {
    const r = await fetch(l.href || l.getAttribute('href'));
    if (!r.ok) throw new Error(r.status);
    const s = D.createElement('style');
    s.textContent = await r.text();
    D.head.appendChild(s);
    l.onload?.();
    meld(l, [['load', false]]);
  } catch (e) {
    console.error(`[openworld] stijlblad ${l.href}: ${e.message}`);
    l.onerror?.(e);
  }
}

// De onderdelen op het scherm tijdens het spelen. Twee stijlen: 'bord' (echte Nederlandse borden en meters) en 'race' (vette schuine letters).
import { uitlegToets } from '../kern/toetsen.js';
import { G, clamp } from '../kern/core.js';
import { haak } from '../kern/haken.js';
import { rustig, bezig } from '../kern/rustig.js';
import { KMU } from '../kern/taal/taal.js';
import { t as tekst } from '../taal/index.js';
const $ = id => document.getElementById(id),
  el = (t, p = {}, ...c) => {
    const e = Object.assign(document.createElement(t), p);
    e.append(...c);
    return e;
  };
const set = (e, t) => {
    if (e && e._t !== t) {
      e._t = t;
      e.textContent = t;
    }
  },
  show = (e, v) => {
    if (e && e.hidden === v) e.hidden = !v;
  },
  esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
/** de stijl die het spel opgeeft (regels.hud) */
export const zetStijl = stijl => {
  document.body.dataset.hud = stijl;
};

// ---- pictogrammen, 24 bij 24
const P = {
  vrij: '<circle cx="13.5" cy="3.6" r="2.3"/><path d="M12.6 7c-1.5-.2-2.9.5-4.2 1.9L6 11.6l1.6 1.4 2.3-2.4-.9 5L5.6 21l2.1 1.2 3.6-5.7.8-2 2.3 2.8 1.2 5 2.3-.5-1.4-6-2.6-3.3.7-3 1.6 1.8 3.6.8.4-2.1-2.8-.7-2.3-3.2c-.5-.7-1.4-1.1-2.5-1.1z"/>',
  race: '<path d="M4.6 10.3 6.7 5.6C7 4.900 7.700 4.500 8.400 4.500h7.200c.7 0 1.400.4 1.700 1.100l2.100 4.700c1 .3 1.600 1.200 1.600 2.200V18.500h-3.500V16.500h-11V18.500H3v-6c0-1 .7-1.900 1.600-2.200zM7 10h10l-1.500-3.400h-7zM6.500 14.500a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600zm11 0a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600z"/>',
  kart: '<path d="M4 2.500h2V22H4zM7 3.500h4.300v3.700H7zm8.700 0H20v3.700h-4.300zM11.300 7.200h4.400v3.700h-4.400zM7 10.900h4.300v3.600H7zm8.700 0H20v3.600h-4.300z"/>',
  split:
    '<path d="M3 4h18v16H3zm2.200 2.200V11h5.700V6.200zm7.900 0V11h5.700V6.200zM5.200 13.200V18h5.700v-4.800zm7.900 0V18h5.700v-4.800z"/>',
  ov: '<path d="M9 1.500h6V3h-2v1.500h3.500c1.400 0 2.500 1.100 2.500 2.500v9c0 1.500-1.200 2.700-2.700 2.700L18.500 22H16l-1.500-3h-5L8 22H5.500l2.200-3.300A2.700 2.700 0 0 1 5 16V7c0-1.400 1.100-2.500 2.500-2.500H11V3H9zM7.200 7.500v5h9.600v-5zM8.500 17a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400zm7 0a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400z"/>',
  politie:
    '<path d="M12 2 20 5v6.500c0 4.800-3.200 8.600-8 10.500-4.800-1.900-8-5.700-8-10.500V5zm0 4.200-1.600 3.300-3.600.5 2.600 2.500-.6 3.600 3.200-1.700 3.200 1.700-.6-3.600 2.600-2.500-3.600-.5z"/>',
  brandweer:
    '<path d="M12.500 1.500c.6 3.600 6.500 6.300 6.500 12.700A7 7 0 0 1 12 22a7 7 0 0 1-7-7.600c0-3 1.500-5 3-6.400.2 1.700.8 2.700 1.800 3.200C9.500 7.600 10.300 4 12.500 1.500zM12 19.700c1.900 0 3.200-1.300 3.200-3.100 0-2-1.800-2.900-2.500-4.600-1.900 1.500-3.900 2.700-3.900 4.800 0 1.700 1.400 2.900 3.200 2.900z"/>',
  ambulance: '<path d="M9.300 3h5.400v5.300H20v5.400h-5.300V21H9.300v-7.300H4V8.300h5.300z"/>',
  zombie:
    '<path d="M12 2c5 0 8.500 3.400 8.500 8 0 2.800-1.200 4.700-3 6v3.500c0 .8-.7 1.500-1.500 1.500h-1.500v-2.500h-1.500V21h-2v-2.500H9.500V21H8c-.8 0-1.500-.7-1.500-1.500V16c-1.800-1.300-3-3.200-3-6C3.500 5.400 7 2 12 2zM8.300 13a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600zm7.400 0a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600zM12 13.200l-1.300 2.600h2.600z"/>',
  drone:
    '<path d="M9 10h6l1 2v3l-1.500 2h-5L8 15v-3z"/><circle cx="12" cy="13.500" r="1.700" fill="#0b3f9e"/><path d="M8.600 10.400 5.300 7.600M15.400 10.400l3.300-2.800" stroke="currentColor" stroke-width="1.800"/><path d="M1 6.300h8.400v1.500H1zM14.600 6.300H23v1.500h-8.400z"/>',
  vliegen:
    '<path d="M12 1.500c1 0 1.700 1.200 1.700 2.800v4.500l8.300 5.400v2.300l-8.300-2.600v4.300l2.500 1.900V22L12 20.800 7.800 22v-1.900l2.500-1.900v-4.300L2 16.500v-2.300l8.300-5.400V4.300c0-1.600.7-2.800 1.700-2.800z"/>',
  sloop:
    '<path d="m12 1.500 2.300 5.300 4.900-3-1.600 5.500 5.900.4-4.700 3.500 4 4.200-5.700-.6.5 5.700-4.500-3.500-3.300 4.700-1-5.700-5.700 1.400 3.100-4.900L1 12.300l5.600-1.600L3.500 5.900l5.700 1.300z"/>',
  ster: '<path d="m12 1.800 3.100 6.700 7.300.8-5.400 5 1.500 7.200L12 17.900l-6.500 3.600L7 14.300l-5.400-5 7.300-.8z"/>',
};
/** geeft de SVG-code van het icoon met deze naam */
export const icoon = id =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" d="M0 0h24v24H0z"/>${P[id] || P.vrij}</svg>`;

// ---- snelheid: een ronde meter met wijzer, of cijfers met een toerenbalk
const boog = (r, a, b) => {
  const p = t =>
    [145 + r * Math.cos((t * Math.PI) / 180), 145 + r * Math.sin((t * Math.PI) / 180)].map(v => v.toFixed(1)).join(' ');
  return `M${p(a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${p(b)}`;
};
let schaal = 0,
  V = null;
function meter(top) {
  const stap = top <= 50 ? 5 : top <= 110 ? 10 : top <= 260 ? 20 : 50,
    hoek = q => 140 + (260 * q) / top;
  let o = '';
  for (let q = 0, i = 0; q <= top; q += stap / 2, i++) {
    const t = (hoek(q) * Math.PI) / 180,
      c = Math.cos(t),
      s = Math.sin(t),
      g = i % 2 === 0;
    o += `<line x1="${(145 + (g ? 111 : 120) * c).toFixed(1)}" y1="${(145 + (g ? 111 : 120) * s).toFixed(1)}" x2="${(145 + 128 * c).toFixed(1)}" y2="${(145 + 128 * s).toFixed(1)}" stroke-width="${g ? 5 : 2.5}"/>`;
    if (i % 4 === 0) o += `<text x="${(145 + 90 * c).toFixed(0)}" y="${(152 + 90 * s).toFixed(0)}">${q}</text>`;
  }
  return `<svg viewBox="0 0 290 286" aria-hidden="true"><circle cx="145" cy="145" r="134" fill="#0c1319" fill-opacity=".86"/><path d="${boog(138, 140, 400)}" class="rand"/><path d="${boog(138, 140, 400)}" class="nit" pathLength="100"/><g class="deel">${o}</g><g class="wijzer"><line x1="123" y1="145" x2="258" y2="145"/></g><circle cx="145" cy="145" r="13" fill="#e8edf0"/><text class="v" x="145" y="226">0</text><text class="e" x="145" y="246">${KMU()}</text><text class="g" x="145" y="108"></text></svg>`;
}
/** s: { v km/u, top, gear, rpm, nitro (0..1 of null), nitroAan } of null als er niets te rijden valt */
export function tempo(s) {
  const e = $('speed');
  show(e, !!s);
  if (!s) return;
  if (!V) {
    e.innerHTML = `<div class="m"></div><div class="r"><div class="toer">${'<i></i>'.repeat(18)}</div><p><em></em><b>0</b><span>${KMU()}</span></p><div class="nb"><s></s></div></div><div class="k"><b>0</b><span>${KMU()}</span><u><s></s></u></div>`;
    V = {
      m: e.firstChild,
      toer: [...e.querySelectorAll('.toer i')],
      g: e.querySelector('em'),
      v: e.querySelector('b'),
      nb: e.querySelector('.nb'),
      n: e.querySelector('.nb s'),
      kv: e.querySelector('.k b'),
      kn: e.querySelector('.k s'),
      aan: -1,
    };
  }
  if (schaal !== s.top) {
    schaal = s.top;
    V.m.innerHTML = meter(s.top);
    V.w = V.m.querySelector('.wijzer');
    V.mv = V.m.querySelector('.v');
    V.mg = V.m.querySelector('.g');
    V.mn = V.m.querySelector('.nit');
  }
  const v = Math.round(s.v),
    g = String(s.gear ?? '');
  if (document.body.dataset.hud === 'race') {
    set(V.v, String(v));
    set(V.g, g);
    const n = Math.round(clamp(s.rpm ?? v / s.top, 0, 1) * 18);
    if (n !== V.aan) {
      V.aan = n;
      V.toer.forEach((q, i) => q.classList.toggle('aan', i < n));
    }
    show(V.nb, s.nitro != null);
    if (s.nitro != null) V.n.style.transform = `scaleX(${s.nitro.toFixed(2)})`;
  } else {
    V.w.style.transform = `rotate(${(140 + 260 * clamp(s.v / s.top, 0, 1.03)).toFixed(1)}deg)`;
    set(V.mv, String(v));
    set(V.kv, String(v));
    V.kn.style.transform = `scaleX(${(s.nitro ?? 0).toFixed(2)})`;
    set(V.mg, g);
    V.mn.style.strokeDasharray = `${((s.nitro ?? 0) * 100).toFixed(0)} 100`;
  }
  e.classList.toggle('nitro', !!s.nitroAan);
}

// ---- de lijn met haltes voor tram en bus
let lijnStand = '';
/** h: het hud-object van tram of bus, met lijn, kl, L (haltenamen), i (volgende halte) en f (0..1 op weg daarheen) */
export function ovBalk(h) {
  if (!h) set($('ov-tijd'), '');
  const e = $('ov');
  show(e, !!h);
  show($('ov-rest'), !!h);
  if (!h) {
    lijnStand = '';
    return;
  }
  if (!e.firstChild) e.innerHTML = '<b class="nr"></b><svg></svg>';
  const [nr, svg] = e.children,
    L = h.L || [],
    n = L.length;
  set(nr, h.lijn || '');
  const w = Math.min(1060, innerWidth - 500),
    max = clamp(Math.floor(w / 92), 4, 12),
    a = clamp(h.i - 3, 0, Math.max(0, n - max)),
    b = Math.min(n, a + max),
    st = w / Math.max(1, b - a - 1),
    key = [h.lijn, a, b, h.i, w, L[0]].join();
  if (n && key !== lijnStand) {
    lijnStand = key;
    svg.setAttribute('viewBox', `-90 0 ${w + 180} 82`);
    svg.style.width = w + 180 + 'px';
    let o = `<path class="na" d="M${a ? -34 : 0} 24H${b < n ? w + 60 : w}"/><path class="al" d="M0 24H0"/>`,
      vol = -1e9;
    const naam = (i, x, g) =>
        `<text x="${x.toFixed(0)}" y="${g ? 64 : 58}"${g ? ' class="nu"' : ''}>${esc(L[i])}</text>`,
      breed = (i, g) => (L[i].length * (g ? 11.5 : 8)) / 2,
      vast = [[h.i, 1], [h.i + 1], [b - 1], [a]],
      op = [];
    for (let i = a; i < b; i++) {
      const x = (i - a) * st;
      o += `<circle cx="${x.toFixed(0)}" cy="24" r="${i === h.i ? 10 : 6.5}"${i < h.i ? ' class="w"' : ''}/>`;
    }
    for (const [i, g] of vast) {
      if (i < a || i >= b || op.some(q => q[2] === i)) continue;
      const x = (i - a) * st,
        k = breed(i, g) + 8;
      if (op.some(q => Math.abs(q[0] - x) < q[1] + k)) continue;
      op.push([x, k, i]);
      o += naam(i, x, g);
    }
    svg.innerHTML =
      o +
      '<g class="wg"><rect x="-22" y="-12" width="44" height="24" rx="5"/><rect class="r" x="8" y="-7.500" width="9" height="10" rx="1.500"/><rect class="r" x="-16" y="-7.500" width="19" height="10" rx="1.500"/></g>';
  }
  if (n) {
    const x = clamp((h.i - 1 - a + h.f) * st, 0, w);
    svg.children[1].setAttribute('d', `M0 24H${x.toFixed(1)}`);
    svg.lastChild.setAttribute('transform', `translate(${x.toFixed(1)} 24)`);
  }
  const r = $('ov-rest');
  if (!r.firstChild) r.innerHTML = '<i></i><div><b></b><span></span><u><s></s></u></div>';
  const [bord, d] = r.children;
  set(bord, String(h.lim));
  bord.classList.toggle('over', h.over);
  /* nog: de afstand tot de halte; anders staat er in d een zin */
  const m = h.nog != null;
  set(d.children[0], m ? h.nog : h.d);
  d.children[0].classList.toggle('zin', !m);
  set(d.children[1], tekst(m ? 'ov.tot' : 'ov.bij', { stop: h.stop, reizigers: tekst('ov.reizigers', { n: h.n }) }));
  show(d.children[2], h.c < 0.85);
  d.children[2].firstChild.style.transform = `scaleX(${h.c.toFixed(2)})`;
  const t = $('ov-tijd'),
    tx = h.echt || h.tijd?.tekst || '';
  set(t, tx);
  t.className = h.tijd?.laat || h.laat ? 'laat' : '';
}

// ---- de stand van de modus, linksboven
let stand = '',
  telling = '',
  totT = 0;
/** vrij rondlopen in het rustige beeld: de stand staat er alleen even als hij verandert */
function even(i) {
  const s = `${i.groot}|${(i.rij || []).map(q => q[1]).join()}`,
    t = performance.now();
  if (s !== telling) {
    telling = s;
    totT = t + 5000;
  }
  return t < totT;
}
/** i: { soort, groot, eenheid, t, s, rij: [[naam, waarde]], balk: { p, naam, kl }, toets: [toets, tekst, kan], rechts: { groot, s } } */
export function toonStand(i) {
  const e = $('mode-hud'),
    r = $('mode-rechts');
  if (!e) return;
  const leeg = !i || (rustig() && !bezig() && !even(i));
  show(e, !leeg);
  show(r, !!i?.rechts);
  if (leeg) {
    stand = '';
    return;
  }
  const vorm = [
    i.soort,
    i.eenheid != null,
    !!i.t,
    !!i.s,
    (i.rij || []).map(q => q[0]).join(),
    i.balk?.naam,
    i.toets?.[0],
    i.icoon,
    i.streep,
  ].join('|');
  if (vorm !== stand) {
    stand = vorm;
    e.className = i.soort || '';
    e.innerHTML = `${i.streep ? '<i class="streep"></i>' : ''}${i.groot != null ? `<div class="gr">${i.icoon ? icoon(i.icoon) : ''}<b data-k="groot"></b><span data-k="eenheid"></span></div>` : ''}${i.t ? '<h3 data-k="t"></h3>' : ''}${i.s ? '<p data-k="s"></p>' : ''}${i.balk ? '<div class="bk"><span data-k="bn"></span><u><s></s></u></div>' : ''}${i.rij?.length ? `<dl>${i.rij.map((q, k) => `<div><dt>${esc(q[0])}</dt><dd data-k="r${k}"></dd></div>`).join('')}</dl>` : ''}${i.toets ? '<p class="tk"><kbd></kbd><span data-k="tt"></span></p>' : ''}`;
    e._k = Object.fromEntries([...e.querySelectorAll('[data-k]')].map(q => [q.dataset.k, q]));
  }
  const k = e._k;
  set(k.groot, String(i.groot));
  set(k.eenheid, i.eenheid || '');
  k.eenheid?.classList.toggle('vast', /^(e|er|\.|st|nd|rd|th) /.test(i.eenheid || ''));
  set(k.t, i.t);
  set(k.s, i.s);
  (i.rij || []).forEach((q, n) => set(k['r' + n], String(q[1])));
  if (i.balk) {
    set(k.bn, i.balk.naam);
    const s = e.querySelector('.bk s');
    s.style.transform = `scaleX(${clamp(i.balk.p, 0, 1).toFixed(2)})`;
    s.style.background = i.balk.kl || '';
  }
  if (i.toets) {
    const q = e.querySelector('.tk');
    set(q.firstChild, uitlegToets(i.toets[0]));
    set(k.tt, i.toets[1]);
    q.classList.toggle('uit', i.toets[2] === false);
  }
  if (i.rechts) {
    set(r.children[0], i.rechts.groot);
    set(r.children[1], i.rechts.s || '');
  }
}

// ---- keuzes bij de modus: een la aan de linkerkant (toets I) en dezelfde knoppen in het menu
/** groepen: [{ kop, opties: [{ t, aan, f, blijf }] }] */
export function keuzeLijst(doel, groepen, dicht) {
  doel.replaceChildren(
    ...groepen.map(g =>
      el(
        'section',
        {},
        el('h3', { textContent: g.kop }),
        el(
          'div',
          {},
          ...g.opties.map(o => {
            const b = el('button', { type: 'button', textContent: o.t });
            if (o.aan != null) b.setAttribute('aria-pressed', o.aan ? 'true' : 'false');
            b.onclick = () => {
              o.f();
              if (o.blijf) keuzeLijst(doel, G.keuzes(), dicht);
              else dicht?.();
            };
            return b;
          })
        )
      )
    )
  );
}
/** opent of sluit het keuzemenu op het scherm */
export function keuzes(aan) {
  const e = $('keuze');
  if (!e) return;
  const G_ = G.keuzes?.() || [];
  aan ??= e.hidden;
  if (!G_.length) aan = false;
  if (!aan) {
    e.hidden = true;
    return;
  }
  const dicht = () => {
    e.hidden = true;
  };
  keuzeLijst(e.lastElementChild, G_, dicht);
  e.hidden = false;
  G.losMuis?.();
  e.querySelector('button')?.focus({ preventScroll: true });
}
// ---- vliegen: koers, hoogte
/** toont of verbergt de vluchtmeters met kompas, hoogte en waarschuwingen */
export function vlucht(p) {
  const e = $('vlucht');
  show(e, !!p);
  if (!p) return;
  if (!e.firstChild) {
    const wind = tekst('vlucht.wind').split(' '); // N, NO, O … met de klok mee
    let o = '';
    for (let g = -180; g <= 540; g += 15) {
      const q = (g + 360) % 360,
        x = (g + 180) * 5;
      o += `<line x1="${x}" y1="0" x2="${x}" y2="${g % 45 ? 9 : 15}"/>`;
      if (g % 45 === 0) o += `<text x="${x}" y="36" class="w">${wind[q / 45]}</text>`;
      else if (g % 30 === 0) o += `<text x="${x}" y="32">${q}</text>`;
    }
    e.innerHTML = `<div class="koers"><svg width="3600" height="42">${o}</svg></div><i></i><div class="hoog"><b></b><span>${tekst('vlucht.hoog')}</span></div><div class="gas"><s></s><span>${tekst('vlucht.gas')}</span></div><p class="let" hidden></p>`;
    e._s = e.querySelector('svg');
    e._h = e.querySelector('b');
    e._g = e.querySelector('.gas');
    e._l = e.querySelector('.let');
  }
  e._s.style.transform = `translateX(${(-(p.koers + 180) * 5).toFixed(1)}px)`;
  const vy = Math.round(p.vy || 0);
  set(e._h, `${Math.round(p.hoogte)}${vy ? ` (${vy > 0 ? '+' : ''}${vy} m/s)` : ''}`);
  show(e._g, p.gas != null);
  if (p.gas != null) {
    e._g.firstChild.style.transform = `scaleY(${p.gas.toFixed(2)})`;
    e._g.classList.toggle('vol', !!p.boost);
  }
  const warn = !!p.optrekken || !!p.overtrek;
  show(e._l, warn);
  if (warn) {
    set(e._l, tekst(p.optrekken ? 'vlucht.optrekken' : 'vlucht.traag'));
    e._l.style.color = p.optrekken ? '#ff3b30' : '';
  }
}
// een andere taal: de meters die hun tekst bewaren bouwen zich bij het volgende beeld opnieuw op
haak('taal', () => {
  V = null;
  schaal = 0;
  stand = '';
  $('vlucht')?.replaceChildren();
});

// Van controller naar actie: welke knop doet nu wat, en de stand daarvan voor input.js.
// De indeling komt uit indeling.js, met per spel eigen knoppen (haak 'knoppen') en daaroverheen wat de speler zelf ruilde.
import { eerste } from '../haken.js';
import { G } from '../staat.js';
import { uitlegToets } from '../toetsen.js';
import { actief, apparaat, menuStand, stelNr, stelVan, waarde } from './pad.js';
import { ANALOOG, ALS_TOETS, BASIS, ruil, vakVan, voeg, voorLos } from './indeling.js';
import { opschrift, plekVan } from './padtabel.js';
import { kijkTempo, loopOp, radialDeadzone, steerCurve, trekker } from './gevoelig.js';

let mk = '',
  mi = null,
  eigenWas = null,
  nrWas = -1;
/** de indeling die nu geldt voor controller p: { id, naam, stick, k: { plek: [actie, uitleg] } }, met echte plekken in plaats van ja en nee */
export function indelingNu(p = actief()) {
  const soort = p?.soort || 'xbox',
    los = p?.los || '',
    op = p?.op || 'xbox',
    vak = vakVan(G.pl, !!G.kijkerAan?.()),
    eigen = eerste('knoppen', vak, G.pl),
    sl = `${vak}|${op}|${los}`;
  if (mi && sl === mk && eigen === eigenWas && nrWas === stelNr) return mi;
  mk = sl;
  eigenWas = eigen;
  nrWas = stelNr;
  return (mi = maakIndeling(vak, eigen, soort, los, op));
}
/** hetzelfde voor een vaste keuze: het scherm Controller en de tests */
export function maakIndeling(vak, eigen, soort, los = '', op = soort) {
  let I = voeg(BASIS()[vak], eigen);
  if (los) I = voorLos(I);
  const k = {};
  /* staat iets zowel op 'ja' als op de plek zelf, dan wint wat het spel daar neerzet: 'ja' */
  for (const p of Object.keys(I.k).sort(
    (a, b) => (a === 'ja' || a === 'nee' ? 1 : 0) - (b === 'ja' || b === 'nee' ? 1 : 0)
  ))
    k[plekVan(p, soort)] = I.k[p];
  const id = I.id || vak;
  return { ...I, id, k: ruil(k, stelVan(op).eigen?.[id]) };
}
const eerstePlek = (I, f) => {
  for (const p in I.k) if (f(I.k[p][0])) return p;
  return null;
};
/** op welke knop zit deze toets nu? null als hij niet op de controller zit */
export function plekBij(rol, I = indelingNu()) {
  return eerstePlek(I, a => a === rol || ALS_TOETS[a] === rol);
}
/** de naam van de knop voor een toets, voor in een zin: "A", "driehoek" of null */
export function knopNaam(rol, p = actief()) {
  if (apparaat !== 'pad' || !p) return null;
  const q = plekBij(rol, indelingNu(p));
  return q && opschrift(p.op, q);
}

/** voor in een zin: de knop van de controller waar je mee speelt, en anders de toets: knopOf('K') geeft "kruisje omlaag" of "K" */
export const knopOf = (t, rol = t.length === 1 ? 'Key' + t : { Spatie: 'Space', Shift: 'ShiftLeft' }[t]) =>
  knopNaam(rol) || uitlegToets(t);

/** toetsen die de controller nu ingedrukt houdt, net als het toetsenbord */
export const PK = {};
const S = {
  x: 0,
  y: 0,
  sx: 0,
  sy: 0,
  gas: 0,
  rem: 0,
  kx: 0,
  ky: 0,
  vuur: 0,
  richt: 0,
  op: 0,
  neer: 0,
  zoom: 0,
  knop: false,
};
let vol = 0,
  vorig = null;
const leeg = () => {
  for (const k in S) S[k] = k === 'knop' ? false : 0;
  for (const k in PK) PK[k] = 0;
  return S;
};
/** laat alles los: het menu gaat open of de controller is weg */
export const laatLos = leeg;
const loop = {};
/** een beeld verder: leest de controller en geeft de stand terug; druk(rol) bij elke knop die net is ingedrukt */
export function stapPad(dt, druk, { snel = 0, richt = false } = {}) {
  const p = G.splitCount > 1 ? G.splitPad?.() : actief();
  if (!p || menuStand.vol) return leeg();
  if (p !== vorig) {
    vorig = p;
    leeg();
  }
  const I = indelingNu(p),
    st = stelVan(p.op),
    l = radialDeadzone(p.lx, p.ly, st.dz),
    r = p.los ? { x: 0, y: 0 } : radialDeadzone(p.rx, p.ry, st.dz),
    A = {},
    toets = {};
  const kruis = /^(op|neer|naarlinks|naarrechts)$/,
    ja = plekVan('ja', p.soort),
    nee = plekVan('nee', p.soort);
  for (const plek in I.k) {
    if (menuStand.half && (kruis.test(plek) || (menuStand.aan && (plek === ja || plek === nee)))) continue;
    const a = I.k[plek][0],
      v = waarde(p, plek);
    if (ANALOOG.has(a)) {
      /* een knop zonder uitslag (Switch, of een gewone knop) loopt kort op, dan schokt de auto niet */
      const digitaal = p.soort === 'switch' || (plek !== 'ZL' && plek !== 'ZR'),
        w = trekker(v);
      A[a] = Math.max(
        A[a] || 0,
        digitaal && (a === 'gas' || a === 'rem') ? (loop[plek] = loopOp(loop[plek] || 0, w, dt)) : w
      );
    } else if (v > 0.45 || (PK[a] && v > 0.25)) toets[a] = 1;
  }
  S.knop = false;
  for (const a in toets)
    if (!PK[a]) {
      PK[a] = 1;
      S.knop = true;
      druk(a);
    }
  for (const a in PK) if (!toets[a]) PK[a] = 0;
  S.gas = A.gas || 0;
  S.rem = A.rem || 0;
  S.op = A.op || 0;
  S.neer = A.neer || 0;
  S.vuur = A.vuur || 0;
  S.richt = A.richt || 0;
  S.zoom = (A.zoomIn || 0) - (A.zoomUit || 0);
  S.sx = l.x;
  S.sy = -l.y;
  S.x = I.stick === 'stuur' ? steerCurve(l.x, snel, st.gev) : l.x;
  S.y = I.stick === 'stuur' ? 0 : -l.y;
  /* beeld draaien: in radialen per tel, dus op elk scherm even snel */
  let kx = r.x + (A.kijkR || 0) * 0.75 - (A.kijkL || 0) * 0.75,
    ky = r.y;
  if (I.kijk === false) kx = ky = 0;
  vol = Math.hypot(kx, ky) > 0.92 ? vol + dt : 0;
  const t = kijkTempo(kx, ky, richt ? 0 : vol, st.kijk * (richt ? 0.45 : 1));
  S.kx = t.x * dt;
  S.ky = t.y * dt * (st.inv ? -1 : 1);
  S.invVlieg = !!st.invVlieg;
  return S;
}

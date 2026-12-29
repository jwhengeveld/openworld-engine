// Het formaat van "waar je was": nakijken wat er in de opslag staat, oude versies bijwerken en er een gewone zin van maken.
// Alleen rekenwerk, zonder spel of scherm (toets: tools/test/los/bewaar.test.mjs).

import { t as woord } from './taal/index.js';

/** versie van de bewaarde stand. Verandert het formaat, hoog dit op en werk de oude stand bij in `overgang` */
export const VERSIE = 1;
/** groter dan dit bewaart een spel niet: de opslag van de browser is klein */
export const GROOTST = 20000;

const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o),
  getal = (v, m) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m ? v : null),
  tekst = (v, n = 60) => (typeof v === 'string' ? v.slice(0, n) : ''),
  rij = (v, n, m) =>
    Array.isArray(v) && v.length >= n && v.length <= m && v.every(q => getal(q, 1e6) !== null) ? v : null;

/** van een oudere versie naar deze; null als het formaat nieuwer is dan dit spel kent */
function overgang(o) {
  const v = o.v ?? 1;
  return Number.isInteger(v) && v >= 1 && v <= VERSIE ? { ...o, v: VERSIE } : null;
}
function keurPlek(p) {
  if (!isObj(p)) return null;
  const [x, y, z, h] = ['x', 'y', 'z', 'h'].map(k => getal(p[k], 1e5));
  if (x === null || y === null || z === null) return null;
  return { x, y, z, h: h ?? 0, yaw: getal(p.yaw, 1e5) };
}
/** te voet, fiets of auto; iets onbekends wordt te voet */
function keurHoe(o) {
  if (o?.soort === 'auto' && /^[a-z0-9_-]{1,24}$/i.test(o.type))
    return {
      soort: 'auto',
      type: o.type,
      kl: rij(o.kl, 3, 4),
      bel: getal(o.bel, 99) ?? -1,
      kit: tekst(o.kit, 16),
      sch: rij(o.sch, 4, 4),
      schade: getal(o.schade, 1000) ?? 0,
    };
  if (o?.soort === 'fiets') return { soort: 'fiets', kl: rij(o.kl, 3, 4), model: tekst(o.model, 16) };
  return { soort: 'voet' };
}
function keurSfeer(o) {
  const uur = getal(o?.uur, 24);
  return uur === null || uur < 0 ? null : { uur, weer: tekst(o.weer, 16), sz: tekst(o.sz, 16) };
}
/** maakt van wat er bewaard is een stand waar het spel op kan bouwen, of null als er niets mee te beginnen is */
export function keur(o) {
  if (!isObj(o)) return null;
  o = overgang(o);
  if (!o || typeof o.spel !== 'string' || !/^[a-z0-9_-]{1,40}$/i.test(o.spel)) return null;
  return {
    v: VERSIE,
    t: getal(o.t, 1e15) ?? 0,
    stad: tekst(o.stad),
    versie: tekst(o.versie),
    spel: o.spel,
    naam: tekst(o.naam),
    waar: { straat: tekst(o.waar?.straat), wijk: tekst(o.waar?.wijk) },
    plek: keurPlek(o.plek),
    hoe: keurHoe(o.hoe),
    sfeer: keurSfeer(o.sfeer),
    eigen: isObj(o.eigen) ? o.eigen : null,
  };
}
/** is er iets veranderd dat het bewaren waard is? De klok alleen telt niet */
export const zelfde = (a, b) => {
  const kort = o => o && JSON.stringify({ ...o, t: 0, sfeer: o.sfeer && { ...o.sfeer, uur: 0 } });
  return kort(a) === kort(b);
};

/** hoe lang geleden, in gewone woorden */
export function geleden(t, nu = Date.now()) {
  const m = (nu - t) / 6e4;
  if (!(t > 0) || m < 0) return '';
  if (m < 2) return woord('geleden.net');
  if (m < 60) return woord('geleden.minuten', { n: Math.floor(m) });
  if (m < 60 * 22) return woord('geleden.uren', { n: Math.max(1, Math.round(m / 60)) });
  const d = Math.max(1, Math.round(m / 1440));
  return d === 1
    ? woord('geleden.gisteren')
    : d < 14
      ? woord('geleden.dagen', { n: d })
      : woord('geleden.weken', { n: Math.round(d / 7) });
}
const groot = t => t.replace(/^./, c => c.toUpperCase());
/** `eigenTekst` komt van het spel zelf en staat dan op de plaats van de straat.
 * "Rondlopen, Zuidstedeweg in Merwestein, met de auto. 2 uur geleden" */
export function zin(o, naam = o.naam || woord('spelen'), eigenTekst = '', nu = Date.now()) {
  const { straat, wijk } = o.waar,
    waar = straat && wijk ? woord('straatWijk', { straat, wijk }) : straat || (wijk && woord('inWijk', { wijk })),
    op = o.spel === 'vrij' && ['auto', 'fiets'].includes(o.hoe.soort) && woord(`hoe.${o.hoe.soort}`),
    wat = eigenTekst ? [naam, eigenTekst] : o.eigen ? [naam, waar, op] : [naam, woord('vanafBegin')];
  return [wat.filter(Boolean).join(', '), groot(geleden(o.t, nu))].filter(Boolean).join('. ');
}

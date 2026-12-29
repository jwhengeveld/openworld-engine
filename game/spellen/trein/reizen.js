// Waar je met de trein heen kunt: de lijst met bestemmingen vanaf een station, het kaartje met de route en de rit die erbij hoort.
import { STAD } from '../../engine/kern/stad.js';
import { laadSpoorkaart } from '../../engine/spoor/kaart.js';
import { stelVan } from '../../engine/spoor/rooster.js';
import { TYPE, typesVan } from '../../engine/spoor/soorten.js';
import { t as tekst } from './taal/index.js';

export let kaart = null;
export const laadKaart = () => laadSpoorkaart().then(k => (kaart = k));
/** het station waar je nu staat: { s, d } van het dichtstbijzijnde, of null zonder ligging */
export const hier = (x = 0, z = 0, max = 60000) =>
  kaart && STAD.rd ? kaart.bij(STAD.rd[0] + x, STAD.rd[1] - z, max) : null;
/** beginstations: eerst wat er in de buurt ligt, dan de grote van het land */
export function beginpunten() {
  if (!kaart) return [];
  const b = STAD.rd
      ? kaart
          .rond(STAD.rd[0], STAD.rd[1], 40000)
          .slice(0, 8)
          .map(q => ({ ...q.s, d: q.d }))
      : [],
    groot = kaart.stations
      .filter(s => s.t > 1 && !b.some(q => q.i === s.i))
      .sort((p, q) => p.n.localeCompare(q.n, 'nl'));
  return [...b.filter(s => kaart.rechtstreeks(s.i).size), ...groot.filter(s => kaart.rechtstreeks(s.i).size)];
}
const onthoud = new Map();
/** bestemmingen zonder overstap, grote stations en steden voorop en verder op volgorde van reistijd */
export function bestemmingen(van, soort) {
  if (!kaart || van == null || van === '') return [];
  const s = van + (soort || '');
  if (!onthoud.has(s)) {
    const L = [...kaart.rechtstreeks(van, soort)].map(([i, r]) => ({
      ...r,
      vanaf: r.i,
      i,
      n: kaart.stations[i].n,
      t: kaart.stations[i].t,
    }));
    onthoud.set(s, L.filter(r => r.min > 0).sort((a, b) => a.min - b.min).slice(0, 60)); // prettier-ignore
  }
  return onthoud.get(s);
}
/** de rit zelf (vanaf minuut m van de dag): de haltes van de dienst tussen begin en eind, en de weg over het net */
export function ritVan(van, naar, soort, m) {
  const g = bestemmingen(van, soort).find(q => q.i === naar);
  if (!g) return null;
  /* de trein die nu het eerst gaat, niet de avonddienst die toevallig een minuut sneller is */ const n =
      m == null ? null : kaart.trein(+van, naar, soort, m),
    r = n ? { ...n, vanaf: n.i } : g;
  const haltes = r.d.h.slice(r.vanaf, r.j + 1),
    weg = kaart.overHaltes(haltes);
  return weg && { kaart, weg, haltes, soort: r.d.soort, lijn: SOORTNAAM[r.d.soort], eind: kaart.stations[r.d.h.at(-1)].n, min: r.min, stel: stelVan(kaart, r.d), dienst: r.d, vanaf: r.vanaf }; // prettier-ignore
}
const SOORTNAAM = {
  get sprinter() {
    return tekst('trein.sprinter');
  },
  get intercity() {
    return tekst('trein.intercity');
  },
};
/** treintypes voor deze rit: wat er volgens de dienstregeling rijdt voorop, dan de andere die erbij passen */
export const treintypes = r => (r ? [...new Set([r.stel.type, ...typesVan(TYPE[r.stel.type].soort)])] : []);
/** vertrektijd: de eerste trein van deze dienst na minuut m */
export function vertrek(rit, m) {
  const i = rit.vanaf;
  let best = m + 2,
    w = 1e9;
  for (const v of rit.dienst.van) {
    const t = v + rit.dienst.t[2 * i],
      d = (((t - m) % 1440) + 1440) % 1440;
    if (d < w) {
      w = d;
      best = t;
    }
  }
  return best % 1440;
}

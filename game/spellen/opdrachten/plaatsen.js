// Waar een opdracht zich kan afspelen, in elke stad: huizen met een straatnaam, winkels met hun soort, water, haltes en de
// plekken die je kunt ontdekken. Alles komt uit de gegevens van de kaart zelf, dus niets staat per stad vast.
import { json, rand, cls, collide, ground, terrain, overdekt } from '../../engine/kern/core.js';
import { net, nearest, nearSegs, streetAt, FEET } from '../../engine/wereld/net.js';
import { shops } from '../../engine/wereld/shops.js';
import { PLACES, game } from '../game.js';

export const kies = L => L[(Math.random() * L.length) | 0];
export const hussel = L => {
  for (let i = L.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [L[i], L[j]] = [L[j], L[i]];
  }
  return L;
};
export const afst = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export let water = [],
  haltes = [];
json('world')
  .then(w => {
    for (const { p, n } of w.vaar || [])
      for (let i = 0; i < p.length; i += 24) water.push({ x: p[i], z: p[i + 1], naam: n });
    haltes = (w.haltes || []).map(h => ({ naam: h[0], x: h[1], z: -h[2] }));
  })
  .catch(() => {});

const GROND = new Set([2, 3, 4, 5, 6, 9, 10, 11, 13, 14, 15, 16, 20]); // straat, stoep, plein en groen; niet in huizen of water
/** is hier ruimte om te staan, onder de open lucht en niet op een dak */
export const openLucht = (x, z) => {
  const h = ground(x, z).h;
  return h - terrain(x, z) < 2 && !overdekt(x, z, h + 0.5);
};
export const kanStaan = (x, z, r = 0.6) =>
  rand(x, z) > 20 && GROND.has(cls(x, z)) && openLucht(x, z) && !collide({ x, z }, r, ground(x, z).h);
/** de dichtstbijzijnde vrije plek rond (x, z) */
export function vrij(x, z, r = 0.6, R = 14) {
  for (let q = 0; q < R; q += 0.9)
    for (let a = 0; a < 6.28; a += q ? Math.max(0.35, 1.4 / q) : 7) {
      const X = x + Math.cos(a) * q,
        Z = z + Math.sin(a) * q;
      if (kanStaan(X, Z, r)) return { x: X, z: Z };
    }
  return { x, z };
}

/** het punt op stoep of pad bij (x, z); zonder pad in de buurt een stukje naast de rijweg */
export function stoep(x, z) {
  const q = nearest(x, z, FEET, 30);
  if (q) return { x: q.x, z: q.z };
  const w = nearest(x, z, () => true, 60);
  if (!w) return { x, z };
  const l = Math.hypot(x - w.x, z - w.z) || 1,
    o = Math.min(3.5, l);
  return { x: w.x + ((x - w.x) / l) * o, z: w.z + ((z - w.z) / l) * o };
}

const straatNaam = e => net.names[e.n] || '';
/** een willekeurig punt langs een straat met een naam, op `min` tot `max` meter van (x, z) */
function opStraat(x, z, min, max) {
  const L = [];
  for (const e of net.E) {
    if (!e || !e.n || e.k === 1) continue;
    const m = e.p[e.p.length >> 1],
      d = Math.hypot(m[0] - x, m[2] - z);
    if (d >= min && d <= max && straatNaam(e) && rand(m[0], m[2]) > 40 && openLucht(m[0], m[2])) L.push([m, e]);
  }
  if (!L.length) return null;
  const [m, e] = kies(L),
    s = straatNaam(e);
  return { x: m[0], z: m[2], straat: s, naam: `de ${s}` };
}

/** een huis met straat en nummer op die afstand; kent de stad daar geen adressen, dan een punt langs een straat */
export function adres(x, z, min, max, niet = []) {
  const ok = a => {
    const d = Math.hypot(a.x - x, a.z - z);
    return d >= min && d <= max && !niet.some(n => Math.hypot(a.x - n.x, a.z - n.z) < 40);
  };
  const L = (game.addr || []).filter(ok);
  for (let t = 0; t < 12 && L.length; t++) {
    const a = kies(L),
      p = stoep(a.x, a.z);
    if (Math.hypot(p.x - a.x, p.z - a.z) < 40 && rand(p.x, p.z) > 30 && openLucht(p.x, p.z))
      return { x: p.x, z: p.z, straat: a.s, nr: a.n, naam: `${a.s} ${a.n}` };
  }
  for (let t = 0, r = max; t < 4; t++, r *= 1.6) {
    const p = opStraat(x, z, t ? 0 : min, r);
    if (p) return p;
  }
  const s = vrij(x + min, z, 0.6, 40);
  return { ...s, straat: streetAt(s.x, s.z), naam: streetAt(s.x, s.z) || 'daar verderop' };
}

/** welke soort zaak is dit, in gewoon Nederlands */
export const ZAAK = {
  bakker: 'de bakker',
  super: 'de supermarkt',
  eten: 'de eetzaak',
  cafe: 'het café',
  kleding: 'de kledingzaak',
  sport: 'de sportzaak',
  kapper: 'de kapper',
  wonen: 'de woonwinkel',
  drogist: 'de drogist',
  slager: 'de slager',
  bloemen: 'de bloemist',
  boeken: 'de boekhandel',
  dier: 'de dierenwinkel',
  optiek: 'de opticien',
  telecom: 'de telefoonwinkel',
};
/** de winkels waar je buiten voor de deur kunt staan */
export function winkels(x, z, min, max, soorten) {
  const L = [];
  for (const S of shops) {
    if (
      S.leeg ||
      S.echt ||
      S.y > 3 ||
      (S.stijl && /^(gang|noord|eten|ah|boven|onder)$/.test(S.stijl)) ||
      (soorten && !soorten.includes(S.kind))
    )
      continue;
    const p = { x: S.x + S.nx * 2.6, z: S.z + S.nz * 2.6, S, kind: S.kind },
      d = Math.hypot(p.x - x, p.z - z);
    if (d < min || d > max || rand(p.x, p.z) < 30) continue;
    if (!openLucht(p.x, p.z)) continue;
    const s = streetAt(p.x, p.z) || streetAt(S.x + S.nx * 12, S.z + S.nz * 12);
    p.naam = `${ZAAK[S.kind] || 'de winkel'}${s ? ` aan de ${s}` : ''}`;
    p.straat = s;
    L.push(p);
  }
  return hussel(L);
}

/** een herkenbare plek (uit de stad of uit ontdek.js) op die afstand */
export const bekend = (x, z, min, max) =>
  hussel(
    PLACES.filter(p => {
      const d = Math.hypot(p[2] - x, p[3] - z);
      return d >= min && d <= max;
    }).map(p => ({ x: p[2], z: p[3], naam: p[1], straal: p[4] }))
  );

/** een lijn van straat tot straat, als punten om de `stap` meter (voor een rit, een optocht of een kar die wegrolt) */
export function langs(pad, stap) {
  const L = [];
  let rest = stap;
  for (let i = 1; i < pad.length; i++) {
    const [ax, az] = pad[i - 1],
      [bx, bz] = pad[i],
      l = Math.hypot(bx - ax, bz - az);
    while (rest <= l) {
      L.push({ x: ax + ((bx - ax) * rest) / l, z: az + ((bz - az) * rest) / l });
      rest += stap;
    }
    rest -= l;
  }
  const e = pad[pad.length - 1];
  if (e && (!L.length || Math.hypot(e[0] - L.at(-1).x, e[1] - L.at(-1).z) > stap * 0.4)) L.push({ x: e[0], z: e[1] });
  return L;
}
/** de richting in woorden */
export const windstreek = (dx, dz) =>
  [
    'het oosten',
    'het noordoosten',
    'het noorden',
    'het noordwesten',
    'het westen',
    'het zuidwesten',
    'het zuiden',
    'het zuidoosten',
  ][Math.round(Math.atan2(-dz, dx) / (Math.PI / 4) + 8) % 8];
export const meters = d =>
  d < 950 ? `${Math.round(d / 10) * 10} meter` : `${(d / 1000).toFixed(1).replace('.', ',')} kilometer`;
/** water om eenden heen te brengen of bij te staan */
export function waterBij(x, z, min, max) {
  const L = water.filter(w => {
    const d = Math.hypot(w.x - x, w.z - z);
    return d >= min && d <= max;
  });
  const naar = (tx, tz) => {
    const q = nearest(tx, tz, () => true, 60);
    return q ? { x: q.x, z: q.z, naam: 'het water' } : null;
  };
  if (L.length) {
    const w = kies(L),
      p = naar(w.x, w.z);
    if (p) return { ...p, naam: w.naam || 'het water' };
  }
  for (let r = min; r < max; r += 15)
    for (let a = 0; a < 6.28; a += 0.3) {
      const X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r;
      if (cls(X, Z) === 17) {
        const q = nearest(X, Z, () => true, 40);
        if (q) return { x: q.x, z: q.z, naam: 'de sloot' };
      }
    }
  return null;
}
export { nearSegs };

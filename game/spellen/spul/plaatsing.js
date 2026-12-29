// Waar losse voorwerpen staan: per tegel afgeleid van wat de kaart weet (grondsoort, winkels, bankjes, prullenbakken, speelplekken).
// Dezelfde plek krijgt altijd hetzelfde. Een stad zet er zelf iets bij met `spul` in stad.json: [[soort, x, z, richting], …].
import { CLS, cls, collide, deck, elk, ground, hash2, rand } from '../../engine/kern/core.js';
import { STAD, INGERICHT, inGat } from '../../engine/kern/stad.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { poles } from '../../engine/wereld/props.js';
import { shops } from '../../engine/wereld/shops.js';
import { plekken as kramen } from '../../engine/wereld/markt.js';
import { raster, zetNeer } from '../../engine/leven/spul/spul.js';

const PI = Math.PI,
  { grass, yard, plaza, tiles, paved, sand, sport, forest, footasphalt, asphalt, brick, driveway } = CLS,
  STAP = new Set([grass, yard, plaza, tiles, paved, sand, sport, forest, footasphalt]), // hier mag iets liggen
  RIJ = new Set([asphalt, brick, CLS.cycle, CLS.cyclebrick, CLS.parking, CLS.track, CLS.water, CLS.building, CLS.none]);
const kies = (L, r) => L[Math.min(L.length - 1, (r * L.length) | 0)];

/** Vrije plek: geen muur, boom, paal of ander voorwerp, en rondom geen rijbaan, spoor of water */
export function plekVrij(x, z, r = 0.4, marge = 0.8) {
  if (!STAP.has(cls(x, z)) || deck(x, z) !== null || rand(x, z) < 15) return false;
  for (let k = 0; k < 6; k++)
    if (RIJ.has(cls(x + Math.cos(k * 1.047) * (r + marge), z + Math.sin(k * 1.047) * (r + marge)))) return false;
  const y = ground(x, z).h;
  if (collide({ x, z }, r + 0.15, y)) return false;
  let vrij = true;
  treeHash.near(x, z, 2, t => {
    if (Math.hypot(t.x - x, t.z - z) < t.r + r + 0.1) vrij = false;
  });
  poles.near(x, z, 3, p => {
    if (!p.kapot && Math.hypot(p.x - x, p.z - z) < p.r + r + 0.1) vrij = false;
  });
  raster.near(x, z, 2, o => {
    if (Math.hypot(o.x - x, o.z - z) < Math.max(o.s.maat[0], o.s.maat[2]) + r) vrij = false;
  });
  return vrij;
}

// ---- vaste punten van de hele stad, één keer per tegel op een rij gezet
let perTegel = null;
const sleutelVan = (x, z) => Math.floor(x / 250) * 10000 + Math.floor(-z / 250);
function punten(t) {
  if (!perTegel) {
    perTegel = new Map();
    const erbij = (soort, x, z, h, i) => {
      const k = sleutelVan(x, z),
        L = perTegel.get(k) || perTegel.set(k, []).get(k);
      L.push([soort, x, z, h, i]);
    };
    for (const n of ['bank', 'prullenbak', 'container', 'speel']) elk(n, (x, y, z, h, i) => erbij(n, x, z, h, i));
    for (const S of shops) erbij('winkel', S.x + S.nx, S.z + S.nz, 0, S);
    kramen().forEach(([, x, z, h], i) => erbij('kraam', x, z, h, i));
    for (const [id, x, z, h = 0] of STAD.spul || []) erbij('eigen', x, z, h, id);
  }
  return perTegel.get(t.ix * 10000 + t.iy) || [];
}

const BIJ_WINKEL = {
    super: ['winkelwagen', 'krat', 'winkelwagen', 'doos'],
    bloemen: ['plantenpot', 'plantenpot', 'emmer', 'gieter'],
    speelgoed: ['ballon', 'strandbal', 'ballon', 'skateboard'],
    sport: ['voetbal', 'basketbal', 'tennisbal', 'skateboard'],
    cafe: ['krat', 'stoepbord', 'bezem'],
    snack: ['blikje', 'stoepbord', 'doos'],
    eten: ['krat', 'stoepbord', 'plantenpot'],
    bakker: ['stoepbord', 'krat', 'bezem'],
  },
  BIJ_ALLE = ['stoepbord', 'doos', 'stoepbord', 'bezem', 'plantenpot', 'paraplu'],
  TUIN = [
    'kabouter',
    'plantenpot',
    'gieter',
    'emmer',
    'voetbal',
    'laars',
    'plantenpot',
    'badeend',
    'strandbal',
    'bezem',
    'tennisbal',
    'kabouter',
    'skateboard',
    'schep',
  ],
  PARK = ['voetbal', 'frisbee', 'tennisbal', 'blikje', 'strandbal', 'fles', 'laars', 'ballon'],
  STOEP = ['blikje', 'fles', 'pion', 'doos', 'ballon', 'paraplu', 'blikje', 'skateboard'];

/** rond een vast punt: probeer een paar plekken tot er een vrij is */
function rondom(t, id, x, z, d, zaad, r = 0.3, h) {
  for (let k = 0; k < 5; k++) {
    const a = (hash2(zaad, 71) + k * 0.23) * 2 * PI,
      px = x + Math.cos(a) * d,
      pz = z + Math.sin(a) * d;
    if (plekVrij(px, pz, r, 0.4)) return zetNeer(id, px, pz, h ?? hash2(zaad, 5) * 6.28, { tegel: t });
  }
  return null;
}
function bijPunt(t, [n, x, z, h, i]) {
  if (n === 'eigen') return void zetNeer(i, x, z, h, { tegel: t });
  const zaad = (x * 13 + z * 7) | 0,
    u = hash2(zaad, 3),
    w = hash2(zaad, 19);
  if (n === 'winkel') {
    if (u > 0.55) return;
    const L = BIJ_WINKEL[i.kind],
      id = L && w < 0.7 ? kies(L, w / 0.7) : kies(BIJ_ALLE, w),
      kant = u < 0.27 ? 1 : -1,
      zij = kant * Math.min(i.w / 2 + 0.4, 2.7); // naast de deur, nooit ervoor
    for (const uit of [0.6, 1.3, 2]) {
      const px = x + i.tx * zij + i.nx * uit,
        pz = z + i.tz * zij + i.nz * uit;
      if (!plekVrij(px, pz, 0.35, 0.3)) continue;
      zetNeer(id, px, pz, Math.atan2(-i.nz, i.nx), { tegel: t });
      break;
    }
  } else if (n === 'kraam') {
    for (const [k, id] of ['pompoen', 'kool', 'krat'].entries())
      if (hash2(zaad, k + 40) < 0.65) rondom(t, id, x, z, 2 + k * 0.25, zaad + k * 31);
  } else if (n === 'bank') {
    if (u < 0.3) rondom(t, kies(['blikje', 'fles', 'blikje', 'paraplu', 'tennisbal', 'frisbee'], w), x, z, 1.1, zaad);
  } else if (n === 'prullenbak') {
    if (u < 0.45) rondom(t, w < 0.55 ? 'blikje' : w < 0.8 ? 'fles' : 'vuilniszak', x, z, 0.95, zaad);
  } else if (n === 'container') {
    if (u < 0.7) rondom(t, kies(['doos', 'vuilniszak', 'autoband', 'krat', 'pallet', 'doos'], w), x, z, 1.7, zaad);
    if (w < 0.4) rondom(t, 'doos', x, z, 1.9, zaad + 9);
  } else if (n === 'speel') {
    if (u < 0.75)
      rondom(t, kies(['voetbal', 'emmer', 'strandbal', 'schep', 'basketbal', 'skateboard'], w), x, z, 2.4, zaad);
    if (w < 0.35) rondom(t, 'emmer', x, z, 3, zaad + 5);
  }
}

/** ligt er rondom binnen r alleen grond uit deze soorten? */
const open = (x, z, r, S) => {
  for (let k = 0; k < 10; k++) if (!S.has(cls(x + Math.cos(k * 0.628) * r, z + Math.sin(k * 0.628) * r))) return false;
  return !collide({ x, z }, 2, ground(x, z).h);
};
const VELD = new Set([sport]),
  WEI = new Set([grass]);
/** twee doeltjes tegenover elkaar met een bal ertussen, op een sportveld of anders op een open grasveld */
function veldje(t, x, z, h, half) {
  const c = Math.cos(h),
    s = -Math.sin(h);
  let n = 0;
  for (const k of [1, -1]) {
    const gx = x + c * half * k,
      gz = z + s * half * k;
    if (!plekVrij(gx, gz, 1.2, 0)) continue;
    // de open kant (+x van het model) kijkt naar het midden
    zetNeer('doeltje', gx, gz, h + (k > 0 ? PI : 0), { tegel: t });
    n++;
  }
  if (n) zetNeer('voetbal', x + 0.2, z, 0, { tegel: t });
  return n > 0;
}

/** alles voor één tegel, in stukjes */
export function* vulTegel(t) {
  const X0 = t.ix * 250,
    Z0 = -(t.iy + 1) * 250,
    H = (a, b) => hash2(t.ix * 531 + a, t.iy * 977 + b);
  for (const [k, p] of punten(t).entries()) {
    bijPunt(t, p);
    if (k % 6 === 5) yield;
  }
  yield;
  // veldjes
  let velden = 0;
  for (let k = 0; k < 26 && velden < 2; k++) {
    const x = X0 + 15 + H(k, 1) * 220,
      z = Z0 + 15 + H(k, 2) * 220,
      c = cls(x, z);
    if (k % 6 === 5) yield;
    if (c === sport ? !open(x, z, 9, VELD) : c !== grass || k < 16 || velden || !open(x, z, 9, WEI)) continue;
    if (veldje(t, x, z, H(k, 3) * PI, 7.5)) velden++;
  }
  yield;
  // een rijtje pionnen op een open stuk stoep of plein
  for (let k = 0, n = 0; k < 24 && n < 2; k++) {
    const x = X0 + 10 + H(k, 11) * 230,
      z = Z0 + 10 + H(k, 12) * 230,
      c = cls(x, z);
    if (!(c === plaza || c === tiles || c === paved || c === sport)) continue;
    const a = H(k, 13) * PI,
      dx = Math.cos(a) * 1.5,
      dz = Math.sin(a) * 1.5,
      L = [];
    for (let j = 0; j < 5; j++) if (plekVrij(x + dx * j, z + dz * j, 0.25, 0.5)) L.push(j);
    if (L.length < 4) continue;
    for (const j of L) zetNeer('pion', x + dx * j, z + dz * j, a, { tegel: t });
    n++;
  }
  yield;
  // de rest: een ruim raster met om de zoveel plekken iets dat daar past
  const M = 7.5;
  for (let i = 0; i < 250 / M; i++) {
    if (i % 3 === 0) yield;
    for (let j = 0; j < 250 / M; j++) {
      const u = H(i * 7 + 100, j * 3),
        x = X0 + (i + H(i, j + 200)) * M,
        z = Z0 + (j + H(i + 300, j)) * M,
        c = cls(x, z),
        w = H(i + 60, j + 90),
        h = w * 60;
      const kans =
        c === yard
          ? 0.17
          : c === grass
            ? 0.035
            : c === sand
              ? 0.3
              : c === sport
                ? 0.03
                : c === forest
                  ? 0.01
                  : STAP.has(c)
                    ? 0.05
                    : 0;
      if (u > kans || inGat(INGERICHT, x, z)) continue;
      if (c === yard) {
        // tuin aan de straatkant: kliko's; verderop tuinspul
        const straat = [0, 1, 2, 3].some(k => {
          const q = cls(x + Math.cos((k * PI) / 2) * 4, z + Math.sin((k * PI) / 2) * 4);
          return q === tiles || q === driveway || q === brick;
        });
        if (straat && w < 0.6) {
          const a = Math.round(h) * (PI / 2);
          for (const s of [-0.34, 0.34])
            if (plekVrij(x + Math.sin(a) * s, z + Math.cos(a) * s, 0.3, 0.2))
              zetNeer('kliko', x + Math.sin(a) * s, z + Math.cos(a) * s, a, {
                tegel: t,
                kleur: s < 0 ? [0.1, 0.105, 0.11] : [0.03, 0.16, 0.06],
              });
          continue;
        }
      }
      if (!plekVrij(x, z, 0.3, 0.6)) continue;
      const id =
        c === yard
          ? kies(TUIN, w)
          : c === sand
            ? kies(['emmer', 'schep', 'strandbal', 'emmer'], w)
            : c === sport
              ? kies(['voetbal', 'basketbal', 'pion', 'tennisbal'], w)
              : c === grass || c === forest
                ? kies(PARK, w)
                : kies(STOEP, w);
      zetNeer(id, x, z, h, { tegel: t });
    }
  }
}

// Waar iets te lezen hangt of staat. Alles volgt uit de kaart (lampen, bankjes, haltes, winkels, voordeuren en paden) en uit vaste getallen per plek, dus elke stad heeft het en alles blijft op zijn plaats.
import { G, Hash, plekken, elk, hash2, ground, cls, terrain, tegelOp, collide, rand } from '../../engine/kern/core.js';
import { net, nearest, FEET } from '../../engine/wereld/net.js';
import { shops } from '../../engine/wereld/shops.js';
import { START } from '../../engine/speler/player.js';
import { STAD } from '../../engine/kern/stad.js';
import nl from './taal/nl.js';
import { vulTekst } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';
import { EIGEN_TEKST } from './eigen.js';

/** alles wat er te lezen is: { s: soort, x, y, z, h: kant waar de tekst naartoe wijst, t: nummer in TEKSTEN, klaar } */
export const borden = new Hash(16);
/** alle teksten op volgorde van de tekenplaat: [soort, () => tekst of [kop, regel] in de taal van de speler, de vaste Nederlandse tekst: daaraan
 * herkent de voortgang wat je las, in elke taal] */
export const TEKSTEN = [];
const vanaf = {},
  gebruikt = new Map(),
  aantal = {};
/** bij een verbod staat de kop voor de | */
const knip = q => (q.includes('|') ? q.split('|') : q);
/** `vul` geeft per regel wat er ingevuld wordt */
const erbij = (soort, sleutel, bron, vul = () => null) => {
  vanaf[soort] = [TEKSTEN.length, bron.length];
  bron.forEach((q, i) => {
    const maak = (r, streken) => {
      const v = vul(i, streken);
      return knip(v ? vulTekst(r, v) : r);
    };
    TEKSTEN.push([
      soort.split(':')[0],
      () => maak(tekst.lijst(`hangt.${sleutel}`)[i] ?? q, tekst.lijst('streek')),
      String(maak(q, nl.streek)),
    ]);
  });
};
export const soortenHier = () => Object.keys(aantal);

/** een tekst van deze soort die hier in de buurt nog niet hangt */
function kies(soort, x, z, lot, apart = 380) {
  const [a, n] = vanaf[soort],
    s = (lot * n) | 0;
  for (let i = 0; i < n; i++) {
    const t = a + ((s + i * 7) % n),
      G_ = gebruikt.get(t) || [];
    if (i < n - 1 && G_.some(q => Math.hypot(q[0] - x, q[1] - z) < apart)) continue;
    G_.push([x, z]);
    gebruikt.set(t, G_);
    return t;
  }
  return a + s;
}
const ver = (soort, x, z, r) => {
  let ok = true;
  borden.near(x, z, r, o => {
    if (o.s === soort && Math.hypot(o.x - x, o.z - z) < r) ok = false;
  });
  return ok;
};
function zet(s, x, z, h, t, o = {}) {
  aantal[s] = (aantal[s] || 0) + 1;
  borden.add({ s, x, z, h, t, klaar: false, ...o });
}

const HORECA = new Set(['cafe', 'eten']);
function opPalen() {
  elk('lamp', (x, y, z, h, i) => {
    if (hash2(i, 71) > 0.14 || rand(x, z) < 0 || !ver('briefje', x, z, 60)) return;
    zet('briefje', x, z, h + (hash2(i, 72) < 0.5 ? 1.57 : -1.57), kies('briefje', x, z, hash2(i, 73)), {
      y,
      lamp: true,
    });
  });
  elk('bank', (x, y, z, h, i) => {
    if (hash2(i, 74) > 0.34 || rand(x, z) < 0 || !ver('bank', x, z, 25)) return;
    zet('bank', x, z, h, kies('bank', x, z, hash2(i, 75), 260), { y });
  });
  elk('abri', (x, y, z, h, i) => {
    if (hash2(i, 76) < 0.85) zet('halte', x, z, h, kies('halte', x, z, hash2(i, 77), 500), { y });
  });
}
function opStoep() {
  for (const S of shops) {
    if (S.leeg || hash2(S.i, 78) > 0.65 || !ver('krijt', S.x, S.z, 14)) continue;
    const eigen = HORECA.has(S.kind) ? 'krijt:horeca' : `krijt:${S.kind}`,
      soort = vanaf[eigen] && hash2(S.i, 79) < 0.75 ? eigen : 'krijt:overal',
      kant = (S.deur ?? S.w / 2) > S.w / 2 ? -1 : 1,
      o = kant * Math.max(0.5, S.w / 2 - 0.55);
    zet(
      'krijt',
      S.x + S.nx * 1.15 + S.tx * o,
      S.z + S.nz * 1.15 + S.tz * o,
      Math.atan2(-S.nz, S.nx),
      kies(soort, S.x, S.z, hash2(S.i, 80), 300),
      {
        y: S.y,
        los: true,
      }
    );
  }
}
/** paaltjes naast paden: een verbod of een steen met een plaatje. Zonder lantaarnpalen hangen hier ook de briefjes */
function langsPaden() {
  const geenLamp = plekken('lamp').length < 40;
  for (const e of net.E) {
    if (!e || e.L < 26 || !(e.k >= 8 || (geenLamp && (e.k === 4 || e.k === 5)))) continue;
    const r = hash2(e.i, 81),
      s = r < 0.09 ? 'verboden' : r < 0.17 ? 'plaquette' : geenLamp && r < 0.45 ? 'briefje' : null;
    if (!s) continue;
    const j = Math.max(1, (e.p.length * (0.3 + 0.4 * hash2(e.i, 82))) | 0),
      a = e.p[j - 1],
      b = e.p[j],
      l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
      kant = hash2(e.i, 83) < 0.5 ? 1 : -1,
      nx = (-(b[2] - a[2]) / l) * kant,
      nz = ((b[0] - a[0]) / l) * kant,
      x = (a[0] + b[0]) / 2,
      z = (a[2] + b[2]) / 2,
      o = Math.min(3.2, Math.max(1.5, (b[3] || 1.2) + 0.35));
    if (rand(x, z) < 5 || !ver(s, x, z, s === 'briefje' ? 60 : 110)) continue;
    zet(s, x + nx * o, z + nz * o, Math.atan2(nz, -nx), kies(s, x, z, hash2(e.i, 84)), {
      los: true,
      pad: true,
      ander: [x - nx * o, z - nz * o],
    });
  }
}
/** een bordje naast een voordeur; de deuren komen binnen terwijl je loopt (deuren.js) */
export function bijDeur(x, y, z, h, lot) {
  if (lot > 0.16 || !ver('voordeur', x, z, 28)) return;
  zet('voordeur', x, z, h, kies('voordeur', x, z, (lot * 97) % 1, 240), { y });
}

/** drie briefjes die naar elkaar verwijzen: het eerste vlak bij het begin, de tekst volgt uit waar ze hangen */
export const spoor = [];
function hangSpoor() {
  const lampen = [];
  elk('lamp', (x, y, z, h, i) => {
    if (rand(x, z) > 20 && Math.hypot(x - START[0], z - START[1]) < 700) lampen.push({ x, y, z, h, i });
  });
  let van = { x: START[0], z: START[1] };
  for (const [min, max] of [
    [18, 90],
    [70, 190],
    [90, 260],
  ]) {
    const K = lampen
      .filter(l => {
        const d = Math.hypot(l.x - van.x, l.z - van.z);
        return d > min && d < max && !spoor.includes(l) && kaartGoed(l.x, l.z);
      })
      .sort((a, b) => hash2(a.i, 85) - hash2(b.i, 85));
    if (!K.length) return (spoor.length = 0);
    spoor.push((van = K[0]));
  }
  const wijs = (a, b, streken) => {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    return {
      streek: streken[Math.round(Math.atan2(dz, dx) / 0.7854 + 8) % 8],
      m: Math.round(Math.hypot(dx, dz) / 7.5) * 10,
    };
  };
  const [a, b, c] = spoor;
  erbij('briefje:spoor', 'spoor', nl.hangt.spoor, (i, L) => (i === 0 ? wijs(a, b, L) : i === 1 ? wijs(b, c, L) : null));
  spoor.forEach((l, i) => {
    // hangt hier al een gewoon briefje, dan maakt dat plaats
    borden.near(l.x, l.z, 1, o => {
      if (o.s === 'briefje' && Math.hypot(o.x - l.x, o.z - l.z) < 0.5) o.weg = true;
    });
    borden.add({
      s: 'briefje',
      x: l.x,
      y: l.y,
      z: l.z,
      h: l.h + 1.57,
      t: vanaf['briefje:spoor'][0] + i,
      spoor: i + 1,
      lamp: true,
      klaar: false,
    });
  });
}
const kaartGoed = (x, z) => !!nearest(x, z, FEET, 14);

function eigenTeksten() {
  if (!EIGEN_TEKST.length) return;
  const a = TEKSTEN.length;
  for (const [plek, s, t, n = 0] of EIGEN_TEKST)
    TEKSTEN.push(typeof t === 'function' ? [s, t, `${plek} ${s} ${n}`] : [s, () => t, String(t)]);
  EIGEN_TEKST.forEach(([plek, s, , n = 0], i) => {
    const P = Array.isArray(plek) ? plek : (STAD.plekken || []).find(p => p[0] === plek)?.slice(2);
    if (!P) return;
    const hoek = hash2(i, 86) * 6.28 + n * 2.1,
      q = nearest(P[0] + Math.cos(hoek) * (4 + n * 9), P[1] + Math.sin(hoek) * (4 + n * 9), FEET, 60);
    if (!q) return;
    const r = 1.7,
      nx = Math.cos(q.h + 1.57),
      nz = -Math.sin(q.h + 1.57);
    zet(s, q.x + nx * r, q.z + nz * r, Math.atan2(nz, -nx), a + i, {
      los: true,
      pad: true,
      ander: [q.x - nx * r, q.z - nz * r],
      eigen: true,
    });
  });
}

/** ligt de grond er, dan pas is te zien of een paaltje daar kan staan; geeft false als het hier niets wordt */
const GOED = new Set([5, 6, 10, 13, 14, 15, 16, 23]);
function past(x, z) {
  const g = ground(x, z);
  return GOED.has(cls(x, z)) && Math.abs(g.h - terrain(x, z)) < 1.2 && !collide({ x, z }, 0.28, g.h);
}
export function maakKlaar(o) {
  if (o.klaar) return !o.weg;
  if (!tegelOp(o.x, o.z)) return false;
  o.klaar = true;
  if (o.pad && !past(o.x, o.z)) {
    if (past(...o.ander)) {
      const [x, z] = o.ander;
      borden.del(o);
      Object.assign(o, { x, z, h: o.h + Math.PI });
      borden.add(o);
    } else o.weg = true;
  }
  if (o.s === 'krijt' && collide({ x: o.x, z: o.z }, 0.2, ground(o.x, o.z, (o.y ?? 0) + 1).h)) o.weg = true;
  if (o.los) o.y = ground(o.x, o.z, (o.y ?? 20) + 1).h;
  return !o.weg;
}

/** tijdens het laden: alles een plek geven. De voordeuren komen later, als de panden er zijn */
export function hangOp() {
  for (const k in nl.hangt)
    if (k === 'krijt') for (const w in nl.hangt.krijt) erbij('krijt:' + w, 'krijt.' + w, nl.hangt.krijt[w]);
    else if (k !== 'spoor') erbij(k, k, nl.hangt[k]);
  opPalen();
  opStoep();
  langsPaden();
  hangSpoor();
  eigenTeksten();
  aantal.voordeur = 1;
  G.leesborden = borden; // voor de test
}

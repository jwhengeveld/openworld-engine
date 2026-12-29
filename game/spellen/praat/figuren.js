// Waar de vaste figuren staan (uit de gegevens van de stad) en hoe ze getekend worden. Ze staan niet in de lijsten van de engine,
// zodat ze niet weglopen of bij regen verdwijnen; tekenen gaat via de haak 'teken' in praat.js.
import { G, ground, kaartKlas, cls, tegelOp, CLS, collide, hash2, plekken, clamp } from '../../engine/kern/core.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { STAD, STAD_ID } from '../../engine/kern/stad.js';
import { nearest, FEET } from '../../engine/wereld/net.js';
import { shops } from '../../engine/wereld/shops.js';
import { stalls, seated } from '../../engine/leven/life.js';
import { outfit, drawHuman } from '../../engine/leven/actors.js';
import { START, pl } from '../../engine/speler/player.js';
import { FIGUREN } from './gesprekken.js';
import { BUURT } from './buurt.js';

export const figuren = [];
/** vaste getallen per stad, zodat iedereen elke keer op dezelfde plek staat */
const zaad = [...STAD_ID].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
export const lot = (i, j = 0) => hash2((zaad % 1000) + i, j);
const ligt = (p, x, z) => Math.hypot(p.x - x, p.z - z);
/** kijkrichting van (x, z) naar (tx, tz), zoals de engine die rekent */
export const kijk = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);

/** een stoep of voetpad in de buurt van (x, z); null als er niets is */
export function stoep(x, z, r = 60) {
  const q = nearest(x, z, FEET, r);
  return q ? { x: q.x, z: q.z, h: q.h } : null;
}
/** het dichtstbijzijnde water vanaf het beginpunt: de kant waar je staat */
export function waterkant(i = 0) {
  let gevonden = 0;
  for (let r = 14; r < 900; r += 9)
    for (let k = 0, n = Math.max(12, (r / 6) | 0); k < n; k++) {
      const a = (k / n) * 6.283 + lot(3, 1) * 6,
        x = START[0] + Math.cos(a) * r,
        z = START[1] + Math.sin(a) * r;
      if (kaartKlas(x, z) !== 17 || kaartKlas(x + 3, z) !== 17 || kaartKlas(x, z + 3) !== 17) continue;
      for (let s = 1; s < 30; s += 0.8) {
        const X = x - Math.cos(a) * s,
          Z = z - Math.sin(a) * s;
        if (kaartKlas(X, Z) !== 17) {
          if (gevonden++ < i * 5) break;
          return { x: x - Math.cos(a) * (s + 1.2), z: z - Math.sin(a) * (s + 1.2), h: kijk(X, Z, x, z) };
        }
      }
    }
  return null;
}
/** een stuk gras waar je iemand met een hond verwacht */
export function gras(i = 0) {
  for (let r = 20; r < 700; r += 14)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 6.283 + lot(5, i) * 6,
        x = START[0] + Math.cos(a) * r,
        z = START[1] + Math.sin(a) * r;
      if (
        kaartKlas(x, z) === 10 &&
        kaartKlas(x + 5, z) === 10 &&
        kaartKlas(x - 5, z) === 10 &&
        kaartKlas(x, z + 5) === 10
      )
        return { x, z, h: a };
    }
  return null;
}
/** bankjes op volgorde van afstand tot het beginpunt, zonder de bankjes waar al iemand zit */
export function bankjes() {
  const B = plekken('bank'),
    L = [];
  for (let i = 0; i < B.length; i += 5) {
    const x = B[i],
      y = B[i + 1],
      z = B[i + 2];
    if (seated.some(s => s.pose === 3 && Math.abs(s.x - x) < 1.2 && Math.abs(s.z - z) < 1.2)) continue;
    L.push({ i: i / 5, x, y, z, h: B[i + 3], d: Math.hypot(x - START[0], z - START[1]) });
  }
  return L.sort((a, b) => a.d - b.d);
}
export function haltes() {
  const A = plekken('abri'),
    L = [];
  for (let i = 0; i < A.length; i += 5) L.push({ x: A[i], y: A[i + 1], z: A[i + 2], h: A[i + 3] });
  return L;
}
/** voor de deur van de dichtstbijzijnde winkel van deze soort, een stapje opzij */
export function winkelBij(kinds, x = START[0], z = START[1], opzij = 1.3) {
  let b = null,
    bd = 1e9;
  for (const S of shops)
    if (kinds.includes(S.kind)) {
      const d = Math.hypot(S.x - x, S.z - z);
      if (d < bd) {
        bd = d;
        b = S;
      }
    }
  return b
    ? { x: b.x + b.nx * 1.6 + b.tx * opzij, z: b.z + b.nz * 1.6 + b.tz * opzij, h: kijk(0, 0, b.nx, b.nz), winkel: b }
    : null;
}
/** als er niets passends is: ergens op de stoep in de buurt van het begin, per figuur een andere kant op */
function ergens(i, vrijVan = () => true) {
  for (let t = 0; t < 14; t++) {
    const a = (i * 2.4 + t * 0.8 + lot(i, 2) * 2) % 6.283,
      r = 28 + i * 9 + t * 7,
      q = stoep(START[0] + Math.cos(a) * r, START[1] + Math.sin(a) * r, 40);
    if (q && vrijVan(q)) return q;
  }
  return { x: START[0] + 8 + i * 2, z: START[1] + 4, h: 0 };
}

/** vlak naast een lantaarnpaal, op [a, b] meter van het begin */
function bijLamp(a, b) {
  const L = plekken('lamp');
  let beste = null,
    laagst = 2;
  for (let i = 0; i < L.length; i += 5) {
    const d = Math.hypot(L[i] - START[0], L[i + 2] - START[1]),
      k = lot(i / 5, 11);
    if (d > a && d < b && k < laagst) {
      laagst = k;
      beste = { x: L[i] + 1.1, z: L[i + 2] + 0.6 };
    }
  }
  return beste ? { ...beste, h: kijk(beste.x, beste.z, beste.x - 1.1, beste.z - 0.6) } : null;
}
/** het dichtstbijzijnde parkeervak, aan de rand ervan */
function parkeerplek() {
  for (let r = 50; r < 420; r += 7)
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * 6.283 + lot(8, 1) * 6,
        x = START[0] + Math.cos(a) * r,
        z = START[1] + Math.sin(a) * r;
      if (kaartKlas(x, z) === CLS.parking) return stoep(x, z, 14) || { x, z, h: a };
    }
  return null;
}

function anker(id, i) {
  if (id === 'koopman')
    return (
      (STAD.markt && stalls[0]
        ? { x: stalls[0].x - Math.sin(stalls[0].h) * 3.4, z: stalls[0].z - Math.cos(stalls[0].h) * 3.4, h: stalls[0].h }
        : null) || winkelBij(['super', 'winkel'], START[0], START[1], 3.2)
    );
  if (id === 'bakker') return winkelBij(['bakker']) || winkelBij(['eten', 'cafe']);
  if (id === 'visser') return waterkant();
  if (id === 'meeuw') {
    const w = waterkant();
    if (!w) return null;
    const t = { x: w.x + Math.sin(w.h) * 4, z: w.z + Math.cos(w.h) * 4, h: w.h + 1.8 };
    return kaartKlas(t.x, t.z) === 17 ? { x: w.x, z: w.z + 2, h: w.h } : t;
  }
  if (id === 'wachter') {
    const L = haltes().sort((a, b) => ligt(a, ...START) - ligt(b, ...START)),
      q = L[0];
    if (q)
      return {
        x: q.x + Math.cos(q.h) * 2.1 + Math.sin(q.h) * 0.5,
        z: q.z - Math.sin(q.h) * 2.1 + Math.cos(q.h) * 0.5,
        h: q.h - Math.PI / 2,
      };
    return null;
  }
  if (id === 'oma') {
    const L = bankjes(),
      b = L[Math.min(L.length - 1, 1)];
    if (b) {
      const a = b.h;
      return {
        x: b.x + Math.sin(a) * 0.35 - Math.cos(a) * 0.02,
        z: b.z + Math.cos(a) * 0.35 + Math.sin(a) * 0.02,
        h: a,
        y: b.y - 0.4,
        vast: true,
      };
    }
    return null;
  }
  if (id === 'hondenbaas') return gras(1);
  if (id === 'kind') {
    const L = bankjes(),
      b = L[Math.min(L.length - 1, 5)];
    return b ? stoep(b.x + 2, b.z + 1, 25) : null;
  }
  if (id === 'postbode') {
    const q = willekeurig(70, 180);
    return q;
  }
  if (id === 'muzikant') {
    const q = winkelBij(['kleding', 'warenhuis', 'winkel', 'boeken'], START[0] + 40, START[1] + 30, -2.6);
    return q;
  }
  if (id === 'toerist') return stoep(START[0] + 30, START[1] - 24, 80);
  if (id === 'dichter') {
    // zit op een bankje, net als mevrouw Bakema, maar verderop
    const L = bankjes(),
      b = L[Math.min(L.length - 1, 9)];
    return b && L.length > 3
      ? { x: b.x + Math.sin(b.h) * 0.35, z: b.z + Math.cos(b.h) * 0.35, h: b.h, y: b.y - 0.4, vast: true }
      : null;
  }
  if (id === 'teller') return bijLamp(50, 190);
  if (id === 'plekhouder') return parkeerplek();
  if (id === 'gids') {
    const p = (STAD.plekken || []).filter(q => ligt({ x: q[2], z: q[3] }, ...START) > 40)[0];
    return p ? stoep(p[2], p[3], 80) : null;
  }
  return null;
}
/** een stoepplek op [a, b] meter van de speler of het begin (voor wie verdwaald is) */
export function willekeurig(a, b, x = pl.x ?? START[0], z = pl.z ?? START[1]) {
  for (let t = 0; t < 14; t++) {
    const h = Math.random() * 6.283,
      r = a + Math.random() * (b - a),
      q = stoep(x + Math.cos(h) * r, z + Math.sin(h) * r, 40);
    if (q && !collide({ x: q.x, z: q.z }, 0.4, ground(q.x, q.z).h)) return q;
  }
  return null;
}

export function maakFiguur(id, i, def = FIGUREN[id]) {
  const h = { ...outfit(), x: 0, y: 0, z: 0, h: 0, ph: i * 3.7, v: 0, L: [] };
  if (def.fig) h.fig = def.fig;
  if (def.jas) h.t1 = [...def.jas, 0.93];
  if (def.hond) {
    h.dog = { t: 1, s: 0.85, c: [0.55, 0.4, 0.22] };
    h.sp = 1;
  }
  return { id, def, h, i, q: null, gezet: false, weg: false, groet: false, spring: 0 };
}
export function bouwFiguren() {
  Object.keys(FIGUREN).forEach((id, i) => {
    figuren.push(maakFiguur(id, i));
  });
}
/** pas zoeken als de speler in de buurt van de stad is (dan zijn markt, muren en hoogtes er) */
export function zetFiguur(f, q = null) {
  // niet met zijn tweeën op dezelfde stoep: wie later komt, zoekt een andere plek
  const alleen = p => !figuren.some(o => o !== f && o.q && !o.def.vogel && Math.hypot(o.q.x - p.x, o.q.z - p.z) < 16);
  let a = q || anker(f.id, f.i);
  if (!a || (!q && f.id in BUURT && !a.vast && !alleen(a))) a = ergens(f.i, alleen);
  f.q = a;
  Object.assign(f.h, { x: a.x, z: a.z, h: a.h, y: a.y ?? ground(a.x, a.z).h });
  f.gezet = !q ? false : true;
  return a;
}
export function inUren(def, uur) {
  const [a, b] = def.uren || [0, 24];
  return a < b ? uur >= a && uur < b : uur >= a || uur < b;
}
/** kan hier iemand staan zonder in een struik, boom, muur of het water te verdwijnen? */
function vrij(x, z) {
  const c = cls(x, z);
  if (c === CLS.shrub || c === CLS.water || c === CLS.building) return false;
  const S = tegelOp(x, z)?.struik || [];
  for (let i = 0; i < S.length; i += 5) if (Math.abs(S[i] - x) < 1.3 && Math.abs(S[i + 2] - z) < 1.3) return false;
  let boom = false;
  treeHash.near(x, z, 2.2, t => {
    if (!t.kapot && Math.hypot(t.x - x, t.z - z) < 2.2) boom = true;
  });
  if (boom) return false;
  const p = { x, z };
  collide(p, 0.5, ground(x, z).h);
  return Math.hypot(p.x - x, p.z - z) < 0.05;
}
/** de kant op waar binnen 2,5 meter water is, of null */
function water(x, z) {
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 6.283;
    for (const r of [1.2, 2, 2.5])
      if (cls(x + Math.cos(a) * r, z + Math.sin(a) * r) === CLS.water)
        return kijk(x, z, x + Math.cos(a) * r, z + Math.sin(a) * r);
  }
  return null;
}
/** de dichtstbijzijnde vrije plek binnen 14 meter; wie aan het water hoort (nat) blijft daar */
function vrijePlek(x, z, nat) {
  for (const eis of nat ? [true, false] : [false])
    for (let r = 0; r <= 14; r += 0.8)
      for (let k = 0, n = r ? Math.ceil(r * 5) : 1; k < n; k++) {
        const a = (k / n) * 6.283,
          X = x + Math.cos(a) * r,
          Z = z + Math.sin(a) * r,
          w = eis ? water(X, Z) : null;
        if ((!eis || w !== null) && vrij(X, Z)) return { x: X, z: Z, h: w };
      }
  return null;
}
/** vlak voor iemand staat: op een vrije plek en op de grond */
function zakken(f) {
  if (!f.q.vast) {
    const p = vrijePlek(f.h.x, f.h.z, f.id === 'visser');
    if (p) {
      f.h.x = p.x;
      f.h.z = p.z;
      if (p.h !== null) ((f.q = { ...f.q, h: p.h }), (f.h.h = p.h));
    } else collide(f.h, 0.4, ground(f.h.x, f.h.z).h);
    f.h.y = ground(f.h.x, f.h.z).h;
  }
  f.gezet = true;
}

/** elk beeld: zet, draai naar de speler en spring opzij voor wat te hard aankomt */
export function stapFiguur(f, dt, zichtbaar) {
  f.weg = !zichtbaar;
  if (f.weg) return;
  if (!f.q) zetFiguur(f);
  const h = f.h,
    d = Math.hypot(h.x - pl.x, h.z - pl.z);
  if (!f.gezet) {
    if (d < 90) zakken(f);
    else return;
  }
  const sp = Math.hypot(pl.vx || 0, pl.vz || 0);
  if ((pl.mode === 'car' || pl.mode === 'bike') && d < 3 + sp * 0.4 && sp > 2.5 && f.spring <= 0) {
    const nx = (h.x - pl.x) / (d || 1),
      nz = (h.z - pl.z) / (d || 1),
      s = -nz * (pl.vx || 0) + nx * (pl.vz || 0) < 0 ? -1 : 1;
    f.ox = h.x;
    f.oz = h.z;
    h.x += -nz * s * 2.2;
    h.z += nx * s * 2.2;
    h.y = ground(h.x, h.z, h.y + 1).h;
    f.spring = 4;
  } else if (f.spring > 0) {
    f.spring -= dt;
    if (f.spring <= 0 && d > 5) {
      h.x = f.ox;
      h.z = f.oz;
      h.y = f.q.y ?? ground(h.x, h.z).h;
    } else if (f.spring <= 0) f.spring = 0.5;
  }
  const doel = d < 7 && !f.q.vast ? kijk(h.x, h.z, pl.x, pl.z) : f.q.h,
    v = Math.atan2(Math.sin(doel - h.h), Math.cos(doel - h.h));
  h.h += v * clamp(dt * 4, 0, 1);
}
export function tekenFiguren(vogel) {
  const E = G.eye;
  for (const f of figuren) {
    const h = f.h;
    if (f.weg || !f.gezet || Math.abs(h.x - E.x) > 95 || Math.abs(h.z - E.z) > 95) continue;
    if (f.def.vogel) {
      vogel(f.def.vogel, h.x, h.y, h.z, h.h, G.time * 1.3, 1.45);
      continue;
    }
    h.ph += 0.016;
    h.um = !f.q.vast;
    h.kc ||= [0.05, 0.12, 0.35]; /* bij regen een paraplu; de engine tekent die en de hond zelf */
    const pose = f.q.vast ? 3 : 2;
    drawHuman(h, h.x, h.y, h.z, h.h + Math.sin(G.time * 0.5 + f.i) * 0.06, G.time + f.i, pose, 0);
  }
}

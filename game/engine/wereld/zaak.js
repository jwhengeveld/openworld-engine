// Winkels waar je zo naar binnen loopt: de echte inrichting op de echte plek, voor de zaken in de buurt. De nep-inkijk van de pui lost op zodra de kamer klaar is.
import * as T from 'three';
import { G, CLS, cls, addSeg, wegSeg, taak, weesTaak, hash2 } from '../kern/core.js';
import * as shops from './shops.js';
import { bouwKamer } from './kamer/bouwen.js';
import { maakGroep, binnenLicht, dagHal, dagBuiten } from './binnen.js';
import { outfit } from '../leven/actors.js';
import { inVloer } from '../beeld/spiegel.js';
import { seated } from '../leven/life.js';
const IN = 32,
  UIT = 42;
let scene = null,
  keus = 0,
  vloeren = 0;
export const zaken = [null, null, null, null]; // per plek (open4 van de pui) { S, K, g, f, stand: 'bouw' | 'open' | 'dicht' }
const PRAAT = {
  werk: [
    'Kan ik u helpen? Nee? Ook goed',
    'Zoekt u iets of schuilt u voor de regen?',
    'Bonnetje erbij? Voor als u er thuis anders over denkt',
    'We hebben hem ook in het rood. Alles kan in het rood',
    'Ik doe dit pas elf jaar, dus ik ben nog een beetje nieuw',
    'Tasje erbij? Vijfentwintig cent, de luxe van tegenwoordig',
    'Achter in het magazijn kijken? Ik kom hier zelf ook nooit',
  ],
  klant: [
    'Ik kijk alleen even',
    'Dit was vorige week goedkoper',
    'Staat het me? Eerlijk zeggen. Nou ja, half eerlijk',
    'Ik ben mijn man kwijt. Geen haast hoor',
    'Heb ik dit nodig? Nee. Dus ja',
    'Dit hebben we thuis al. In het blauw',
    'Nog vijf minuutjes, zei ik een uur geleden',
  ],
  zit: [
    'Heerlijk. Zitten is de beste winkel',
    'Ik wacht op iemand die nog even snel iets moest',
    'Doe mij er nog zo een. En een stoel erbij voor de tassen',
  ],
};
/** plek in de kamer (langs de pui, naar binnen) naar de wereld en terug */
const naarW = (S, a, b) => [S.x + S.tx * (S.o + a) - S.nx * b, S.z + S.tz * (S.o + a) - S.nz * b],
  diep = S => S.dp || Math.min(S.d, 14);
/** klopt de plek met de basiskaart? Achterin geen gebouw meer: minder diep. Helemaal geen gebouw: dan staat de pui verkeerd om en blijft het bij de losse kamer */
const gebouw = (S, a, b) => cls(...naarW(S, a, b)) === CLS.building;
function meet(S) {
  if (S.dp || S.dp === 0) return S.dp;
  let D = Math.min(S.d, 14);
  if (S.stijl !== 'boven' && S.stijl !== 'onder') {
    const U = [-0.42, 0, 0.42].map(u => u * S.W),
      rij = b => U.some(a => gebouw(S, a, b));
    if (!rij(1.2) && !rij(2.4) && !rij(3.6)) return (S.dp = 0);
    while (D > 3.6 && !rij(D - 0.4)) D -= 0.4;
  }
  return (S.dp = D);
}
/** in welke zaak staat dit punt, en staat het bij de kassa? */

export async function buildZaken(sc, uni) {
  scene = sc;
}
/** eenmalig: onder elke winkel een loopvloer. Boven gaat voor, want de eerste die past telt */
function legVloeren() {
  vloeren = 1;
  const muren = S => {
    const w = S.W / 2,
      D = diep(S),
      L = (a, b, c, d) => addSeg([...naarW(S, a, b), ...naarW(S, c, d), S.y - 0.3, S.y + 3], 'zaakmuur');
    L(-w, 0.1, -w, D);
    L(w, 0.1, w, D);
    L(-w, D, w, D);
  };
  const boven = [],
    rest = [];
  for (const S of shops.puien) {
    if (!(S.d > 0)) continue;
    const D = diep(S),
      [x, z] = naarW(S, 0, D / 2 - 0.06),
      p = { x, z, c: S.tx, s: S.tz, l: S.W / 2, w: D / 2 + 0.1, h: S.y, rol: 'zaak' };
    (S.y > 5 ? boven : rest).push(p);
    muren(S);
  }
  G.plats.unshift(...boven);
  G.plats.push(...rest);
}
function* bouw(q, i) {
  const S = q.S,
    w = S.dw ? Math.max(S.dw, 0.9) : 0,
    K = (q.K = {
      S,
      W: S.W,
      D: diep(S),
      da: S.deur - S.w / 2 - S.o,
      dw: w,
      op: [-S.w / 2 - S.o, S.w / 2 - S.o],
      hg: shops.puiMaat?.(S)[0] || 2.75,
      echt: true,
      licht: !!(G.mobile || G.qn === 'laag'),
    });
  yield* bouwKamer(K);
  if (zaken[i] !== q) {
    for (const g of [...K.geo, K.glas]) g?.dispose();
    return;
  }
  const hal = !!shops.HAL[S.stijl],
    [ox, oz] = naarW(S, 0, 0),
    M = new T.Matrix4()
      .makeBasis(new T.Vector3(S.tx, 0, S.tz), new T.Vector3(0, 1, 0), new T.Vector3(-S.nx, 0, -S.nz))
      .setPosition(ox, S.y, oz),
    g = (q.g = maakGroep(K, i, {
      uDag: hal ? dagHal : dagBuiten,
      uMO: new T.Vector3(ox, S.y, oz),
      uMT: new T.Vector4(S.tx, S.tz, -S.nx, -S.nz),
    }));
  g.name = 'zaak' + S.i;
  for (const m of g.children) {
    m.matrix.copy(M);
    m.matrixWorldNeedsUpdate = true;
    if (hal && Math.abs(S.y - 2.75) < 0.1 && m.renderOrder === 0) inVloer(m);
  }
  scene.add(g);
  yield;
  muur(S, K);
  volk(S, K);
  q.stand = 'open';
}
/** muren, meubels en de pui naast de deur, alleen op de hoogte van deze verdieping */
function muur(S, K) {
  const wie = 'zaak' + S.i,
    y0 = S.y - 0.3,
    L = (a, b, c, d, h = 3) => {
      if (Math.abs(a - c) + Math.abs(b - d) > 0.04) addSeg([...naarW(S, a, b), ...naarW(S, c, d), y0, S.y + h], wie);
    },
    w = K.W / 2,
    D = K.D;
  if (D < Math.min(S.d, 14) - 0.05) L(-w, D, w, D);
  if (K.dw) {
    L(-w, 0, K.da - K.dw / 2, 0);
    L(K.da + K.dw / 2, 0, w, 0);
  } else L(-w, 0, w, 0);
  for (const q of K.box) {
    const a = q.x - q.w / 2,
      c = q.x + q.w / 2,
      b = Math.max(0, q.z - q.d / 2),
      d = q.z + q.d / 2;
    L(a, b, c, b, q.h);
    L(a, d, c, d, q.h);
    L(a, b, a, d, q.h);
    L(c, b, c, d, q.h);
  }
}
function volk(S, K) {
  const k = 'zaak' + S.i;
  for (const p of K.npc) {
    const [x, z] = naarW(S, p.x, p.z),
      wx = S.tx * p.dx - S.nx * p.dz,
      wz = S.tz * p.dx - S.nz * p.dz,
      zit = p.pose === 3,
      i = seated.length;
    seated.unshift({
      ...outfit(),
      x,
      z,
      y: S.y + (p.y || 0) - (zit ? 0.42 : 0),
      h: Math.atan2(-wz, wx),
      ph: (hash2(p.x * 9, p.z * 7) * 40) | 0,
      pose: zit ? 3 : 2,
      act: p.rol ? ['praat', 'werk'][i % 2] : ['luister', 'schouders', 'app', 'praat'][i % 4],
      st: 1,
      k,
      L: PRAAT[p.rol ? 'werk' : zit ? 'zit' : 'klant'],
    });
  }
}
function sluit(i) {
  const q = zaken[i];
  if (!q) return;
  zaken[i] = null;
  weesTaak(q);
  if (q.g) {
    scene.remove(q.g);
    for (const m of q.g.children) m.geometry.dispose();
  }
  wegSeg('zaak' + q.S.i);
  for (let j = seated.length - 1; j >= 0; j--) if (seated[j].k === 'zaak' + q.S.i) seated.splice(j, 1);
  q.S.echt = false;
  shops.puiMuur?.(q.S, false);
  shops.open4.value.setComponent(i, -1);
  shops.open4f.value.setComponent(i, 0);
}
/** hoe ver is de pui van dit punt, en ligt hij in beeld? */
function rang(S, x, z, kx, kz) {
  const dx = x - S.x,
    dz = z - S.z,
    a = Math.max(-S.w / 2, Math.min(S.w / 2, dx * S.tx + dz * S.tz)),
    px = S.x + S.tx * a,
    pz = S.z + S.tz * a,
    d = Math.hypot(x - px, z - pz),
    voor = dx * S.nx + dz * S.nz,
    bn = Math.abs(dx * S.tx + dz * S.tz - S.o) < S.W / 2 && voor < 0.1 && voor > -diep(S);
  if (bn) return [0, 0];
  if (voor < -0.5) return [d, d + 30];
  const c = d > 0.5 ? ((px - x) * kx + (pz - z) * kz) / d : 1;
  return [d, d - (c > 0.4 ? 9 : c > 0 ? 3 : -6)];
}
const V = new T.Vector3();
/** opent en sluit de binnenkamers van winkels dicht bij x, z en bouwt nieuwe */
export function updateZaken(x, z, dt = 1 / 60) {
  if (!scene || !shops.puien.length) return;
  if (!vloeren && G.halKlaar) legVloeren();
  binnenLicht();
  const nu = G.time,
    y = G.eye.y;
  // langzaam open- en dichtvloeien
  zaken.forEach((q, i) => {
    if (!q || !q.g) return;
    const doel = q.stand === 'open' ? 1 : 0,
      stap = Math.min(0.1, nu - (q.t ?? nu)) / 0.7;
    q.t = nu;
    q.f += Math.sign(doel - q.f) * Math.min(stap || 0.02, Math.abs(doel - q.f));
    shops.open4.value.setComponent(i, q.S.i);
    shops.open4f.value.setComponent(i, q.f);
    q.g.visible = q.f > 0.002;
    if (q.f >= 1 && !q.S.echt) {
      q.S.echt = true;
      shops.puiMuur?.(q.S, true);
    }
    if (doel === 0 && q.f <= 0) sluit(i);
  });
  if (Math.abs(nu - keus) < 0.35) return;
  keus = nu;
  const n = G.w3 < 0.5 ? 0 : G.mobile ? 2 : G.qn === 'laag' ? 3 : 4;
  G.R?.cam?.getWorldDirection(V);
  const kl = Math.hypot(V.x, V.z) || 1,
    kx = V.x / kl,
    kz = V.z / kl,
    L = [];
  shops.shopHash.near(x, z, UIT + 10, o => {
    const S = o.S;
    if (!(S.d > 0) || S.dp === 0 || L.some(q => q[1] === S) || y < S.y - 1.5 || y > S.y + 9) return;
    const [d, r] = rang(S, x, z, kx, kz),
      al = zaken.some(q => q?.S === S);
    if (d < (al ? UIT : IN)) L.push([r - (al ? 7 : 0), S]);
  });
  L.sort((a, b) => a[0] - b[0]);
  const wil = new Set(L.slice(0, n).map(q => q[1]));
  zaken.forEach((q, i) => {
    if (!q || wil.has(q.S)) {
      if (q?.stand === 'dicht') q.stand = 'open';
      return;
    }
    if (q.g) q.stand = 'dicht';
    else sluit(i);
    if (q.S.echt) {
      q.S.echt = false;
      shops.puiMuur?.(q.S, false);
    }
  });
  for (const S of wil) {
    if (zaken.some(q => q?.S === S)) continue;
    if (!meet(S)) continue;
    const i = zaken.indexOf(null);
    if (i < 0 || i >= n || zaken.some(q => q?.stand === 'bouw')) break;
    const q = (zaken[i] = { S, f: 0, stand: 'bouw' });
    taak(bouw(q, i), q);
    break;
  }
}

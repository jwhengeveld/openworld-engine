// Het leven op straat: dieren, boten, zittende mensen, marktlui en vliegtuigen plaatsen, bijwerken en tekenen.
import { roep } from '../kern/haken.js';
import { STAD } from '../kern/stad.js';
import * as T from 'three';
import { ground, collide, G, rand, plekken, hash2, TG, tk, clamp } from '../kern/core.js';
import { afTegel } from '../wereld/world.js';
import { GB } from '../bouw/geo.js';
import { outfit, say, bubbles, drawHuman } from './actors.js';
import { poles } from '../wereld/props.js';
import { pl } from '../speler/player.js';
import { inside } from '../wereld/shops.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { S, addMoney } from '../kern/voortgang.js';
import { season } from '../beeld/sky.js';
import { works } from '../wereld/detail.js';
import { bouwMarkt, KRAAM, plekken as kraamPlek, kraamBeeld } from '../wereld/markt.js';
import { drawSchepen } from './schepen.js';
import { CC, dbl, kits, pools } from './bouwpakket.js';
import { animals, updBirds, birds, geese } from './dieren.js';
import { fleet, updBoats, boats } from './boten.js';
export { laadDieren } from './bouwpakket.js';
export { dress, drawKit, carKit, drawCarKit } from './aankleden.js';
export { birds, geese } from './dieren.js';
export { boats } from './boten.js';

export const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  Sc = new T.Vector3(),
  /** kiest willekeurig één item uit lijst a */
  pick = a => a[(Math.random() * a.length) | 0],
  PI = Math.PI;
export let scene;
export let seated = [],
  stalls = [],
  waterPts = [];
let balloons = [];
export const things = []; // dingen waar je E bij kunt drukken
/** bepaalt eenmalig de hoogte van een ding op de grond of het water */
export const PLACE = b => {
  if (b.y === undefined) {
    if (!b.w) collide(b, 0.5, ground(b.x, b.z).h);
    b.y = b.w ? ground(b.x, b.z, -99).h - 0.03 : ground(b.x, b.z).h;
  }
  return b.y;
};
// ================= mensen die ergens zitten of staan
const LINE_BENCH = [
    'Ik wacht hier al sinds de tram uit 1983',
    'Lekker hè, dat uitzicht op die rotonde',
    'Ik tel duiven. Ik ben bij veertig. Dezelfde duif, denk ik',
    'Kom je hier vaker? Ik wel. Ik zit vast aan de verf',
    'Zeg, heb jij mijn hond gezien? Nee? Ik heb ook geen hond',
    'Vroeger was dit allemaal weiland. En toen beton. En nu bomen op beton',
  ],
  LINE_TER = [
    'Twee koffie en één stroopwafel. Of andersom',
    'Ober! Er zit een duif in mijn soep. O nee, dat is de soep',
    'Het is hier net Parijs, maar dan met parkeergelegenheid',
    'Ik neem altijd hetzelfde. Dat is ook een persoonlijkheid',
    'Zullen we splitten? Jij betaalt, ik kijk',
  ];
const weg = k => {
  for (let i = seated.length - 1; i >= 0; i--) if (seated[i].k === k) seated.splice(i, 1);
};
function people() {
  const B = plekken('bank');
  for (let i = 0; i < B.length / 5; i++) {
    const q = B.subarray(i * 5, i * 5 + 5);
    if (hash2(i, 41) > 0.42 || rand(q[0], q[2]) < 0) continue;
    for (const z of hash2(i, 5) < 0.35 ? [-0.45, 0.4] : [hash2(i, 6) - 0.5]) {
      const a = q[3],
        x = q[0] + Math.sin(a) * z - Math.cos(a) * 0.02,
        Z = q[2] + Math.cos(a) * z + Math.sin(a) * 0.02;
      seated.push({ ...outfit(), x, y: q[1] - 0.4, z: Z, h: a, ph: i, pose: 3, L: LINE_BENCH });
    }
  }
  // terrasgasten komen en gaan met hun tegel
  G.opTerras = (k, L) => {
    for (const [x, y, z, h] of L)
      for (const s of [1, -1])
        if (hash2((x * 7) | 0, (z * 7 + s) | 0) < 0.62)
          seated.push({
            ...outfit(),
            x: x + Math.sin(h) * s * 0.74,
            y: y - 0.42,
            z: z + Math.cos(h) * s * 0.74,
            h: h + (s > 0 ? PI / 2 : -PI / 2),
            ph: (hash2(x | 0, z | 0) * 40) | 0,
            pose: 3,
            ter: 1,
            k,
            L: LINE_TER,
          });
  };
  afTegel.push(t => weg(t.k));
}
// ================= markt
const LINE_WERK = [
  'Wij kijken eerst of het gat goed ligt',
  'Pauze. Al sinds dinsdag',
  'Hij graaft, wij adviseren',
  'Dit gat is over een week klaar. Dan maken we het dicht',
  'De tekening ligt nog in het andere gat',
];
function crew() {
  G.opWerk = w => {
    for (let k = 0; k < 4; k++) {
      const a = 0.6 + k * 0.5;
      seated.push({
        ...outfit(),
        rol: 'bouw',
        act: ['praat', 'luister', 'werk', 'schouders'][k],
        x: w.x + 1.2 + Math.cos(a) * 2.2,
        z: w.z + 1 + Math.sin(a) * 1.8,
        y: ground(w.x, w.z).h,
        h: a + PI + PI * 0,
        ph: k,
        pose: 2,
        k: w.k,
        L: LINE_WERK,
      });
    }
  };
  for (const w of works) G.opWerk(w);
}
function market() {
  for (const [i, x, z, h] of kraamPlek()) {
    const D = KRAAM[i],
      y = ground(x, z).h,
      c = Math.cos(h),
      q = -Math.sin(h),
      op = (a, b) => ({ x: x + c * a - q * b, z: z + q * a + c * b }),
      s = { x, z, y, h, i, naam: D.n },
      voor = i === 3 || i === 8 ? 1.75 : 1.35;
    stalls.push(s);
    for (let k = -2; k < 3; k++) {
      poles.add({ ...op(0.05, k * 0.86), y, r: 0.58 });
      if (voor > 1.5) poles.add({ ...op(0.98, k * 0.86), y, r: 0.3 });
    }
    for (const k of [-2.02, 0, 2.02]) poles.add({ ...op(-1.55, k), y, r: 0.06 });
    seated.push({
      ...outfit(),
      ...op(-1.02, (((i * 7) % 5) - 2) * 0.22),
      y,
      h,
      ph: i,
      pose: 2,
      act: 'praat',
      st: s,
      L: [
        `${D.n}! Voor maar ${D.p} euro!`,
        'Drie halen, vier betalen!',
        'Kijken kost niks. Aankomen wel',
        'Voor u, speciaal: de normale prijs',
        'Mevrouw! Meneer! Allebei!',
      ],
    });
    for (let k = 0; k < 3; k++)
      if (hash2(i, 9 + k) < 0.62)
        seated.push({
          ...outfit(),
          ...op(voor + hash2(i, 31 + k) * 0.35, (k - 1) * 1.15 + hash2(i, 21 + k) * 0.4),
          y,
          h: h + PI + hash2(i, 41 + k) * 0.8 - 0.4,
          ph: i * 3 + k,
          pose: 2,
          act: pick(['luister', 'schouders', 'praat']),
          kit: pick(['tas', 'tas', 'rugzak', null]),
          kc: pick(CC),
          L: [
            'Is dit biologisch? Nee? Mooi, doe maar',
            'Ik kijk alleen maar',
            'Kan ik pinnen met een tikkie?',
            'Vorige week was het goedkoper. En ik jonger',
            'Doe mij maar hetzelfde als die mevrouw. Minus die mevrouw',
            'Heeft u hier ook een zakje bij? En een zakje voor het zakje?',
          ],
        });
    things.push({
      ...op(voor + 0.1, 0),
      r: 2.1,
      txt: () => `${D.n} (€ ${D.p})`,
      go() {
        if (S.euro < D.p) {
          sfx.bad();
          ui.toast('Geen geld, geen wafel. Zo hard is de markt');
          return;
        }
        addMoney(-D.p);
        sfx.ok();
        ui.toast(D.t);
        if ([1, 2, 5, 7, 8, 12].includes(i)) pl.boost = 90;
        if (i === 5) G.steal = 3;
        G.ev?.('markt', i);
      },
    });
  }
  bouwMarkt(G.uni, (i, g) => {
    const s = stalls.find(q => q.i === i);
    g.position.set(s.x, s.y, s.z);
    g.rotation.y = s.h;
    g.updateMatrixWorld(true);
    for (const m of g.children) m.matrixAutoUpdate = false;
    scene.add(g);
    s.g = g;
  });
}
function air() {
  const mk = (c1, c2, txt) => {
    const b = new GB().mat(0.8),
      prof = [
        [0, 0],
        [2.2, 0.3],
        [5.2, 2.6],
        [6.6, 5.6],
        [6.8, 8],
        [5.9, 11],
        [4, 13.3],
        [1.8, 14.6],
        [0, 15],
      ],
      n = 24;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * 2 * PI,
        a1 = ((k + 1) / n) * 2 * PI;
      b.col(k % 4 < 2 ? c1 : c2);
      b.at(0, 4, 0).grid(
        [a0, a1].map(a => prof.slice(1).map(([r, y]) => [Math.cos(a) * r, y, Math.sin(a) * r])),
        true
      );
    }
    b.col([0.35, 0.22, 0.1]).at(0, 0.6, 0).box(1.3, 1.1, 1.3);
    for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) b.bar(x, 1.1, z, x * 3, 4.5, z * 3, 0.02, 4);
    const m = new T.Mesh(b.build(), dbl());
    m.frustumCulled = false;
    m.castShadow = false;
    scene.add(m);
    return m;
  };
  balloons = [
    [mk([0.85, 0.1, 0.06], [0.92, 0.88, 0.8]), 250, 260, 150, 0],
    [mk([0.05, 0.2, 0.55], [0.95, 0.68, 0.08]), -420, -300, 190, 2],
    [mk([0.06, 0.32, 0.15], [0.9, 0.84, 0.66]), 60, -1500, 165, 4],
  ];
}
// ================= opbouw, bijwerken, tekenen
/** bouwt al het straatleven op: figuren, dieren, boten, mensen en vliegtuigen */
export function buildLife(sc, W, uni) {
  scene = sc;
  G.uni = uni;
  kits();
  animals(W);
  fleet(W);
  people();
  crew();
  air();
}
let talk = 3,
  kramen = 0;
/** zet de markt neer zodra de grond eronder er is; het laden roept dit alvast aan, anders staan de kramen er pas na al het andere werk */
export function bouwKramen() {
  if (!kramen && STAD.markt && TG.has(tk(0, 0)) && TG.has(tk(0, -1))) {
    kramen = 1;
    market();
  }
}
/** werkt elk beeld dieren, boten, ballonnen en pratende mensen bij */
export function updateLife(dt) {
  roep('leven', dt, G.pl, scene);
  bouwKramen();
  updBirds(dt, G.eye.x, G.eye.z);
  updBoats(dt);
  for (const [i, b] of balloons.entries()) {
    const a = G.time * 0.004 + b[4];
    b[0].position.set(b[1] + Math.cos(a) * 160, b[3] + Math.sin(G.time * 0.05 + i) * 8, b[2] + Math.sin(a) * 160);
    b[0].rotation.y = a * 2;
    b[0].visible = G.night < 0.5 && G.rain < 0.2 && !(G.wt > 0.5);
  }
  talk -= dt;
  if (talk < 0) {
    talk = 1;
    if (pl.mode === 'walk' && !inside.on && bubbles.length < 3) {
      const c = seated.filter(h => !h.off && Math.hypot(h.x - pl.x, h.z - pl.z) < 5.5 && Math.abs(h.y - pl.y) < 2.5);
      if (c.length && Math.random() < 0.5) {
        const h = pick(c);
        if (!h.said || G.time - h.said > 25) {
          h.said = G.time;
          say(h, pick(h.L));
          talk = 4;
        }
      }
    }
  }
}
/** tekent marktkramen, dieren en mensen, gezien vanaf punt cx, cz */
export function drawLife(cx, cz) {
  for (const s of stalls)
    if (s.g) {
      const d = Math.hypot(s.x - cx, s.z - cz);
      s.g.visible = !s.weg && d < Math.max(420, (G.vr || 0) * 1.5);
      kraamBeeld(s.g, G.w3 > 0.5 ? d : Math.max(16, (d * 90) / Math.max(90, (G.vr || 0) * 1.3)));
    }
  for (const k in pools)
    if (
      ![
        'hond',
        'paraplu',
        'rugzak',
        'tas',
        'muts',
        'helm',
        'box',
        'bakfiets',
        'rollator',
        'kinderwagen',
        'dakkoffer',
        'surfplank',
        'kerstboom',
        'balk',
        'zwaai',
        'stopBalk',
        'grille',
        'politiepet',
        'politievest',
        'taxi',
      ].includes(k)
    )
      pools[k].n = 0;
  const R = Math.max(130, (G.vr || 0) * 1.2);
  for (const b of birds)
    if (b.y !== undefined && Math.abs(b.x - cx) < (b.circ ? 600 : R) && Math.abs(b.z - cz) < (b.circ ? 600 : R))
      pools[b.k].put(
        b.x,
        b.y,
        b.z,
        b.h,
        b.k === 'duif' ? 0.85 : b.k === 'meeuw' ? 1.35 : 1.25,
        null,
        b.gl ? 0.4 : b.ph,
        b.fly ? 1 : b.w ? 0.2 : 0
      );
  for (const g of geese)
    if (g.y !== undefined) pools.gans.put(g.x, g.y + 0.05, g.z, g.h, 2.1, null, g.ph, g.mad === 1 ? 1 : 0);
  drawSchepen(cx, cz, (x, y, z, h, l, b) => {
    E.set(0, h, 0);
    Q.setFromEuler(E);
    P.set(x, y, z);
    Sc.set(l, 1, b);
    M.compose(P, Q, Sc);
    pools.kiel.putM(M);
  });
  for (const b of boats) {
    if (Math.hypot(b.x - cx, b.z - cz) > 900) continue;
    pools[b.k].put(b.x, b.y, b.z, b.h, 1, null, 0, 0, Math.sin(b.ph * 0.8) * 0.006, Math.sin(b.ph) * 0.012);
    const c = Math.cos(b.h),
      q = -Math.sin(b.h);
    for (const p of b.crew) {
      const [x, z] = p.o;
      p.x = b.x + c * x - q * z;
      p.z = b.z + q * x + c * z;
      p.y = b.y + 1;
      drawHuman(p, p.x, b.y - 0.28, p.z, b.h, 0, 3, 0);
    }
    const W = b.k === 'schip' ? 26 : 7;
    E.set(0, b.h, 0);
    Q.setFromEuler(E);
    P.set(b.x + c * W * 0.18, b.y + (b.k === 'schip' ? 0.46 : 0.045), b.z + q * W * 0.18);
    Sc.set(W * 1.9, 1, W * 0.8);
    M.compose(P, Q, Sc);
    pools.kiel.putM(M);
  }
  if (!inside.on)
    for (const h of seated) {
      const d = Math.hypot(h.x - cx, h.z - cz);
      h.off =
        h.weg ||
        (h.ter &&
          (G.rain > 0.3 ||
            G.night > 0.85 ||
            (season.name === 'winter' && (season.wit || G.night > 0.5) && h.ph % 2))) ||
        (!h.st && !h.ter && (G.rain > 0.4 || G.night > 0.8));
      if (d < 95 && !h.off)
        drawHuman(
          h,
          h.x,
          h.y,
          h.z,
          h.h + Math.sin(G.time * 0.5 + h.ph * 1.7) * 0.08,
          h.ph + (h.st ? G.time * 1.5 : 0),
          h.pose,
          0
        );
    }
}
/** een losse sloep met zijn kielzog, voor de boot van de speler en die aan de kant */
export function tekenSloep(x, y, z, h, pitch, roll, v) {
  pools.sloep.put(x, y, z, h, 1, null, 0, 0, pitch, roll);
  if (v < 0.6) return;
  const c = Math.cos(h),
    s = -Math.sin(h),
    k = clamp(v / 3, 0.4, 1.5);
  E.set(0, h, 0);
  Q.setFromEuler(E);
  P.set(x + c * 1.3, y + 0.025, z + s * 1.3);
  Sc.set(13 * k, 1, 5.6 * k);
  M.compose(P, Q, Sc);
  pools.kiel.putM(M);
}
/** zet één dier van soort k op zijn plek in de tekenlijst */
export const drawBird = (k, x, y, z, h, ph, s = 1.6) => pools[k].put(x, y, z, h, s, null, ph, s > 4 ? 0.2 : 1);
/** sluit alle tekenlijsten af zodat ze getekend worden */
export const flushLife = () => {
    for (const k in pools) pools[k].end();
  },
  /** leegt de tekenlijsten van honden en losse spullen voor een nieuw beeld */
  clearKits = () => {
    for (const k of [
      'hond',
      'paraplu',
      'rugzak',
      'tas',
      'muts',
      'helm',
      'box',
      'bakfiets',
      'rollator',
      'kinderwagen',
      'dakkoffer',
      'surfplank',
      'kerstboom',
      'balk',
      'zwaai',
      'stopBalk',
      'grille',
      'politiepet',
      'politievest',
      'taxi',
    ])
      if (pools[k]) pools[k].n = 0;
  };

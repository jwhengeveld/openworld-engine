// Gevels die echt breken: een harde klap slaat een gat met een grillige rand in de muur, met een kamer erachter en puin op de stoep.
// Naar fracture.js en break-ring.js van Base Reality (MIT, (c) 2026 doctorartin and Malmö Junction contributors): dezelfde plek geeft altijd hetzelfde gat, en rand, kamer en
// doorgang volgen dezelfde lijn. Het gat in de gevel zelf maakt de shader van de gebouwen (breukvlak.js).
import * as T from 'three';
import { G, ground, clamp, addSeg, wegSeg } from '../kern/core.js';
import { muren, rayWalls } from '../kern/botsing.js';
import { regels } from '../kern/spelregels.js';
import { haak, roep } from '../kern/haken.js';
import { GB, propMat } from '../bouw/geo.js';
import { scherven, SOORT } from './knal.js';
import { puff } from './fx.js';
import { A, B, MAX, aantal, rand } from './breukvlak.js';

const DIK = 0.3,
  PI2 = Math.PI * 2;
let scene = null,
  stof = null;
const gaten = Array.from({ length: MAX }, () => null);
let volgende = 0;

/** de dichtstbijzijnde gevel bij een klap, met de kant waar de klap vandaan kwam */
function gevelBij(x, y, z, ver) {
  let uit = null,
    d0 = ver;
  muren(x, z, ver, s => {
    if (!s.pand || s[5] - s[4] < 2.3 || y < s[4] - 0.5 || y > s[5] + 0.5) return;
    const dx = s[2] - s[0],
      dz = s[3] - s[1],
      L = Math.hypot(dx, dz);
    if (L < 1.7) return;
    const t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (L * L), 0, 1),
      ex = x - s[0] - dx * t,
      ez = z - s[1] - dz * t,
      d = Math.hypot(ex, ez);
    if (d >= d0) return;
    d0 = d;
    const k = -dz * ex + dx * ez >= 0 ? 1 : -1;
    uit = { s, L, t, nx: (-dz / L) * k, nz: (dx / L) * k, dx: dx / L, dz: dz / L };
  });
  return uit;
}

/** Slaat een gat in de gevel bij (x, y, z). `straal`: hoe groot; `ver`: zo ver mag de muur weg zijn. Geeft het gat terug, of null als er geen gevel staat */
export function breek(x, y, z, straal = 1.5, ver = 3) {
  if (!scene || G.q?.snel) return null;
  const m = gevelBij(x, y, z, ver);
  if (!m) return null;
  const { s, L } = m,
    r = Math.min(straal, L * 0.5 - 0.12, (s[5] - s[4]) * 0.46),
    a = clamp(m.t * L, r + 0.1, L - r - 0.1),
    mx = s[0] + m.dx * a,
    mz = s[1] + m.dz * a,
    vloer = ground(mx + m.nx * 0.8, mz + m.nz * 0.8, y + 1).h,
    my = clamp(y, Math.max(s[4], vloer) + r * 0.55, s[5] - r * 0.75);
  /* vlak naast een ander gat: dat gat telt al */
  for (const g of gaten) if (g && Math.hypot(g.x - mx, g.y - my, g.z - mz) < g.r * 0.8) return null;
  const i = vrij(),
    zaad = (Math.abs(Math.sin(mx * 12.9898 + mz * 78.233 + my * 3.7)) * 43758.5) % 50,
    laag = my - r * 0.7 < vloer + 0.35,
    g = { i, x: mx, y: my, z: mz, r, nx: m.nx, nz: m.nz, zaad, vloer, laag, s };
  sluit(i);
  /* ruimte voor de kamer: links en rechts tot het eind van de muur, naar achteren tot de volgende muur */ const breed =
      Math.max(r + 0.55, 1.7),
    /* langs de muur loopt u de kant van (-nz, nx) op */ om = -m.nz * m.dx + m.nx * m.dz > 0,
    links = Math.min(breed, a - 0.08),
    rechts = Math.min(breed, L - a - 0.08);
  g.zij = om ? [links, rechts] : [rechts, links];
  g.diep = clamp(
    3.6 * rayWalls(mx - m.nx * 0.25, my, mz - m.nz * 0.25, mx - m.nx * 3.85, my, mz - m.nz * 3.85) + 0.15,
    0.9,
    3.1
  );
  gaten[i] = g;
  A[i].set(mx, my, mz, r);
  B[i].set(m.nx, m.nz, zaad, 1);
  aantal.value = gaten.filter(Boolean).length;
  g.net = new T.Mesh(kamer(g), (stof ||= dubbel()));
  g.net.position.set(mx, my, mz);
  g.net.castShadow = g.net.receiveShadow = true;
  scene.add(g.net);
  if (laag) doorgang(g);
  puin(g);
  roep('gevelStuk', g);
  return g;
}
/** een lege plek, of anders de plek van het oudste gat */
const vrij = () => {
  const i = gaten.indexOf(null);
  return i >= 0 ? i : (volgende = (volgende + 1) % MAX);
};
function sluit(i) {
  const g = gaten[i];
  if (!g) return;
  scene.remove(g.net);
  g.net.geometry.dispose();
  wegSeg('breuk' + i);
  if (g.s.gaten) g.s.gaten = g.s.gaten.filter(q => q !== g);
  gaten[i] = null;
  A[i].set(0, -999, 0, 0);
  aantal.value = gaten.filter(Boolean).length;
}
/** maakt alle muren weer heel, bijvoorbeeld bij een ander spel */
export const herstelGevels = () => gaten.forEach((_, i) => sluit(i));

const dubbel = () => {
  const m = propMat().clone();
  m.ng = propMat().ng;
  m.side = T.DoubleSide;
  return m;
};
const BEHANG = [[0.5, 0.46, 0.38], [0.34, 0.42, 0.42], [0.55, 0.5, 0.45], [0.42, 0.36, 0.3], [0.38, 0.44, 0.34], [0.5, 0.38, 0.33]]; // prettier-ignore
/** de breukrand door de dikte van de muur, met daarachter een kamer. Alles rond het midden van het gat */
function kamer(g) {
  const b = new GB(),
    { r, nx, nz, zaad } = g,
    tx = -nz,
    tz = nx,
    /* u langs de muur, v omhoog, w naar binnen */ plek = (u, v, w) => [tx * u - nx * w, v, tz * u - nz * w],
    N = G.q?.simpel ? 24 : 44,
    los = k => (((Math.sin(zaad * 17.3 + k * 91.7) * 43758.5) % 1) + 1) % 1,
    vlak = (P, n, kleur, ruw = 0.95) => {
      const o = b.p.length / 3;
      /* de voorkant moet de kant van n op kijken, anders draait de tekenaar het licht om */ const [p0, p1, , p3] = P,
        u = p1.map((v, i) => v - p0[i]),
        w = p3.map((v, i) => v - p0[i]),
        voor =
          (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
      if (voor < 0) P = [P[0], P[3], P[2], P[1]];
      for (const p of P) {
        b.p.push(...p);
        b.n.push(...n);
        b.c.push(...kleur);
        b.r.push(ruw, 0, 0);
        b.a.push(0);
      }
      b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
  // de rand: rode steen buiten, lichte steen binnen
  for (let k = 0; k < N; k++) {
    const h0 = (k / N) * PI2,
      h1 = ((k + 1) / N) * PI2,
      q = (h, w, e) => plek(Math.cos(h) * r * (rand(h, zaad) + e), Math.sin(h) * r * (rand(h, zaad) + e), w),
      hm = (h0 + h1) / 2,
      n = plek(-Math.cos(hm), -Math.sin(hm), 0),
      l = 0.75 + 0.5 * los(k),
      e0 = 0.05 * los(k),
      e1 = 0.05 * los((k + 1) % N);
    vlak([q(h0, 0.01, 0.03), q(h1, 0.01, 0.03), q(h1, DIK * 0.45, e1), q(h0, DIK * 0.45, e0)], n, [
      0.19 * l,
      0.08 * l,
      0.052 * l,
    ]);
    vlak([q(h0, DIK * 0.45, e0), q(h1, DIK * 0.45, e1), q(h1, DIK, 0.02), q(h0, DIK, 0.02)], n, [
      0.3 * l,
      0.29 * l,
      0.27 * l,
    ]);
  }
  // de kamer
  const onder = g.laag ? g.vloer + 0.03 - g.y : Math.max(-r * 0.72, g.vloer - g.y),
    /* nooit door het dak, de zijmuren of de achtergevel heen */ hoog = Math.min(
      Math.max(2.65, r * 2.05),
      g.s[5] - g.y - onder - 0.12
    ),
    [L, W] = g.zij,
    D = g.diep,
    wand = BEHANG[Math.floor(los(3) * BEHANG.length)],
    o = onder,
    t = onder + hoog,
    don = (c, k) => c.map(v => v * k);
  vlak([plek(-L, o, D), plek(W, o, D), plek(W, t, D), plek(-L, t, D)], [nx, 0, nz], wand);
  vlak([plek(-L, o, DIK), plek(-L, o, D), plek(-L, t, D), plek(-L, t, DIK)], [tx, 0, tz], don(wand, 0.92));
  vlak([plek(W, o, DIK), plek(W, o, D), plek(W, t, D), plek(W, t, DIK)], [-tx, 0, -tz], don(wand, 0.92));
  vlak([plek(-L, t, DIK), plek(W, t, DIK), plek(W, t, D), plek(-L, t, D)], [0, -1, 0], [0.62, 0.61, 0.58]);
  for (let k = 0; k < 9; k++) {
    /* planken vloer, elke plank een eigen tint */ const u0 = -L + ((L + W) * k) / 9,
      u1 = -L + ((L + W) * (k + 1)) / 9,
      l = 0.6 + 0.3 * los(20 + k);
    vlak(
      [plek(u0, o, 0), plek(u1, o, 0), plek(u1, o, D), plek(u0, o, D)],
      [0, 1, 0],
      [0.21 * l, 0.125 * l, 0.065 * l],
      0.6
    );
  }
  // de binnenkant van de gevel rond het gat
  for (let k = 0; k < N; k++) {
    const rondom = h => {
        const c = Math.cos(h),
          s = Math.sin(h),
          f = Math.min(c > 0 ? W / c : c < 0 ? -L / c : 99, s > 0 ? t / s : s < 0 ? o / s : 99);
        return plek(c * f, s * f, DIK);
      },
      q = h => plek(Math.cos(h) * r * (rand(h, zaad) + 0.02), Math.sin(h) * r * (rand(h, zaad) + 0.02), DIK),
      h0 = (k / N) * PI2,
      h1 = ((k + 1) / N) * PI2;
    vlak([q(h0), q(h1), rondom(h1), rondom(h0)], [-nx, 0, -nz], don(wand, 0.85));
  }
  // huisraad: een kast, een bank of tafel, een schilderij en een lamp aan het plafond
  const hk = Math.atan2(-tz, tx),
    doos = (u, v, w, bu, bv, bw, kl, ruw = 0.7, e = 0) => {
      b.col(kl).mat(ruw, 0, e);
      b.at(...plek(u, o + v, w), 0, hk, 0).box(bu, bv, bw);
    },
    kant = los(5) > 0.5 ? 1 : -1,
    hout = [0.16, 0.09, 0.05];
  doos(kant > 0 ? W - 0.55 : 0.55 - L, 0.95, D - 0.2, 0.9, 1.9, 0.34, hout);
  for (let k = 0; k < 4; k++)
    for (let j = 0; j < 5; j++)
      doos((kant > 0 ? W - 0.55 : 0.55 - L) - 0.32 + j * 0.16, 0.3 + k * 0.45, D - 0.39, 0.1, 0.2 + 0.1 * los(k * 5 + j), 0.06, [0.1 + 0.4 * los(j + k * 7), 0.1 + 0.25 * los(j * 3 + k), 0.1 + 0.3 * los(j * 5 + k * 2)]); // prettier-ignore
  const bank = [
    [0.1, 0.16, 0.22],
    [0.25, 0.1, 0.07],
    [0.16, 0.18, 0.13],
  ][Math.floor(los(8) * 3)];
  doos(-kant * 0.5, 0.25, D - 0.55, 1.5, 0.3, 0.75, bank, 0.95);
  doos(-kant * 0.5, 0.6, D - 0.22, 1.5, 0.5, 0.2, bank, 0.95);
  doos(-kant * 0.5, 1.6, D - 0.03, 0.8, 0.55, 0.03, [0.04, 0.04, 0.04]);
  doos(-kant * 0.5, 1.6, D - 0.05, 0.7, 0.45, 0.02, [0.3 * los(11), 0.3 * los(12), 0.35 * los(13)]);
  b.col([0.03, 0.03, 0.03]).mat(0.5);
  b.at(...plek(0, t - 0.35, 1.7)).cyl(0.01, 0.01, 0.7, 5);
  b.col([0.9, 0.75, 0.5]).mat(0.5, 0, 1);
  b.at(...plek(0, t - 0.75, 1.7)).sph(0.13, 12, 8);
  // brokken die in het gat en op de stoep blijven liggen
  for (let k = 0; k < (G.q?.simpel ? 8 : 20); k++) {
    const buiten = los(40 + k) > 0.35,
      m = 0.08 + 0.22 * los(60 + k) ** 2,
      u = (los(80 + k) - 0.5) * r * 2.4,
      w = buiten ? -0.15 - los(100 + k) ** 1.6 * 1.9 : DIK + los(100 + k) * 0.9,
      p = plek(u, 0, w),
      y = buiten ? ground(g.x + p[0], g.z + p[2], g.vloer + 1).h - g.y : o,
      l = 0.7 + 0.6 * los(120 + k);
    b.col(los(140 + k) > 0.45 ? [0.19 * l, 0.085 * l, 0.055 * l] : [0.3 * l, 0.285 * l, 0.26 * l]).mat(0.95);
    b.at(p[0], y + m * 0.3, p[2], los(k) * 0.7, los(k + 9) * 6, los(k + 17) * 0.7).box(m * 1.6, m * 0.8, m);
  }
  return b.build();
}
/** een laag gat is een doorgang: de muur houdt je daar niet meer tegen, de wanden van de kamer wel */
function doorgang(g) {
  (g.s.gaten ||= []).push(g);
  g.b = Math.max(0.35, g.r * 0.62);
  const [L, W] = g.zij,
    D = g.diep - 0.05,
    p = (u, w) => [g.x - g.nz * u - g.nx * w, g.z + g.nx * u - g.nz * w],
    wie = 'breuk' + g.i;
  for (const [a, b] of [
    [p(-L, 0), p(-L, D)],
    [p(-L, D), p(W, D)],
    [p(W, D), p(W, 0)],
  ])
    addSeg([...a, ...b, g.vloer - 0.3, g.vloer + 2.6], wie);
}
/** wegvliegende stenen en een stofwolk */
function puin(g) {
  const { x, y, z, r, nx, nz } = g,
    veel = G.qn === 'laag' ? 0.5 : 1;
  scherven(x + nx * 0.2, y, z + nz * 0.2, Math.ceil(16 * r * veel), { kleur: [0.19, 0.08, 0.05], maat: 0.16, v: 4, op: 3, vx: nx * 11, vz: nz * 11, duur: 14 }); // prettier-ignore
  scherven(x + nx * 0.2, y, z + nz * 0.2, Math.ceil(8 * r * veel), { kleur: SOORT.concrete[0], maat: 0.2, v: 3, op: 2.5, vx: nx * 8, vz: nz * 8, duur: 14 }); // prettier-ignore
  scherven(x + nx * 0.2, y, z + nz * 0.2, Math.ceil(7 * r * veel), { kleur: SOORT.glass[0], maat: 0.09, plat: 1, v: 5, op: 4, vx: nx * 10, vz: nz * 10, duur: 9 }); // prettier-ignore
  for (let k = 0; k < 16 * veel; k++) {
    const a = Math.random() * PI2,
      q = Math.random() * r;
    puff(
      1,
      x - nz * Math.cos(a) * q,
      y + Math.sin(a) * q,
      z + nx * Math.cos(a) * q,
      nx * (1 + Math.random() * 4) + (Math.random() - 0.5) * 2,
      0.3 + Math.random() * 1.2,
      nz * (1 + Math.random() * 4) + (Math.random() - 0.5) * 2,
      0.7 + Math.random() * 0.8,
      2.5 + Math.random() * 2.5,
      [0.42, 0.38, 0.33],
      0.42,
      Math.random() * 0.12,
      1.5
    );
  }
}
/** zet het breken klaar: een auto die hard genoeg tegen een gevel rijdt slaat er een gat in, als het spel dat toelaat (regels.breekt) */
export function buildBreuk(sc) {
  scene = sc;
  haak('ontploffing', (x, y, z, straal) => {
    if (regels.breekt) breek(x, y, z, clamp(straal * 0.2, 1, 2.4), Math.max(2.5, straal * 0.45));
  });
  /* een spel waarin niets breekt begint met hele muren */ haak('stap', () => {
    if (aantal.value && !regels.breekt) herstelGevels();
  });
  haak('botsing', v => {
    const p = G.pl;
    if (!regels.breekt || v < 9 || !p) return;
    const k = (p.v ?? 1) < -0.5 ? -1 : 1;
    breek(
      p.x + Math.cos(p.h) * 2.3 * k,
      p.y + 1,
      p.z - Math.sin(p.h) * 2.3 * k,
      clamp(0.9 + (v - 9) * 0.07, 0.9, 2),
      2.6
    );
  });
}

// De coupé waarin je als reiziger meerijdt: banken, tafeltjes, bagagerek, lampen en ramen zonder glas ervoor.
// Maten vanaf het midden van de bak: +x is vooruit, +y omhoog, +z naar rechts, de railkop ligt op 0.
import * as T from 'three';
import { GB } from '../bouw/geo.js';
import { binnenStof } from './cabine.js';

/** vloerhoogte, onder- en bovenkant van de ramen, afstand tussen de raamstijlen, halve breedte; oog: waar je zit */
export const COUPE = { vloer: 1.18, raam: [1.9, 3.0], stap: 2.1, half: 1.36, oog: [-1.22, 2.42, 0.66] };
const WAND = [0.55, 0.55, 0.52],
  LIJST = [0.05, 0.055, 0.06],
  HOUT = [0.3, 0.185, 0.095],
  STOF = [0.012, 0.045, 0.13],
  GEEL = [0.72, 0.42, 0.02],
  GRIJS = [0.24, 0.25, 0.26];
/** één bank voor twee, met de rug naar -k; het midden van de zitting ligt op x, e is de plek dwars */
function bank(b, x, z, k, f) {
  b.col(STOF).mat(0.96);
  b.at(x, f + 0.42, z).rbox(0.5, 0.13, 0.94, 0.05, 3);
  for (const e of [-0.24, 0.24]) {
    b.col(STOF);
    b.at(x - k * 0.29, f + 0.82, z + e, 0, 0, k * 0.14).rbox(0.12, 0.74, 0.45, 0.05, 3);
    /* stiksel: een lichte baan over rug en zitting */ b.col([0.03, 0.11, 0.24]);
    b.at(x - k * 0.226, f + 0.8, z + e, 0, 0, k * 0.14).rbox(0.02, 0.56, 0.2, 0.01, 1);
    b.at(x + 0.02, f + 0.487, z + e).rbox(0.4, 0.012, 0.2, 0.005, 1);
    b.col(GEEL);
    b.at(x - k * 0.335, f + 1.2, z + e, 0, 0, k * 0.14).rbox(0.11, 0.19, 0.32, 0.045, 3);
  }
  b.col(GRIJS).mat(0.45, 0.2);
  b.at(x - k * 0.37, f + 0.78, z, 0, 0, k * 0.14).rbox(0.035, 0.9, 0.96, 0.015, 2);
  b.at(x - k * 0.05, f + 0.32, z).rbox(0.46, 0.05, 0.9, 0.02, 1);
  b.at(x - k * 0.05, f + 0.16, z + Math.sign(z) * 0.24).box(0.09, 0.32, 0.4);
  /* armleuning aan het gangpad en een greep boven op de rug */ const g = z - Math.sign(z) * 0.49;
  b.at(x - k * 0.04, f + 0.62, g).rbox(0.36, 0.04, 0.05, 0.015, 2);
  b.at(x - k * 0.22, f + 0.54, g).box(0.04, 0.16, 0.035);
  b.col(GEEL).mat(0.35);
  b.at(x - k * 0.385, f + 1.31, g + Math.sign(z) * 0.06).rbox(0.04, 0.05, 0.13, 0.018, 2);
}
/** n: hoeveel ramen lang. In userData staan de lengte L en dx: zoveel verder naar voren dan bij tien ramen staat jouw bank */
export function maakCoupe(n = 10) {
  const b = new GB(),
    { vloer: f, raam, stap, half: w } = COUPE,
    [r0, r1] = raam,
    L = n * stap,
    dx = -L / 2 + (2 * Math.floor((n - 1) / 4) + 0.5) * stap + 1.05;
  // ---- vloer met een loper, plafond en de lange lijnen
  b.col([0.075, 0.08, 0.085]).mat(0.9);
  b.at(0, f - 0.04, 0).box(L, 0.08, w * 2);
  b.col([0.11, 0.12, 0.13]);
  b.at(0, f + 0.002, 0).box(L, 0.006, 0.5);
  b.col(GEEL).mat(0.7);
  for (const s of [1, -1]) b.at(0, f + 0.003, s * 0.262).box(L, 0.006, 0.02);
  b.col([0.62, 0.62, 0.6]).mat(0.75);
  b.at(0, 3.5, 0).box(L, 0.05, w * 2 - 0.5);
  for (const s of [1, -1]) {
    b.col(WAND).mat(0.62);
    b.at(0, (f + r0) / 2, s * (w + 0.02)).box(L, r0 - f, 0.08);
    b.at(0, (r1 + 3.3) / 2 + 0.02, s * (w + 0.02)).box(L, 3.3 - r1, 0.08);
    /* de ronding van wand naar plafond */ for (const [y, z, a] of [
      [3.31, w - 0.035, 0.45],
      [3.4, w - 0.11, 0.85],
      [3.47, w - 0.21, 1.25],
    ])
      b.at(0, y, s * z, -s * a).box(L, 0.13, 0.03);
    /* plint, kachelrooster en vensterbank */ b.col(GRIJS).mat(0.55, 0.2);
    b.at(0, f + 0.07, s * (w - 0.04)).box(L, 0.14, 0.05);
    b.col([0.4, 0.4, 0.385]).mat(0.5);
    b.at(0, r0 - 0.015, s * (w - 0.035)).rbox(L, 0.045, 0.12, 0.018, 2);
    for (let i = 0; i <= n; i++) {
      const x = -L / 2 + i * stap;
      b.col(WAND).mat(0.62);
      b.at(x, (r0 + r1) / 2, s * (w + 0.015)).box(0.34, r1 - r0, 0.075);
      b.col([0.46, 0.46, 0.44]);
      b.at(x, (r0 + r1) / 2, s * (w - 0.026)).rbox(0.2, r1 - r0, 0.03, 0.012, 1);
      /* jashaak */ b.col([0.5, 0.51, 0.52]).mat(0.3, 0.7);
      b.at(x, r1 - 0.2, s * (w - 0.06)).rbox(0.03, 0.06, 0.05, 0.012, 1);
      if (i === n) continue;
      /* raamrubber: vier kanten en een afgeronde hoek */ const m = x + stap / 2,
        h = (stap - 0.34) / 2,
        z = s * (w + 0.02);
      b.col(LIJST).mat(0.7);
      for (const e of [1, -1]) {
        b.at(m, (e > 0 ? r1 : r0) - e * 0.014, z).box(h * 2, 0.028, 0.09);
        b.at(m + e * (h - 0.014), (r0 + r1) / 2, z).box(0.028, r1 - r0, 0.09);
        for (const g of [1, -1]) {
          b.at(m + e * (h - 0.04), (g > 0 ? r1 : r0) - g * 0.04, z, 0, 0, Math.PI / 4).box(0.04, 0.04, 0.086);
        }
      }
      /* zonwering, een stukje uitgerold */ b.col([0.3, 0.31, 0.3]).mat(0.9);
      b.at(m, r1 - 0.045, s * (w - 0.03)).rbox(h * 2 - 0.02, 0.05, 0.05, 0.02, 2);
    }
    // ---- bagagerek met steunen, lichtlijn
    b.col([0.5, 0.51, 0.52]).mat(0.3, 0.75);
    for (const e of [0.1, 0.2, 0.3, 0.4]) b.at(0, 3.16, s * (w - e)).box(L - 0.4, 0.016, 0.022);
    b.at(0, 3.175, s * (w - 0.44)).box(L - 0.4, 0.035, 0.022);
    for (let i = 0; i <= n; i++) b.at(-L / 2 + i * stap, 3.15, s * (w - 0.23)).box(0.03, 0.022, 0.44);
    b.col([1, 0.95, 0.85]).mat(0.4, 0, 0.8);
    b.at(0, 3.472, s * 0.62).box(L - 0.8, 0.012, 0.1);
  }
  // ---- banken: steeds twee rijen tegenover elkaar met een tafeltje ertussen
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * stap,
      k = i & 1 ? -1 : 1;
    for (const s of [1, -1]) bank(b, x - k * 0.18, s * 0.82, k, f);
    if (i % 2 || i === n - 1) continue;
    for (const s of [1, -1]) {
      const t = x + stap / 2;
      b.col(HOUT).mat(0.42);
      b.at(t, f + 0.7, s * (w - 0.33)).rbox(0.62, 0.03, 0.58, 0.012, 2);
      b.col(GRIJS).mat(0.4, 0.4);
      b.at(t, f + 0.68, s * (w - 0.33)).rbox(0.64, 0.02, 0.6, 0.008, 1);
      b.at(t, f + 0.45, s * (w - 0.1), s * 0.5).box(0.06, 0.55, 0.04);
      /* afvalbakje onder het tafeltje */ b.at(t, f + 0.5, s * (w - 0.08)).rbox(0.24, 0.2, 0.1, 0.02, 2);
    }
  }
  /* een krant en een beker op jouw tafeltje */ const y = f + 0.716,
    z = w - 0.33;
  b.col([0.72, 0.71, 0.67]).mat(0.95);
  b.at(dx + 0.14, y + 0.004, z + 0.02, 0, 0.35).box(0.2, 0.008, 0.28);
  b.col([0.16, 0.16, 0.16]);
  b.at(dx + 0.09, y + 0.0085, z + 0.0, 0, 0.35).box(0.03, 0.001, 0.22);
  b.col([0.75, 0.74, 0.7]).mat(0.6);
  b.at(dx - 0.16, y + 0.05, z + 0.12).cyl(0.036, 0.028, 0.1, 18);
  b.col([0.2, 0.11, 0.05]);
  b.at(dx - 0.16, y + 0.102, z + 0.12).cyl(0.038, 0.038, 0.012, 18);
  // ---- kopwanden met een glazen deur
  for (const s of [1, -1]) {
    const x = (s * L) / 2;
    b.col(WAND).mat(0.62);
    for (const e of [1, -1]) b.at(x, (f + 3.5) / 2, e * (w + 0.42) * 0.5).box(0.08, 3.5 - f, w - 0.42);
    b.at(x, 3.35, 0).box(0.08, 0.35, 0.9);
    b.col([0.2, 0.22, 0.23]).mat(0.35, 0.4);
    b.at(x, f + 0.5, 0).box(0.05, 1, 0.82);
    for (const e of [1, -1]) b.at(x, f + 1.5, e * 0.38).box(0.05, 1, 0.08);
    b.at(x, f + 1.96, 0).box(0.05, 0.1, 0.82);
    b.col([0.03, 0.038, 0.044]).mat(0.08);
    b.at(x, f + 1.45, 0).box(0.02, 0.95, 0.72);
    b.col(GEEL).mat(0.4);
    b.at(x - s * 0.05, f + 1.05, 0.3).rbox(0.04, 0.3, 0.03, 0.01, 1);
  }
  const m = new T.Mesh(b.build(), binnenStof());
  m.castShadow = false;
  m.receiveShadow = true;
  Object.assign(m.userData, { L, dx });
  return m;
}

// De schil van een woning: vloer, plafond, buitenmuren met ramen en deuren langs de omtrek, en de binnenmuren met hun doorgangen.
import * as T from 'three';
import { mengK } from '../kamer/vormen.js';
import { CEL } from './omtrek.js';

export const HOOG = 2.7;
/** ramen in buitenmuur m (lengte l), naast de deuren `D` (plek langs de muur): [{ u, w, y0, y1 }] */
function ramen(l, D, groot) {
  const uit = [],
    B = D.map(q => [q - 0.75, q + 0.75]).sort((x, y) => x[0] - y[0]);
  let u = 0.45;
  for (const [a, b] of [...B, [l - 0.45, 0]]) {
    const vrij = a - u;
    if (vrij > 0.9) {
      const n = Math.max(1, Math.round(vrij / 3.6)),
        w = Math.min(groot ? 2.3 : 1.5, vrij / n - 0.25);
      for (let i = 0; i < n; i++) uit.push({ u: u + ((i + 0.5) * vrij) / n, w, y0: groot ? 0.62 : 0.95, y1: 2.3 });
    }
    u = Math.max(u, b);
  }
  return uit;
}
/** Bouwt de schil in kamer (gereedschap). P = plattegrond, z0/x0 = verschuiving naar het midden van de voorkant, st = stijl, buitenvrij(a, b, na, nb) = is het daar buiten vrij uitzicht?
    Geeft de ramen terug, voor gordijnen en vensterbanken */
export function schil(kamer, P, st, vast, buitenvrij) {
  const { b, k, bx, op, pl, r, wandK, K, W, STAAL, bd } = kamer,
    { rand, deuren, R } = P,
    H = HOOG,
    muur = wandK.map(q => q * 0.9),
    uit = [];
  K.wand = muur;
  const plaat = (y, kl, p, ru, om) => {
    k(kl, ru);
    const o = b.p.length / 3;
    for (const [x, z] of rand) {
      b.p.push(x, y, z);
      b.n.push(0, om ? -1 : 1, 0);
      b.c.push(...b.cc);
      b.r.push(...b.rm);
      b.a.push(p);
    }
    for (const t of T.ShapeUtils.triangulateShape(
      rand.map(q => new T.Vector2(...q)),
      []
    ))
      b.i.push(...t.map(i => i + o));
  };
  plaat(0, st.vk, st.vloer, 0.5, 0);
  plaat(H, [0.7, 0.7, 0.685], 0, 0.95, 1);
  // tegels in de gang, de keuken en de bijkeuken
  for (const q of P.kamers) {
    if (!/gang|hal|keuken/.test(q.soort)) continue;
    k(/gang|hal/.test(q.soort) ? [0.3, 0.3, 0.3] : [0.52, 0.49, 0.45], 0.4);
    const S = new Set(q.cellen);
    for (const c of [...q.cellen].sort((x, y) => x - y)) {
      if (!S.has(c)) continue;
      let n = 1,
        m = 1;
      while (S.has(c + n) && (c % R.nx) + n < R.nx) n++;
      for (; ; m++) {
        let ok = true;
        for (let i = 0; i < n && ok; i++) ok = S.has(c + m * R.nx + i);
        if (!ok) break;
      }
      for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) S.delete(c + y * R.nx + x);
      kamer.vl(
        2,
        n * CEL,
        m * CEL,
        R.a0 + ((c % R.nx) + n / 2) * CEL,
        0.004,
        R.b0 + (Math.floor(c / R.nx) + m / 2) * CEL,
        -Math.PI / 2
      );
    }
  }
  /** rechthoek van een muur: van u0 tot u1 langs de muur en van y0 tot y1 omhoog */
  const vlak = (u0, u1, y0, y1, p = 3) =>
    u1 - u0 > 0.005 && y1 - y0 > 0.005 && kamer.vl(p, u1 - u0, y1 - y0, (u0 + u1) / 2, (y0 + y1) / 2, 0, 0);
  /** stuk uitzicht: het beeld van buiten, op de plek waar je het door dit raam zou zien */
  const zicht = (u0, u1, y0, y1, z, a, h) => {
    const o = b.p.length / 3,
      kant = a.nb > 0.6 ? 1 : a.nb < -0.6 ? -1 : 0;
    for (const [u, y] of [
      [u0, y0],
      [u1, y0],
      [u1, y1],
      [u0, y1],
    ]) {
      const x = a.x + u * Math.cos(h),
        q = kant ? 0.5 - (kant * x) / W : 0.35 + ((u - u0) / (u1 - u0)) * 0.3;
      b.p.push(u, y, z);
      b.n.push(0, 0, 1);
      b.c.push(1, 1, 1);
      b.r.push(0.5, q, 0.02 + ((y - 0.1) / 2.8) * 0.96);
      b.a.push(6);
    }
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const kz = st.oud ? [0.3, 0.2, 0.12] : [0.72, 0.72, 0.7];
  for (let i = 0; i < rand.length; i++) {
    const [x0, z0] = rand[i],
      [x1, z1] = rand[(i + 1) % rand.length],
      l = Math.hypot(x1 - x0, z1 - z0);
    if (l < 0.05) continue;
    const na = -(z1 - z0) / l,
      nb = (x1 - x0) / l,
      h = Math.atan2(na, nb),
      A = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, na, nb },
      D = deuren.filter(q => q.muur === i),
      // langs de muur loopt u in dit stelsel van -l/2 tot l/2; de deur telt vanaf het begin van de muur
      zicht_ = buitenvrij(A.x, A.z, na, nb),
      L =
        !zicht_ || l < 1.8
          ? []
          : ramen(
              l,
              D.map(q => q.u),
              nb > 0.6 || nb < -0.6
            );
    op(A.x, A.z, h, () => {
      k(muur, 0.85);
      const G = [
        ...L.map(q => ({ ...q, raam: 1 })),
        ...D.map(q => ({ u: q.u, w: 0.98, y0: 0, y1: 2.12, deur: q })),
      ].sort((x, y) => x.u - y.u);
      let u = -l / 2;
      for (const q of G) {
        const c = q.u - l / 2,
          a = c - q.w / 2,
          e = c + q.w / 2;
        k(muur, 0.85);
        vlak(u, a, 0, H);
        vlak(a, e, 0, q.y0);
        vlak(a, e, q.y1, H);
        u = e;
        k(kz, 0.4);
        for (const x of [a, e]) bx(x, q.y0, -0.03, 0.06, q.y1 - q.y0, 0.16);
        bx(c, q.y1 - 0.03, -0.03, q.w + 0.06, 0.06, 0.16);
        if (q.raam) {
          zicht(a, e, q.y0, q.y1, -0.09, A, h);
          bx(c, q.y0 - 0.04, 0.05, q.w + 0.12, 0.04, 0.24);
          bx(c + (q.w > 1.6 ? q.w * 0.18 : 0), q.y0, -0.07, 0.045, q.y1 - q.y0, 0.05);
          bx(c, 1.85, -0.07, q.w, 0.045, 0.05);
          uit.push({ ...q, x: A.x + c * Math.cos(h), z: A.z - c * Math.sin(h), h });
        } else {
          const voor = q.deur.d.kant === 'voor';
          k(voor ? mengK(kamer.ac, [0.2, 0.2, 0.2], 0.3) : kz, 0.4);
          if (voor) {
            bx(c, 0.01, -0.05, 0.92, 2.08, 0.045);
            k([0.7, 0.69, 0.66], 0.5);
            bx(c, 1.02, -0.024, 0.28, 0.06, 0.008);
            zicht(c - 0.17, c + 0.17, 1.35, 1.8, -0.024, A, h);
          } else {
            for (const e_ of [-1, 1]) bx(c + e_ * 0.41, 0.01, -0.05, 0.1, 2.08, 0.045);
            bx(c, 0.01, -0.05, 0.92, 0.42, 0.045);
            bx(c, 1.98, -0.05, 0.92, 0.1, 0.045);
            zicht(c - 0.36, c + 0.36, 0.43, 1.98, -0.06, A, h);
          }
          STAAL();
          bx(c + 0.36, 1.04, 0.0, 0.12, 0.02, 0.05);
          k([0.06, 0.055, 0.05], 0.95);
          bx(c, 0.002, 0.45, 0.8, 0.012, 0.5, 24);
        }
      }
      k(muur, 0.85);
      vlak(u, l / 2, 0, H);
    });
  }
  // ---- binnenmuren
  const D = 0.1;
  for (const [x0, z0, x1, z1] of P.muren) {
    k(muur, 0.85);
    const dw = x0 !== x1;
    bx((x0 + x1) / 2, 0, (z0 + z1) / 2, dw ? x1 - x0 : D, H, dw ? D : z1 - z0, 3);
  }
  for (const g of P.doorgangen) {
    const [x, z] = g.dwars ? [g.mid, g.lijn] : [g.lijn, g.mid];
    op(x, z, g.dwars ? 0 : Math.PI / 2, () => {
      k(muur, 0.85);
      bx(0, 2.12, 0, g.breed, H - 2.12, D, 3);
      k(kz, 0.4);
      for (const e of [-1, 1]) bx(e * (g.breed / 2 - 0.02), 0, 0, 0.05, 2.12, D + 0.04);
      bx(0, 2.08, 0, g.breed, 0.05, D + 0.04);
    });
  }
  void [vast, r, pl, bd];
  return uit;
}

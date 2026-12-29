// Voordeuren: per gebouw van een tegel staat hier waar de deur zit. Een gebouw zonder deur krijgt er een, op de best bereikbare gevel.
// Draait in de hulpdraad, dus zonder three.js. De maten zijn die van de gevelshader (gevelstijl.js) en van gevel.js.
import { h11 } from '../gevel.js';
import { losseDeur, schuurDeur } from '../gevelbouw.js';
export { losseDeur, schuurDeur };

/** soorten deuren, in de volgorde van het getal in t.deur */
export const SOORT = ['huis', 'flat', 'kantoor', 'winkel', 'bedrijf', 'schuur', 'kerk'];
/** getallen per deur in t.deur: x, y, z, naar buiten x, z, soort, breedte en diepte van de woning, zaad, bouwstijl, breedte van de deur, goothoogte, muur links en rechts van de deur,
    kant (0 voordeur, 1 achterdeur of zijdeur), rangnummer van de voordeur waar hij bij hoort, 1 als je er vanaf de straat kunt komen, en blokgetal van het pand */
export const PER = 18;
const SOORT_VAN = [0, 0, 0, 0, 1, 1, 2, 3, 4, 5, 2, 2, 6, 2, 2];

/** Rijtjesgevel (stijl 0 tot en met 3) van W meter: per huis het midden van de voordeur en de rand van het huis. Zelfde stramien als in de gevelshader. */
export function rijDeuren(W, sd) {
  const n = W > 8.2 ? Math.max(1, Math.floor(W / 5.4 + 0.35)) : 1,
    hw = W / n,
    spiegel = h11(sd * 2.31 + 0.7) >= 0.5 ? 1 : 0;
  return Array.from({ length: n }, (_, i) => ({
    c: i * hw + ((i + spiegel) % 2 === 0 ? 0.99 : hw - 0.99),
    a: i * hw,
    b: (i + 1) * hw,
  }));
}
/** staat er op deze plek al een roldeur? (bedrijfshal, zie gevel.js) */
const bijRoldeur = (W, kant, c) => {
  if (kant !== 1 || W <= 9) return false;
  for (let u = 2; u < W - 4; u += 7.5) if (c > u - 0.8 && c < u + 4.1) return true;
  return false;
};

/** Zet elke gevel met zijn voorkant naar buiten. In de bron staat bijna de helft andersom: de straat werd dan aan de binnenkant gezocht en het huis kreeg geen voorgevel, en dorpels en luifels zaten in de muur.
    M = muren uit deuren(), kl = klasse van de grond op (x, z) */
function buitenkant(M, kl) {
  for (const m of M) {
    if (m.W < 0.6) continue;
    let uit = 0,
      bin = 0;
    for (const f of [0.2, 0.5, 0.8])
      for (const d of [0.9, 1.5]) {
        const x = m.x + m.tx * m.W * f,
          z = m.z + m.tz * m.W * f;
        if (kl(x + m.nx * d, z + m.nz * d) === 18) uit++;
        if (kl(x - m.nx * d, z - m.nz * d) === 18) bin++;
      }
    if (uit - bin < 3) continue;
    m.om = 1;
    m.x += m.tx * m.W;
    m.z += m.tz * m.W;
    m.tx = -m.tx;
    m.tz = -m.tz;
    m.nx = -m.nx;
    m.nz = -m.nz;
    m.U = m.U.map(([a, b]) => [m.W - b, m.W - a]);
    // zelfde regel als in de bron: binnen 8,5 meter verharding is het de straatkant
    let straat = 99;
    for (const f of [0.25, 0.75])
      for (let d = 1; d < 8.5; d += 0.5) {
        const k = kl(m.x + m.tx * m.W * f + m.nx * d, m.z + m.tz * m.W * f + m.nz * d);
        if (k === 18 && d > 1.4) break;
        if ((k > 0 && k < 8) || k === 14) {
          straat = Math.min(straat, d);
          break;
        }
      }
    if (m.fl % 4) m.fl = (m.fl & ~3) | (straat < 8.5 ? 1 : 2);
  }
}

/** de vakjes van een halve meter waar hek i van F overheen loopt */
function* hekCellen(F, i, X0, Z0) {
  const l = Math.hypot(F[i + 3] - F[i], F[i + 4] - F[i + 1]),
    n = Math.ceil(l * 5) + 1;
  for (let k = 0; k <= n; k++) {
    const c = Math.floor((F[i] + ((F[i + 3] - F[i]) * k) / n - X0) * 2),
      r = Math.floor((F[i + 1] + ((F[i + 4] - F[i + 1]) * k) / n - Z0) * 2);
    if (c >= 0 && r >= 0 && c < 500 && r < 500) yield r * 500 + c;
  }
}
/** maakt alles bereikbaar waar je vanaf de vakjes in `rij` kunt komen */
function vloei(vrij, rij) {
  while (rij.length) {
    const i = rij.pop(),
      c = i % 500;
    if (c && !vrij[i - 1]) rij.push((vrij[i - 1] = 1) && i - 1);
    if (c < 499 && !vrij[i + 1]) rij.push((vrij[i + 1] = 1) && i + 1);
    if (i > 499 && !vrij[i - 500]) rij.push((vrij[i - 500] = 1) && i - 500);
    if (i < 249500 && !vrij[i + 500]) rij.push((vrij[i + 500] = 1) && i + 500);
  }
}
/** Per halve meter van de tegel: 0 ingesloten, 1 bereikbaar vanaf de straat, 2 dicht (pand, water, geluidsscherm, leuning), 3 een hek, haag, muurtje of schutting */
function loopgrond(t) {
  const X0 = t.ix * 250,
    Z0 = -(t.iy + 1) * 250,
    F = t.hek || [],
    vrij = new Uint8Array(250000),
    rij = [];
  for (let i = 0; i < 250000; i++) if (t.klas[i] === 18 || t.klas[i] === 17) vrij[i] = 2;
  for (let i = 0; i < F.length; i += 8) {
    if (F[i + 6] < 0.5) continue;
    const w = F[i + 7] === 2 || F[i + 7] === 5 ? 2 : 3;
    for (const c of hekCellen(F, i, X0, Z0)) if (vrij[c] !== 2) vrij[c] = w;
  }
  for (let i = 0; i < 250000; i++)
    if (!vrij[i] && t.klas[i] > 0 && t.klas[i] < 8) {
      vrij[i] = 1;
      rij.push(i);
    }
  vloei(vrij, rij);
  return vrij;
}
/** Een voordeur achter een dicht hek krijgt een doorgang: een opening van 1,3 meter in elk hek op de kortste weg naar de straat. Past t.hek en t.deur aan. */
export function poortjes(t, vrij = loopgrond(t)) {
  const D = t.deur,
    X0 = t.ix * 250,
    Z0 = -(t.iy + 1) * 250,
    GAT = 0.65;
  let F = null;
  for (let q = 0; q < (D?.length || 0); q += PER) {
    if (D[q + 14] || D[q + 5] === 5) continue;
    let begin = -1,
      goed = false;
    for (const d of [1, 1.5, 2]) {
      const c = Math.floor((D[q] + D[q + 3] * d - X0) * 2),
        r = Math.floor((D[q + 2] + D[q + 4] * d - Z0) * 2);
      if (c < 0 || r < 0 || c > 499 || r > 499 || vrij[r * 500 + c] === 1) goed = true;
      else if (begin < 0 && vrij[r * 500 + c] !== 2) begin = r * 500 + c;
    }
    D[q + 16] = goed ? 1 : 0;
    if (goed || begin < 0) continue;
    // zo weinig mogelijk hekken oversteken: laag 0 zonder hek, laag 1 door één hek, enzovoort
    const van = new Map([[begin, -1]]);
    let laag = [begin],
      eind = -1,
      rand = false; // loopt het terrein door in de tegel hiernaast? Dan is het daar wel met een straat verbonden
    for (let n = 0; n < 4 && laag.length && eind < 0; n++) {
      const verder = [];
      for (let k = 0; k < laag.length && eind < 0 && van.size < 40000; k++) {
        const i = laag[k],
          c = i % 500;
        if (!c || c === 499 || i < 500 || i >= 249500) rand = true;
        for (const j of [c ? i - 1 : -1, c < 499 ? i + 1 : -1, i - 500, i + 500]) {
          if (j < 0 || j > 249999 || van.has(j) || vrij[j] === 2) continue;
          van.set(j, i);
          if (vrij[j] === 1) {
            eind = j;
            break;
          }
          (vrij[j] === 3 && vrij[i] !== 3 ? verder : laag).push(j);
        }
      }
      laag = verder;
    }
    if (eind < 0) {
      if (rand) D[q + 16] = 1;
      continue;
    }
    F ||= Array.from(t.hek);
    const pad = [];
    for (let i = eind; i >= 0; i = van.get(i)) pad.push(i);
    for (const i of pad) {
      if (vrij[i] !== 3) continue;
      const x = X0 + ((i % 500) + 0.5) / 2,
        z = Z0 + (Math.floor(i / 500) + 0.5) / 2,
        N = [];
      for (let k = 0; k < F.length; k += 8) {
        const h = F.slice(k, k + 8),
          dx = h[3] - h[0],
          dz = h[4] - h[1],
          l = Math.hypot(dx, dz) || 1e-6,
          u = ((x - h[0]) * dx + (z - h[1]) * dz) / l,
          v = Math.abs((x - h[0]) * dz - (z - h[1]) * dx) / l;
        if (v > GAT || u < -GAT || u > l + GAT || h[7] === 2 || h[7] === 5) {
          N.push(...h);
          continue;
        }
        const op = f => [h[0] + dx * f, h[1] + dz * f, h[2] + (h[5] - h[2]) * f];
        if (u - GAT > 0.3) N.push(h[0], h[1], h[2], ...op((u - GAT) / l), h[6], h[7]);
        if (l - u - GAT > 0.3) N.push(...op((u + GAT) / l), h[3], h[4], h[5], h[6], h[7]);
      }
      F = N;
      for (const j of [i, i - 1, i + 1, i - 500, i + 500]) if (vrij[j] === 3) vrij[j] = 0;
    }
    const open = pad.filter(i => vrij[i] < 2);
    for (const i of open) vrij[i] = 1;
    vloei(vrij, open);
    D[q + 16] = 1;
  }
  if (F) t.hek = new Float32Array(F);
}

/** Zet de voordeuren van tegel t in t.deur (PER getallen per deur). `spanU` = per gevelvlak van t.gevel het begin en eind van de onderrand.
    Ligt een gevel andersom, dan wordt hij omgedraaid (buitenkant). Heeft een gebouw geen deur, dan wordt een gevel zijn voorkant (vlag 1) of krijgt hij een losse deur (vlag 128, met de plek in de hoogste vier bits van de stijl). */
export function deuren(t, spanU) {
  const G = t.gevel,
    X0 = t.ix * 250,
    Z0 = -(t.iy + 1) * 250,
    uit = [];
  const kl = (x, z) => {
      const c = Math.floor((x - X0) * 2),
        r = Math.floor((z - Z0) * 2);
      return c < 0 || r < 0 || c > 499 || r > 499 ? -1 : t.klas[r * 500 + c];
    },
    hg = (x, z) => {
      const c = Math.min(125.99, Math.max(0, (x - X0) / 2 + 0.5)),
        r = Math.min(125.99, Math.max(0, (z - Z0) / 2 + 0.5)),
        i = c | 0,
        j = r | 0,
        u = c - i,
        v = r - j,
        k = j * 127 + i,
        h = t.hoogte;
      return ((h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + 127] * (1 - u) + h[k + 128] * u) * v) / 100;
    };
  // ---- muren samenvoegen, en muren tot gebouwen
  const M = new Map();
  for (let i = 0, j = 0; i < G.length; i += 13, j += 2) {
    if (G[i + 10] & 8) continue;
    const id = `${Math.round(G[i] * 4)},${Math.round(G[i + 2] * 4)},${Math.round(G[i + 7] * 4)},${G[i + 11]}`,
      m = M.get(id);
    if (m) {
      m.L.push(i);
      m.U.push([spanU[j], spanU[j + 1]]);
      continue;
    }
    M.set(id, {
      L: [i],
      U: [[spanU[j], spanU[j + 1]]],
      x: G[i],
      y: G[i + 1],
      z: G[i + 2],
      tx: G[i + 3],
      tz: G[i + 4],
      nx: G[i + 5],
      nz: G[i + 6],
      W: G[i + 7],
      H: G[i + 8],
      s: G[i + 9],
      fl: G[i + 10],
      sd: G[i + 11],
      bk: G[i + 12],
      k: 0,
    });
  }
  // een topgevel bestaat uit losse driehoeken die in het midden aan elkaar grenzen: voor de deur is dat een stuk muur
  for (const m of M.values()) {
    const U = m.U.sort((a, b) => a[0] - b[0]);
    m.U = [U[0]];
    for (const [a, b] of U.slice(1)) {
      const q = m.U.at(-1);
      if (a <= q[1] + 0.05) m.U[m.U.length - 1] = [q[0], Math.max(q[1], b)];
      else m.U.push([a, b]);
    }
  }
  for (const m of M.values()) m.bron = { x: m.x, z: m.z, tx: m.tx, tz: m.tz, fl: m.fl };
  buitenkant(M.values(), kl);
  const P = (m, u, d) => [m.x + m.tx * u + m.nx * d, m.z + m.tz * u + m.nz * d],
    B = new Map();
  for (const m of M.values()) {
    const k = `${m.sd},${m.bk},${m.s}`,
      [mx, mz] = P(m, m.W / 2, 0);
    m.mx = mx;
    m.mz = mz;
    let L = B.get(k);
    if (!L) B.set(k, (L = []));
    // twee panden met toevallig hetzelfde zaad liggen niet naast elkaar
    const hoort = L.filter(g => g.some(q => Math.hypot(q.mx - mx, q.mz - mz) < (q.W + m.W) / 2 + 9));
    if (!hoort.length) L.push([m]);
    else {
      const g = hoort[0];
      g.push(m);
      for (const h of hoort.slice(1)) {
        g.push(...h);
        L.splice(L.indexOf(h), 1);
      }
    }
  }
  const vrij = loopgrond(t); // waar kun je vanaf de straat lopen?
  /** kun je van de plek voor deze deur naar de straat lopen? */
  const eruit = (m, c) =>
    [1, 1.5, 2].some(d => {
      const [x, z] = P(m, c, d),
        i = Math.floor((x - X0) * 2),
        j = Math.floor((z - Z0) * 2);
      return i < 0 || j < 0 || i > 499 || j > 499 || vrij[j * 500 + i] === 1;
    });
  /** staat er vlak voor deze deur een ander gebouw, of ligt er water? */
  const verstopt = (m, c) => [1, 1.5, 2].every(d => (q => q === 18 || q === 17)(kl(...P(m, c, d))));
  /** hoe goed kun je bij deze deur komen? Lager is beter; Infinity = daar kan geen deur. `nood` = ook een smalle steeg is goed */
  const kosten = (m, c, br, nood) => {
    if (!m.U.some(([a, b]) => c - br / 2 > a - 0.05 && c + br / 2 < b + 0.05)) return Infinity;
    const [gx, gz] = P(m, c, 0.6),
      dy = hg(gx, gz) - m.y;
    if (Math.abs(dy) > 1.2) return Infinity;
    let k = Math.abs(dy) * 8 + (m.fl % 4 === 1 ? 0 : 3),
      ver = 14;
    for (let d = 0.75; d < 22; d += 0.5) {
      const q = kl(...P(m, c, d));
      if ((q === 18 && d > 1.2) || q === 17) {
        if (d < (nood ? 1.3 : 2.4)) return Infinity;
        ver = d < 2.4 ? 30 : 18;
        break;
      }
      if ((q > 0 && q < 8) || q === 9 || q === 14 || q === 15 || q === 20) {
        ver = Math.max(0, d - 1);
        break;
      }
      if (q === -1) break;
    }
    k += ver;
    if (!eruit(m, c)) k += 15;
    return k;
  };
  /** schrijft de deuren L in gevel m op; geeft hun rangnummers */
  const zet = (m, L, gebouw, kant, bij) => {
    // diepte van het gebouw achter deze gevel
    let D = 0;
    for (const q of gebouw)
      for (const u of [0, q.W]) {
        const [x, z] = P(q, u, 0);
        D = Math.max(D, -((x - m.x) * m.nx + (z - m.z) * m.nz));
      }
    return L.map(({ c, a, b, br }) => {
      const [x, z] = P(m, c, 0.02),
        [gx, gz] = P(m, c, 0.5),
        dy = hg(gx, gz) - m.y,
        nr = uit.length / PER;
      uit.push(
        x,
        m.y + (Math.abs(dy) < 0.8 ? dy : 0),
        z,
        m.nx,
        m.nz,
        SOORT_VAN[m.s] ?? 2,
        b - a,
        D || Math.min(10, m.W),
        Math.floor(h11(m.sd * 3.7 + m.bk * 1.3 + Math.round(x * 2) * 0.17 + Math.round(z * 2) * 0.031) * 1e6),
        m.s,
        br,
        m.H,
        c - a,
        b - c,
        kant,
        kant ? bij : nr,
        eruit(m, c) ? 1 : 0,
        m.sd * 256 + m.bk
      );
      return nr;
    });
  };
  const heel = (m, L) => L.filter(d => m.U.some(([a, b]) => d.c > a && d.c < b)).map(d => ({ ...d, br: 1.02 }));
  /** gevel m krijgt een losse deur op plek k */
  const merkLos = (m, k) => {
    m.fl |= 128;
    m.k = k;
  };
  /** Achterdeuren en zijdeuren van de woningen achter voorgevel m (voordeuren L, rangnummers N): wat er al aan deuren in andere gevels zit, en anders een deur in de achtergevel */
  const achter = (m, L, N, g) => {
    /** de deur van woning i in gevel q; had die nog geen voordeur, dan is dit hem */
    const zetBij = (q, d, i) => {
      if (N[i] >= 0) return zet(q, [d], g, 1, N[i]);
      const u = [L[i].a, L[i].b]
          .map(a => (P(m, a, 0)[0] - q.x) * q.tx + (P(m, a, 0)[1] - q.z) * q.tz)
          .sort((a, b) => a - b),
        a = Math.max(0, u[0]),
        b = Math.min(q.W, u[1]);
      N[i] = zet(q, [d.c - a > 0.5 && b - d.c > 0.5 ? { ...d, a, b } : d], g, 0)[0];
    };
    const plek = (q, c) => {
      const [x, z] = P(q, c, -0.3),
        u = (x - m.x) * m.tx + (z - m.z) * m.tz;
      return L.length < 2 ? 0 : L.findIndex(d => u > d.a && u < d.b);
    };
    const gehad = new Set();
    for (const q of g) {
      if (q === m || q.s > 3 || q.fl % 4 !== 1 || q.fl & 16 || q.W <= 3.2) continue;
      for (const d of heel(q, rijDeuren(q.W, q.sd))) {
        const i = plek(q, d.c);
        if (i < 0 || !(kosten(q, d.c, 1.02) < Infinity)) continue;
        zetBij(q, d, i);
        gehad.add(i);
      }
    }
    for (let i = 0; i < L.length; i++) {
      if (gehad.has(i)) continue;
      let best = null,
        bk = 40;
      for (const q of g) {
        if (
          q === m ||
          q.los ||
          q.fl % 4 === 0 ||
          q.W < 1.6 ||
          q.H < 2.1 ||
          (q.fl % 4 === 1 && !(q.fl & 16) && q.W > 3.2)
        )
          continue;
        const tegen = q.nx * m.nx + q.nz * m.nz;
        if (tegen > 0.3) continue;
        for (let k = 0; k < 16; k++) {
          const d = losseDeur(q.W, q.s, k);
          if (plek(q, d.c) !== i) continue;
          const w = kosten(q, d.c, d.b) + (tegen > -0.7 ? 14 : 0) + k * 0.05;
          if (w < bk) {
            bk = w;
            best = { q, k, d };
          }
        }
      }
      if (!best) continue;
      best.q.los = 1;
      merkLos(best.q, best.k);
      zetBij(best.q, { c: best.d.c, a: 0, b: best.q.W, br: best.d.b }, i);
    }
  };
  /** voorgevel m met voordeuren L, en daarna de achterdeuren. Zit een voordeur dicht achter een ander gebouw, dan krijgt die woning zijn voordeur in een andere gevel. */
  const voor = (m, L, g) => {
    const N = L.map(d => (L.length > 1 && verstopt(m, d.c) ? -1 : zet(m, [d], g, 0)[0]));
    achter(m, L, N, g);
  };
  // ---- per gebouw
  const open = (m, nood) => (m.fl % 4 > 0 || nood) && m.W >= (nood ? 1.25 : 1.5) && m.H >= 2.1;
  for (const L of B.values())
    for (const g of L) {
      const s = g[0].s;
      let best = null,
        bk = Infinity;
      // eerst een gevel die al voordeuren heeft: de best bereikbare is de voorkant
      for (const m of g) {
        if (s > 3 || m.fl % 4 !== 1 || m.fl & 16 || m.W <= 3.2) continue;
        const R = heel(m, rijDeuren(m.W, m.sd)),
          q = Math.min(60, ...R.map(d => kosten(m, d.c, 1.02))) - Math.min(m.W, 8) * 0.2;
        if (q < bk && R.some(d => !verstopt(m, d.c))) {
          bk = q;
          best = { m, R };
        }
      }
      if (best) {
        voor(best.m, best.R, g);
        continue;
      }
      if (s === 9) {
        // een schuur aan de straat heeft al een deur of een garagedeur
        const m = g.filter(m => m.fl % 4 === 1 && m.W > 1.6 && m.H >= 2.1).sort((p, q) => q.W - p.W)[0];
        if (m) {
          const d = schuurDeur(m.W, m.sd);
          zet(m, [{ c: d.c, a: 0, b: m.W, br: d.b }], g, 0);
          continue;
        }
      }
      // lukt het niet, dan nog eens met minder eisen: een steeg, een blinde of een heel smalle gevel
      for (const nood of [false, true]) {
        if (best) break;
        for (const m of g) {
          if (!open(m, nood)) continue;
          if (s <= 3 && m.W > 3.2 && !(m.fl & 16)) {
            const R = heel(m, rijDeuren(m.W, m.sd)),
              q = Math.min(...R.map(d => kosten(m, d.c, 1.02, nood)));
            if (q < bk) {
              bk = q;
              best = { m, R };
            }
            if (!nood) continue; // de vaste plek is dicht: ergens anders in deze gevel mag dan ook
          }
          // hoe breder de gevel, hoe eerder dat de voorkant is
          const breed = Math.min(m.W, 25) * 0.25,
            n = m.W < 4 ? 1 : 15;
          for (let k = n === 1 ? 8 : 0; k <= 15; k += n === 1 ? 99 : 1) {
            const d = losseDeur(m.W, s, k);
            if (s === 8 && bijRoldeur(m.W, m.fl % 4, d.c)) continue;
            const q = kosten(m, d.c, d.b, nood) - breed + Math.abs(k - 7.5) * 0.12 + (s <= 3 ? 2 : 0);
            if (q < bk) {
              bk = q;
              best = { m, k, d };
            }
          }
        }
      }
      if (!best) continue;
      const { m, k, d, R } = best;
      let L = R;
      if (R) m.fl = (m.fl & ~3) | 1;
      else {
        if (m.fl % 4 === 0 || (s <= 3 && m.W > 3.2 && !(m.fl & 16))) m.fl = (m.fl & ~3) | 2;
        merkLos(m, k);
        L = [{ c: d.c, a: 0, b: m.W, br: d.b }];
      }
      if (s <= 3) voor(m, L, g);
      else zet(m, L, g, 0);
    }
  t.deur = new Float32Array(uit);
  poortjes(t, vrij);
  const L = [];
  for (const m of M.values()) {
    if (!m.om && m.fl === m.bron.fl) continue;
    L.push(m);
    for (const i of m.L) {
      G[i] = m.x;
      G[i + 2] = m.z;
      G[i + 3] = m.tx;
      G[i + 4] = m.tz;
      G[i + 5] = m.nx;
      G[i + 6] = m.nz;
      G[i + 10] = m.fl | (m.k << 8); // in t.gevel staat de plek van de deur boven de vlaggen
    }
  }
  if (L.length) merk(t, L);
}
/** wat er aan de muren L veranderd is ook in het tekenklare net zetten */
function merk(t, L) {
  const v = t.pand.v,
    S = new Int16Array(v),
    B = new Int8Array(v),
    U = new Uint8Array(v),
    K = new Map(),
    sleutel = (w, h, sd, bk) => ((w * 65536 + h) * 256 + sd) * 256 + bk;
  for (const m of L) {
    const k = sleutel(Math.round(m.W * 100), Math.round(m.H * 100), m.sd, m.bk);
    (K.get(k) || K.set(k, []).get(k)).push(m);
  }
  for (let a = 0; a < t.pand.nv; a++) {
    const i = a * 12,
      b = a * 24;
    if (B[b + 11] || U[b + 21] & 8) continue;
    const l = K.get(sleutel(S[i + 8], S[i + 9], U[b + 22], U[b + 23]));
    if (!l) continue;
    const x = S[i] / 100 + t.ox,
      z = t.oz - S[i + 1] / 100,
      u = S[i + 6] / 100;
    for (const m of l) {
      const o = m.bron;
      if (Math.hypot(o.x + o.tx * u - x, o.z + o.tz * u - z) > 0.3) continue;
      if (m.om) {
        S[i + 6] = Math.max(0, S[i + 8] - S[i + 6]);
        B[b + 8] = -B[b + 8];
        B[b + 9] = -B[b + 9];
      }
      U[b + 21] = (m.fl & 223) | (U[b + 21] & 32);
      U[b + 20] = m.s | (m.k << 4);
      break;
    }
  }
}

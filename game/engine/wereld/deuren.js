// Waar de deuren van gebouwen zitten: opzoeken rond een plek. De hulpdraad heeft ze per tegel uitgerekend (tegel/deuren.js).
import { TG, tk, TEGEL, cls } from '../kern/core.js';
import { PER, SOORT } from './tegel/deuren.js';

const LEEG = [];
/** Een deur op de rand van zijn tegel komt uit in de tegel hiernaast, en die kent de hulpdraad niet: pas hier is te zien of daar een gebouw tegenaan staat. */
const vrijuit = d => [1, 1.5, 2].some(k => ![17, 18].includes(cls(d.x + d.nx * k, d.z + d.nz * k)));
/** de deuren van een geladen tegel als voorwerpen; pas gemaakt als iemand erom vraagt, daarna bewaard bij de tegel */
export function tegelDeuren(t) {
  if (t.deurL) return t.deurL;
  const A = t.deur;
  if (!A?.length) return LEEG;
  const L = [];
  for (let i = 0; i < A.length; i += PER) {
    const x = A[i],
      z = A[i + 2],
      nx = A[i + 3],
      nz = A[i + 4];
    L.push({
      x,
      y: A[i + 1],
      z,
      nx,
      nz,
      /** kijkrichting van wie met zijn rug naar de deur staat: zelfde hoek als `h` van speler en auto */
      richting: Math.atan2(-nz, nx),
      gebouw: `${Math.round(x)}_${Math.round(z)}`,
      soort: SOORT[A[i + 5]],
      kant: A[i + 14] ? 'achter' : 'voor',
      breed: A[i + 6],
      diep: A[i + 7],
      zaad: A[i + 8],
      stijl: A[i + 9],
      deurbreed: A[i + 10],
      hoog: A[i + 11],
      links: A[i + 12],
      rechts: A[i + 13],
      /** bereikbaar vanaf de straat */
      get open() {
        return A[i + 16] > 0 && vrijuit(this);
      },
      pand: A[i + 17],
      nr: A[i + 15],
      tegel: t.k,
    });
  }
  // alle deuren van een woning dragen het nummer van de voordeur
  for (const d of L) if (L[d.nr]) d.gebouw = `${Math.round(L[d.nr].x)}_${Math.round(L[d.nr].z)}`;
  return (t.deurL = L);
}
/** Alle deuren binnen `straal` meter van (x, z) in geladen tegels, dichtstbij eerst: { x, y, z, nx, nz, richting, gebouw, soort, kant, breed, diep, zaad, open, … }.
    `f(d)` geeft aan welke meedoen, bijvoorbeeld d => d.soort === 'huis' && d.kant === 'voor' */
export function deuren(x, z, straal = 30, f = null) {
  const L = [],
    a = Math.floor((x - straal) / TEGEL),
    b = Math.floor((x + straal) / TEGEL),
    c = Math.floor(-(z + straal) / TEGEL),
    d = Math.floor(-(z - straal) / TEGEL);
  for (let i = a; i <= b; i++)
    for (let j = c; j <= d; j++) {
      const t = TG.get(tk(i, j));
      if (!t) continue;
      for (const q of tegelDeuren(t)) {
        const dx = q.x - x,
          dz = q.z - z;
        if (Math.abs(dx) > straal || Math.abs(dz) > straal) continue;
        const r = Math.hypot(dx, dz);
        if (r <= straal && (!f || f(q))) L.push([r, q]);
      }
    }
  return L.sort((p, q) => p[0] - q[0]).map(q => q[1]);
}
/** de dichtstbijzijnde deur waar je voor staat (binnen `r` meter, aan de buitenkant en op dezelfde hoogte), of null */
export function deurBij(x, z, y, r = 1.7) {
  let best = null,
    bd = r;
  for (const d of deuren(x, z, r + 1)) {
    const u = (x - d.x) * d.nx + (z - d.z) * d.nz;
    if (u < -0.2 || Math.abs(d.y - y) > 1.4) continue;
    const q = Math.hypot(x - d.x - d.nx * 0.5, z - d.z - d.nz * 0.5);
    if (q < bd) {
      bd = q;
      best = d;
    }
  }
  return best;
}

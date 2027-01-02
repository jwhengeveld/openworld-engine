// Het waterpeil per plek: voor de natte rand op kades, en om damwanden tot onder water door te trekken.
import { G, U } from '../kern/staat.js';
import { TG } from '../kern/ondergrond.js';
import { opTegel } from './stroom.js';
import { bijStrand, legSchuin } from './strandoever.js';

const VAK = 50,
  PEIL = new Map(),
  plek = (x, z) => Math.floor(x / VAK) * 4096 + Math.floor(z / VAK);

/** hoogte van het dichtstbijzijnde water, hoogstens r vakken van 50 m ver; null als daar geen water is */
function peilBij(x, z, r = 1) {
  for (let d = 0; d <= r; d++)
    for (let i = -d; i <= d; i++)
      for (let j = -d; j <= d; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== d) continue;
        const h = PEIL.get(plek(x + i * VAK, z + j * VAK));
        if (h !== undefined) return h;
      }
  return null;
}
/** zet uPeil op het water waar je bij staat; zonder water in de buurt blijft het vorige peil staan */
export function zoekPeil(x, z) {
  const h = peilBij(x, z, 4);
  if (h !== null) U.uPeil.value = h;
}
/** onthoudt het peil van een watervlak: P zijn de punten [x, y, z] */
export function onthoudPeil(P) {
  for (let i = 0; i < P.length; i += 3) PEIL.set(plek(P[i], P[i + 2]), P[i + 1]);
}

const WAND = new Set([27, 28, 29]), // beton, baksteen en staal
  s16 = v => ((v << 16) >> 16) / 100;
/** In de bouwgegevens houdt een damwand soms een halve meter boven het water op. Zo'n onderrand gaat hier tot onder het water door */
function trekDoor(t) {
  if (t.kade || !PEIL.size) return;
  const m = t.m?.find(q => q.material === G.groundMat),
    b = m?.geometry.attributes.aP?.data,
    A = b?.array;
  if (!A?.length || b.stride !== 4) return;
  t.kade = true;
  const P = m.position;
  if (bijStrand(P.x - 130, P.z - 130, P.x + 130, P.z + 130))
    if (legSchuin(A, (x, z) => peilBij(P.x + x, P.z + z))) b.needsUpdate = true;
  // punten recht boven elkaar horen bij dezelfde wand: laagste en hoogste onthouden
  const op = new Map();
  for (let i = 0; i < A.length; i += 4) {
    if (!WAND.has((A[i + 3] >>> 24) % 64)) continue;
    const y = s16(A[i + 1] & 65535),
      q = op.get(A[i]);
    if (!q) op.set(A[i], [y, y, i]);
    else {
      q[0] = Math.min(q[0], y);
      q[1] = Math.max(q[1], y);
      q.push(i);
    }
  }
  let raak = false;
  for (const [k, [laag, hoog, ...L]] of op) {
    if (hoog - laag < 0.4) continue;
    const peil = peilBij(m.position.x + s16(k & 65535), m.position.z - s16(k >>> 16));
    if (peil === null || laag < peil - 0.3 || laag > peil + 1.6) continue;
    const y = Math.round((peil - 0.6) * 100) & 65535;
    for (const i of L)
      if (s16(A[i + 1] & 65535) < laag + 0.02) {
        A[i + 1] = ((A[i + 1] & 0xffff0000) | y) >>> 0;
        raak = true;
      }
  }
  if (raak) b.needsUpdate = true;
}
/** wanden doortrekken: bij elke nieuwe tegel, en nog eens als het water later binnenkomt dan de tegel */
export function kades() {
  opTegel.push(trekDoor);
  waterErbij();
}
export function waterErbij() {
  for (const t of TG.values()) {
    t.kade = false;
    trekDoor(t);
  }
}

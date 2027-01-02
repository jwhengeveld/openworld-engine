// Strandoever: langs een strand loopt het zand flauw door tot onder water, in plaats van te stoppen bij een rechtopstaand wandje.
import { STAD } from '../kern/stad.js';

/** waar zand strandzand is: de vakken in STAD.strand, of anders rond het heldere recreatiewater. Overal elders is het gewoon zand */
export const STRANDEN = (
  STAD.strand || (STAD.helderWater || []).map(([x0, z0, x1, z1]) => [x0 - 90, z0 - 90, x1 + 90, z1 + 90])
).filter(v => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite));

const WAND = 25, // het wandje langs de waterkant
  ZAND = 16,
  ZOEK = 800, // zo ver (in centimeters) mag de grond naast de wand gezocht worden
  VER = 9, // zo veel meter loopt de bodem het water in
  s16 = v => (v << 16) >> 16,
  s8 = v => ((v << 24) >> 24) / 127,
  b8 = v => Math.round(v * 127) & 255,
  stof = w => (w >>> 24) % 64;

/**
 * Legt de wandjes naast zand plat als hellende bodem. A zijn de punten van een tegel: per punt vier woorden
 * (x en z in centimeters, hoogte, normaal, kleur met stof). peil(x, z) geeft de hoogte van het water bij een punt in de tegel, of null.
 * Geeft terug of er iets veranderd is.
 */
export function legSchuin(A, peil) {
  const grond = new Map(),
    wand = new Map(),
    vak = (x, y) => Math.floor(x / ZOEK) * 4096 + Math.floor(y / ZOEK);
  for (let i = 0; i < A.length; i += 4) {
    if (s8(A[i + 2] >>> 16) > 0.5) {
      const k = vak(s16(A[i]), s16(A[i] >>> 16)),
        q = grond.get(k);
      q ? q.push(i) : grond.set(k, [i]);
    } else if (stof(A[i + 3]) === WAND) {
      const q = wand.get(A[i]);
      q ? q.push(i) : wand.set(A[i], [i]);
    }
  }
  /** de grond vlak naast een punt van de wand, op ongeveer dezelfde hoogte; -1 als die er niet is */
  const naast = (x, y, h) => {
    let beste = ZOEK * ZOEK,
      raak = -1;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const q of grond.get(vak(x + i * ZOEK, y + j * ZOEK)) || []) {
          const d = (s16(A[q]) - x) ** 2 + (s16(A[q] >>> 16) - y) ** 2;
          if (d < beste && Math.abs(s16(A[q + 1]) - h) < 80) {
            beste = d;
            raak = q;
          }
        }
    return raak;
  };
  // eerst alles opzoeken, dan pas veranderen: een verlegde wand telt anders zelf als grond
  const werk = [];
  for (const [k, L] of wand) {
    const top = Math.max(...L.map(i => s16(A[i + 1]))),
      z = naast(s16(k), s16(k >>> 16), top);
    if (z >= 0 && stof(A[z + 3]) === ZAND) werk.push([k, L, top, A[z + 1], A[z + 2], A[z + 3]]);
  }
  let raak = false;
  for (const [k, L, top, z1, z2, z3] of werk) {
    const p = peil(s16(k) / 100, -s16(k >>> 16) / 100);
    if (p === null || top / 100 < p - 0.1 || top / 100 > p + 1.5) continue;
    // de buren samen bepalen de richting, anders komen er kieren tussen de stukken
    let nx = 0,
      ny = 0;
    for (const i of L) {
      nx += s8(A[i + 2]);
      ny += s8(A[i + 2] >>> 8);
    }
    const l = Math.hypot(nx, ny);
    if (l < 0.2) continue;
    nx /= l;
    ny /= l;
    const diep = Math.max(top / 100 - p + 0.6, Math.min(2.2, top / 100 - p + 1.6)),
      m = Math.hypot(diep / VER, 1),
      n = (b8((nx * diep) / VER / m) | (b8((ny * diep) / VER / m) << 8) | (b8(1 / m) << 16)) >>> 0;
    for (const i of L) {
      const onder = s16(A[i + 1]) < top - 20;
      A[i + 1] = ((z1 & 0xffff0000) | ((onder ? top - Math.round(diep * 100) : top) & 65535)) >>> 0;
      A[i + 2] = onder ? ((z2 & 0xff000000) | n) >>> 0 : z2; // bovenaan het licht van het strand zelf: geen knik
      A[i + 3] = z3;
      if (onder)
        A[i] =
          (((s16(k) + Math.round(nx * VER * 100)) & 65535) |
            (((s16(k >>> 16) + Math.round(ny * VER * 100)) & 65535) << 16)) >>>
          0;
    }
    raak = true;
  }
  return raak;
}

/** ligt (een stuk van) de tegel met hoek x, z en zijde b in een strandvak? */
export const bijStrand = (x0, z0, x1, z1) => STRANDEN.some(v => x1 > v[0] && x0 < v[2] && z1 > v[1] && z0 < v[3]);

// Niets op het spoor: masten, kasten en verkeerslichten die in de kaartgegevens binnen de breedte van de tram staan, schuiven naar de zijkant. Alleen rekenwerk.
/** de tram is 2,65 m breed: zo ver van de hartlijn blijft er een armlengte ruimte over */
export const RUIMTE = 1.65;
const VAK = 8,
  /** hoger of lager dan dit is het een ander niveau, zoals een viaduct */ NIVEAU = 3;
const nr = (x, z) => (Math.floor(x / VAK) + 40000) * 80000 + Math.floor(z / VAK) + 40000;
/** lijnen = [[x, y, hoogte, x, y, hoogte, ...], ...] zoals in world.json (y wijst naar het noorden). Geeft f(x, hoogte, z) → [x, z], ook als er niets hoeft te schuiven */
export function maakSpoorvrij(lijnen) {
  const V = new Map();
  for (const r of lijnen)
    for (let i = 0; i + 5 < r.length; i += 3) {
      const q = [r[i], -r[i + 1], r[i + 3] - r[i], r[i + 1] - r[i + 4], r[i + 2]],
        L = Math.hypot(q[2], q[3]);
      if (L > 40 || L < 0.01) continue;
      const vak = new Set();
      for (let u = 0; u <= L + VAK / 2; u += VAK / 2) vak.add(nr(q[0] + (q[2] * u) / L, q[1] + (q[3] * u) / L));
      for (const k of vak) V.has(k) ? V.get(k).push(q) : V.set(k, [q]);
    }
  /** het dichtstbijzijnde stuk spoor: [afstand, stuk, plek op dat stuk] */
  const naast = (x, h, z) => {
    let b = [1e9];
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const q of V.get(nr(x + i * VAK, z + j * VAK)) || []) {
          if (Math.abs(q[4] - h) > NIVEAU) continue;
          const u = Math.min(1, Math.max(0, ((x - q[0]) * q[2] + (z - q[1]) * q[3]) / (q[2] * q[2] + q[3] * q[3]))),
            d = Math.hypot(q[0] + q[2] * u - x, q[1] + q[3] * u - z);
          if (d < b[0]) b = [d, q, u];
        }
    return b;
  };
  return (x, h, z) => {
    const [d, q, u] = naast(x, h, z);
    if (d >= RUIMTE) return [x, z];
    const L = Math.hypot(q[2], q[3]),
      nx = -q[3] / L,
      nz = q[2] / L,
      px = q[0] + q[2] * u,
      pz = q[1] + q[3] * u,
      nu = (x - px) * nx + (z - pz) * nz;
    /* de kortste weg naar een vrije plek, links of rechts; tussen twee sporen past een mast vaak nog net */ let beste =
      null;
    for (let w = RUIMTE + 0.03; w < 9; w += 0.2) {
      for (const s of [w, -w]) {
        const a = px + nx * s,
          c = pz + nz * s,
          k = Math.abs(s - nu);
        if ((!beste || k < beste[2]) && naast(a, h, c)[0] >= RUIMTE) beste = [a, c, k];
      }
      if (beste && w - Math.abs(nu) > beste[2]) break;
    }
    return beste ? [beste[0], beste[1]] : [x, z];
  };
}

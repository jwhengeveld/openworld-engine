// Het stuur in een auto: zoekt het in het model op en merkt het, zodat de lak-shader (wagenlak.js) het laat meedraaien.
/** nummer van het draaiende stuur in aK.y; de lagere nummers zijn wielen en deuren */
export const STUURDEEL = 25;

/** g = geometrie van dichtbij, s = [x, y, z, straal, helling] uit wagenlijst.js. Alleen losse stukken die helemaal binnen het stuur vallen draaien mee */
export function merkStuur(g, [x, y, z, r, helling]) {
  const P = g?.attributes.position,
    K = g?.attributes.aK;
  if (!K || !g.index) return 0;
  const I = g.index.array,
    n = P.count,
    si = Math.sin(helling),
    co = Math.cos(helling),
    baas = new Int32Array(n),
    plek = new Map(),
    buiten = new Uint8Array(n);
  const vind = a => {
    while (baas[a] !== a) a = baas[a] = baas[baas[a]];
    return a;
  };
  for (let i = 0; i < n; i++) {
    const s = `${Math.round(P.getX(i) * 500)},${Math.round(P.getY(i) * 500)},${Math.round(P.getZ(i) * 500)}`;
    if (!plek.has(s)) plek.set(s, i);
    baas[i] = plek.get(s);
  }
  for (let i = 0; i < I.length; i += 3) {
    baas[vind(I[i])] = vind(I[i + 1]);
    baas[vind(I[i + 1])] = vind(I[i + 2]);
  }
  for (let i = 0; i < n; i++) {
    const a = P.getX(i) - x,
      b = P.getY(i) - y;
    if (Math.hypot(a * si + b * co, P.getZ(i) - z) > r + 0.03 || Math.abs(a * co - b * si) > 0.13) buiten[vind(i)] = 1;
  }
  let m = 0;
  for (let i = 0; i < n; i++)
    if (!buiten[vind(i)] && !K.getY(i)) {
      K.setY(i, STUURDEEL);
      m++;
    }
  return m;
}

// Zoeken in een lijst met namen: wat past er bij wat er getikt is, en wat staat bovenaan.

/** zonder accenten, apostroffen en hoofdletters */
export const kaal = t =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f’']/g, '')
    .toLowerCase();
/** de beste treffers in lijst L ({ n, x, z, r?: later in de rij }) voor wat er getikt is; bij gelijke stand gaat dichtbij voor */
export function zoekIn(L, tekst, [x, z], aantal = 10) {
  const q = kaal(tekst.trim());
  if (!q) return [];
  return L.map(o => {
    const k = (o.k ??= kaal(o.n)),
      i = k.indexOf(q);
    return i < 0
      ? null
      : [(i === 0 ? 0 : /[\s-]/.test(k[i - 1]) ? 1 : 2) * 10 + (o.r || 0) + Math.hypot(o.x - x, o.z - z) / 9000, o];
  })
    .filter(Boolean)
    .sort((a, b) => a[0] - b[0])
    .slice(0, aantal)
    .map(q => q[1]);
}

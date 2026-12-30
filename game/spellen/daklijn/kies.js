// Welk punt is het prettigst om aan te slingeren: vooruit, schuin omhoog, niet te dichtbij. Alleen rekenwerk.
const top = new Array(8);

/** L[0..aantal) zijn kandidaten {x,y,z,soort}; vrij(x,y,z,a) kijkt of er niets tussen zit. Geeft de beste of null */
export function beste(L, aantal, x, y, z, fx, fz, hoog, bereik, vrij) {
  let n = 0;
  for (let i = 0; i < aantal; i++) {
    const a = L[i],
      dx = a.x - x,
      dz = a.z - z,
      h = Math.hypot(dx, dz),
      op = a.y - y,
      d = Math.hypot(h, op);
    if (op < 2.5 || d < 4 || d > bereik || h < 0.5) continue;
    const voor = (dx * fx + dz * fz) / h;
    if (voor < 0.25) continue;
    a.score =
      voor * 2 +
      Math.min(op, 16) * 0.05 - // hoger zwaait lekkerder
      Math.abs(d - (18 + hoog * 10)) / 25 -
      Math.abs(Math.atan2(op, h) - (0.8 + hoog * 0.3)) * 0.8 -
      (a.soort === 'boom' || a.soort === 'lantaarn' ? 0.45 : 0);
    let j = Math.min(n, top.length - 1);
    if (n >= top.length && top[j].score >= a.score) continue;
    for (; j > 0 && top[j - 1].score < a.score; j--) top[j] = top[j - 1];
    top[j] = a;
    if (n < top.length) n++;
  }
  for (let i = 0; i < n; i++) if (vrij(x, y, z, top[i])) return top[i];
  return null;
}

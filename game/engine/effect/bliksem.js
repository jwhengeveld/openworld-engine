// De vorm van een bliksemschicht: een stam die steeds fijner knikt, met takken die onderweg uitdoven. Alleen rekenwerk, naar AllWeatherJS (MIT, zie licenties.txt).

/** meer stukjes dan dit krijgt een schicht nooit */
export const MEESTE = 900;
const ver = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
/** schuif het midden opzij, en daarna de helften steeds half zoveel: zo krijg je scherpe knikken in groot en klein */
function knik(P, i, j, uit, hoog, bodem, r) {
  if (j - i < 2) return;
  const k = (i + j) >> 1,
    a = P[i],
    b = P[j],
    u = (k - i) / (j - i) + 0.19 * (r() - 0.5),
    op = (n, m) => a[n] + (b[n] - a[n]) * u + (r() - 0.5) * uit * m;
  P[k] = [op(0, 1), Math.max(bodem, op(1, hoog)), op(2, 1)];
  knik(P, i, k, uit * 0.505, hoog, bodem, r);
  knik(P, k, j, uit * 0.505, hoog, bodem, r);
}
/** van de wolk naar de grond, allebei [x, y, z]; r geeft getallen van 0 tot 1. Terug: stukjes [van, naar, kracht 0..1, tak 0..2] */
export function schicht(wolk, grond, r = Math.random) {
  const uit = [],
    H = wolk[1] - grond[1],
    pad = (a, b, n, tak, kracht) => {
      const P = [a];
      P[n] = b;
      knik(P, 0, n, ver(a, b) * (tak ? 0.32 : 0.3), tak ? 0.48 : 0.29, grond[1], r);
      for (let i = 0; i < n && uit.length < MEESTE; i++)
        uit.push([P[i], P[i + 1], tak ? kracht * Math.exp(-((i / n) ** 2) * 2.35) : 1, tak]);
      return P;
    },
    vork = (P, u, tak, kant, reik, zak, kracht) => {
      const p = P[Math.round(u * (P.length - 1))],
        b = [
          p[0] + reik * Math.cos(kant),
          Math.max(grond[1] + 0.04 * (p[1] - grond[1]), p[1] - zak),
          p[2] + reik * Math.sin(kant),
        ];
      return pad(p, b, Math.min(64, Math.ceil(3 + (ver(p, b) / H) * 120)), tak, kracht);
    },
    stam = pad(wolk, grond, 150 + Math.floor(r() * 50), 0, 1),
    as = Math.atan2(grond[2] - wolk[2], grond[0] - wolk[0]);
  for (let i = 0; i < 9; i++) {
    /* vier grote takken, om en om links en rechts, en vijf kleine */ const groot = i < 4,
      u = groot ? 0.08 + 0.145 * i + 0.1 * r() : 0.1 + 0.84 * r(),
      kant = groot ? as + (i % 2) * Math.PI + (r() - 0.5) * 1.5 : r() * 2 * Math.PI,
      reik = H * (groot ? (i < 2 ? 0.34 + 0.3 * r() : 0.12 + 0.2 * r()) : 0.03 + 0.13 * r()),
      kracht = groot ? 0.5 + 0.25 * r() : 0.25 + 0.3 * r(),
      P = vork(stam, u, 1, kant, reik, H * (1 - u) * (groot ? 0.25 + 0.4 * r() : 0.06 + 0.19 * r()), kracht);
    for (let k = groot ? 3 : 0; k > 0; k--)
      vork(
        P,
        0.1 + r() * 0.64,
        2,
        kant + (r() < 0.5 ? -1 : 1) * (0.46 + r() * 1.1),
        reik * (0.07 + 0.26 * r()),
        reik * (0.1 + 0.3 * r()),
        kracht * 0.5
      );
  }
  return uit;
}
/** hoe fel schicht en lucht zijn, t seconden na de inslag. De schicht gloeit twee keer na; het licht over de stad komt één keer op en zakt rustig weg, zodat er niets knippert */
export const gloed = t =>
  t < 0 || t > 1.6
    ? { schicht: 0, lucht: 0 }
    : {
        schicht:
          Math.min(1, Math.exp(-t / 0.07) + (t > 0.17 ? 0.55 * Math.exp(-(t - 0.17) / 0.12) : 0)) *
          Math.min(1, 1.6 - t),
        lucht: Math.min(1, t / 0.05) * Math.exp(-Math.max(0, t - 0.05) / 0.34) * Math.min(1, (1.6 - t) * 2),
      };

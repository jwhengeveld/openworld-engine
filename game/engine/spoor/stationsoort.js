// Wat voor station is dit? Uit de gegevens van de spoorkaart (treinen per dag, perrons, sporen, richtingen) volgt welke soort het wordt en wat erbij hoort.
// Alleen de tien grootste hebben een eigen vorm, zodat je ze herkent; de rest volgt helemaal uit de getallen.

/** eigen kenmerken: hal = vorm van het gebouw, kap = de grote kap over de sporen */
const KENMERK = {
  ut: { hal: 'golf', kap: 'golf' },
  asd: { hal: 'paleis', kap: 'boog' },
  rtd: { hal: 'punt', kap: 'plat' },
  gvc: { hal: 'kubus', kap: 'plat' },
  ehv: { hal: 'klokkentoren', kap: 'boog' },
  zl: { hal: 'wit' },
  ah: { hal: 'schelp', kap: 'golf' },
  gn: { hal: 'achtkant' },
  mt: { hal: 'vierkant' },
  ledn: { hal: 'ring', kap: 'plat' },
};
export const lengteVan = p => {
  let l = 0;
  for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return l;
};
/** altijd hetzelfde getal van 0 tot 1 voor een station */
export const lot = (c, n = 0) => {
  let h = 2166136261 + n * 7919;
  for (const k of c) h = Math.imul(h ^ k.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
/** lopen alle lijnen naar dezelfde kant, dan is het een kopstation of het eind van de lijn */
export function isKop(kaart, i) {
  const s = kaart.stations[i],
    H = kaart.buur[i].map(e => {
      const p = kaart.lijn(e.k, e.om),
        n = p.length;
      let j = 2;
      while (j < n - 2 && Math.hypot(p[j] - s.x, p[j + 1] - s.y) < 350) j += 2;
      return Math.atan2(p[j + 1] - p[1], p[j] - p[0]);
    });
  return H.every(a => H.every(b => Math.cos(a - b) > 0.2));
}
/** { maat: 'knoop' | 'stad' | 'dorp' | 'halte', hal, kap: grote kap of '', dak: halve lengte van de perronkap in meters,
 *  perrons, sporen, lang: langste perron, kop, over: 'brug' | 'tunnel' | 'pad', fietsen, zaad } */
export function stationsoort(kaart, i) {
  const s = kaart.emplacement(i),
    namen = new Set(s.perrons.flatMap(p => String(p.spoor || '').split(/[;/,]/)).filter(Boolean)),
    lang = Math.max(0, ...s.perrons.map(e => lengteVan(e.p) / (e.vlak ? 2.1 : 1))),
    maat = s.t >= 480 ? 'knoop' : s.t >= 230 ? 'stad' : s.t >= 90 ? 'dorp' : 'halte',
    r = lot(s.c),
    k = KENMERK[s.c],
    perrons = Math.max(1, s.perrons.length);
  return {
    maat,
    hal: k?.hal || { knoop: 'glas', stad: r < 0.55 ? 'middel' : 'glas', dorp: r < 0.62 ? 'dorp' : 'kiosk', halte: '' }[maat], // prettier-ignore
    kap: k?.kap || (maat === 'knoop' && r < 0.5 ? 'plat' : ''),
    dak: { knoop: 80, stad: 54, dorp: 18, halte: 5 }[maat],
    perrons,
    sporen: Math.max(namen.size, 1),
    lang: Math.round(lang),
    kop: isKop(kaart, i),
    over: maat === 'knoop' || maat === 'stad' ? 'tunnel' : perrons < 2 || maat === 'halte' ? 'pad' : lot(s.c, 1) < 0.5 ? 'brug' : 'tunnel', // prettier-ignore
    fietsen: { knoop: 60, stad: 40, dorp: 20, halte: 8 }[maat],
    zaad: r,
  };
}
/** het nummer van het spoor aan een punt (in meters op de landkaart), of '' */
export function spoornummer(kaart, i, x, y) {
  let b = '',
    d = 9;
  for (const { spoor, p } of kaart.emplacement(i).perrons)
    for (let j = 0; j + 3 < p.length; j += 2) {
      const dx = p[j + 2] - p[j],
        dy = p[j + 3] - p[j + 1],
        t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (y - p[j + 1]) * dy) / (dx * dx + dy * dy || 1))),
        e = Math.hypot(p[j] + dx * t - x, p[j + 1] + dy * t - y);
      if (e < d && /^\d+/.test(spoor)) {
        d = e;
        b = String(parseInt(spoor, 10));
      }
    }
  return b;
}

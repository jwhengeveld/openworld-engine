// Wat er langs het spoor ligt, uit open data naar één eenvoudige vorm. Drie lezers: de topografische kaart (PDOK, TOP10NL), de
// wereldkaart (OpenFreeMap, OpenStreetMap) als die niet antwoordt, en een verzonnen polder als er geen verbinding is.
// Alles in meters binnen het kaartvak: x naar het oosten, y naar het noorden. Werkt in een hulpdraad en in een los script.
import { toeval } from '../maak/meetkunde.js';

/** maat van een kaartvak: het raster van het Kadaster op niveau 9 */
export const VAK = 1720.32,
  OX = -285401.92,
  OY = 903401.92;
export const vakVan = (x, y) => [Math.floor((x - OX) / VAK), Math.floor((OY - y) / VAK)];
/** linksonder van vak k, r */
export const hoekVan = (k, r) => [OX + k * VAK, OY - (r + 1) * VAK];

const leeg = () => ({
  vlak: [] /* { t: gras|akker|bos|boomgaard|water|weg|steen|stad|zand|heide, r: ringen } */,
  huis: [] /* { r: ring, h: hoogte of 0, t: soort } */,
  boom: [] /* x, y */,
  rij: [] /* bomenrijen */,
  haag: [],
  muur: [] /* geluidsschermen */,
  sloot: [] /* { p, b } */,
  weg: [] /* { p, b, laag, t } */,
  draad: [] /* hoogspanning */,
  ding: [] /* { t, x, y } */,
});
const breedte = (t, std) => {
  const m = /(\d+)[^\d]+(\d+)/.exec(t || '');
  if (m) return (+m[1] + +m[2]) / 2;
  const g = />\s*(\d+)/.exec(t || '');
  return g ? +g[1] * 1.3 : std;
};
const LAND = [
  [/akker|braak/, 'akker'],
  [/bos|griend/, 'bos'],
  [/boomgaard|kwekerij/, 'boomgaard'],
  [/gras/, 'gras'],
  [/bebouwd|erf|spoorbaan|aanleg|laad|parkeer/, 'stad'],
  [/basalt|steen/, 'steen'],
  [/zand|duin/, 'zand'],
  [/heide/, 'heide'],
  [/dodenakker/, 'gras'],
];
/** TOP10NL: L zijn de lagen van een kaarttegel, met punten van 0 tot 1 en y naar beneden */
export function leesTop10(L) {
  const uit = leeg(),
    om = g => {
      const r = new Array(g.length);
      for (let i = 0; i < g.length; i += 2) {
        r[i] = g[i] * VAK;
        r[i + 1] = (1 - g[i + 1]) * VAK;
      }
      return r;
    },
    elk = (naam, f) => {
      for (const e of L[naam] || []) if (e.a.status !== 'buiten gebruik') f(e.a, e.g.map(om));
    };
  elk('terrein_vlak', (a, r) => {
    const t = LAND.find(q => q[0].test(a.typelandgebruik || ''));
    uit.vlak.push({ t: t ? t[1] : 'ruig', r });
  });
  elk('waterdeel_vlak', (a, r) => (a.hoogteniveau | 0) >= 0 && uit.vlak.push({ t: 'water', r }));
  elk('wegdeel_vlak', (a, r) => (a.hoogteniveau | 0) === 0 && uit.vlak.push({ t: 'weg', r }));
  elk('waterdeel_lijn', (a, g) => {
    if ((a.hoogteniveau | 0) < 0) return;
    const b = /greppel/.test(a.typewater) ? 0 : breedte(a.breedteklasse, 2);
    if (b) for (const p of g) uit.sloot.push({ p, b });
  });
  elk('wegdeel_hartlijn', (a, g) => {
    for (const p of g)
      uit.weg.push({
        p,
        b: breedte(a.verhardingsbreedteklasse, 6),
        laag: a.hoogteniveau | 0,
        groot: /snelweg|hoofdweg|regionale/.test(a.typeweg || ''),
        fiets: /fiets|voet/.test(a.hoofdverkeersgebruik || ''),
      });
  });
  elk('gebouw_vlak', (a, r) => {
    if ((a.hoogteniveau | 0) < 0) return;
    const t = a.typegebouw || '';
    uit.huis.push({
      r,
      h: 0,
      hoog: /hoogbouw/.test(a.hoogteklasse || ''),
      t: /kas|warenhuis/.test(t)
        ? 'kas'
        : /kerk|kapel|basiliek|kathedraal/.test(t)
          ? 'kerk'
          : /turbine/.test(t)
            ? 'turbine'
            : /molen/.test(t)
              ? 'molen'
              : /tank|silo|koeltoren/.test(t)
                ? 'tank'
                : /schoorsteen|toren/.test(t)
                  ? 'toren'
                  : /station/.test(t)
                    ? 'station'
                    : '',
    });
  });
  elk('inrichtingselement_lijn', (a, g) => {
    const t = a.typeinrichtingselement || '';
    const N = /bomenrij/.test(t)
      ? uit.rij
      : /heg|haag/.test(t)
        ? uit.haag
        : /geluid/.test(t)
          ? uit.muur
          : /hoogspanning/.test(t)
            ? uit.draad
            : null;
    if (N) N.push(...g);
  });
  const PUNT = [
    [/^boom/, 'boom'],
    [/hoogspanningsmast/, 'mast'],
    [/turbine/, 'turbine'],
    [/^(wind|koren|water|polder)molen/, 'molen'],
    [/zendmast|radio/, 'zendmast'],
  ];
  const punt = (a, g) => {
    const t = PUNT.find(q => q[0].test(a.typeinrichtingselement || a.typegebouw || ''))?.[1];
    if (t === 'boom') for (const p of g) uit.boom.push(...p);
    else if (t) for (const p of g) uit.ding.push({ t, x: p[0], y: p[1] });
  };
  elk('inrichtingselement_punt', punt);
  elk('gebouw_punt', punt);
  return uit;
}
/** OpenFreeMap (schema OpenMapTiles). plek(u, v) zet een punt van de tegel om naar meters in het kaartvak */
export function leesWereld(L, plek, uit = leeg()) {
  const om = g => {
    const r = new Array(g.length);
    for (let i = 0; i < g.length; i += 2) [r[i], r[i + 1]] = plek(g[i], g[i + 1]);
    return r;
  };
  const elk = (naam, f) => {
    for (const e of L[naam] || []) f(e.a, e.g.map(om), e.soort);
  };
  elk('landcover', (a, r, s) => {
    if (s !== 3) return;
    const t =
      { wood: 'bos', farmland: 'akker', sand: 'zand' }[a.class] || (a.subclass === 'orchard' ? 'boomgaard' : 'gras');
    uit.vlak.push({ t, r, los: 1 });
  });
  elk('landuse', (a, r, s) => s === 3 && /residential|industrial|commercial|retail/.test(a.class) && uit.vlak.push({ t: 'stad', r, los: 0 })); // prettier-ignore
  elk('water', (a, r, s) => s === 3 && uit.vlak.push({ t: 'water', r, los: 2 }));
  elk('waterway', (a, g, s) => {
    if (s !== 2 || a.brunnel === 'tunnel') return;
    for (const p of g) uit.sloot.push({ p, b: { river: 8, canal: 8, stream: 3 }[a.class] || 2 });
  });
  elk('transportation', (a, g, s) => {
    if (s !== 2 || /rail|transit|ferry/.test(a.class)) return;
    const b = { motorway: 11, trunk: 9, primary: 7, secondary: 7, tertiary: 6, minor: 5, service: 3.5, track: 3, path: 2 }[a.class] || 4; // prettier-ignore
    for (const p of g)
      uit.weg.push({
        p,
        b,
        laag: a.brunnel === 'bridge' ? 1 : a.brunnel === 'tunnel' ? -1 : 0,
        groot: b > 6,
        fiets: b < 3,
        teken: 1,
      });
  });
  elk('building', (a, r, s) => s === 3 && uit.huis.push({ r, h: a.render_height || 0, t: '' }));
  return uit;
}
/** een polder die nergens bestaat maar overal had kunnen liggen: stroken land met sloten, bomenrijen en hier en daar een boerderij */
export function verzin(k, r) {
  const R = toeval(k * 7919 + r * 104729 + 17),
    uit = leeg(),
    a = (R() - 0.5) * 0.5,
    c = Math.cos(a),
    s = Math.sin(a),
    M = VAK / 2,
    P = (u, v) => [M + u * c - v * s, M + u * s + v * c],
    klem = q => Math.max(0, Math.min(VAK, q)),
    ring = (u0, v0, u1, v1) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].flatMap(q => q.map(klem));
  const rand = VAK * 0.8;
  for (let u = -rand; u < rand;) {
    const b = 60 + R() * 70;
    for (let v = -rand; v < rand;) {
      const l = 260 + R() * 340,
        t = R();
      uit.vlak.push({ t: t < 0.72 ? 'gras' : t < 0.93 ? 'akker' : 'bos', r: [ring(u, v, u + b, v + l)] });
      if (R() < 0.12) uit.rij.push([...P(u, v), ...P(u + b, v)].map(klem));
      v += l;
    }
    uit.sloot.push({ p: [...P(u, -rand), ...P(u, rand)].map(klem), b: 2 });
    if (R() < 0.1) uit.rij.push([...P(u + 3, -rand), ...P(u + 3, rand)].map(klem));
    u += b;
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = P((R() - 0.5) * VAK * 0.8, (R() - 0.5) * VAK * 0.8);
    for (const [u, v, l, b] of [
      [0, 0, 14, 9],
      [22, 4, 26, 13],
      [4, 24, 18, 10],
    ])
      // prettier-ignore
      uit.huis.push({ r: [[x + u, y + v, x + u + l, y + v, x + u + l, y + v + b, x + u, y + v + b]], h: 0, t: '' });
    for (let j = 0; j < 9; j++) uit.boom.push(x - 14 + R() * 70, y - 12 + R() * 8);
  }
  return uit;
}

// Welke controller is dit, waar zitten zijn knoppen en wat staat erop? Alleen rekenwerk en tabellen, zonder browser.
// Een knop heet naar zijn PLEK (onder, rechts, links, boven, L, R, ZL …). De letter die erop staat verschilt per merk en staat in OPSCHRIFT.
// De nummers van controllers zonder standaardindeling zijn nagekeken in SDL_GameControllerDB (zlib) en Chromium (BSD); zie licenties.txt.

import { t as tekst } from '../../taal/index.js';
/** de knoppen in de volgorde van de 'standard mapping' van de Gamepad API */
export const PLEKKEN = [
  'onder',
  'rechts',
  'links',
  'boven',
  'L',
  'R',
  'ZL',
  'ZR',
  'min',
  'plus',
  'LS',
  'RS',
  'op',
  'neer',
  'naarlinks',
  'naarrechts',
  'thuis',
];
const reeks = s =>
  Object.fromEntries(
    s
      .trim()
      .split(/\s+/)
      .map((p, i) => [i, p])
      .filter(q => q[1] !== '.')
  );
const GEWOON = { knop: reeks(PLEKKEN.join(' ')), as: [0, 1, 2, 3] };

/** ruwe nummers per soort toestel, als de browser de knoppen niet zelf op de standaardplek zet */
const RUW = {
  // Switch Pro over bluetooth: de knoppen op volgorde, het kruisje als richtingas
  pro: { knop: reeks('onder rechts links boven L R ZL ZR min plus LS RS thuis .'), as: [0, 1, 2, 3], kruis: 14 },
  // dezelfde op Linux met de Nintendo-driver
  proLinux: {
    knop: reeks('onder rechts boven links . L R ZL ZR min plus thuis LS RS'),
    as: [0, 1, 2, 3],
    hatAs: [4, 5],
  },
  // een losse Joy-Con, zijwaarts: de stick komt als richtingas binnen
  conL: { knop: reeks('onder rechts links boven L R . . plus . LS . . thuis min ZL'), as: [], hatStick: true },
  conR: { knop: reeks('onder rechts links boven L R . . . plus . LS thuis . min ZR'), as: [], hatStick: true },
};

/** maker en model uit de naam die de browser geeft: "… (Vendor: 057e Product: 2009)" of "57e-2009-Pro Controller" */
export function nummers(id) {
  const m =
    /vendor:\s*([0-9a-f]{4})\s+product:\s*([0-9a-f]{4})/i.exec(id) || /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id);
  return m ? [m[1].toLowerCase().padStart(4, '0'), m[2].toLowerCase().padStart(4, '0')] : ['', ''];
}
/** andere makers met knoppen zoals op de Switch */
const ALS_SWITCH = new Set(['0f0d:00c1', '0f0d:0092', '0f0d:00f6', '20d6:a711', '20d6:a712', '20d6:a713', '20d6:a716']);

/** herkent een controller. Geeft { soort: 'switch' | 'xbox' | 'ps', los: '' | 'L' | 'R', tabel } */
export function herken(id = '', mapping = '', knoppen = 17, assen = 4) {
  const [maker, model] = nummers(id),
    n = id.toLowerCase(),
    paar = model === '200e' || /l\s*\+\s*r|combined|\(l\/r\)/.test(n);
  let los = '';
  if (!paar && (model === '2006' || model === '2066' || /joy-?con.*\(?\bl\b/.test(n)))
    los = maker && maker !== '057e' ? '' : 'L';
  else if (!paar && (model === '2007' || model === '2067' || /joy-?con.*\(?\br\b/.test(n)))
    los = maker && maker !== '057e' ? '' : 'R';
  const soort =
    maker === '057e' || ALS_SWITCH.has(`${maker}:${model}`) || /joy-?con|nintendo|switch|^pro controller/.test(n)
      ? 'switch'
      : maker === '054c' || /dualshock|dualsense|playstation|^ps[345]\b|^wireless controller/.test(n)
        ? 'ps'
        : 'xbox';
  let tabel = GEWOON;
  if (mapping !== 'standard') {
    if (los) tabel = los === 'L' ? RUW.conL : RUW.conR;
    else if (soort === 'switch') tabel = assen === 6 && knoppen <= 14 ? RUW.proLinux : RUW.pro;
  }
  return { soort, los, tabel };
}

/** een richtingas (acht standen op een rij van -1 tot 1, daarbuiten rust) naar x en y */
export function vanHat(v) {
  if (!(v >= -1.01 && v <= 1.01)) return [0, 0];
  const i = Math.round(((v + 1) * 7) / 2);
  return [[0, 1, 1, 1, 0, -1, -1, -1][i], [-1, -1, 0, 1, 1, 1, 0, -1][i]];
}

/** leest een gamepad met tabel t uit naar { k: { plek: 0..1 }, lx, ly, rx, ry } */
export function leesPad(g, t) {
  const k = {},
    zet = (p, v) => {
      if (p && v > (k[p] || 0)) k[p] = v;
    };
  for (const i in t.knop) {
    const b = g.buttons[i];
    if (b) zet(t.knop[i], typeof b === 'number' ? b : Math.max(b.value || 0, b.pressed ? (b.value > 0 ? 0 : 1) : 0));
  }
  const as = i => (i === undefined ? 0 : +g.axes[i] || 0);
  let [lx, ly, rx, ry] = [0, 1, 2, 3].map(i => as(t.as[i])),
    hx = 0,
    hy = 0;
  if (t !== GEWOON) {
    if (t.hatAs) [hx, hy] = t.hatAs.map(as);
    else {
      // het kruisje zit op de laatste as, of (Firefox op de Mac) als vier knoppen achteraan
      const n = t.kruis ?? 16;
      if (g.buttons.length >= n + 4) {
        const d = i => (g.buttons[g.buttons.length - 4 + i]?.pressed ? 1 : 0);
        hx = d(3) - d(2);
        hy = d(1) - d(0);
      } else if (g.axes.length > 4 || (t.hatStick && g.axes.length)) [hx, hy] = vanHat(as(g.axes.length - 1));
    }
    if (t.hatStick) {
      const l = Math.hypot(hx, hy) || 1;
      lx = hx / l;
      ly = hy / l;
    } else {
      zet('op', hy < -0.5 ? 1 : 0);
      zet('neer', hy > 0.5 ? 1 : 0);
      zet('naarlinks', hx < -0.5 ? 1 : 0);
      zet('naarrechts', hx > 0.5 ? 1 : 0);
    }
  }
  return { k, lx, ly, rx, ry };
}

// ---- wat erop staat
const RICHTING = {
  op: 'kruisje omhoog',
  neer: 'kruisje omlaag',
  naarlinks: 'kruisje links',
  naarrechts: 'kruisje rechts',
  stickL: 'linker stick',
  stickR: 'rechter stick',
  LS: 'linker stick indrukken',
  RS: 'rechter stick indrukken',
  thuis: 'Home',
};
export const OPSCHRIFT = {
  switch: { ...RICHTING, onder: 'B', rechts: 'A', links: 'Y', boven: 'X', L: 'L', R: 'R', ZL: 'ZL', ZR: 'ZR', min: '−', plus: '+' }, // prettier-ignore
  xbox: { ...RICHTING, onder: 'A', rechts: 'B', links: 'X', boven: 'Y', L: 'LB', R: 'RB', ZL: 'LT', ZR: 'RT', min: 'Weergave', plus: 'Menu' }, // prettier-ignore
  ps: { ...RICHTING, onder: 'kruis', rechts: 'rondje', links: 'vierkant', boven: 'driehoek', L: 'L1', R: 'R1', ZL: 'L2', ZR: 'R2', min: 'Create', plus: 'Options' }, // prettier-ignore
  // zijwaarts staan de letters gedraaid; op de linker staan pijltjes
  conL: { ...RICHTING, onder: '◀', rechts: '▼', links: '▲', boven: '▶', L: 'SL', R: 'SR', ZL: 'ZL', ZR: 'ZR', min: 'L', plus: '−', stickL: 'stick', LS: 'stick indrukken' }, // prettier-ignore
  conR: { ...RICHTING, onder: 'A', rechts: 'X', links: 'B', boven: 'Y', L: 'SL', R: 'SR', ZL: 'ZL', ZR: 'ZR', min: 'R', plus: '+', stickL: 'stick', LS: 'stick indrukken' }, // prettier-ignore
};
/** wat er in een zin of voor een schermlezer staat: "A", "driehoek", "kruisje omhoog" */
export const opschrift = (op, plek) => {
  const s = OPSCHRIFT[op][plek] || '';
  return /^[a-z]{4}|^Weergave$/.test(s)
    ? tekst('knopnaam.' + s.toLowerCase().replace(/ (.)/g, (_, c) => c.toUpperCase()))
    : s;
};
/** de sleutel in OPSCHRIFT; `los` is '' of 'L' of 'R' */
export const opschriftSoort = (soort, los = '') => (los && soort === 'switch' ? 'con' + los : soort);
/** bevestigen (ja) en terug (nee) zitten op een Nintendo-controller andersom */
export const plekVan = (p, soort) =>
  p === 'ja' ? (soort === 'switch' ? 'rechts' : 'onder') : p === 'nee' ? (soort === 'switch' ? 'onder' : 'rechts') : p;
export const SOORTNAAM = {
  switch: 'Switch',
  xbox: 'Xbox',
  ps: 'PlayStation',
  get conL() {
    return tekst('knopnaam.conL');
  },
  get conR() {
    return tekst('knopnaam.conR');
  },
};

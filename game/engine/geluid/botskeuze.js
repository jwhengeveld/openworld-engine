// Welk botsgeluid hoort erbij: waar je tegenaan komt, hoe hard, en waarmee. Alleen rekenwerk, zonder geluid.

/** zachter dan dit (m/s dwars op het ding) hoor je niets */
export const DREMPEL = { voet: 2.6, fiets: 1.5, auto: 1.2, zwaar: 0.8 };
/** per voertuig: luidheid en toonhoogte; een bus of vrachtwagen klinkt zwaarder en lager */
const WAARMEE = {
  voet: { v: 0.4, p: 1.2 },
  fiets: { v: 0.6, p: 1.12 },
  auto: { v: 1, p: 1 },
  zwaar: { v: 1.2, p: 0.72 },
};
/** per materiaal de lagen bij een tik, bonk en klap: [opname, luidheid, toonhoogte, vertraging] */
const LAGEN = {
  steen: [
    [['steen', 0.5, 1.1]],
    [
      ['bots', 0.7, 1],
      ['steen', 0.4, 0.9],
    ],
    [
      ['botshard', 1, 0.92],
      ['steen', 0.55, 0.75, 0.05],
    ],
  ],
  metaal: [
    [['blik', 0.3, 1.25]],
    [
      ['bots', 0.7, 1],
      ['blik', 0.4, 0.85, 0.04],
    ],
    [
      ['botshard', 1, 1],
      ['blik', 0.6, 0.7, 0.06],
    ],
  ],
  paal: [
    [['paal', 0.45, 1.2]],
    [
      ['paal', 0.8, 1],
      ['bots', 0.3, 1.1],
    ],
    [
      ['paal', 0.9, 0.8],
      ['botshard', 0.6, 1.05],
    ],
  ],
  hout: [
    [['hout', 0.45, 1.1]],
    [
      ['hout', 0.7, 0.9],
      ['zacht', 0.6, 0.8],
    ],
    [
      ['hout', 0.9, 0.72],
      ['botshard', 0.7, 0.85, 0.02],
    ],
  ],
  glas: [
    [['glas', 0.2, 1.5]],
    [
      ['bots', 0.5, 1.2],
      ['glas', 0.3, 1.2, 0.03],
    ],
    [
      ['botshard', 0.8, 1.05],
      ['glas', 0.75, 0.95, 0.05],
    ],
  ],
  kunststof: [
    [['zacht', 0.6, 1.35]],
    [
      ['zacht', 0.8, 1],
      ['blik', 0.2, 0.6],
    ],
    [
      ['bots', 0.7, 1.15],
      ['zacht', 0.8, 0.75, 0.04],
    ],
  ],
  stoep: [
    [['zacht', 0.35, 0.85]],
    [['zacht', 0.55, 0.75]],
    [
      ['zacht', 0.7, 0.65],
      ['bots', 0.25, 0.7],
    ],
  ],
  haag: null, // alleen geritsel
};
export const STOFFEN = Object.keys(LAGEN);
export const STERKTE = ['tik', 'bonk', 'klap'];

/** hoe hard: 0 tik, 1 bonk, 2 klap, of -1 voor niets */
export function hardheid(v, waarmee = 'auto') {
  if (!(v >= DREMPEL[waarmee])) return -1;
  return v < 4 ? 0 : v < 9 ? 1 : 2;
}
/** wat er te horen is, of null. v = snelheid dwars op het ding in m/s */
export function botsKeuze({ stof = 'steen', v = 0, waarmee = 'auto' } = {}) {
  const h = hardheid(v, waarmee);
  if (h < 0) return null;
  if (stof === 'haag') return { sterkte: STERKTE[h], ritsel: Math.min(1, 0.3 + v / 12), lagen: [] };
  const W = WAARMEE[waarmee],
    luid = Math.min(1, 0.45 + v / 18) * W.v,
    lagen = (LAGEN[stof] || LAGEN.steen)[h].map(([naam, a, p, dl = 0]) => ({ naam, v: a * luid, p: p * W.p, dl }));
  if (waarmee === 'zwaar' && h > 0) lagen.push({ naam: 'klap', v: 0.5 * luid, p: 0.55, dl: 0.02 });
  return { sterkte: STERKTE[h], lagen };
}
/** schampen: vooral langs het ding en weinig erin */
export const schampt = (vn, vt) => vt > 2.5 && vt > Math.abs(vn) * 2.5;
/** de klank van schuren per materiaal: filterfrequentie (Hz) en scherpte; een haag schuurt niet */
export const SCHUUR = {
  steen: [900, 0.8],
  metaal: [2600, 5],
  paal: [3200, 7],
  hout: [700, 1.2],
  glas: [4200, 9],
  kunststof: [1400, 1.5],
};
/** wat voor materiaal een muurstuk (s) of los ding (ding) is */
export function botsStof({ s, ding, boom } = {}) {
  if (boom) return 'hout';
  if (ding) {
    const soort = ding.breek?.soort;
    return soort === 'prullenbak' ? 'kunststof' : soort ? 'paal' : 'steen';
  }
  if (!s) return 'metaal';
  if (s.zacht) return 'haag';
  if (s.stof) return s.stof;
  const wie = String(s.wie);
  if (s.dun || wie === 'zaakmuur' || wie === 'glaslift' || wie.startsWith('pui')) return 'glas';
  if (wie.startsWith('poot')) return 'paal';
  return 'steen';
}
/** rustpauze zodat het niet ratelt: alleen iets hardere klappen komen er binnen de pauze doorheen */
export function maakRust(pauze = 0.25) {
  let t0 = -1e9,
    h0 = -1;
  return (t, h) => {
    if (t - t0 < pauze && h <= h0) return false;
    t0 = t;
    h0 = h;
    return true;
  };
}

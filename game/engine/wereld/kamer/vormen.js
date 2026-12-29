// Vormen die in veel kamers terugkomen: kleding aan een hanger, flessen, tassen, kippen. En de vaste lijstjes met waren en kleuren.
import * as T from 'three';
import { clamp } from '../../kern/core.js';
import { GB } from '../../bouw/geo.js';

export const PI = Math.PI,
  HP = PI / 2;
/** maakt een kleurobject van een hexcode zonder hekje */
export const lin = h => new T.Color('#' + h),
  /** zet een hexcode om naar een lijst van drie lineaire kleurwaarden */
  linA = h => lin(h).toArray(),
  /** mengt kleur a met kleur b met aandeel t */
  mengK = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** bouwdoos naar een klein formaat op de grafische kaart: 28 bytes per punt */
export function maakGeo(b) {
  const n = b.p.length / 3,
    g = new T.BufferGeometry(),
    N = new Int8Array(n * 4),
    C = new Uint8Array(n * 4),
    Q = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = i * 3,
      q = i * 4;
    for (let k = 0; k < 3; k++) {
      N[q + k] = clamp(b.n[a + k], -1, 1) * 127;
      C[q + k] = Math.sqrt(clamp(b.c[a + k], 0, 1)) * 255;
      Q[q + k] = clamp(b.r[a + k] || 0, 0, 1) * 65535;
    }
    C[q + 3] = b.a[i];
  }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(b.p), 3));
  g.setAttribute('normal', new T.BufferAttribute(N, 4, true));
  g.setAttribute('aC', new T.BufferAttribute(C, 4, true));
  g.setAttribute('aR', new T.BufferAttribute(Q, 4, true));
  g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(b.i) : new Uint32Array(b.i), 1));
  return g;
}

// ---- kant-en-klare vormen, een keer gemaakt; deel 200 krijgt de kleur en stof van wie hem neerzet
export const VM = new Map(),
  /** geeft de vorm met naam n, maakt hem de eerste keer met functie f */
  vorm = (n, f) => {
    let v = VM.get(n);
    if (!v) {
      v = new GB();
      f(v);
      VM.set(n, v);
    }
    return v;
  };
export const GM = new Map(),
  /** geeft de geometrie met naam n, maakt hem de eerste keer met functie f */
  vormG = (n, f) => GM.get(n) || (GM.set(n, f()), GM.get(n));
const rij2 = (b, R, n, f = () => 0) =>
  b.grid(
    R.map(([y, hw, dk, cx = 0, cz = 0]) =>
      Array.from({ length: n + 1 }, (_, q) => {
        const t = (q / n) * 2 * PI,
          c = Math.cos(t),
          s = Math.sin(t),
          X = cx + Math.sign(c) * Math.abs(c) ** 0.8 * hw;
        return [X, y, cz + s * dk + f(X, y, s)];
      })
    )
  );
/** kleding aan een hanger, haakje op nul: 0 blouse, 1 T-shirt, 2 jas, 3 jurk, 4 broek, 5 rok, 6 bh, 7 trui */
export const lap = (t, v) =>
  vorm('lap' + t + v, b => {
    b.part = 0;
    const hk = t === 6 ? 0.13 : 0.2;
    b.col(v ? [0.05, 0.05, 0.055] : [0.45, 0.33, 0.2]).mat(0.4);
    b.at(0, -0.035, 0).box(hk * 1.7, 0.014, 0.012);
    for (const e of [-1, 1]) b.bar(e * hk * 0.85, -0.035, 0, 0, 0.005, 0, 0.006, 4);
    b.col([0.6, 0.6, 0.62]).mat(0.25, 0.9);
    b.bar(0, 0, 0, 0, 0.055, 0, 0.0022, 3);
    b.at(0.012, 0.062, 0).add(new T.TorusGeometry(0.014, 0.0022, 3, 7, 4.2));
    b.part = 200;
    b.col([1, 1, 1]).mat(0.95);
    const n = 12,
      w = 0.4 + v * 0.6,
      plooi = (a, f1, f2) => (x, y, s) => s * a * Math.max(0, -y) * Math.sin(x * f1 + y * f2 + v * 3),
      mouw = (L, r0, r1, y0 = -0.095, x0 = 0.195) => {
        for (const e of [-1, 1])
          b.grid(
            [0, 0.25, 0.55, 0.85, 1].map((u, i) =>
              Array.from({ length: 8 }, (_, q) => {
                const a = (q / 7) * 2 * PI * e,
                  rr = r0 + (r1 - r0) * u,
                  X = x0 + 0.062 * Math.sin(Math.min(1, u * 1.5) * 1.4) + (i ? 0 : -0.02);
                return [e * (X + Math.cos(a) * rr * 0.62), y0 - L * u, Math.sin(a) * rr + 0.02 * u * u * (1 + v)];
              })
            )
          );
      };
    if (t === 0) {
      rij2(
        b,
        [
          [-0.012, 0.052, 0.03],
          [-0.03, 0.085, 0.036],
          [-0.062, 0.165, 0.042],
          [-0.095, 0.212, 0.046],
          [-0.2, 0.222, 0.054],
          [-0.42, 0.214, 0.05],
          [-0.6, 0.222, 0.054],
          [-0.72 - 0.04 * v, 0.226, 0.05],
        ],
        n,
        plooi(0.045, 34, 5)
      );
      mouw(0.56, 0.052, 0.04);
    } else if (t === 1) {
      rij2(
        b,
        [
          [-0.02, 0.072, 0.032],
          [-0.055, 0.165, 0.04],
          [-0.09, 0.215, 0.045],
          [-0.2, 0.222, 0.05],
          [-0.42, 0.216, 0.046],
          [-0.66, 0.224, 0.048],
        ],
        n,
        plooi(0.045, 30, 7)
      );
      mouw(0.17, 0.062, 0.068);
    } else if (t === 2) {
      rij2(
        b,
        [
          [0.0, 0.065, 0.045],
          [-0.03, 0.1, 0.055],
          [-0.06, 0.175, 0.06],
          [-0.095, 0.228, 0.064],
          [-0.22, 0.24, 0.074],
          [-0.48, 0.23, 0.066],
          [-0.8, 0.25, 0.074],
          [-1.0 - 0.06 * v, 0.258, 0.072],
        ],
        n,
        plooi(0.03, 26, 3)
      );
      mouw(0.62, 0.066, 0.054, -0.1, 0.215);
    } else if (t === 3) {
      rij2(
        b,
        [
          [-0.03, 0.1, 0.034],
          [-0.09, 0.172, 0.044],
          [-0.18, 0.176, 0.05],
          [-0.36, 0.152, 0.044],
          [-0.6, 0.2, 0.06],
          [-0.85, 0.25, 0.075],
          [-1.02 - 0.1 * v, 0.285, 0.085],
        ],
        n,
        plooi(0.085, 30, 2)
      );
      if (v) mouw(0.18, 0.055, 0.062, -0.08, 0.15);
    } else if (t === 4) {
      rij2(
        b,
        [
          [-0.045, 0.19, 0.022],
          [-0.1, 0.205, 0.034],
          [-0.26, 0.232, 0.046],
          [-0.34, 0.232, 0.045],
        ],
        n
      );
      for (const e of [-1, 1])
        rij2(
          b,
          [
            [-0.3, 0.118, 0.044, e * 0.115],
            [-0.55, 0.1, 0.04, e * 0.118],
            [-0.8, 0.088, 0.036, e * 0.12],
            [-1.02, 0.084 + 0.02 * v, 0.036, e * 0.122],
          ],
          9
        );
    } else if (t === 5)
      rij2(
        b,
        [
          [-0.045, 0.175, 0.02],
          [-0.12, 0.2, 0.036],
          [-0.34, 0.24, 0.055],
          [-0.56 - 0.1 * v, 0.275, 0.065],
        ],
        n,
        plooi(0.1, 32, 2)
      );
    else if (t === 6) {
      for (const e of [-1, 1]) {
        b.at(e * 0.058, -0.125, 0.012).add(new T.SphereGeometry(0.058, 9, 6, 0, 2 * PI, 0, 1.75).rotateX(HP));
        b.bar(e * 0.07, -0.04, 0, e * 0.062, -0.09, 0.02, 0.004, 3);
      }
      b.at(0, -0.15, 0.0).box(0.24, 0.022, 0.01);
      if (v) {
        b.at(0, -0.3, 0.004).box(0.19, 0.02, 0.012);
        b.at(0, -0.335, 0.004, 0, 0, PI / 4).box(0.075, 0.075, 0.01);
      }
    } else {
      rij2(
        b,
        [
          [-0.008, 0.062, 0.04],
          [-0.03, 0.1, 0.045],
          [-0.062, 0.175, 0.052],
          [-0.1, 0.222, 0.056],
          [-0.24, 0.234, 0.066],
          [-0.46, 0.226, 0.062],
          [-0.6, 0.222, 0.06],
          [-0.64, 0.212, 0.052],
        ],
        n,
        plooi(0.025, 22, 4)
      );
      mouw(0.54, 0.062, 0.044);
    }
    b.at();
  });
/** flesjes en potjes, voet op nul, hoogte 1 (maal h) */
const FL = [
  [
    [0.3, 0],
    [0.3, 0.62],
  ],
  [
    [0.0, 0],
    [0.26, 0.02],
    [0.34, 0.2],
    [0.34, 0.42],
    [0.22, 0.62],
    [0.1, 0.68],
  ],
  [
    [0.0, 0],
    [0.17, 0],
    [0.18, 0.74],
    [0.08, 0.8],
  ],
  [
    [0, 0],
    [0.115, 0.005],
    [0.122, 0.03],
    [0.122, 0.6],
    [0.105, 0.67],
    [0.048, 0.77],
    [0.044, 0.97],
    [0.052, 0.975],
    [0.052, 1],
  ],
  [
    [0, 0],
    [0.13, 0.01],
    [0.135, 0.52],
    [0.06, 0.74],
    [0.055, 0.95],
    [0.065, 0.96],
    [0.065, 1],
  ],
  [
    [0, 0],
    [0.19, 0],
    [0.2, 0.1],
    [0.2, 0.7],
    [0.1, 0.8],
  ],
  [
    [0, 0],
    [0.27, 0],
    [0.29, 0.08],
    [0.28, 0.42],
    [0.12, 0.5],
  ],
  [
    [0, 0],
    [0.55, 0],
    [0.58, 0.1],
    [0.58, 0.62],
  ],
  [
    [0, 0],
    [0.15, 0],
    [0.16, 0.06],
    [0.16, 0.58],
    [0.06, 0.74],
    [0.055, 0.94],
    [0.07, 0.95],
    [0.07, 1],
  ],
];
/** maakt een draailichaam met n segmenten uit profielpunten P */
export const draai = (P, n = 10) =>
  new T.LatheGeometry(
    P.map(q => new T.Vector2(...q)),
    n
  );
/** geeft een flesvorm van soort t, li kiest de eenvoudige versie met minder vlakken */
export const flesV = (t, li) =>
  vorm('fl' + t + li, b => {
    b.part = 200;
    b.col([1, 1, 1]).mat(0.1);
    const n = li ? 7 : 11;
    if (t === 0) b.at(0, 0.33, 0).rbox(0.62, 0.62, 0.34, 0.05, 1);
    else b.at().add(draai(FL[t], n));
    b.part = 0;
    b.col([0.035, 0.032, 0.035]).mat(0.25, 0.2);
    if (t === 0) {
      b.col([0.75, 0.6, 0.32]).mat(0.22, 0.9);
      b.at(0, 0.68, 0).cyl(0.09, 0.09, 0.08, 8);
      b.col([0.03, 0.028, 0.03]).mat(0.2);
      b.at(0, 0.84, 0).cyl(0.13, 0.13, 0.28, 10);
    } else if (t === 1) {
      b.col([0.78, 0.64, 0.36]).mat(0.2, 0.9);
      b.at(0, 0.72, 0).cyl(0.08, 0.1, 0.1, 8);
      b.at(0, 0.88, 0).sph(0.13, 9, 6);
    } else if (t === 2) {
      b.col([0.8, 0.8, 0.8]).mat(0.2, 0.9);
      b.at(0, 0.9, 0).cyl(0.12, 0.12, 0.2, 9);
    } else if (t === 5) {
      b.col([0.85, 0.85, 0.84]).mat(0.3);
      b.at(0, 0.87, 0).cyl(0.09, 0.12, 0.15, 9);
      b.at(0.05, 0.97, 0).box(0.18, 0.05, 0.07);
    } else if (t === 6) {
      b.at(0, 0.74, 0).cyl(0.13, 0.16, 0.5, 8);
    } else if (t === 7) {
      b.col([0.8, 0.8, 0.79]).mat(0.25);
      b.at(0, 0.81, 0).cyl(0.6, 0.6, 0.36, 12);
    } else if (t === 3 || t === 8) {
      b.col([0.3, 0.03, 0.05]).mat(0.35, 0.3);
      b.at(0, 0.9, 0).cyl(0.055, 0.055, 0.2, 7, true);
    }
    b.at();
  });
/** deel van een cilinder als etiket, naar +z, breedte in hoek */
export const etiV = vorm('eti', b => {
  const n = 5;
  for (let k = 0; k <= n; k++) {
    const t = (k / n - 0.5) * 1.9;
    for (const v of [0, 1]) {
      b.p.push(Math.sin(t), v, Math.cos(t));
      b.n.push(Math.sin(t), 0, Math.cos(t));
      b.c.push(1, 1, 1);
      b.r.push(0.45, 1 - k / n, 1 - v);
      b.a.push(201);
    }
  }
  for (let k = 0; k < n; k++) b.i.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2);
});
/** tas: 0 handtas, 1 shopper, 2 schoudertas, 3 clutch */
export const tasV = t =>
  vorm('tas' + t, b => {
    b.part = 200;
    b.col([1, 1, 1]).mat(0.45);
    const [w, h, d] = [
        [0.3, 0.22, 0.12],
        [0.36, 0.3, 0.14],
        [0.24, 0.17, 0.08],
        [0.25, 0.13, 0.045],
      ][t],
      R = [
        [0, 0.92, 0.86],
        [0.04, 1, 1],
        [0.5, 0.98, 0.92],
        [0.86, 0.9, 0.62],
        [1, 0.86, 0.38],
      ].map(([y, a, c]) => [y * h, (w / 2) * a, (d / 2) * c]);
    rij2(b, R, 16);
    b.at(0, 0.002, 0).box(w * 0.9, 0.004, d * 0.8);
    b.at(0, h * 0.995, 0).box(w * 0.84, 0.006, d * 0.36);
    if (t !== 1) {
      b.at(0, h * 0.7, d * 0.47, -0.1).rbox(w * 0.88, h * 0.52, 0.012, 0.006, 1);
    }
    b.col([0.55, 0.55, 0.55]);
    const g = (x, hh, rr, z) => {
      const L = [];
      for (let i = 0; i <= 10; i++) {
        const u = (i / 10) * PI;
        L.push([Math.cos(u) * x, h * 0.93 + Math.sin(u) * hh, z]);
      }
      for (let i = 0; i < 10; i++) b.bar(...L[i], ...L[i + 1], rr, 5);
    };
    if (t === 0 || t === 1) for (const e of [-1, 1]) g(w * 0.26, t ? 0.2 : 0.13, 0.006, e * d * 0.16);
    else if (t === 2) g(w * 0.44, 0.3, 0.005, 0);
    b.part = 0;
    b.col([0.8, 0.62, 0.28]).mat(0.2, 0.95);
    b.at(0, h * (t === 1 ? 0.8 : 0.5), d * 0.53).rbox(0.032, 0.02, 0.008, 0.003, 1);
    if (t !== 3)
      for (const e of [-1, 1])
        b.at(e * w * (t === 2 ? 0.44 : 0.26), h * 0.92, d * (t === 2 ? 0 : 0.2)).tor(0.01, 0.0022, 4, 9);
    b.at();
  });
/** gebraden kip */
export const KIP = vorm('kip', b => {
  b.part = 200;
  b.col([1, 1, 1]).mat(0.32);
  b.at(0, 0.055, 0, 0, 0, 0.12).add(new T.SphereGeometry(0.075, 14, 10).scale(1.25, 0.82, 1));
  b.at(0.02, 0.092, 0).add(new T.SphereGeometry(0.05, 10, 8).scale(1.3, 0.7, 0.9));
  for (const e of [-1, 1]) {
    b.at(-0.055, 0.062, e * 0.058, 0, e * 0.5, 0.5).add(new T.SphereGeometry(0.036, 9, 7).scale(1.6, 0.9, 0.9));
    b.bar(-0.095, 0.085, e * 0.072, -0.145, 0.115, e * 0.05, 0.01, 6);
    b.at(0.045, 0.06, e * 0.07, 0, -e * 0.4, 0).add(new T.SphereGeometry(0.022, 7, 5).scale(1.9, 0.7, 0.8));
  }
  b.at();
});
export const FELD = {
  heer: [
    [0.022, 0.024, 0.03],
    [0.022, 0.034, 0.085],
    [0.16, 0.17, 0.18],
    [0.62, 0.6, 0.56],
    [0.33, 0.26, 0.17],
    [0.07, 0.085, 0.05],
    [0.13, 0.024, 0.032],
    [0.17, 0.25, 0.38],
  ],
  dame: [
    [0.62, 0.57, 0.49],
    [0.024, 0.023, 0.027],
    [0.44, 0.13, 0.045],
    [0.58, 0.3, 0.29],
    [0.08, 0.14, 0.095],
    [0.6, 0.49, 0.32],
    [0.035, 0.055, 0.14],
    [0.42, 0.04, 0.07],
    [0.3, 0.21, 0.14],
    [0.4, 0.44, 0.5],
  ],
  fel: [
    [0.72, 0.05, 0.05],
    [0.03, 0.12, 0.5],
    [0.85, 0.5, 0.03],
    [0.04, 0.35, 0.16],
    [0.02, 0.022, 0.026],
    [0.75, 0.74, 0.7],
    [0.6, 0.1, 0.32],
    [0.03, 0.38, 0.45],
  ],
  zacht: [
    [0.72, 0.55, 0.52],
    [0.62, 0.57, 0.5],
    [0.03, 0.028, 0.032],
    [0.5, 0.1, 0.16],
    [0.74, 0.72, 0.7],
    [0.42, 0.46, 0.58],
  ],
};
export const PAT = {
  heer: [0, 0, 0, 1, 3, 9, 6, 0],
  dame: [0, 0, 5, 1, 0, 4, 7, 6, 0],
  fel: [0, 0, 0, 1, 0],
  zacht: [0, 0, 4, 5, 0],
};
export const XS = new Set(['sch_canvas', 'sch_laars', 'sch_luipaard']),
  SNK = ['sch_net', 'sch_wit', 'sch_canvas', 'sch_rood', 'sch_roze', 'sch_slip', 'sch_wit', 'sch_net'],
  NET = [
    'sch_brogue',
    'sch_boot',
    'sch_loafer',
    'sch_chukka',
    'sch_pump',
    'sch_hak',
    'sch_laars',
    'sch_luipaard',
    'sch_rij',
    'sch_bont',
  ],
  KNUF = ['kn_beer', 'kn_hond', 'kn_olifant', 'kn_wasbeer', 'kn_orka', 'kn_eekhoorn'],
  SPEEL = [
    'sp_brandweer',
    'sp_dino',
    'sp_graver',
    'sp_haai',
    'sp_heli',
    'sp_leeuw',
    'sp_paard',
    'sp_ringen',
    'sp_thee',
    'sp_trex',
    'sp_xylofoon',
    'sp_cactus',
  ],
  POT = [
    'pot_terra',
    'pot_zand',
    'pot_koraal',
    'pot_turk',
    'pot_glad',
    'pot_geel',
    'pot_bruin',
    'pot_rood',
    'pot_orchid',
    'pot_lime',
    'pot_paars',
    'pot_blauw',
  ];
export const KEUKEN = [
    'kom_geel',
    'kom_rood',
    'kom_turk',
    'kom_wit',
    'kom_bloem',
    'mok_wit',
    'mok_geel',
    'mok_groen',
    'mok_rood',
    'theepot',
    'kan',
    'gietpan',
    'koekenpan',
    'melkkan',
    'schotel_pot',
    'bord_ring',
    'bord_rood',
    'ramekin',
    'botervloot',
    'kom_zand',
    'messen',
  ],
  HUIS = [
    'mand',
    'mand_wit',
    'mand_blauw',
    'mand_vak',
    'klok',
    'doos_rood',
    'doos_paars',
    'pot_glad',
    'pot_turk',
    'theed_ruit',
    'theed_blauw',
    'hand_roze',
    'hand_bloem',
    'kom_zand',
    'prullenbak',
    'theepot',
    'kan',
    'mok_wit',
    'kom_rood',
    'zeepbak',
  ],
  DOEK_ = [
    'theed_blauw',
    'theed_bont',
    'theed_dobby',
    'theed_grijs',
    'theed_groen',
    'theed_rood',
    'theed_ruit',
    'theed_streep',
    'theed_weef',
    'theed_wit',
  ];

/** kledingstuk aan een hanger: schouders smal, onderkant iets wijder */
const KL = new Map();
/** geeft een kledingstuk van lengte lg aan een hanger, eenmalig gemaakt */
export function kleed(lg) {
  const k = Math.round(lg * 20);
  let g = KL.get(k);
  if (g) return g;
  g = new T.BoxGeometry(0.46, lg, 0.034, 4, 4, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / lg + 0.5,
      x = p.getX(i) / 0.23;
    p.setY(i, p.getY(i) - (y > 0.95 ? Math.abs(x) * 0.09 : 0));
    p.setX(i, x * 0.23 * (y > 0.7 ? 1 : 0.86 + (1 - y) * 0.1));
    p.setZ(i, p.getZ(i) * (0.7 + 0.5 * (1 - y)) + Math.sin(x * 5 + y * 3) * 0.008);
  }
  g.computeVertexNormals();
  KL.set(k, g);
  return g;
}

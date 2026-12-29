// De drie vliegtuigen, helemaal in code gebouwd: sportvliegtuig, straaljager en dubbeldekker. Lak op een eigen beeld,
// zodat strepen en letters scherp zijn. Neus +x, omhoog +y, rechts +z.
import * as T from 'three';
import { Bouw, snede, WIT } from '../../engine/bouw/bouw.js';
import { STAD } from '../../engine/kern/stad.js';
/** de naam van de stad op de romp; een lange naam wordt afgekort zodat hij past */ const NAAM = String(STAD.naam || '')
  .toUpperCase()
  .slice(0, 12);
const DONKER = [0.03, 0.032, 0.036],
  METAAL = [0.5, 0.51, 0.53],
  STAAL = [0.2, 0.2, 0.21],
  RUBBER = [0.045, 0.045, 0.05],
  LEER = [0.16, 0.07, 0.03],
  G = 2048;

/** lakbeeld met vier vlakken: rechterkant, linkerkant, vleugels van boven en van onder. x0..x1 lengte, y0..y1 hoogte, sp halve spanwijdte, k0..k1 vleugel in de lengte */
function lak({ x0, x1, y0, y1, sp, k0, k1, maat }) {
  const c = document.createElement('canvas');
  c.width = c.height = maat;
  const g = c.getContext('2d');
  g.scale(maat / G, maat / G);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, G, G);
  const H = 600,
    W = 424,
    X = a => ((a - x0) / (x1 - x0)) * G,
    Y = b => (1 - (b - y0) / (y1 - y0)) * H,
    Zp = a => ((a + sp) / (2 * sp)) * G,
    K = b => (1 - (b - k0) / (k1 - k0)) * W;
  const V = {
      r: (a, b) => [X(a), Y(b)],
      l: (a, b) => [G - X(a), H + Y(b)],
      b: (a, b) => [Zp(a), 2 * H + K(b)],
      o: (a, b) => [G - Zp(a), 2 * H + W + K(b)],
    },
    vak = { r: [0, 0, G, H], l: [0, H, G, H], b: [0, 2 * H, G, W], o: [0, 2 * H + W, G, W] };
  const uv = v => (a, b) => {
      const [x, y] = V[v](a, b);
      return [Math.min(0.9995, Math.max(0.0005, x / G)), 1 - Math.min(0.9995, Math.max(0.0005, y / G))];
    },
    in_ = (v, f) => {
      g.save();
      g.beginPath();
      g.rect(...vak[v]);
      g.clip();
      f();
      g.restore();
    };
  return {
    vul: (v, kl) => {
      for (const q of v)
        in_(q, () => {
          g.fillStyle = kl;
          g.fillRect(...vak[q]);
        });
    },
    /** vlak met rechte of ronde randen: punten [a, b] of [a, b, stuur a, stuur b] */
    vlak: (v, P, kl) => {
      for (const q of v)
        in_(q, () => {
          g.beginPath();
          P.forEach((p, i) => {
            const s = V[q](p[0], p[1]);
            if (!i) g.moveTo(...s);
            else if (p.length > 2) g.quadraticCurveTo(...V[q](p[2], p[3]), ...s);
            else g.lineTo(...s);
          });
          g.closePath();
          g.fillStyle = kl;
          g.fill();
        });
    },
    lijn: (v, P, kl, d = 2) => {
      for (const q of v)
        in_(q, () => {
          g.beginPath();
          P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...V[q](p[0], p[1])));
          g.strokeStyle = kl;
          g.lineWidth = d;
          g.stroke();
        });
    },
    /** letters, h meter hoog, midden op a, b */
    tekst: (v, t, a, b, h, kl, { font = 'Overpass', dik = 800, schuin = 0 } = {}) => {
      for (const q of v)
        in_(q, () => {
          const [x, y] = V[q](a, b),
            [x2] = V[q](a + 1, b),
            [, y2] = V[q](a, b + 1),
            sx = Math.abs(x2 - x),
            sy = Math.abs(y2 - y);
          g.translate(x, y);
          g.transform(sx / 100, 0, (-schuin * sx) / 100, sy / 100, 0, 0);
          g.font = `${dik} ${h * 140}px ${font}, sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillStyle = kl;
          g.fillText(t, 0, h * 8);
        });
    },
    /** naden en klinknagels */
    naad: (v, L) => {
      for (const [a, b, c_, d] of L)
        for (const q of v)
          in_(q, () => {
            g.beginPath();
            g.moveTo(...V[q](a, b));
            g.lineTo(...V[q](c_, d));
            g.strokeStyle = 'rgba(20,26,36,.28)';
            g.lineWidth = 2.2;
            g.stroke();
          });
    },
    uvR: p => uv(p[2] >= 0 ? 'r' : 'l')(p[0], p[1]),
    uvKant: s => p => uv(s > 0 ? 'r' : 'l')(p[0], p[1]),
    uvB: p => uv('b')(p[2], p[0]),
    uvO: p => uv('o')(p[2], p[0]),
    klaar: () => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#fff';
      g.fillRect(0, maat - 10, 12, 10);
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    },
  };
}
/** romp in twee helften, zodat elke kant zijn eigen lak heeft */
const romp = (b, R, l) => {
  for (const s of [1, -1])
    b.romp(
      R.map(([x, cy, w, bo, on, e = 2]) =>
        snede(x, cy, w, bo, on, e, { n: 16, van: s > 0 ? -90 : 90, tot: s > 0 ? 90 : 270 })
      ),
      WIT,
      { dicht: false, uv: l.uvKant(s), binnen: [R[R.length >> 1][0], R[R.length >> 1][1], 0] }
    );
};
const vleugels = (b, l, o) => {
  for (const s of [1, -1]) b.vleugel({ ...o, plaats: (sp, k, d) => o.zet(sp, k, d, s), uvB: l.uvB, uvO: l.uvO });
};
const glas = (tint, op = 0.5) =>
  new T.MeshStandardMaterial({
    color: tint,
    roughness: 0.04,
    metalness: 0.6,
    transparent: true,
    opacity: op,
    side: T.DoubleSide,
    depthWrite: false,
  });
/** kap: ronde koepel over de romp */
const kap = (R, m) => {
  const b = new Bouw();
  b.romp(
    R.map(([x, y, w, h]) => snede(x, y, w, h, 0.01, 2, { n: 14, van: 0, tot: 180 })),
    WIT,
    { dicht: false }
  );
  const k = new T.Mesh(b.klaar(), m);
  k.renderOrder = 2;
  return k;
};
/** draaiende schroef als waas: per hoek de dekking die een blad tijdens de belichting heeft */
function schijf(r, bladen, tip) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  for (let i = 0; i < bladen; i++) {
    g.save();
    g.rotate((i / bladen) * 6.28318);
    for (let k = 0; k < 40; k++) {
      g.save();
      g.rotate(-k * 0.021);
      g.globalAlpha = 0.062 * (1 - k / 40) + 0.006;
      g.fillStyle = '#22252a';
      g.beginPath();
      g.moveTo(-5, 0);
      g.quadraticCurveTo(-13, 60, -6, 124);
      g.lineTo(6, 124);
      g.quadraticCurveTo(12, 60, 5, 0);
      g.fill();
      g.fillStyle = tip;
      g.beginPath();
      g.moveTo(-8, 108);
      g.lineTo(8, 108);
      g.lineTo(6, 124);
      g.lineTo(-6, 124);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(
    new T.PlaneGeometry(2 * r, 2 * r).rotateY(Math.PI / 2),
    new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide })
  );
  m.renderOrder = 3;
  return m;
}
const lampBeeld = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    l = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  l.addColorStop(0, '#fff');
  l.addColorStop(0.25, '#fffa');
  l.addColorStop(1, '#fff0');
  g.fillStyle = l;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
};
let LB;
const lamp = (kl, x, y, z, s) => {
  LB ||= lampBeeld();
  const p = new T.Sprite(
    new T.SpriteMaterial({ map: LB, color: kl, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
  );
  p.position.set(x, y, z);
  p.scale.setScalar(s);
  return p;
};
const samen = (b, l, m = {}) => {
  const k = new T.Mesh(
    b.klaar(),
    new T.MeshStandardMaterial({ map: l.klaar(), vertexColors: true, roughness: 0.32, metalness: 0.12, ...m })
  );
  k.castShadow = true;
  return k;
};
/** bewegend roer: eigen vorm om zijn scharnier */
const roer = (g, m, x, y, z, bouw) => {
  const b = new Bouw();
  bouw(b);
  const k = new T.Mesh(b.klaar(), m);
  k.position.set(x, y, z);
  k.castShadow = true;
  g.add(k);
  return k;
};
/** wie erin zit hangt aan de kap: in de cockpit gaan ze samen weg, anders kijk je tegen de binnenkant van een helm */
const inzittenden = (ruit, b) => {
  const m = new T.Mesh(b.klaar(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  m.castShadow = true;
  ruit.add(m);
};
const piloot = (b, x, y, z, helm, sjaal) => {
  b.romp(
    [
      [x - 0.02, y, 0.5, 0.02, 0.02],
      [x, y + 0.3, 0.52, 0.06, 0.06],
      [x + 0.02, y + 0.46, 0.2, 0.05, 0.05],
    ].map(([px, py, w]) =>
      Array.from({ length: 10 }, (_, k) => {
        const h = (k / 10) * 6.283;
        return [px + Math.cos(h) * w * 0.36, py, z + Math.sin(h) * w * 0.5];
      })
    ),
    sjaal
  );
  const R = [];
  for (let i = 0; i <= 7; i++) {
    const t = (i / 7) * Math.PI,
      r = Math.sin(t) * 0.15 + 0.001;
    R.push(
      Array.from({ length: 12 }, (_, k) => {
        const h = (k / 12) * 6.283;
        return [x + 0.03 + Math.cos(h) * r, y + 0.64 - Math.cos(t) * 0.165, z + Math.sin(h) * r];
      })
    );
  }
  b.romp(R, helm);
  b.buis([x + 0.12, y + 0.65, z - 0.09], [x + 0.12, y + 0.65, z + 0.09], 0.055, 0.055, [0.03, 0.03, 0.03], 8);
};

function sport(maat) {
  const l = lak({ x0: -5, x1: 3.5, y0: -1, y1: 1.95, sp: 4.9, k0: -1, k1: 1.7, maat }),
    g = new T.Group(),
    b = new Bouw(),
    wie = new Bouw(),
    BL = '#0b3f9e',
    OR = '#ff6a00',
    RL = ['r', 'l'],
    BO = ['b', 'o'];
  l.vul(RL, '#f5f6f8');
  l.vlak(
    RL,
    [
      [3.5, -1],
      [3.5, -0.06],
      [1.2, -0.14],
      [-1.6, 0.06, -0.4, -0.2],
      [-5, 0.62, -3.4, 0.34],
      [-5, -1],
    ],
    BL
  );
  l.vlak(
    RL,
    [
      [3.5, -0.06],
      [3.5, 0.06],
      [1.2, -0.03],
      [-1.6, 0.17, -0.4, -0.09],
      [-5, 0.74, -3.4, 0.45],
      [-5, 0.62],
      [-1.6, 0.06, -3.4, 0.34],
      [1.2, -0.14, -0.4, -0.2],
    ],
    OR
  );
  l.vlak(
    RL,
    [
      [-3.4, 2],
      [-4.2, 0.5],
      [-5, 0.5],
      [-5, 2],
    ],
    BL
  );
  l.vlak(
    RL,
    [
      [-3.28, 2],
      [-4.08, 0.5],
      [-4.2, 0.5],
      [-3.4, 2],
    ],
    OR
  );
  l.tekst(RL, 'PH-NGN', -2.35, 0.3, 0.3, BL);
  l.naad(RL, [
    [2.05, -1, 2.05, 1],
    [0.9, -1, 0.9, 0.35],
    [-1.5, -1, -1.5, 1],
    [-0.35, -0.1, -0.35, 0.4],
    [0.75, -0.1, 0.75, 0.4],
    [-0.35, -0.1, 0.75, -0.1],
  ]);
  l.vul(BO, '#f5f6f8');
  for (const s of [1, -1]) {
    l.vlak(
      BO,
      [
        [s * 3.35, 2],
        [s * 4.9, 2],
        [s * 4.9, -1],
        [s * 3.6, -1],
      ],
      BL
    );
    l.vlak(
      BO,
      [
        [s * 3.2, 2],
        [s * 3.35, 2],
        [s * 3.6, -1],
        [s * 3.45, -1],
      ],
      OR
    );
    l.naad(BO, [
      [s * 1.05, 0, s * 2.7, 0.02],
      [s * 2.85, 0.02, s * 4.4, 0.08],
      [s * 1.05, 0, s * 1.05, -0.4],
      [s * 2.77, 0, s * 2.77, -0.4],
      [s * 1.9, 0.9, s * 1.9, 0.1],
    ]);
  }
  l.tekst(['o'], 'PH-NGN', -2.1, 0.55, 0.75, BL);
  romp(
    b,
    [
      [3.18, -0.02, 0.5, 0.24, 0.28, 2.2],
      [3.1, -0.02, 0.82, 0.38, 0.46, 2.4],
      [2.8, -0.02, 1.02, 0.46, 0.55, 2.6],
      [2.0, 0, 1.1, 0.5, 0.6, 2.8],
      [1.2, 0, 1.14, 0.5, 0.62, 2.9],
      [0.2, 0, 1.16, 0.48, 0.62, 2.9],
      [-0.9, 0.02, 1.08, 0.48, 0.56, 2.7],
      [-1.9, 0.07, 0.84, 0.42, 0.42, 2.4],
      [-3, 0.15, 0.52, 0.32, 0.26, 2.2],
      [-4.1, 0.24, 0.26, 0.22, 0.16, 2],
      [-4.75, 0.3, 0.08, 0.1, 0.06, 2],
    ],
    l
  );
  b.dop(snede(3.18, -0.02, 0.5, 0.24, 0.28, 2.2), DONKER, [2, 0, 0]);
  for (const s of [1, -1])
    (b.romp(
      [
        [3.13, 0.1, 0.24, 0.1, 0.1, 2.6, 0.27],
        [2.98, 0.1, 0.24, 0.1, 0.1, 2.6, 0.27],
      ].map(([x, y, w, o, u, e, z]) => snede(x + 0.02, y, w, o, u, e, { cz: s * z, n: 12 })),
      DONKER
    ),
      b.dop(snede(3.155, 0.1, 0.22, 0.09, 0.09, 2.6, { cz: s * 0.27, n: 12 }), DONKER, [2, 0, 0]));
  vleugels(b, l, {
    wortel: [
      [0.4, 1.35],
      [0.4, -0.42],
    ],
    tip: [
      [4.55, 1.12],
      [4.55, -0.12],
    ],
    d0: 0.23,
    d1: 0.13,
    zet: (s, k, d, q) => [k, -0.4 + d + (s - 0.4) * 0.092, q * s],
  });
  for (const s of [1, -1]) {
    b.vleugel({
      wortel: [
        [0, 1.12],
        [0, -0.12],
      ],
      tip: [
        [0.55, 0.42],
        [0.55, -0.2],
      ],
      d0: 0.12,
      d1: 0.05,
      n: 4,
      kl: [1, 0.15, 0],
      plaats: (h, k, d) => [k, -0.02 + h * 0.86, s * (4.55 + h * 0.34) + d * -s],
    });
    b.wiel(0.15, -1.02, s * 1.25, 0.2, 0.13);
    b.buis([0.25, -0.4, s * 1.0], [0.18, -0.98, s * 1.22], 0.055, 0.04, WIT, 8);
    b.romp(
      [
        [0.62, 0.02, 0.03],
        [0.5, 0.15, 0.12],
        [0.2, 0.24, 0.17],
        [-0.12, 0.2, 0.13],
        [-0.45, 0.03, 0.02],
      ].map(([x, w, h]) => snede(x, -0.92, w + 0.06, h, h * 0.55, 2, { cz: s * 1.25, n: 12 })),
      [1, 0.15, 0]
    );
  }
  b.wiel(2.35, -1.02, 0, 0.17, 0.11);
  b.buis([2.4, -0.5, 0], [2.36, -1, 0], 0.045, 0.035, METAAL, 8);
  b.romp(
    [
      [2.72, 0.02, 0.02],
      [2.6, 0.13, 0.11],
      [2.35, 0.19, 0.15],
      [2.05, 0.15, 0.11],
      [1.8, 0.02, 0.02],
    ].map(([x, w, h]) => snede(x, -0.94, w + 0.06, h, h * 0.55, 2, { n: 12 })),
    [1, 0.15, 0]
  );
  b.vleugel({
    wortel: [
      [0.42, -3.45],
      [0.42, -4.62],
    ],
    tip: [
      [1.78, -4.28],
      [1.78, -4.78],
    ],
    d0: 0.12,
    d1: 0.05,
    plaats: (h, k, d) => [k, h, d],
    uvB: l.uvKant(1),
    uvO: l.uvKant(-1),
  });
  vleugels(
    b,
    { uvB: undefined, uvO: undefined },
    {
      wortel: [
        [0.08, -3.72],
        [0.08, -4.32],
      ],
      tip: [
        [1.62, -3.98],
        [1.62, -4.34],
      ],
      d0: 0.09,
      d1: 0.05,
      n: 3,
      zet: (s, k, d, q) => [k, 0.28 + d, q * s],
    }
  );
  b.romp(
    [1.45, 1.35, -0.6, -1.05].map((x, i) =>
      snede(x, 0.36, [0.7, 0.9, 0.9, 0.6][i], [0.1, 0.14, 0.14, 0.1][i], 0.02, 2.2, { n: 12 })
    ),
    [0.05, 0.055, 0.065]
  );
  piloot(wie, 0.1, 0.28, 0.24, [0.9, 0.9, 0.92], [0.05, 0.15, 0.5]);
  piloot(wie, 0.1, 0.28, -0.24, [1, 0.3, 0.02], [0.12, 0.12, 0.14]);
  for (const [x, w, h] of [
    [1.02, 0.94, 0.56],
    [-0.32, 0.9, 0.56],
  ]) {
    const A = snede(x, 0.4, w, h, 0, 2.2, { n: 12, van: 0, tot: 180 });
    for (let i = 0; i < 12; i++) b.buis(A[i], A[i + 1], 0.024, 0.024, WIT, 5, false);
  }
  const mesh = samen(b, l),
    hoogte = roer(g, mesh.material, -4.3, 0.28, 0, q =>
      vleugels(
        q,
        {},
        {
          wortel: [
            [0.1, 0],
            [0.1, -0.36],
          ],
          tip: [
            [1.6, -0.02],
            [1.6, -0.3],
          ],
          d0: 0.06,
          d1: 0.04,
          n: 3,
          kl: [1, 0.15, 0],
          zet: (s, k, d, w) => [k, d, w * s],
        }
      )
    ),
    rol = [1, -1].map(s =>
      roer(g, mesh.material, 0.05, -0.02, s * 3.6, q =>
        q.vleugel({
          wortel: [
            [-0.8, -0.06],
            [-0.8, -0.32],
          ],
          tip: [
            [0.7, -0.04],
            [0.7, -0.26],
          ],
          d0: 0.06,
          d1: 0.05,
          n: 2,
          kl: [1, 0.15, 0],
          plaats: (z, k, d) => [k - 0.06, d + z * 0.092 - 0.09, s * z],
        })
      )
    );
  const ruit = kap(
      [
        [1.62, 0.4, 0.5, 0.03],
        [1.3, 0.4, 0.86, 0.34],
        [1.0, 0.4, 0.94, 0.56],
        [0.3, 0.4, 0.94, 0.62],
        [-0.4, 0.4, 0.88, 0.54],
        [-1.05, 0.42, 0.7, 0.3],
        [-1.6, 0.42, 0.4, 0.04],
      ],
      glas(0x223a52, 0.42)
    ),
    prop = new T.Group();
  prop.position.set(3.3, -0.02, 0);
  const n = new Bouw();
  n.romp(
    [
      [-0.1, 0.24],
      [0.05, 0.23],
      [0.22, 0.16],
      [0.36, 0.06],
      [0.4, 0.01],
    ].map(([x, r]) => snede(x, 0, 2 * r, r, r, 2, { n: 16 })),
    [1, 0.15, 0]
  );
  const neus = new T.Mesh(n.klaar(), mesh.material),
    sch = schijf(1.02, 3, '#ff6a00');
  sch.position.x = 0.06;
  prop.add(neus, sch);
  inzittenden(ruit, wie);
  g.add(mesh, ruit, prop);
  g.userData = {
    prop,
    hoogte,
    rol,
    ruit,
    oog: [0.12, 0.96, 0],
    uitlaat: [-4.6, 0.3, 0],
    tippen: [
      [-0.1, 0.4, 4.75],
      [-0.1, 0.4, -4.75],
    ],
    onder: 1.22,
    lampen: [
      lamp(0xff2010, 0.5, 0.42, -4.75, 0.5),
      lamp(0x18ff50, 0.5, 0.42, 4.75, 0.5),
      lamp(0xffffff, -4.8, 1.75, 0, 0.9),
    ],
  };
  g.add(...g.userData.lampen);
  return g;
}

function jet(maat) {
  const l = lak({ x0: -7, x1: 7.8, y0: -1.1, y1: 3.1, sp: 5.4, k0: -4, k1: 3.2, maat }),
    g = new T.Group(),
    b = new Bouw(),
    wie = new Bouw(),
    RL = ['r', 'l'],
    BO = ['b', 'o'],
    A = '#59626e',
    D = '#454d58',
    OR = '#ff6a00',
    L_ = '#7b8590';
  l.vul(RL, A);
  l.vlak(
    RL,
    [
      [7.8, -1.1],
      [7.8, -0.08],
      [3, -0.18],
      [-1, -0.12],
      [-7, -0.05],
      [-7, -1.1],
    ],
    L_
  );
  l.vlak(
    RL,
    [
      [2.2, 1.2],
      [0.9, 0.2, 1.5, 0.4],
      [-2.6, 0.02],
      [-7, 0.3, -4.6, 0],
      [-7, 1.2],
    ],
    D
  );
  l.vlak(
    RL,
    [
      [7.8, 0.6],
      [6.1, 0.6],
      [5.85, -0.6],
      [7.8, -0.6],
    ],
    '#2b3038'
  );
  l.vlak(
    RL,
    [
      [-3.9, 3.1],
      [-3.9, 2.35],
      [-7, 2.1],
      [-7, 3.1],
    ],
    OR
  );
  l.vlak(
    RL,
    [
      [-3.9, 2.35],
      [-7, 2.1],
      [-7, 1.98],
      [-3.9, 2.23],
    ],
    '#fff'
  );
  l.tekst(RL, '3430', -4.85, 1.35, 0.34, '#d5dae0');
  l.tekst(RL, NAAM, 4.35, 0.02, 0.2, '#e4e8ec', { schuin: 0.2 });
  l.naad(RL, [
    [5.1, -1, 5.1, 0.4],
    [3.1, -1, 3.1, 0.9],
    [1.2, -1, 1.2, 0.9],
    [-0.6, -1, -0.6, 0.9],
    [-2.4, -1, -2.4, 0.9],
    [-4.2, -1, -4.2, 0.8],
    [3.1, 0.1, -2.4, 0.1],
  ]);
  l.vul(['b'], A);
  l.vul(['o'], L_);
  l.vlak(
    ['b'],
    [
      [-2.2, 3.2],
      [2.2, 3.2],
      [1.6, 0.6],
      [2.4, -4],
      [-2.4, -4],
      [-1.6, 0.6],
    ],
    D
  );
  for (const s of [1, -1]) {
    l.vlak(
      ['b'],
      [
        [s * 4.55, 0],
        [s * 5.4, 0],
        [s * 5.4, -4],
        [s * 4.55, -4],
      ],
      OR
    );
    l.vlak(
      ['b'],
      [
        [s * 4.4, 0],
        [s * 4.55, 0],
        [s * 4.55, -4],
        [s * 4.4, -4],
      ],
      '#fff'
    );
    l.naad(BO, [
      [s * 1.5, -2.5, s * 4.6, -2.75],
      [s * 3, -2.6, s * 3, -3.5],
      [s * 2, 1, s * 4.4, -1.4],
      [s * 2.6, 0.2, s * 2.6, -2.6],
      [s * 3.7, -0.8, s * 3.7, -2.7],
    ]);
  }
  romp(
    b,
    [
      [7.7, -0.05, 0.04, 0.02, 0.02],
      [7.2, -0.05, 0.36, 0.17, 0.17],
      [6.3, -0.03, 0.8, 0.36, 0.36, 2.1],
      [5.2, 0, 1.16, 0.52, 0.5, 2.3],
      [4.0, 0.03, 1.42, 0.66, 0.6, 2.5],
      [2.9, 0.05, 1.62, 0.74, 0.66, 2.8],
      [1.6, 0.05, 2.3, 0.74, 0.7, 3.2],
      [0.2, 0.04, 2.75, 0.74, 0.72, 3.6],
      [-1.6, 0.02, 2.8, 0.68, 0.7, 3.6],
      [-3.4, 0.02, 2.45, 0.6, 0.64, 3.2],
      [-4.8, 0.02, 1.8, 0.56, 0.58, 2.6],
      [-5.6, 0.02, 1.3, 0.54, 0.54, 2.1],
    ],
    l
  );
  for (const s of [1, -1]) {
    const R = [
      [3.35, 0.02, 0.62, 0.48, 0.56, 4.5, 1.08],
      [2.9, 0.02, 0.74, 0.52, 0.6, 4.5, 1.1],
      [1.4, 0.02, 0.7, 0.5, 0.6, 4.5, 1.14],
      [-0.4, 0, 0.46, 0.4, 0.5, 3.5, 1.24],
      [-2, 0, 0.12, 0.1, 0.1, 2, 1.3],
    ].map(([x, y, w, o, u, e, z]) => snede(x - 0, y, w, o, u, e, { cz: s * z, n: 16 }));
    R[0] = R[0].map(([x, y, z]) => [x + (y - 0.02) * 0.5 - Math.abs(z - s * 1.08) * 0.2, y, z]);
    b.romp(R, [0.1, 0.12, 0.15]);
    b.dop(
      R[0].map(([x, y, z]) => [x - 0.06, y * 0.9, s * 1.08 + (z - s * 1.08) * 0.86]),
      DONKER,
      [0, 0, s]
    );
    b.vleugel({
      wortel: [
        [0.45, -2.9],
        [0.45, -5.1],
      ],
      tip: [
        [2.55, -4.6],
        [2.55, -5.65],
      ],
      d0: 0.15,
      d1: 0.05,
      plaats: (h, k, d) => [k, h, s * (1.0 + (h - 0.45) * 0.42) + d * s],
      uvB: l.uvKant(s),
      uvO: l.uvKant(s),
    });
    b.buis([-1.6, -0.42, s * 3.3], [0.9, -0.42, s * 3.3], 0.07, 0.07, [0.75, 0.76, 0.77], 8);
    b.buis([0.9, -0.42, s * 3.3], [1.25, -0.42, s * 3.3], 0.07, 0.01, [1, 0.15, 0], 8, false);
    b.voeg(
      [
        [-0.9, -0.38, s * 3.3],
        [0.5, -0.38, s * 3.3],
        [0.2, 0.02, s * 3.3],
        [-1.1, 0.02, s * 3.3],
      ],
      Array(4).fill([0.1, 0.12, 0.15]),
      [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]
    );
  }
  vleugels(b, l, {
    wortel: [
      [1.0, 2.0],
      [1.0, -3.3],
    ],
    tip: [
      [5.2, -1.75],
      [5.2, -3.05],
    ],
    d0: 0.2,
    d1: 0.06,
    zet: (s, k, d, q) => [k, 0.08 + d - (s - 1) * 0.02, q * s],
  });
  b.romp(
    [
      [-5.55, 0.56],
      [-6.1, 0.55],
      [-6.75, 0.45],
      [-6.7, 0.4],
      [-6.0, 0.42],
    ].map(([x, r]) => snede(x, 0.02, 2 * r, r, r, 2, { n: 20 })),
    STAAL
  );
  b.dop(snede(-6.0, 0.02, 0.84, 0.42, 0.42, 2, { n: 20 }), [0.01, 0.01, 0.012], [-3, 0, 0]);
  b.romp(
    [5.3, 5.1, 2.8, 2.3].map((x, i) =>
      snede(x, [0.46, 0.5, 0.64, 0.68][i], [0.5, 0.66, 0.8, 0.6][i], [0.05, 0.08, 0.1, 0.06][i], 0.02, 2.2, { n: 12 })
    ),
    [0.03, 0.033, 0.04]
  );
  piloot(wie, 3.7, 0.42, 0, [0.85, 0.86, 0.88], [0.1, 0.14, 0.08]);
  const mesh = samen(b, l, { roughness: 0.42, metalness: 0.35 }),
    hoogte = roer(g, mesh.material, -4.75, 0.02, 0, q =>
      vleugels(
        q,
        {},
        {
          wortel: [
            [0.95, 0.7],
            [0.95, -1.25],
          ],
          tip: [
            [3.0, -0.85],
            [3.0, -1.6],
          ],
          d0: 0.1,
          d1: 0.04,
          n: 3,
          kl: [0.1, 0.12, 0.15],
          zet: (s, k, d, w) => [k, d, w * s],
        }
      )
    ),
    rol = [1, -1].map(s =>
      roer(g, mesh.material, -2.95, 0.05, s * 3.2, q =>
        q.vleugel({
          wortel: [
            [-1.5, 0],
            [-1.5, -0.5],
          ],
          tip: [
            [1.4, 0.1],
            [1.4, -0.28],
          ],
          d0: 0.07,
          d1: 0.05,
          n: 2,
          kl: [0.1, 0.12, 0.15],
          plaats: (z, k, d) => [k - 0.1, d, s * z],
        })
      )
    );
  const ruit = kap(
    [
      [5.75, 0.44, 0.3, 0.02],
      [5.2, 0.48, 0.66, 0.3],
      [4.5, 0.54, 0.82, 0.56],
      [3.7, 0.6, 0.84, 0.62],
      [2.9, 0.66, 0.76, 0.42],
      [2.1, 0.7, 0.46, 0.05],
    ],
    glas(0x9a6a18, 0.45)
  );
  // vlam: twee kegels die naar achteren uitdoven
  const vc = document.createElement('canvas');
  vc.width = 4;
  vc.height = 128;
  const q = vc.getContext('2d'),
    gr = q.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#fff');
  gr.addColorStop(0.18, '#ffd9a0');
  gr.addColorStop(0.45, '#ff7a28');
  gr.addColorStop(1, '#000');
  q.fillStyle = gr;
  q.fillRect(0, 0, 4, 128);
  q.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    q.fillStyle = `rgba(150,190,255,${0.55 - i * 0.1})`;
    q.fillRect(0, 14 + i * 17, 4, 5);
  }
  const vt = new T.CanvasTexture(vc);
  vt.colorSpace = T.SRGBColorSpace;
  const vlam = new T.Group();
  vlam.position.set(-6.3, 0.02, 0);
  for (const [r, h] of [
    [0.4, 3.4],
    [0.24, 2.4],
  ]) {
    const m = new T.Mesh(
      new T.CylinderGeometry(r, r * 0.22, h, 16, 1, true).translate(0, -h / 2, 0).rotateZ(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map: vt,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        toneMapped: false,
      })
    );
    m.renderOrder = 3;
    vlam.add(m);
  }
  inzittenden(ruit, wie);
  g.add(mesh, ruit, vlam);
  g.userData = {
    vlam,
    hoogte,
    rol,
    ruit,
    oog: [4.15, 1.0, 0],
    uitlaat: [-6.8, 0.02, 0],
    tippen: [
      [-2.6, 0.05, 5.2],
      [-2.6, 0.05, -5.2],
    ],
    onder: 1.3,
    lampen: [
      lamp(0xff2010, -1.9, 0.1, -5.2, 0.6),
      lamp(0x18ff50, -1.9, 0.1, 5.2, 0.6),
      lamp(0xffffff, -5.5, 2.5, 1.9, 1),
    ],
  };
  g.add(...g.userData.lampen);
  return g;
}

function dubbel(maat) {
  const l = lak({ x0: -4.4, x1: 2.8, y0: -0.9, y1: 1.6, sp: 4.7, k0: -0.3, k1: 1.7, maat }),
    g = new T.Group(),
    b = new Bouw(),
    wie = new Bouw(),
    RL = ['r', 'l'],
    BO = ['b', 'o'],
    RD = '#b3161b',
    CR = '#f3e9cf',
    W = [0.86, 0.8, 0.62],
    RK = [0.44, 0.008, 0.01];
  l.vul(RL, RD);
  l.vlak(
    RL,
    [
      [1.9, 0.1],
      [-1, 0.16],
      [-4.4, 0.3],
      [-4.4, 0.16],
      [-1, -0.04],
      [1.9, -0.12],
    ],
    CR
  );
  l.vlak(
    RL,
    [
      [-2.9, 1.6],
      [-3.7, 0.3],
      [-4.4, 0.3],
      [-4.4, 1.6],
    ],
    CR
  );
  l.tekst(RL, NAAM, -1.62, 0.06, 0.15, RD, { dik: 700 });
  l.tekst(RL, '6', -3.72, 0.74, 0.5, RD);
  l.naad(RL, [
    [1.9, -1, 1.9, 1],
    [1.1, -1, 1.1, 1],
    [-0.9, -1, -0.9, 1],
  ]);
  l.vul(BO, RD);
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++)
      l.vlak(
        ['b'],
        [
          [s * (2.5 + i * 0.55), 1.7],
          [s * (2.78 + i * 0.55), 1.7],
          [s * (2.78 + i * 0.55), -0.3],
          [s * (2.5 + i * 0.55), -0.3],
        ],
        CR
      );
    for (let i = 0; i < 9; i++) l.naad(BO, [[s * (0.45 + i * 0.5), 1.7, s * (0.45 + i * 0.5), -0.3]]);
  }
  l.tekst(['o'], 'PH-GYN', 0, 0.72, 0.8, CR);
  romp(
    b,
    [
      [1.95, 0, 1.04, 0.52, 0.52],
      [1.5, 0, 1.06, 0.53, 0.54, 2.1],
      [0.6, 0, 0.98, 0.5, 0.54, 2.4],
      [-0.5, 0.02, 0.92, 0.48, 0.5, 2.6],
      [-1.6, 0.06, 0.72, 0.4, 0.4, 2.6],
      [-2.8, 0.13, 0.44, 0.28, 0.26, 2.4],
      [-3.8, 0.2, 0.18, 0.18, 0.14, 2.2],
      [-4.05, 0.22, 0.05, 0.1, 0.08],
    ],
    l
  );
  b.romp(
    [
      [2.62, 0.4],
      [2.68, 0.5],
      [2.5, 0.56],
      [1.96, 0.57],
      [1.86, 0.53],
    ].map(([x, r]) => snede(x, 0, 2 * r, r, r, 2, { n: 24 })),
    W
  );
  b.dop(snede(2.5, 0, 0.92, 0.46, 0.46, 2, { n: 24 }), DONKER, [0, 0, 0]);
  for (let i = 0; i < 9; i++) {
    const h = (i / 9) * 6.283;
    b.buis(
      [2.52, Math.cos(h) * 0.12, Math.sin(h) * 0.12],
      [2.52, Math.cos(h) * 0.43, Math.sin(h) * 0.43],
      0.085,
      0.075,
      METAAL,
      8
    );
  }
  b.buis([2.4, 0, 0], [2.7, 0, 0], 0.15, 0.1, STAAL, 12);
  const bv = {
      wortel: [
        [0, 1.55],
        [0, 0.12],
      ],
      tip: [
        [4.45, 1.4],
        [4.45, 0.2],
      ],
      d0: 0.15,
      d1: 0.12,
      n: 8,
    },
    BOVEN = 1.32,
    ONDER = -0.36;
  vleugels(
    b,
    { uvB: l.uvB, uvO: () => l.uvO([0.2, 0, 4.62]) },
    { ...bv, zet: (s, k, d, q) => [k, BOVEN + d + s * 0.02, q * s] }
  );
  vleugels(b, l, {
    ...bv,
    wortel: [
      [0.35, 1.05],
      [0.35, -0.28],
    ],
    tip: [
      [4.2, 0.92],
      [4.2, -0.2],
    ],
    zet: (s, k, d, q) => [k, ONDER + d + s * 0.035, q * s],
  });
  for (const s of [1, -1]) {
    for (const x of [1.2, 0.35]) {
      b.buis([x - 0.4, ONDER + 0.15, s * 3.3], [x, BOVEN + 0.07, s * 3.3], 0.035, 0.035, W, 6);
      b.buis([x - 0.1, 0.4, s * 0.42], [x, BOVEN, s * 0.62], 0.032, 0.032, W, 6);
    }
    for (const [p, q] of [
      [
        [0.4, ONDER + 0.05, s * 0.55],
        [0.8, BOVEN + 0.04, s * 3.25],
      ],
      [
        [0.4, BOVEN, s * 0.65],
        [0.4, ONDER + 0.12, s * 3.25],
      ],
    ])
      b.buis(p, q, 0.009, 0.009, [0.55, 0.55, 0.56], 4, false);
    b.wiel(1.15, -1.12, s * 0.78, 0.3, 0.12, RUBBER, RK);
    b.buis([1.35, -0.42, s * 0.34], [1.17, -1.1, s * 0.72], 0.04, 0.035, W, 6);
    b.buis([0.65, -0.42, s * 0.34], [1.13, -1.1, s * 0.72], 0.035, 0.035, W, 6);
  }
  b.buis([1.15, -1.12, -0.72], [1.15, -1.12, 0.72], 0.03, 0.03, STAAL, 6);
  b.wiel(-3.75, -0.12, 0, 0.1, 0.06);
  b.buis([-3.6, 0.08, 0], [-3.74, -0.1, 0], 0.025, 0.02, STAAL, 6);
  b.vleugel({
    wortel: [
      [0.25, -3.0],
      [0.25, -4.05],
    ],
    tip: [
      [1.28, -3.55],
      [1.28, -4.2],
    ],
    d0: 0.08,
    d1: 0.04,
    plaats: (h, k, d) => [k, h, d],
    uvB: l.uvKant(1),
    uvO: l.uvKant(-1),
  });
  vleugels(
    b,
    {},
    {
      wortel: [
        [0.06, -2.95],
        [0.06, -3.6],
      ],
      tip: [
        [1.45, -3.2],
        [1.45, -3.62],
      ],
      d0: 0.06,
      d1: 0.04,
      n: 3,
      kl: RK,
      zet: (s, k, d, q) => [k, 0.26 + d, q * s],
    }
  );
  for (const x of [0.15, -0.95]) {
    const R = Array.from({ length: 16 }, (_, k) => {
      const h = (k / 16) * 6.283;
      return [x + Math.cos(h) * 0.36, 0.5 - Math.abs(Math.cos(h)) * 0.02, Math.sin(h) * 0.3];
    });
    b.dop(
      R.map(([a, y, z]) => [a, y - 0.015, z * 0.92]),
      [0.02, 0.015, 0.012],
      [x, 0, 0]
    );
    for (let i = 0; i < 16; i++) b.buis(R[i], R[(i + 1) % 16], 0.035, 0.035, LEER, 6, false);
  }
  piloot(wie, -1.0, 0.2, 0, [0.25, 0.1, 0.035], [0.9, 0.86, 0.75]);
  const mesh = samen(b, l, { roughness: 0.4, metalness: 0.04 }),
    hoogte = roer(g, mesh.material, -3.58, 0.26, 0, q =>
      vleugels(
        q,
        {},
        {
          wortel: [
            [0.08, 0],
            [0.08, -0.4],
          ],
          tip: [
            [1.4, -0.02],
            [1.4, -0.3],
          ],
          d0: 0.05,
          d1: 0.03,
          n: 3,
          kl: W,
          zet: (s, k, d, w) => [k, d, w * s],
        }
      )
    ),
    rol = [1, -1].map(s =>
      roer(g, mesh.material, -0.2, ONDER + 0.12, s * 3.0, q =>
        q.vleugel({
          wortel: [
            [-1, 0],
            [-1, -0.3],
          ],
          tip: [
            [1, 0],
            [1, -0.28],
          ],
          d0: 0.05,
          d1: 0.04,
          n: 2,
          kl: W,
          plaats: (z, k, d) => [k, d + z * 0.035, s * z],
        })
      )
    );
  const ruitG = new Bouw();
  for (const x of [0.52, -0.58])
    ruitG.voeg(
      [
        [x, 0.47, -0.26],
        [x, 0.47, 0.26],
        [x - 0.16, 0.74, 0.2],
        [x - 0.16, 0.74, -0.2],
      ],
      Array(4).fill(WIT),
      [0, 1, 2, 0, 2, 3]
    );
  const ruit = new T.Mesh(ruitG.klaar(), glas(0xbfd4e4, 0.35)),
    prop = new T.Group();
  prop.position.set(2.78, 0, 0);
  const n = new Bouw();
  n.romp(
    [
      [-0.06, 0.13],
      [0.06, 0.12],
      [0.16, 0.04],
    ].map(([x, r]) => snede(x, 0, 2 * r, r, r, 2, { n: 12 })),
    METAAL
  );
  const sch = schijf(1.16, 2, '#f3c400');
  prop.add(new T.Mesh(n.klaar(), mesh.material), sch);
  inzittenden(ruit, wie);
  g.add(mesh, ruit, prop);
  g.userData = {
    prop,
    hoogte,
    rol,
    ruit,
    oog: [-0.95, 1.0, 0],
    uitlaat: [-4, 0.15, 0],
    tippen: [
      [0.1, 1.4, 4.4],
      [0.1, 1.4, -4.4],
    ],
    onder: 1.42,
    lampen: [],
  };
  return g;
}
function heli(maat) {
  const l = lak({ x0: -5.6, x1: 3.6, y0: -1.1, y1: 2.3, sp: 1.5, k0: -1.5, k1: 1.5, maat }),
    g = new T.Group(),
    b = new Bouw(),
    wie = new Bouw(),
    RL = ['r', 'l'],
    BO = ['b', 'o'],
    BL = '#0b3f9e',
    OR = '#ff6a00';
  l.vul(RL, '#f4f6f9');
  l.vlak(
    RL,
    [
      [3.6, -1.1],
      [3.6, -0.15],
      [1.2, -0.2],
      [-1.8, 0.05],
      [-5.6, 0.55],
      [-5.6, -1.1],
    ],
    BL
  );
  l.vlak(
    RL,
    [
      [3.6, -0.15],
      [3.6, -0.02],
      [1.2, -0.06],
      [-1.8, 0.19],
      [-5.6, 0.69],
      [-5.6, 0.55],
      [-1.8, 0.05],
      [1.2, -0.2],
    ],
    OR
  );
  l.tekst(RL, 'PH-NGH', -2.6, 0.35, 0.28, BL);
  l.vul(BO, '#f4f6f9');
  // Cabine-romp
  romp(
    b,
    [
      [2.55, -0.08, 0.65, 0.36, 0.34, 2.2],
      [2.25, -0.02, 1.32, 0.68, 0.56, 2.4],
      [1.5, 0.06, 1.66, 0.88, 0.68, 2.6],
      [0.3, 0.12, 1.72, 0.92, 0.72, 2.7],
      [-1.1, 0.16, 1.36, 0.74, 0.58, 2.5],
      [-2.1, 0.28, 0.66, 0.38, 0.3, 2.2],
      [-3.8, 0.44, 0.4, 0.22, 0.2, 2.1],
      [-5.25, 0.58, 0.28, 0.16, 0.15, 2],
    ],
    l
  );
  // Staartvin
  b.vleugel({
    wortel: [
      [0.6, -4.45],
      [0.6, -5.45],
    ],
    tip: [
      [1.95, -5.05],
      [1.95, -5.65],
    ],
    d0: 0.14,
    d1: 0.06,
    plaats: (h, k, d) => [k, h, d],
    uvB: l.uvKant(1),
    uvO: l.uvKant(-1),
  });
  // Horizontale stabilo op de staart
  vleugels(
    b,
    {},
    {
      wortel: [
        [0.1, -3.55],
        [0.1, -4.0],
      ],
      tip: [
        [0.95, -3.65],
        [0.95, -3.95],
      ],
      d0: 0.06,
      d1: 0.04,
      n: 3,
      kl: [1, 0.35, 0],
      zet: (s, k, d, q) => [k, 0.5 + d, q * s],
    }
  );
  // Landingsgestel (skids)
  for (const s of [1, -1]) {
    b.buis([1.75, -0.98, s * 0.92], [-1.55, -0.98, s * 0.92], 0.055, 0.055, STAAL, 8);
    b.buis([1.75, -0.98, s * 0.92], [2.15, -0.82, s * 0.92], 0.055, 0.04, STAAL, 8, false);
    b.buis([0.95, -0.42, s * 0.62], [0.95, -0.96, s * 0.92], 0.042, 0.042, STAAL, 6);
    b.buis([-0.85, -0.4, s * 0.6], [-0.85, -0.96, s * 0.92], 0.042, 0.042, STAAL, 6);
  }
  // Rotorhuis & mast
  b.buis([0, 0.92, 0], [0, 1.56, 0], 0.14, 0.11, DONKER, 12);
  piloot(wie, 0.78, -0.1, 0.32, [0.9, 0.9, 0.92], [0.05, 0.15, 0.5]);
  piloot(wie, 0.78, -0.1, -0.32, [0.15, 0.2, 0.28], [0.9, 0.35, 0.05]);
  const mesh = samen(b, l, { roughness: 0.34, metalness: 0.16 });
  const ruit = kap(
    [
      [2.55, 0.08, 0.66, 0.04],
      [2.2, 0.12, 1.28, 0.48],
      [1.45, 0.16, 1.62, 0.72],
      [0.75, 0.22, 1.54, 0.68],
      [0.2, 0.3, 1.22, 0.38],
    ],
    glas(0x1f3954, 0.46)
  );
  // Hoofdrotor (4 bladen + wazige rotorschijf)
  const rotor = new T.Group();
  rotor.position.set(0, 1.58, 0);
  const bladMat = new T.MeshStandardMaterial({ color: 0x22262c, roughness: 0.42, metalness: 0.25 });
  const tipMat = new T.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.38 });
  for (let i = 0; i < 4; i++) {
    const arm = new T.Group();
    arm.rotation.y = (i * Math.PI) / 2;
    const blad = new T.Mesh(new T.BoxGeometry(4.6, 0.035, 0.22), bladMat);
    blad.position.x = 2.4;
    blad.castShadow = true;
    const tip = new T.Mesh(new T.BoxGeometry(0.45, 0.038, 0.225), tipMat);
    tip.position.x = 4.55;
    arm.add(blad, tip);
    rotor.add(arm);
  }
  const hSch = schijf(4.75, 4, '#ff6a00');
  hSch.rotation.set(0, 0, Math.PI / 2);
  hSch.position.y = -0.02;
  rotor.add(hSch);
  // Staartrotor
  const staartRotor = new T.Group();
  staartRotor.position.set(-5.35, 1.32, 0.22);
  for (let i = 0; i < 2; i++) {
    const sb = new T.Mesh(new T.BoxGeometry(0.09, 1.22, 0.03), bladMat);
    sb.rotation.z = (i * Math.PI) / 2;
    staartRotor.add(sb);
  }
  inzittenden(ruit, wie);
  g.add(mesh, ruit, rotor, staartRotor);
  g.userData = {
    rotor,
    staartRotor,
    ruit,
    oog: [0.85, 0.58, 0],
    uitlaat: [-1.45, 0.95, 0],
    tippen: [
      [0, 1.55, 4.7],
      [0, 1.55, -4.7],
    ],
    onder: 1.04,
    lampen: [
      lamp(0xff2010, 0.4, 0.2, -0.88, 0.5),
      lamp(0x18ff50, 0.4, 0.2, 0.88, 0.5),
      lamp(0xffffff, -5.45, 1.95, 0, 0.9),
    ],
  };
  g.add(...g.userData.lampen);
  return g;
}
const MAAK = { sport, jet, biplane: dubbel, heli },
  klaar = {};
/** het toestel met deze naam; wordt pas gebouwd als het nodig is */
export function toestel(id, maat = 2048) {
  return (klaar[id] ||= MAAK[id](maat));
}
/** roeren, schroef, vlam en lampen laten meebewegen. s: { rol, neus, gas, boost, toeren, t } */
export function beweeg(g, s) {
  const u = g.userData;
  if (u.hoogte) u.hoogte.rotation.z = -s.neus * 0.42;
  u.rol?.forEach((r, i) => {
    r.rotation.z = (i ? 1 : -1) * -s.rol * 0.4;
  });
  if (u.prop) u.prop.rotation.x = s.toeren;
  if (u.rotor) u.rotor.rotation.y = s.toeren * 0.55;
  if (u.staartRotor) u.staartRotor.rotation.z = s.toeren * 2.1;
  if (u.vlam) {
    const k = s.boost ? 1.5 + Math.random() * 0.35 : 0.28 + s.gas * 0.5 + Math.random() * 0.05;
    u.vlam.scale.set(k, s.boost ? 1.12 : 0.8, s.boost ? 1.12 : 0.8);
  }
  u.lampen.forEach((l, i) => {
    l.visible = i < 2 || (s.t * 1.1) % 1 < 0.08;
  });
}

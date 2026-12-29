// De kramen zelf: per soort hoe het zeil, de tafel en de waren eruitzien.
import * as T from 'three';
import { t as tekst } from '../../taal/index.js';
import { GB } from '../../bouw/geo.js';
import { maat, HOUT, STAAL, GLAD, VERF } from '../../bouw/waren.js';
import { PI, OM, KN } from '../markt.js';
import { TOP, krijt } from './borden.js';
import { FR } from './uitstal.js';

const ROOD = [0.52, 0.025, 0.025],
  BLAUW = [0.018, 0.085, 0.34],
  GROEN = [0.015, 0.17, 0.06],
  ORANJE = [0.8, 0.2, 0.012],
  GEEL = [0.82, 0.5, 0.02],
  PAARS = [0.16, 0.03, 0.22],
  WIJN = [0.17, 0.012, 0.035],
  TURK = [0.02, 0.3, 0.3],
  ROZE = [0.7, 0.1, 0.26],
  ZWART = [0.016, 0.017, 0.02],
  MARINE = [0.012, 0.022, 0.07];
const KLEUR = [
  [0.75, 0.05, 0.05],
  [0.05, 0.22, 0.65],
  [0.03, 0.03, 0.035],
  [0.9, 0.6, 0.05],
  [0.08, 0.42, 0.2],
  [0.75, 0.15, 0.45],
  [0.9, 0.88, 0.84],
  [0.1, 0.55, 0.6],
  [0.45, 0.12, 0.55],
  [0.95, 0.35, 0.08],
];
/** [naam, prijs, tekst bij het kopen, kleuren, uitstalling] */
export const KRAAM = [
  {
    n: 'Kaas van Kees',
    p: 2,
    get t() {
      return tekst('kraam.kaas');
    },
    k: GEEL,
    r: [0.05, 0.1, 0.035],
    v: [0.055, 0.17, 0.035],
    gras: 1,
    b: ['#7a1d12', '#ffe9b0', 1, '#f2b632'],
    f(s, K) {
      const T0 = [
          [1, 1, 1],
          [0.8, 0.13, 0.3],
          [1, 1, 1],
          [0.42, 0.3, 0.36],
          [0.5, 0.72, 0.62],
          [1, 1, 1],
          [1, 0.96, 0.9],
          [0.8, 0.13, 0.3],
          [0.38, 0.27, 0.32],
          [1, 1, 1],
        ],
        NM = [
          ['Jong belegen', '€ 7,95', 'per kilo'],
          ['Edammer', '€ 8,50', 'heel rond'],
          ['Belegen', '€ 9,75', 'per kilo'],
          ['Oude knar', '€ 15,-', 'bijt terug'],
          ['Kruidenkaas', '€ 11,-', 'met brandnetel'],
          ['Boerenkaas', '€ 12,50', 'boer niet inbegrepen'],
          ['Geitenkaas', '€ 13,-', 'mèèèh'],
          ['Komijn', '€ 10,50', 'per kilo'],
          ['Extra oud', '€ 17,50', 'uit 1993'],
          ['Graskaas', '€ 9,95', 'eerste snee'],
        ];
      K.trap(-0.35, 0.2, 0.37);
      T0.forEach((t, i) => {
        const z = 1.82 - i * 0.404;
        K.stapel('kaas', -0.35, TOP + 0.2, z, 2 + ((i * 7) % 3 ? 1 : 0), K.j(6), { t });
        s.zet('halvekaas', 0.06, TOP + 0.008, z, PI / 2 + K.j(0.3), { t });
        K.kaartje(0.2, TOP, z + 0.1, ...NM[i], { h: 0.1 });
        if (i !== 4 && i !== 5)
          for (let k = 0; k < 3; k++) {
            s.zet('kaaspunt', 0.34 + (k % 2) * 0.11, TOP + 0.008, z + 0.11 - k * 0.11, K.j(0.5) + 1.6, { t });
            if (K.R() < 0.5) s.zet('kaaspunt', 0.35 + K.j(0.1), TOP + 0.11, z + 0.06 - k * 0.09, K.j(2), { t });
          }
      });
      K.weeg(0.42, TOP + 0.008, 0);
      s.plank(0.36, TOP + 0.022, 0.3, 0.3, 0.025, 0.22, 0.1, [0.55, 0.38, 0.2]);
      s.zet('kaaspunt', 0.36, TOP + 0.036, 0.3, 2.2);
      K.pin(0.5, TOP + 0.008, -0.27);
      s.op(-1.36, 1.55, 0, 0, 0, PI / 2 - 0.06, () => {});
      for (const z of [-1.55, -0.5, 0.55, 1.6]) {
        s.zet('kaas', -1.38, 1.25, z, 0, { rz: -PI / 2 + 0.1, mid: 1, t: K.kies(T0) });
      }
      s.plank(-1.4, 1.05, 0, 3.9, 0.025, 0.26, PI / 2, [0.36, 0.26, 0.16]);
    },
  },
  {
    n: 'Haring Hans',
    p: 3,
    get t() {
      return tekst('kraam.haring');
    },
    k: BLAUW,
    r: MARINE,
    b: ['#f7f4ea', '#123f8c', 0, '#c4161c'],
    f(s, K) {
      const V = (x, y, z) => {
        const b = new GB()
          .col([0.7, 0.6, 0.4])
          .mat(0.7)
          .bar(x, y, z, x, y + 0.13, z, 0.0016, 4);
        for (const [k, c] of [
          [0, [0.6, 0.02, 0.03]],
          [1, [0.85, 0.85, 0.83]],
          [2, [0.02, 0.07, 0.35]],
        ])
          b.col(c)
            .at(x, y + 0.122 - k * 0.013, z - 0.026)
            .box(0.001, 0.013, 0.05);
        s.gb(b);
      };
      for (let i = 0; i < 6; i++) {
        const z = 1.67 - i * 0.668;
        K.bak(0.03, TOP + 0.01, z, 1.02, 0.085, 0.64, [0.8, 0.82, 0.83], { me: 0.2, ru: 0.28 });
        for (const x of [-0.24, 0.2]) s.zet('ijs', x, TOP + 0.022, z, PI / 2 + (i % 2) * PI, { sx: 1.08, sz: 1.12 });
        const y = TOP + 0.08;
        if (i === 0 || i === 3)
          for (let a = 0; a < 7; a++)
            for (const x of [-0.26, 0.02, 0.3])
              s.zet('haring', x + K.j(0.03), y + K.j(0.008), z + 0.25 - a * 0.083, K.j(0.2), { rx: K.j(0.3) });
        else if (i === 1)
          for (let a = 0; a < 5; a++)
            for (const x of [-0.2, 0.24])
              s.zet('makreel', x + K.j(0.03), y, z + 0.24 - a * 0.118, K.j(0.12) + (a % 2 ? PI : 0), {});
        else if (i === 2)
          for (let a = 0; a < 5; a++)
            for (const x of [-0.3, -0.06, 0.18, 0.4])
              s.zet('zalm', x + K.j(0.02), y, z + 0.24 - a * 0.115, K.j(0.15), { rz: 0.12 });
        else
          for (const [x, q] of [
            [-0.24, 0.12],
            [-0.2, -0.16],
            [0.12, 0.14],
            [0.16, -0.14],
            [0.34, 0],
          ])
            s.zet('garnalen', x, y - 0.01, z + q, K.j(6), { s: 1.25 });
        for (let a = 0; a < 4; a++)
          s.zet('citroen', 0.46 + K.j(0.05), y - 0.01, z + 0.24 - a * 0.16, K.j(6), { s: 0.9 });
        if (i === 0 || i === 3) for (let a = 0; a < 5; a++) V(-0.3 + K.R() * 0.62, y, z + K.j(0.5));
        K.kaartje(
          0.505,
          TOP + 0.03,
          z + K.j(0.2),
          ...[
            ['Hollandse Nieuwe', '€ 3,-', 'met of zonder ui'],
            ['Makreel', '€ 4,50', 'kijkt je aan'],
            ['Zalmmoot', '€ 5,95', 'zwom hier niet'],
            ['Haring', '4 voor € 10,-', 'aan de staart!'],
            ['Garnalen', '€ 6,50', 'per ons, gepeld'],
            ['Hollandse garnaal', '€ 7,25', 'heel klein, heel duur'],
          ][i],
          { h: 0.13 }
        );
      }
      K.weeg(-1.0 + 0.02, 0, 0);
      s.gb(new GB());
      s.op(-1.4, 1.62, -0.95, 0, 0, 0, () =>
        s.druk(
          0,
          0,
          0,
          1.12,
          0.7,
          krijt(1, 'Broodjes van Hans', [
            ['Broodje haring', '4,-'],
            ['Broodje paling', '6,50'],
            ['Kibbeling', '5,-'],
            ['Lekkerbek', '6,-'],
            ['Uitjes', 'gratis tranen'],
          ])
        )
      );
      K.stapel('was_linnen', -0.44, TOP, 1.9, 1);
    },
  },
  {
    n: 'Stroopwafels',
    p: 2,
    get t() {
      return tekst('kraam.stroopwafel');
    },
    k: ORANJE,
    r: [0.2, 0.07, 0.015],
    v: [0.62, 0.55, 0.44],
    b: ['#fff3d6', '#a44b12', 1, '#e07b1a'],
    f(s, K) {
      K.trap(-0.36, 0.13, 0.34);
      for (let i = 0; i < 22; i++) {
        const z = 1.86 - i * 0.178;
        if (Math.abs(z) < 0.01) continue;
        K.stapel('wafelstapel', -0.44, TOP + 0.13, z, 3, K.j(3), { dh: 1.2 });
        K.stapel('wafelstapel', -0.29, TOP + 0.13, z + 0.05, 1 + ((K.R() * 3) | 0), K.j(3), { dh: 1.2 });
      }
      for (let i = 0; i < 6; i++) {
        const z = 1.72 - i * 0.52;
        if (i === 5) continue;
        K.bak(0.24, TOP + 0.004, z, 0.62, 0.025, 0.46, [0.45, 0.46, 0.47], { me: 0.8, ru: 0.35 });
        for (let a = 0; a < 14; a++)
          s.zet(
            'wafel',
            0.24 + ((a % 5) - 2) * 0.112 + K.j(0.02),
            TOP + 0.016 + (a > 9 ? 0.01 : 0) + K.R() * 0.004,
            z + (((a / 5) | 0) - 1) * 0.13 + K.j(0.02),
            K.j(6),
            { rx: K.j(0.1), rz: K.j(0.1) }
          );
        K.kaartje(
          0.5,
          TOP + 0.01,
          z + 0.02,
          ...[
            ['Verse stroopwafel', '€ 2,-', 'warm!'],
            ['Zak kruimels', '€ 1,50', 'voor doorzetters'],
            ['10 stuks', '€ 6,-', 'delen mag'],
            ['Zonder stroop', '€ 2,-', 'waarom zou je'],
            ['Extra groot', '€ 3,50', 'past net'],
          ][i],
          { h: 0.11 }
        );
      }
      const b = new GB().col([0.035, 0.035, 0.04]).mat(0.45, 0.4);
      for (const [z, a] of [
        [-1.35, 1.15],
        [-1.78, 0.06],
      ]) {
        b.at(0.05, TOP + 0.06, z).cyl(0.17, 0.19, 0.11, 28);
        b.at(0.05, TOP + 0.125, z).cyl(0.155, 0.155, 0.02, 28);
        b.at(0.05 - 0.16 * (1 - Math.cos(a)), TOP + 0.15 + 0.15 * Math.sin(a), z, 0, 0, a).cyl(0.155, 0.155, 0.03, 28);
        b.bar(0.2, TOP + 0.1, z, 0.36, TOP + 0.1, z, 0.012, 8);
      }
      s.gb(b);
      s.zet('wafel', 0.05, TOP + 0.135, -1.35, 0, { s: 1.45, t: [1, 0.86, 0.7] });
      s.zet('gietpan', 0.4, TOP, -1.55, 0.4, { s: 0.7 });
      K.zakken(0.44, TOP, -1.95, 1);
      K.pin(0.52, TOP + 0.008, 1.98);
    },
  },
  {
    n: 'Bloemen van Bep',
    p: 4,
    get t() {
      return tekst('kraam.bloemen');
    },
    k: ROZE,
    r: [0.03, 0.09, 0.03],
    b: ['#1e5b33', '#ffffff', 1, '#ff9ec4'],
    f(s, K) {
      const emmer = K.emmer;
      const TK = [
          [[0.82, 0.03, 0.04]],
          [[0.95, 0.62, 0.04]],
          [
            [0.92, 0.3, 0.48],
            [0.95, 0.55, 0.66],
          ],
          [[0.94, 0.92, 0.84]],
          [[0.34, 0.06, 0.42]],
          [[0.95, 0.3, 0.03]],
          [
            [0.8, 0.04, 0.06],
            [0.95, 0.7, 0.1],
          ],
          [[0.9, 0.45, 0.55]],
        ],
        NM = [
          ['Tulpen rood', '€ 4,-', '20 stuks'],
          ['Tulpen geel', '€ 4,-', '20 stuks'],
          ['Tulpen roze', '3 bos € 10,-', ''],
          ['Witte tulpen', '€ 4,50', 'voor schoonmoeder'],
          ['Paars', '€ 5,-', 'bijna zwart'],
          ['Oranje', '€ 4,-', 'hup!'],
          ['Gemengd', '€ 3,50', 'verrassing'],
          ['Zacht roze', '€ 4,50', 'sorry-bos'],
        ];
      K.trap(-0.36, 0.22, 0.34, [0.3, 0.3, 0.28]);
      for (let i = 0; i < 8; i++) {
        const z = 1.76 - i * 0.503;
        emmer(0.98 + (i % 2) * 0.05, 0.0, z, 'tulp', TK[i], 16);
        K.kaartje(1.13, 0.24, z + 0.02, ...NM[i], { h: 0.09 });
      }
      for (let i = 0; i < 7; i++) {
        const z = 1.72 - i * 0.57;
        i % 3 === 1
          ? emmer(0.34, TOP, z, 'zonnebloem', null, 8)
          : emmer(
              0.34,
              TOP,
              z,
              'roos',
              [
                [[0.62, 0.02, 0.04]],
                0,
                [[0.92, 0.86, 0.74]],
                [[0.9, 0.32, 0.4]],
                0,
                [[0.95, 0.55, 0.12]],
                [[0.62, 0.02, 0.04]],
              ][i] || [[0.8, 0.1, 0.1]],
              14
            );
        K.kaartje(
          0.5,
          TOP + 0.16,
          z + 0.1,
          ...(i % 3 === 1
            ? ['Zonnebloemen', '€ 5,-', 'draaien mee']
            : ['Anjers', '€ 6,-', ['voor oma', 'staan drie weken', 'ruik maar'][i % 3]]),
          { h: 0.12 }
        );
      }
      for (let i = 0; i < 9; i++) {
        const z = 1.8 - i * 0.45,
          p = ['pot_terra', 'pot_zand', 'pot_koraal', 'pot_turk', 'pot_glad'][i % 5];
        s.zet(p, -0.36, TOP + 0.22, z, K.j(6), { s: 1.1 });
        s.zet('plant', -0.36, TOP + 0.33, z, K.j(6), { s: 0.8 + K.R() * 0.5, sy: 1.5, ao: 0.4 });
      }
    },
  },
  {
    n: 'Sokken & Theedoeken',
    p: 5,
    get t() {
      return tekst('kraam.sokken');
    },
    k: GROEN,
    r: [0.1, 0.09, 0.08],
    v: [0.6, 0.57, 0.5],
    b: ['#ffffff', '#1d6b3a', 0, '#c4161c'],
    f(s, K) {
      const TD = [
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
      K.trap(-0.34, 0.18, 0.4);
      K.trap(-0.44, 0.34, 0.22);
      for (let i = 0; i < 10; i++) {
        const z = 1.82 - i * 0.404;
        K.stapel(TD[i], -0.44, TOP + 0.34, z, 5 + ((K.R() * 4) | 0), 0);
        K.stapel(TD[(i * 3 + 4) % 10], -0.24, TOP + 0.18, z, 4 + ((K.R() * 4) | 0), 0);
        if (i % 2)
          K.kaartje(
            -0.13,
            TOP + 0.17,
            z,
            ...[
              ['Theedoek', '3 voor € 10,-', 'droogt echt'],
              ['Theedoek', '€ 3,95', '100% katoen'],
              ['Washandje', '€ 1,50', 'per hand'],
              ['Handdoek', '€ 7,50', 'groot genoeg'],
              ['Setje', '€ 12,50', 'cadeautip!'],
            ][i >> 1],
            { h: 0.08 }
          );
      }
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 15; i++) {
          const z = 1.9 - i * 0.27,
            t = KLEUR[(i * 3 + r * 5) % 10];
          for (let a = 0; a < 3; a++)
            s.zet('sok', 0.06 + r * 0.215 + K.j(0.012), TOP + 0.01 + a * 0.03, z + K.j(0.012), PI / 2 + K.j(0.08), {
              t: a % 2 ? t.map(c => Math.min(1, c * 1.25 + 0.03)) : t,
              rx: K.j(0.05),
              sy: 0.95,
              sx: 0.92,
              sz: 0.92,
            });
        }
      for (const [z, c] of [
        [1.35, ['Sokken', '10 paar € 5,-', '9 linker']],
        [0.3, ['Wollen sokken', '€ 6,95', 'kriebelt niet']],
        [-0.7, ['Sportsok', '3 paar € 7,-', 'sport zelf']],
        [-1.6, ['Losse sok', '€ 0,50', 'match kwijt?']],
      ])
        K.kaartje(0.44, TOP + 0.06, z, ...c, { h: 0.13 });
      K.rek(1.22, 2.02, -1.9, 1.9);
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 17; i++) {
          const z = -1.76 + i * 0.22;
          for (const q of [-0.02, 0.02])
            s.zet('sok', -1.385 + q, 1.92 - r * 0.27, z + q, PI / 2 + K.j(0.15), {
              mid: 1,
              rx: 0,
              rz: -PI / 2,
              t: KLEUR[(i * 7 + r * 3) % 10],
              s: 0.92,
            });
        }
    },
  },
  {
    n: 'Patat Puur',
    p: 4,
    get t() {
      return tekst('kraam.patat');
    },
    k: ROOD,
    r: WIJN,
    b: ['#c4161c', '#ffffff', 1, '#ffd23c'],
    f(s, K) {
      K.bak(-0.16, TOP, 0.95, 0.66, 0.3, 1.3, [0.62, 0.63, 0.64], { me: 0.9, ru: 0.25, so: GLAD, t: 0.02 });
      for (const q of [0.32, -0.32]) {
        K.bak(-0.16, TOP + 0.1, 0.95 + q, 0.5, 0.17, 0.5, [0.3, 0.2, 0.05], { ru: 0.08, me: 0.1 });
        s.vlak(1, 1, (u, v) => [-0.4 + v * 0.48, TOP + 0.235, 0.95 + q + (u - 0.5) * 0.48], {
          so: GLAD,
          k: [0.45, 0.27, 0.04],
          w: () => 0.8,
          ru: 0.06,
        });
      }
      const m = new GB().col([0.55, 0.56, 0.57]).mat(0.3, 0.9);
      for (let a = 0; a < 9; a++) {
        m.bar(-0.36 + a * 0.05, TOP + 0.22, 1.1, -0.36 + a * 0.05, TOP + 0.38, 1.1, 0.0025, 4);
        m.bar(-0.36 + a * 0.05, TOP + 0.22, 1.44, -0.36 + a * 0.05, TOP + 0.38, 1.44, 0.0025, 4);
        m.bar(-0.36 + a * 0.05, TOP + 0.23, 1.1, -0.36 + a * 0.05, TOP + 0.23, 1.44, 0.0025, 4);
      }
      for (const y of [0.26, 0.3, 0.34, 0.38])
        for (const z of [1.1, 1.44]) m.bar(-0.36, TOP + y, z, 0.04, TOP + y, z, 0.0025, 4);
      m.bar(-0.36, TOP + 0.36, 1.27, -0.72, TOP + 0.46, 1.27, 0.009, 8);
      s.gb(m, GLAD);
      K.berg(FR, -0.16, TOP + 0.245, 1.27, 0.36, 0.3, {
        d: 0.036,
        h: undefined,
        plat: 1,
        dh: 3,
        lagen: 3,
        top: 0.7,
        bol: 0.05,
        vul: [0.6, 0.36, 0.08],
      });
      K.bak(0.02, TOP, -0.35, 0.8, 0.12, 1.02, [0.62, 0.63, 0.64], { me: 0.9, ru: 0.25, so: GLAD });
      K.berg(FR, 0.02, TOP + 0.05, -0.35, 0.74, 0.96, {
        d: 0.042,
        plat: 1,
        dh: 3,
        lagen: 3,
        top: 0.55,
        bol: 0.1,
        vul: [0.6, 0.36, 0.08],
      });
      {
        const b = new GB().col([0.6, 0.61, 0.63]).mat(0.3, 0.9);
        b.bar(-0.3, TOP, -0.35, -0.3, TOP + 0.62, -0.35, 0.012, 8);
        b.bar(-0.3, TOP + 0.62, -0.35, 0.02, TOP + 0.66, -0.35, 0.012, 8);
        b.at(0.02, TOP + 0.6, -0.35).cyl(0.05, 0.15, 0.12, 20, true);
        b.col([1, 0.55, 0.25])
          .mat(0.3, 0, 3)
          .at(0.02, TOP + 0.565, -0.35)
          .sph(0.05, 12, 8);
        s.gb(b, STAAL);
      }
      s.plank(0.44, TOP + 0.12, 0.92, 1.3, 0.018, 0.16, PI / 2, [0.5, 0.36, 0.2]);
      for (const z of [0.3, 1.54])
        s.plank(0.44, TOP + 0.056, z, 0.11, 0.016, 0.15, 0, [0.5, 0.36, 0.2], { rz: PI / 2 });
      const zak = (x, y, z, m) =>
        s.op(x, y, z, K.j(6), 0, 0, () => {
          s.zet('punt', 0, 0, 0, 0, { s: 1.1, ao: 0.8 });
          s.vlak(
            8,
            1,
            (u, v) => {
              const a = u * 6.2832;
              return [Math.cos(a) * 0.046 * v, 0.15, Math.sin(a) * 0.046 * v];
            },
            { so: VERF, k: [0.45, 0.26, 0.05], w: () => 0.6 }
          );
          for (let i = 0; i < 20; i++) {
            const a = i * 2.4,
              q = Math.sqrt((i + 0.5) / 20) * 0.042;
            s.zet(K.kies(FR), Math.cos(a) * q, 0.172 + K.R() * 0.022 - q * 0.2, Math.sin(a) * q, a, {
              mid: 1,
              rz: PI / 2 + K.j(0.7),
              rx: K.j(0.7),
              s: 1.05,
              ao: 0.75,
            });
          }
          if (m) s.zet('klodder', 0, 0.192, 0, K.j(6), { s: 1.05, ao: 0.9 });
        });
      for (let i = 0; i < 7; i++) zak(0.44, TOP + 0.035, 1.46 - i * 0.18, i % 3);
      {
        const b = new GB().col([0.55, 0.56, 0.57]).mat(0.3, 0.9);
        for (let i = 0; i < 3; i++) {
          b.at(0.48, TOP + 0.115, 0.16 - i * 0.16, PI / 2).tor(0.05, 0.003, 5, 18);
          b.bar(0.43, TOP, 0.16 - i * 0.16, 0.43, TOP + 0.115, 0.16 - i * 0.16, 0.003, 5);
        }
        s.gb(b, GLAD);
      }
      for (let i = 0; i < 3; i++) zak(0.48, TOP + 0.012, 0.16 - i * 0.16, 1);
      {
        const b = new GB();
        [
          [0.88, 0.8, 0.62],
          [0.52, 0.02, 0.015],
          [0.8, 0.5, 0.03],
          [0.16, 0.06, 0.03],
        ].forEach((c, i) => {
          const z = -1.02 - i * 0.14;
          b.col(c)
            .mat(0.35)
            .at(0.36, TOP + 0.11, z)
            .cyl(0.052, 0.055, 0.22, 18);
          b.col([0.04, 0.04, 0.045])
            .mat(0.4)
            .at(0.36, TOP + 0.235, z)
            .cyl(0.045, 0.052, 0.03, 16);
          b.at(0.36, TOP + 0.28, z).cyl(0.01, 0.01, 0.08, 8);
          b.at(0.385, TOP + 0.32, z, 0, 0, -0.2).box(0.09, 0.02, 0.03);
        });
        s.gb(b);
      }
      K.bak(-0.12, TOP, -1.3, 0.36, 0.05, 0.62, [0.8, 0.8, 0.78]);
      for (let i = 0; i < 18; i++)
        s.zet(
          'kroket',
          -0.24 + (i % 3) * 0.115,
          TOP + 0.012 + (i > 11 ? 0.03 : 0),
          -1.06 - (((i / 3) | 0) % 4) * 0.12 + K.j(0.02),
          K.j(0.2),
          {}
        );
      K.kaartje(0.1, TOP + 0.02, -1.2, 'Kroket', '€ 2,50', 'inhoud geheim');
      K.kaartje(0.52, TOP, -0.1, 'Patatje met', '€ 4,-', 'met meeuw: gratis');
      K.zakken(-0.4, TOP, -1.85, 2);
      K.pin(0.5, TOP, -1.75);
      s.druk(
        -1.4,
        1.6,
        0.0,
        1.5,
        0.94,
        krijt(0, 'Patat Puur', [
          ['Patat zonder', '3,-'],
          ['Patat met', '4,-'],
          ['Patatje oorlog', '5,-'],
          ['Patatje vrede', '5,50'],
          ['Kroket / frikandel', '2,50'],
          ['Zout', 'naar smaak'],
        ])
      );
    },
  },
  {
    n: 'Telefoonhoesjes',
    p: 5,
    get t() {
      return tekst('kraam.hoesje');
    },
    k: PAARS,
    r: ZWART,
    v: [0.03, 0.03, 0.035],
    b: ['#2b1b4a', '#ffffff', 0, '#37e0c8'],
    f(s, K) {
      const HS = () => {
        const r = K.R();
        return r < 0.14
          ? ['hoes_ruit']
          : r < 0.28
            ? ['hoes_delft']
            : r < 0.4
              ? ['hoes_stip']
              : r < 0.52
                ? ['hoes_roze']
                : ['hoes', { t: K.kies(KLEUR), me: K.R() < 0.2 ? 0.7 : 0 }];
      };
      s.op(0.02, TOP + 0.3, 0, 0, 0, -0.62, () => {
        s.plank(0, -0.012, 0, 4.0, 0.018, 1.1, PI / 2, [0.05, 0.05, 0.055], { so: VERF, ru: 0.7 });
        for (let r = 0; r < 6; r++)
          for (let i = 0; i < 38; i++) {
            if (r > 1 && r < 4 && i > 17 && i < 21) continue;
            const [n, o] = HS();
            s.zet(n, -0.45 + r * 0.178, 0.0, 1.92 - i * 0.104 + K.j(0.004), PI / 2 + PI + K.j(0.05), { ...o, ao: 0.7 });
          }
        K.kaartje(0.42, 0.0, 1.2, 'Alle hoesjes', '€ 5,-', '3 voor € 12,-', { h: 0.1 });
        K.kaartje(0.42, 0, -0.2, 'Model 3310', '€ 5,-', 'onverwoestbaar', { h: 0.1 });
        K.kaartje(0.42, 0, -1.4, 'Past altijd*', '€ 7,50', '*bijna nooit', { h: 0.1 });
      });
      K.rek(1.18, 2.02, -1.9, 1.9);
      for (let r = 0; r < 4; r++)
        for (let i = 0; i < 26; i++) {
          const [n, o] = HS();
          s.zet(n, -1.405, 1.92 - r * 0.205, -1.83 + i * 0.146, PI / 2, {
            ...o,
            mid: 1,
            rz: 0,
            rx: -PI / 2 + PI,
            ao: 0.8,
          });
        }
    },
  },
  {
    n: 'Oliebollen',
    p: 2,
    get t() {
      return tekst('kraam.oliebol');
    },
    k: ORANJE,
    r: ROOD,
    b: ['#fff6df', '#b3261e', 1, '#e07b1a'],
    f(s, K) {
      const B = [
        [1.3, ['oliebol', 'oliebol2'], 'Oliebollen', '€ 1,50', 'vers van nu'],
        [0.1, ['oliebolsuiker'], 'Met suiker', '€ 1,75', 'trui niet inbegrepen'],
        [-1.1, ['oliebol2', 'oliebolsuiker'], '10 stuks', '€ 12,-', 'eentje voor jezelf'],
      ];
      for (const [z, N, a, b, c] of B) {
        K.bak(0.05, TOP, z, 0.92, 0.1, 1.1, [0.6, 0.61, 0.62], { me: 0.9, ru: 0.28, so: GLAD });
        K.berg(N, 0.05, TOP + 0.045, z, 0.86, 1.04, { bol: 0.2, lagen: 2, top: 0.5, s: 1.05 });
        K.kaartje(0.505, TOP + 0.06, z + 0.2, a, b, c, { h: 0.14 });
      }
      s.zet('kan', -0.3, TOP, -1.86, 1);
      K.zakken(0.3, TOP, -1.93, 1);
      K.stapel('was_linnen', 0.02, TOP, -1.88, 6, 0.2);
      K.pin(0.5, TOP, -1.78);
      s.druk(
        -1.4,
        1.62,
        0.5,
        1.12,
        0.7,
        krijt(2, 'Vers gebakken', [
          ['Oliebol', '1,50'],
          ['Met suiker', '1,75'],
          ['Appelflap', '2,50'],
          ['Zak met tien', '12,-'],
          ['Dieet-oliebol', 'nee'],
        ])
      );
      const b = new GB()
        .col([0.8, 0.8, 0.82])
        .mat(0.25, 0.9)
        .at(0.4, TOP + 0.06, 0.72)
        .cyl(0.035, 0.04, 0.12, 16);
      b.at(0.4, TOP + 0.13, 0.72).sph(0.035, 12, 8);
      s.gb(b, GLAD);
    },
  },
  {
    n: 'Groente & Fruit',
    p: 2,
    get t() {
      return tekst('kraam.fruit');
    },
    k: GROEN,
    r: [0.035, 0.1, 0.03],
    v: [0.05, 0.16, 0.03],
    gras: 1,
    b: ['#ffffff', '#2f7a2a', 0, '#e8541a'],
    f(s, K) {
      const A = [
          ['appel', 'Elstar', '€ 1,99', 'per kilo'],
          [['sinaas'], 'Sinaasappels', '10 voor € 3,-', 'zonder pit'],
          ['peer', 'Conference', '€ 2,49', 'per kilo'],
          ['banaan', 'Bananen', '€ 1,50', 'krom'],
          ['perzik', 'Perziken', '5 voor € 2,-', 'zacht als dons'],
          ['pruim', 'Pruimen', '€ 2,99', 'je gaat ervan'],
          ['citroen', 'Citroenen', '6 voor € 2,-', 'zuur'],
        ],
        B = [
          ['tomaat', 'Tomaten', '€ 1,99', 'per kilo'],
          ['komkommer', 'Komkommer', '€ 0,79', 'per stuk'],
          [
            [
              ['paprika', [0.86, 0.05, 0.03]],
              ['paprika', [0.98, 0.62, 0.04]],
              ['paprika', [0.16, 0.46, 0.07]],
            ],
            'Paprika',
            '3 voor € 2,-',
            'stoplicht',
          ],
          ['bloemkool', 'Bloemkool', '€ 1,99', 'per kool'],
          ['broccoli', 'Broccoli', '€ 1,49', 'kleine boompjes'],
          ['sla', 'Kropsla', '€ 0,99', 'krult'],
          ['wortel', 'Bospeen', '€ 1,29', 'goed voor je ogen'],
        ],
        C = [
          ['aardappel', 'Aardappels', '€ 3,95', '5 kilo Bildtstar'],
          ['ui', 'Uien', '€ 1,-', 'huilen gratis'],
          ['appel', 'Jonagold', '€ 1,79', 'per kilo'],
          ['sinaas', 'Mandarijn', '€ 2,29', 'per kilo'],
          ['peer', 'Doyenné', '€ 2,79', 'zeg dat maar eens'],
          ['aardappel', 'Kruimig', '€ 2,50', '3 kilo'],
          ['ui', 'Rode ui', '€ 1,29', 'per kilo'],
        ];
      const zet = (L, x, y, bak) =>
        L.forEach(([N, a, b, c], i) => {
          const n0 = Array.isArray(N) ? (Array.isArray(N[0]) ? N[0][0] : N[0]) : N,
            o = { k: [a, b, c, { h: 0.07 }], bak };
          if (n0 === 'appel')
            N = [
              ['appel', a === 'Jonagold' ? [1, 0.85, 0.5] : [1, 1, 1]],
              ['appel', [0.95, 1, 0.8]],
            ];
          if (n0 === 'ui' && a === 'Rode ui') N = [['ui', [0.55, 0.16, 0.35]]];
          if (n0 === 'banaan') Object.assign(o, { lagen: 2, plat: 1, h: PI / 2, dh: 0.5, bol: 0.05, d: 0.1 });
          if (n0 === 'komkommer')
            Object.assign(o, { h: PI / 2 - PI / 2, dh: 0.06, plat: 1, d: 0.052, lagen: 2, bol: 0.03 });
          if (n0 === 'wortel') Object.assign(o, { h: PI, dh: 0.3, plat: 1, d: 0.16, lagen: 2 });
          if (['bloemkool', 'sla'].includes(n0)) Object.assign(o, { plat: 1, d: 0.17, lagen: 1, s: 0.92 });
          if (n0 === 'broccoli') Object.assign(o, { plat: 1, d: 0.115, lagen: 2 });
          if (n0 === 'paprika') Object.assign(o, { d: 0.075 });
          s.dek = y < 0.5 ? 0.4 : 1;
          K.kist(x, y, 1.76 - i * 0.586, N, o);
        });
      K.trap(-0.36, 0.22, 0.3);
      zet(A, -0.36, TOP + 0.25);
      zet(B, 0.14, TOP + 0.05);
      for (let i = 0; i < 7; i++) K.doos(0.93, 0, 1.76 - i * 0.586, 0.3, 0.19, 0.5, [0.2, 0.14, 0.08], { ao: 0.6 });
      zet(C, 0.93, 0.23);
      s.dek = 1;
      K.weeg(-0.98, 0, -1.3);
      {
        const N = [1.2, 0.3, -0.7];
        for (const z of N) {
          K.bak(0.45, TOP + 0.008, z, 0.15, 0.045, 0.4, [0.1, 0.22, 0.6]);
          for (let i = 0; i < 3; i++)
            K.berg('aardbei', 0.45, TOP + 0.035, z - 0.13 + i * 0.13, 0.115, 0.115, {
              d: 0.034,
              bol: 0.02,
              lagen: 2,
              top: 0.6,
            });
        }
        K.kaartje(0.53, TOP + 0.03, 1.2, 'Aardbeien', '2 bakjes € 4,-', 'zoet!', { h: 0.09 });
      }
    },
  },
  {
    n: 'Schoenen Sjoerd',
    p: 6,
    get t() {
      return tekst('kraam.schoenen');
    },
    k: BLAUW,
    r: [0.12, 0.1, 0.08],
    v: [0.3, 0.28, 0.25],
    b: ['#1b2a4a', '#ffffff', 0, '#e0b040'],
    f(s, K) {
      const SC = [
          'sch_brogue',
          'sch_boot',
          'sch_wit',
          'sch_loafer',
          'sch_net',
          'sch_chukka',
          'sch_canvas',
          'sch_hak',
          'sch_pump',
          'sch_rood',
          'sch_slip',
          'sch_luipaard',
          'sch_roze',
        ],
        HO = ['sch_laars', 'sch_bont', 'sch_rij', 'sch_chukka', 'sch_rood', 'sch_hak'];
      const paar = (n, x, y, z) => {
        const [w, , d] = maat(n),
          h = (w > d ? 0 : PI / 2) + (OM[n] || 0),
          b = Math.min(w, d);
        for (const q of [-1, 1])
          s.zet(n, x + K.j(0.02), y, z + q * (b / 2 + 0.008), h + K.j(0.08), {
            ...(w > d ? { sz: q } : { sx: q }),
            ao: 0.5,
          });
      };
      K.trap(-0.26, 0.17, 0.36, [0.55, 0.52, 0.47]);
      K.trap(-0.44, 0.36, 0.2, [0.55, 0.52, 0.47]);
      for (let i = 0; i < 13; i++) {
        const z = 1.86 - i * 0.31;
        paar(HO[i % 6], -0.46, TOP + 0.36, z);
        paar(SC[(i * 5 + 3) % 13], -0.2, TOP + 0.17, z);
        paar(SC[(i * 3) % 13], 0.14, TOP + 0.01, z);
        if (i % 2 === 0) paar(SC[(i * 7 + 1) % 13], 0.45, TOP + 0.01, z - 0.02);
      }
      [
        [1.7, 'Nette schoen', '€ 39,95', 'loopt vanzelf'],
        [0.62, 'Alle pumps', '€ 25,-', 'per paar!'],
        [-0.62, 'Sneakers', '€ 29,95', 'ruikt nog nieuw'],
        [-1.68, 'Linkerschoen', '€ 5,-', 'zoekt rechter'],
      ].forEach(([z, ...c]) => K.kaartje(0.33, TOP + 0.01, z, ...c, { h: 0.15 }));
      for (let i = 0; i < 7; i++) {
        let y = 0;
        for (let k = 0; k < 4 + (i % 3); k++) {
          K.schoendoos(-1.32 + K.j(0.02), y, 1.7 - i * 0.56 + K.j(0.02), (i * 2 + k) % 5, K.j(0.12));
          y += 0.1215;
        }
      }
    },
  },
  {
    n: 'Knuffels & Speelgoed',
    p: 4,
    get t() {
      return tekst('kraam.knuffel');
    },
    k: TURK,
    r: [0.4, 0.06, 0.16],
    v: [0.62, 0.5, 0.1],
    b: ['#ffd23c', '#d6336c', 1, '#1b8f9a'],
    f(s, K) {
      K.trap(-0.3, 0.2, 0.42, [0.75, 0.7, 0.62]);
      K.trap(-0.44, 0.42, 0.24, [0.75, 0.7, 0.62]);
      const kn = ['kn_beer', 'kn_hond', 'kn_olifant', 'kn_wasbeer', 'kn_orka', 'kn_hond'],
        sp = [
          'sp_graver',
          'sp_dino',
          'sp_ringen',
          'sp_xylofoon',
          'sp_heli',
          'sp_trex',
          'sp_cactus',
          'sp_brandweer',
          'sp_thee',
          'sp_haai',
          'sp_paard',
          'sp_leeuw',
        ];
      for (let i = 0; i < 13; i++) s.zet(kn[i % 4], -0.46, TOP + 0.42, 1.84 - i * 0.305, KN + K.j(0.5), { s: 1.05 });
      for (let i = 0; i < 14; i++)
        s.zet(kn[(i * 5 + 2) % 6], -0.22, TOP + 0.2, 1.84 - i * 0.283, KN + K.j(0.7), { s: 0.92 });
      for (let r = 0; r < 2; r++)
        for (let i = 0; i < 13; i++)
          s.zet(sp[(i * 5 + r * 7) % 12], 0.12 + r * 0.28, TOP + 0.008, 1.84 - i * 0.3 + r * 0.06, KN + K.j(0.9), {
            s: 1.1,
          });
      [
        [1.55, 'Beer', '€ 12,50', 'luistert goed'],
        [0.5, 'Dino', '€ 4,-', 'bijt zelden'],
        [-0.55, 'Graafmachine', '€ 6,-', 'echte modder apart'],
        [-1.6, 'Cactus', '€ 7,-', 'knuffelbaar'],
      ].forEach(([z, ...c]) => K.kaartje(0.54, TOP, z, ...c, { h: 0.13 }));
      s.zet('rugzak', -1.32, 1.15, 1.35, 1.4);
      s.zet('rugzak', -1.32, 1.15, 0.75, 1.7, { t: [0.6, 0.8, 1] });
      s.plank(-1.36, 1.135, 0.9, 1.9, 0.02, 0.34, PI / 2, [0.4, 0.3, 0.2]);
      {
        const b = new GB().mat(0.22);
        for (let i = 0; i < 9; i++) {
          const c = KLEUR[i],
            x = 0.75 + Math.cos(i * 2.4) * 0.22,
            z = 1.86 + Math.sin(i * 2.4) * 0.22,
            y = 2.02 + (i % 3) * 0.17;
          b.col(c)
            .at(x, y, z)
            .add(new T.SphereGeometry(0.13, 18, 14).scale(1, 1.18, 1));
          b.at(x, y - 0.158, z).add(new T.ConeGeometry(0.014, 0.02, 8));
          b.col([0.8, 0.8, 0.8]).bar(x, y - 0.16, z, 0.7, 1.15, 1.98, 0.0012, 3);
        }
        s.dek = 0;
        s.gb(b);
        s.dek = 1;
      }
    },
  },
  {
    n: 'Potten & Pannen',
    p: 5,
    get t() {
      return tekst('kraam.pannen');
    },
    k: ROOD,
    r: [0.07, 0.08, 0.1],
    v: [0.55, 0.55, 0.52],
    b: ['#f3efe4', '#22272c', 0, '#b3261e'],
    f(s, K) {
      K.trap(-0.34, 0.22, 0.4, [0.4, 0.3, 0.19]);
      const rij = (L, x, y, n, st, o = {}) => {
        for (let i = 0; i < n; i++) {
          const N = L[i % L.length];
          const z = 1.84 - i * st;
          o.k && /kom|bord|mok_wit/.test(N)
            ? K.stapel(N, x, y, z, 2 + ((K.R() * 4) | 0), K.j(1), { dy: /bord/.test(N) ? 0.5 : 0.38, ...o })
            : s.zet(N, x + K.j(0.02), y, z, (o.h ?? 0) + K.j(1), o);
        }
      };
      rij(
        [
          'gietpan',
          'kan',
          'kom_rood',
          'theepot',
          'pot_bruin',
          'gietpan',
          'pot_orchid',
          'melkkan',
          'kom_rood',
          'kan',
          'gietpan',
        ],
        -0.36,
        TOP + 0.22,
        11,
        0.368
      );
      rij(
        [
          'kom_bloem',
          'kom_turk',
          'bord_ring',
          'kom_wit',
          'kom_zand',
          'bord_rood',
          'kom_bloem',
          'schotel_pot',
          'kom_turk',
          'kom_wit',
          'bord_ring',
          'kom_rood',
        ],
        0.02,
        TOP + 0.008,
        12,
        0.336,
        { k: 1 }
      );
      rij(
        [
          'mok_geel',
          'mok_groen',
          'mok_wit',
          'mok_rood',
          'kom_geel',
          'ramekin',
          'botervloot',
          'mok_groen',
          'mok_wit',
          'pot_geel',
          'mok_geel',
          'mok_rood',
          'ramekin',
          'botervloot',
        ],
        0.3,
        TOP + 0.008,
        21,
        0.184
      );
      rij(['mok_wit', 'mok_rood', 'mok_geel', 'mok_groen', 'kom_geel'], 0.47, TOP + 0.008, 21, 0.184);
      K.rek(1.2, 2.02, -1.9, 1.9);
      for (let i = 0; i < 9; i++)
        s.zet('koekenpan', -1.37, 1.72 + (i % 2) * 0.12, -1.7 + i * 0.42, 0, {
          mid: 1,
          rz: -PI / 2,
          rx: PI / 2 + PI,
          ao: 0.8,
          t: i % 3 === 1 ? [1.0, 0.55, 0.5] : [1, 1, 1],
        });
      s.zet('tulband', -0.3, TOP + 0.22, 1.96, 0, { s: 0.8 });
      s.zet('messen', -0.3, TOP + 0.22, -2.0 + 0.06, 1.6, { s: 0.8 });
      [
        [1.4, 'Gietijzer', '€ 25,-', 'til met je knieën'],
        [0.4, 'Schaal', '€ 5,-', 'barst niet mee'],
        [-0.5, 'Mokken', '3 voor € 10,-', 'oor zit eraan'],
        [-1.5, 'Bord', '€ 3,50', 'niet gooien'],
      ].forEach(([z, ...c]) => K.kaartje(0.56, TOP, z, ...c, { h: 0.14 }));
    },
  },
  {
    n: 'Bakker Brood',
    p: 2,
    get t() {
      return tekst('kraam.brood');
    },
    k: [0.42, 0.2, 0.05],
    r: [0.3, 0.2, 0.1],
    v: [0.66, 0.6, 0.5],
    b: ['#5a3214', '#ffe9c4', 1, '#e8b04a'],
    f(s, K) {
      K.trap(-0.32, 0.2, 0.44);
      K.trap(-0.44, 0.4, 0.22);
      for (let i = 0; i < 12; i++) {
        s.zet('brood', -0.45, TOP + 0.4, 1.83 - i * 0.333, K.j(0.12), { rz: 0, s: 0.98 });
        s.zet('brood', -0.18, TOP + 0.2, 1.83 - i * 0.333, K.j(0.12) + PI, {
          t: i % 3 === 1 ? [0.62, 0.5, 0.4] : [1, 1, 1],
        });
        if (i % 2) s.zet('brood', -0.18, TOP + 0.29, 1.66 - i * 0.333, K.j(0.2), { t: [0.9, 0.85, 0.8] });
      }
      for (const [z, N, o, c] of [
        [1.55, 'croissant', { d: 0.1, lagen: 3, plat: 1, bol: 0.07, dh: 3 }, ['Croissant', '4 voor € 5,-', 'kruimelt']],
        [0.95, 'bolletje', { d: 0.088, lagen: 2, plat: 1, bol: 0.07 }, ['Bolletjes', '6 voor € 2,-', 'wit of bruin']],
        [-0.35, 'bolletje', { d: 0.088, lagen: 2, plat: 1, bol: 0.06 }, ['Kaasbol', '€ 1,25', 'per bol']],
        [
          -0.95,
          'croissant',
          { d: 0.1, lagen: 3, plat: 1, bol: 0.06, dh: 3 },
          ['Chocoladebroodje', '€ 1,75', 'telt als fruit'],
        ],
      ])
        s.op(0.33, TOP + 0.01, z, 0, 0, -0.12, () => {
          K.bak(0, 0, 0, 0.42, 0.1, 0.52, [0.46, 0.32, 0.17], { ru: 0.85, so: HOUT, t: 0.014 });
          K.berg(N, 0, 0.055, 0, 0.38, 0.48, o);
          K.kaartje(0.2, 0.07, 0.05, ...c, { h: 0.1 });
        });
      for (const z of [0.3, -1.6]) {
        const b = new GB()
          .col([0.42, 0.28, 0.14])
          .mat(0.9)
          .at(0.28, TOP + 0.17, z)
          .cyl(0.17, 0.14, 0.33, 20, true);
        s.gb(b, HOUT, 0.8);
        for (let i = 0; i < 11; i++) {
          const a = i * 2.4,
            q = Math.sqrt((i + 0.5) / 11);
          s.zet('stok', 0.28 + Math.cos(a) * q * 0.09, TOP + 0.33, z + Math.sin(a) * q * 0.09, 0, {
            mid: 1,
            rz: PI / 2 + Math.cos(a) * q * 0.22,
            rx: Math.sin(a) * q * 0.22,
            s: 1.02,
            ao: 0.8,
          });
        }
      }
      K.kaartje(0.5, TOP, 0.34, 'Stokbrood', '€ 1,95', 'niet mee vechten', { h: 0.13 });
      K.kaartje(-0.02, TOP + 0.19, 0.9, 'Heel brood', '€ 3,20', 'gesneden mag', { h: 0.1 });
      K.zakken(-1.2, 0.0, 1.2, 0);
    },
  },
  {
    n: 'Eieren & Honing',
    p: 3,
    get t() {
      return tekst('kraam.eieren');
    },
    k: [0.74, 0.46, 0.08],
    r: [0.16, 0.1, 0.04],
    v: [0.6, 0.47, 0.22],
    b: ['#f6e7bd', '#7a4a10', 1, '#d08a1e'],
    f(s, K) {
      K.trap(-0.36, 0.2, 0.34);
      const krt = [0.33, 0.31, 0.29];
      const plaat = (x, y, z, n) => {
        const b = new GB().col(krt).mat(0.95);
        for (let k = 0; k < n; k++) b.at(x + K.j(0.01), y + 0.018 + k * 0.045, z + K.j(0.01)).box(0.3, 0.034, 0.3);
        s.gb(b, VERF, 0.75);
        const Y = y + n * 0.045 - 0.012;
        for (let i = 0; i < 6; i++)
          for (let k = 0; k < 6; k++)
            if (K.R() < 0.985) {
              const w = K.R() < 0.22;
              s.zet('ei', x - 0.122 + i * 0.049, Y, z - 0.122 + k * 0.049, K.j(6), {
                rx: K.j(0.12),
                rz: K.j(0.12),
                t: w ? [1, 1, 1] : [0.86 + K.j(0.2), 0.62 + K.j(0.15), 0.45 + K.j(0.12)].map(c => Math.min(1, c)),
                ao: 0.5,
              });
            }
      };
      for (let i = 0; i < 6; i++) plaat(0.03, TOP + 0.008, 1.82 - i * 0.345, 1 + (i % 3));
      for (let i = 0; i < 5; i++) plaat(0.36, TOP + 0.008, 1.8 - i * 0.345, 1);
      {
        const g1 = new GB(),
          h = [
            [0.62, 0.24, 0.012],
            [0.72, 0.36, 0.03],
            [0.4, 0.12, 0.01],
            [0.8, 0.52, 0.12],
          ];
        const pot = (x, y, z, c, sc = 1) => {
          g1.col(c)
            .mat(0.08)
            .at(x, y + 0.045 * sc, z)
            .cyl(0.036 * sc, 0.036 * sc, 0.086 * sc, 18);
          g1.col([0.72, 0.52, 0.14])
            .mat(0.25, 0.8)
            .at(x, y + 0.098 * sc, z)
            .cyl(0.036 * sc, 0.036 * sc, 0.018 * sc, 18);
          g1.col([0.86, 0.8, 0.62])
            .mat(0.7)
            .at(x, y + 0.044 * sc, z)
            .cyl(0.0367 * sc, 0.0367 * sc, 0.042 * sc, 18, true);
        };
        for (let r = 0; r < 3; r++)
          for (let i = 0; i < 40; i++) pot(-0.46 + r * 0.095, TOP + 0.2, 1.9 - i * 0.097, h[((i / 10) | 0) % 4]);
        for (let r = 0; r < 5; r++)
          for (let i = 0; i < 13; i++)
            pot(-0.03 + r * 0.12, TOP + 0.008, -0.42 - i * 0.115, h[(r + ((i / 5) | 0)) % 4], 1.15);
        s.gb(g1, GLAD, 0.95);
      }
      [
        [1.6, 'Verse eieren', '10 voor € 3,50', 'kip kent ze'],
        [0.6, 'Dubbele dooier', '€ 0,60', 'gokje'],
        [-0.8, 'Acaciahoning', '€ 6,50', 'zoem'],
        [-1.6, 'Heidehoning', '€ 7,50', 'gestoken voor jou'],
      ].forEach(([z, ...c]) => K.kaartje(0.55, TOP, z, ...c, { h: 0.13 }));
      s.zet('mand', -1.25, 1.1, 1.3, 1);
    },
  },
];

// Een tekenvel met naamborden, prijskaartjes, dozen en krijtborden.
import * as T from 'three';
import { GB } from '../../bouw/geo.js';
import { ZEIL, DOEK, GRAS, STAAL, VLAG } from '../../bouw/waren.js';
import { BN, PI, KKK } from '../markt.js';

export const L = 2.02,
  TOP = 0.815,
  NOK = [
    [-1.55, 2.1],
    [-0.28, 2.74],
    [1.74, 2.3],
  ];
const BH = 2560;
export let cv,
  g,
  bord,
  nk = 0;
export const VAK = [1024, 112],
  KRT = [128, 96],
  K0 = VAK[1] * 7,
  BRD = [512, 320],
  B0 = BH - BRD[1];
/** geeft de textuurcoördinaten van een rechthoek op het tekenvel, iets naar binnen */
export const uit = (x, y, w, h) => [(x + 1.5) / BN, (y + 1.5) / BH, (x + w - 1.5) / BN, (y + h - 1.5) / BH];
/** maakt eenmalig het tekenvel voor borden en geeft de textuur terug */
export function vel() {
  if (bord) return bord;
  cv = document.createElement('canvas');
  cv.width = BN;
  cv.height = BH;
  g = cv.getContext('2d');
  g.fillStyle = '#eee9dc';
  g.fillRect(0, 0, BN, BH);
  bord = new T.CanvasTexture(cv);
  bord.colorSpace = T.SRGBColorSpace;
  bord.flipY = false;
  bord.generateMipmaps = true;
  bord.minFilter = T.LinearMipmapLinearFilter;
  bord.anisotropy = 8;
  return bord;
}
/** verkleint het lettertype tot tekst t binnen maat m past */
export const past = (t, m, st) => {
  let s = m[1];
  do {
    g.font = st(s);
    s -= 2;
  } while (g.measureText(t).width > m[0] && s > 8);
};
/** tekent naambord nummer i op het tekenvel met gegevens D */
export function naambord(i, D) {
  const x = (i % 2) * VAK[0],
    y = (i >> 1) * VAK[1],
    [w, h] = VAK,
    [bg, fg, stijl, ac] = D.b;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  g.fillStyle = ac;
  g.fillRect(x, y + 5, w, 5);
  g.fillRect(x, y + h - 10, w, 5);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  past(D.n, [w - 190, stijl ? 92 : 78], s => (stijl ? `${s}px "Caveat Brush",cursive` : `900 ${s}px Overpass,Arial`));
  g.lineJoin = 'round';
  g.lineWidth = 7;
  g.strokeStyle = 'rgba(0,0,0,.22)';
  g.strokeText(D.n, x + w / 2 + 3, y + h / 2 + (stijl ? 7 : 9));
  g.fillText(D.n, x + w / 2, y + h / 2 + (stijl ? 4 : 6));
  const b = g.measureText(D.n).width / 2 + 40;
  g.fillStyle = ac;
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) {
      g.save();
      g.translate(x + w / 2 + s * (b + k * 30), y + h / 2);
      g.rotate(PI / 4);
      g.fillRect(-7 + k, -7 + k, 14 - 2 * k, 14 - 2 * k);
      g.restore();
    }
  g.fillStyle = 'rgba(60,40,20,.05)';
  for (let k = 0; k < 60; k++) g.fillRect(x + Math.random() * w, y, 1 + Math.random() * 3, h);
  g.restore();
  return uit(x, y, w, h);
}
const KK = ['#fbf8ee', '#fff15a', '#fbf8ee', '#ffd23c', '#ff9ec4', '#fbf8ee', '#a8f06a'];
/** geeft de plek van een kaartje met deze teksten, en tekent het zo nodig */
export function kaart(a, b, c = '', kl) {
  const sl = a + '|' + b + '|' + c;
  if (!KKK.has(sl)) {
    KKK.set(sl, kaart1(a, b, c, kl));
    bord.needsUpdate = true;
  }
  return KKK.get(sl);
}
function kaart1(a, b, c, kl) {
  const i = nk++,
    x = (i % 16) * KRT[0],
    y = K0 + (i >> 4) * KRT[1],
    [w, h] = KRT;
  if (y + h > B0 - 288) return uit(0, K0, w, h);
  g.fillStyle = kl || KK[(i * 5) % 7];
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(30,30,40,.35)';
  g.lineWidth = 2;
  g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#15151c';
  past(a, [w - 16, 27], s => `${s}px "Caveat Brush",cursive`);
  g.fillText(a, x + w / 2, y + 21);
  g.fillStyle = '#c2140f';
  past(b, [w - 18, 42], s => `${s}px "Caveat Brush",cursive`);
  g.fillText(b, x + w / 2, y + 52);
  g.fillStyle = '#15151c';
  past(c, [w - 20, 20], s => `${s}px "Caveat Brush",cursive`);
  g.fillText(c, x + w / 2, y + 81);
  return uit(x, y, w, h);
}
/** opdruk van een schoenendoos: zij = merknaam op de lange kant, anders het etiket met maat en streepjescode */
export const MERK = [
  ['BLAAR', '#c4392f', '#ffffff', [0.55, 0.05, 0.04]],
  ['Voetstuk', '#cfccc4', '#1c1c20', [0.62, 0.6, 0.55]],
  ['Hak & Zool', '#40608f', '#ffe9b0', [0.05, 0.12, 0.3]],
  ['LINKS', '#45464a', '#f2c230', [0.06, 0.06, 0.065]],
  ['Tante Teen', '#b4946f', '#3a2412', [0.45, 0.3, 0.16]],
];
/** tekent de bedrukking van een doos van merk m, zijkant of kopse kant */
export function doosdruk(m, zij) {
  const sl = 'doos' + m + (zij ? 'z' : 'e');
  if (KKK.has(sl)) return KKK.get(sl);
  const i = nk++,
    x = (i % 16) * KRT[0],
    y = K0 + (i >> 4) * KRT[1],
    [w, h] = KRT,
    [naam, bg, fg] = MERK[m];
  if (y + h > B0 - 288) return uit(0, K0, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (zij) {
    g.fillStyle = bg;
    g.fillRect(x, y, w, h);
    g.fillStyle = fg;
    past(naam, [w - 14, 34], s => `900 ${s}px Overpass,Arial`);
    g.fillText(naam, x + w / 2, y + 44);
    g.fillRect(x + 22, y + 66, w - 44, 3);
    g.font = '600 11px Overpass,Arial';
    g.fillText('sinds vorige week', x + w / 2, y + 80);
  } else {
    g.fillStyle = '#f7f6f2';
    g.fillRect(x, y, w, h);
    g.fillStyle = bg;
    g.fillRect(x, y, w, 20);
    g.fillStyle = fg;
    past(naam, [w - 12, 15], s => `900 ${s}px Overpass,Arial`);
    g.fillText(naam, x + w / 2, y + 11);
    g.fillStyle = '#17171b';
    g.font = '900 36px Overpass,Arial';
    g.fillText(String(38 + m * 2 - (m > 2 ? 1 : 0)), x + 30, y + 48);
    g.font = '600 9px Overpass,Arial';
    g.fillText('EU', x + 30, y + 27);
    g.beginPath();
    g.moveTo(x + 62, y + 56);
    g.quadraticCurveTo(x + 62, y + 32, x + 74, y + 34);
    g.quadraticCurveTo(x + 86, y + 48, x + 106, y + 48);
    g.quadraticCurveTo(x + 118, y + 50, x + 118, y + 57);
    g.closePath();
    g.fill();
    for (let k = 0, q = x + 10; q < x + w - 12; k++) {
      const b = 1 + ((k * 7 + m * 3) % 3);
      g.fillRect(q, y + 68, b, 20);
      q += b + 1 + ((k * 5 + m) % 3);
    }
  }
  g.restore();
  bord.needsUpdate = true;
  const r = uit(x, y, w, h);
  KKK.set(sl, r);
  return r;
}
/** krijtbord met een lijstje */
export function krijt(i, kop, R) {
  const x = i * BRD[0],
    y = B0,
    [w, h] = BRD;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = '#23272a';
  g.fillRect(x, y, w, h);
  for (let k = 0; k < 26; k++) {
    g.strokeStyle = `rgba(255,255,255,${0.012 + Math.random() * 0.03})`;
    g.lineWidth = 10 + Math.random() * 40;
    g.beginPath();
    g.moveTo(x + Math.random() * w, y + Math.random() * h);
    g.lineTo(x + Math.random() * w, y + Math.random() * h);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffe08a';
  past(kop, [w - 60, 58], s => `${s}px "Caveat Brush",cursive`);
  g.fillText(kop, x + w / 2, y + 40);
  const d = (h - 82) / R.length;
  R.forEach(([a, b], k) => {
    const Y = y + 78 + d * (k + 0.5);
    g.fillStyle = k % 3 === 1 ? '#bfe6ff' : '#f4f1ea';
    g.textAlign = 'left';
    past(a, [w - 190, Math.min(40, d * 0.92)], s => `${s}px "Caveat Brush",cursive`);
    g.fillText(a, x + 34, Y);
    g.textAlign = 'right';
    past(b, [130, Math.min(40, d * 0.92)], s => `${s}px "Caveat Brush",cursive`);
    g.fillText(b, x + w - 34, Y);
  });
  g.restore();
  return uit(x, y, w, h);
}
// ---- frame, zeil, tafel
/** bouwt het buizenframe van een marktkraam, met zeil, tafel en naambord */
export function frame(s, D, R, naam) {
  const b = new GB().col([0.6, 0.61, 0.63]).mat(0.38, 0.85),
    nok = z => {
      for (let i = 0; i < 2; i++) b.bar(NOK[i][0], NOK[i][1], z, NOK[i + 1][0], NOK[i + 1][1], z, 0.017, 10);
    };
  for (const z of [-L, 0, L]) {
    b.bar(-1.55, 0, z, -1.55, 2.12, z, 0.02, 18);
    if (z) {
      b.bar(0.68, 0, z, 0.68, 2.53, z, 0.02, 18);
      b.at(0.68, 0.008, z).cyl(0.05, 0.055, 0.016, 14);
    }
    b.at(-1.55, 0.008, z).cyl(0.05, 0.055, 0.016, 14);
    nok(z);
  }
  for (const [x, y] of NOK) b.bar(x, y, -L - 0.07, x, y, L + 0.07, 0.017, 10);
  b.bar(0.68, 2.535, -L, 0.68, 2.535, L, 0.015, 8);
  b.bar(-1.55, 1.05, -L, -1.55, 1.05, L, 0.014, 8);
  for (const z of [-L, L]) {
    b.bar(-1.55, 0.55, z, 0.68, 0.55, z, 0.014, 8);
    b.bar(-1.55, 1.62, z, -1.05, 2.33, z, 0.012, 8);
  }
  b.col([0.32, 0.33, 0.35]).mat(0.5, 0.7);
  for (const z of [-L, 0, L])
    for (const [x, y] of [...NOK, [0.68, 2.535]]) {
      b.at(x, y, z, PI / 2).cyl(0.027, 0.027, 0.06, 12);
      b.at(x + 0.034, y, z, 0, 0, PI / 2).cyl(0.008, 0.008, 0.03, 6);
    }
  s.gb(b, STAAL);
  // zeil met doorhang tussen de spanten
  const zoom = t => {
      const a = 0.42;
      if (t < a) {
        const q = t / a;
        return [NOK[0][0] - 0.03 + (NOK[1][0] - NOK[0][0] + 0.03) * q, NOK[0][1] + (NOK[1][1] - NOK[0][1]) * q, q];
      }
      const q = (t - a) / (1 - a);
      return [NOK[1][0] + (NOK[2][0] - NOK[1][0] + 0.03) * q, NOK[1][1] + (NOK[2][1] - NOK[1][1]) * q, q];
    },
    B = L + 0.07;
  s.dek = 0;
  s.vlak(
    48,
    22,
    (u, v) => {
      const z = (u * 2 - 1) * B,
        [x, y, q] = zoom(v),
        h = Math.sin(Math.min(1, Math.abs(z) / L) * PI) ** 2;
      return [x, y + 0.024 - (0.018 + 0.042 * h) * Math.sin(q * PI) - 0.01 * h * Math.sin(z * 9 + v * 11), z];
    },
    { so: ZEIL, k: D.k, uv: (u, v) => [(u * 2 - 1) * B + 0.125, v * 3.4], w: (u, v) => 0.18, ru: 0.72 }
  );
  const val = (z0, x0, y0, dx, dz, len, n, lengte, w0) =>
    s.vlak(
      n * 8,
      3,
      (u, v) => {
        const q = u * len,
          sch = 0.2 + 0.075 * Math.pow(Math.abs(Math.sin((q / lengte) * PI)), 0.65);
        return [
          x0 + dx * q + (dz ? 0.01 * Math.sin(q * 7.3) * v : 0),
          y0(q) - v * sch,
          z0 + dz * q + (dx ? 0.012 * Math.sin(q * 6.1) * v : 0),
        ];
      },
      { so: ZEIL, k: D.k, uv: (u, v) => [w0 + u * len, v * 0.27], w: (u, v) => v * 0.55, ru: 0.74 }
    );
  val(-B, NOK[2][0] + 0.034, () => NOK[2][1] + 0.022, 0, 1, 2 * B, 16, (2 * B) / 16, -B + 0.125);
  for (const z of [-B - 0.004, B + 0.004])
    val(
      z,
      NOK[0][0] - 0.03,
      q => {
        const x = NOK[0][0] - 0.03 + q;
        return (
          0.02 +
          (x < NOK[1][0]
            ? NOK[0][1] + ((x - NOK[0][0]) / (NOK[1][0] - NOK[0][0])) * (NOK[1][1] - NOK[0][1])
            : NOK[1][1] + ((x - NOK[1][0]) / (NOK[2][0] - NOK[1][0])) * (NOK[2][1] - NOK[1][1]))
        );
      },
      1,
      0,
      NOK[2][0] - NOK[0][0] + 0.06,
      13,
      (NOK[2][0] - NOK[0][0] + 0.06) / 13,
      0
    );
  // naamdoek op de voorrand
  {
    const z1 = 1.34,
      X = NOK[2][0] + 0.052,
      r = naam;
    s.vlak(40, 2, (u, v) => [X + 0.002 * Math.sin(u * 19), NOK[2][1] + 0.012 - v * 0.196, z1 - u * 2 * z1], {
      so: VLAG,
      k: [1, 1, 1],
      w: (u, v) => v * 0.4,
      uv: (u, v) => [r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * v],
      ru: 0.7,
    });
  }
  // achterdoek
  s.dek = 0.55;
  s.vlak(
    90,
    4,
    (u, v) => {
      const z = (u * 2 - 1) * L;
      return [-1.585 + (0.012 + 0.022 * v) * Math.sin(z * 13 + Math.sin(z * 3) * 2), 2.1 - v * 1.86, z];
    },
    { k: D.a || D.k.map(c => c * 0.5), uv: (u, v) => [u * 4, v * 1.9], w: (u, v) => v * v * 0.3, ru: 0.9 }
  );
  // tafel: planken op schragen
  s.dek = 0.85;
  for (let k = 0; k < 7; k++) {
    const v = 0.75 + R() * 0.5;
    s.plank(
      -0.44 + k * 0.163,
      TOP - 0.0145 - R() * 0.002,
      (R() - 0.5) * 0.05,
      4.16 + R() * 0.06,
      0.029,
      0.156,
      PI / 2,
      [0.34 * v, 0.245 * v, 0.15 * v]
    );
  }
  for (const z of [-1.62, 0, 1.62]) {
    s.plank(0.05, 0.745, z, 1.05, 0.08, 0.055, 0, [0.3, 0.21, 0.13]);
    for (const x of [-0.36, 0.46])
      for (const q of [-1, 1])
        s.plank(x, 0.365, z + q * 0.13, 0.76, 0.035, 0.06, 0, [0.28, 0.2, 0.12], { rz: PI / 2, rx: q * 0.22, ao: 0.6 });
    s.plank(0.05, 0.3, z, 0.95, 0.06, 0.03, 0, [0.27, 0.19, 0.12], { ao: 0.5 });
  }
  // rok om de tafel
  if (D.r) {
    const rok = (n, f) =>
        s.vlak(n, 4, f, { k: D.r, uv: (u, v) => [(u * n) / 27, v * 0.75], w: (u, v) => v * 0.1, ru: 0.95 }),
      pl = q => Math.cos(q * 34 + Math.sin(q * 5.1) * 1.4);
    s.dek = 0.25;
    rok(118, (u, v) => {
      const z = (u * 2 - 1) * 2.1;
      return [0.632 + 0.017 * pl(z) * (0.25 + 0.75 * v), TOP + 0.003 - v * (TOP - 0.035), z];
    });
    s.dek = 0.5;
    for (const q of [-1, 1])
      rok(30, (u, v) => [
        -0.52 + u * 1.15,
        TOP + 0.003 - v * (TOP - 0.035),
        q * (2.105 + 0.017 * pl(u * 1.15) * (0.25 + 0.75 * v)),
      ]);
  }
  if (D.v) {
    s.dek = 0.85;
    const c = D.v,
      gr = D.gras;
    s.vlak(
      40,
      12,
      (u, v) => {
        const x = -0.535 + v * 1.17;
        return [x, TOP + 0.006 + (gr ? 0 : 0.0015 * Math.sin(u * 60 + v * 9) * Math.sin(v * 14)), (u * 2 - 1) * 2.1];
      },
      { so: gr ? GRAS : DOEK, k: c, uv: (u, v) => [u * 4.2, v * 1.17], ru: 0.95 }
    );
  }
  // snoer met lampen
  {
    const c = new GB().col([0.02, 0.02, 0.02]).mat(0.6),
      Y = z => 2.44 - 0.1 * Math.sin((Math.abs(z) / L) * PI);
    let o = null;
    for (let k = 0; k <= 16; k++) {
      const z = -L + (k / 16) * 2 * L;
      if (o) c.bar(0.3, o[0], o[1], 0.3, Y(z), z, 0.004, 5);
      o = [Y(z), z];
    }
    for (const z of [-1.5, -0.75, 0, 0.75, 1.5]) {
      c.col([0.02, 0.02, 0.02])
        .mat(0.5)
        .at(0.3, Y(z) - 0.025, z)
        .cyl(0.013, 0.015, 0.05, 10);
      c.col([1, 0.86, 0.62])
        .mat(0.2, 0, 1)
        .at(0.3, Y(z) - 0.078, z)
        .sph(0.032, 14, 10);
    }
    s.dek = 0;
    s.gb(c);
  }
  s.dek = 1;
}

// Een tekenvel met al het drukwerk van de winkels: etiketten, affiches, menuborden, schermen en naambordjes.
import { STAD } from '../../kern/stad.js';
import * as T from 'three';
import { hash2, G, rng, eenmalig } from '../../kern/core.js';
import { PI } from './vormen.js';

// ---- etiketten: verzonnen huismerken, een plaat met 48 vakjes
export const ET =
  `Hagel-|slag XXL|7a3b12;Vla met|velletjes|f2c84b;Drop|dubbel zout|1b1b1d;Pindakaas|met stukjes geluk|c8892f;Kaas 48 jaar|gerijpt|f0b429;Stamppot|instant|3f7d3a;Appel-|stroop|5a1f16;Beschuit|al gebroken|e8a33d;Koffie|sterk als beton|2b1a12;Karne-|melk (waarom)|2f6db3;Hutspot|in blik|e0702a;Rookworst|rookvrij|a4262c;Ontbijtkoek|voor 's avonds|8a4b22;Erwtensoep|lepel blijft staan|4c7a2b;Chips|half lucht|d9363e;Stroopwafel|per kilometer|c77a2a;Shampoo|tegen vet haar|2a9d8f;Tandpasta|dropsmaak|1d3557;Zonnebrand|factor nooit|f4a261;Pleisters|XXL|e76f51;Zeep|groen van jaloezie|6a994e;Luiers|maat puber|90caf9;Deo|Tram 60|5e60ce;Neusspray|voor grote neuzen|48bfe3;Kabel|verkeerde maat|343a40;USB-D|past nooit|495057;Oplader|bijna vol|0b7285;Koptelefoon|hoort niks|212529;Lamp|slim-achtig|f59f00;Zuigrobot|bang voor trap|868e96;Blokken|voor blote voeten|e03131;Puzzel|999 van 1000|7048e8;Badeend|ervaren|ffd43b;Katten-|brokken goud|5c940d;Hondenkoek|ook lekker zelf|a0522d;Duivenvoer|stadsmix|748ffc;Kaars|tramlucht|c2255c;Vaas|bijna antiek|0c8599;Klok|loopt achter|364fc7;Fotolijst|met vreemden|d6b98c;Kussen|hard|b5838d;Plantje|onverwoestbaar|2b8a3e;Sokken|allemaal links|862e9c;Fietsbel|ongestemd|1971c2;Lijm|los|f76707;Paraplu|eenmalig|087f5b;Batterijen|AAA+|c92a2a;Gein|in blik|1864ab`
    .split(';')
    .map(s => s.split('|'));

/** tekent alle productetiketten op één canvas en geeft de textuur terug */
export function etiketten() {
  const c = document.createElement('canvas'),
    k = 192;
  c.width = 8 * k;
  c.height = 6 * k;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ET.forEach(([a, b, kl], i) => {
    const X = (i % 8) * k,
      Y = ((i / 8) | 0) * k,
      r = n => hash2(i, n),
      licht = parseInt(kl.slice(0, 2), 16) + parseInt(kl.slice(2, 4), 16) * 1.4 > 330;
    g.save();
    g.beginPath();
    g.rect(X, Y, k, k);
    g.clip();
    g.fillStyle = '#' + kl;
    g.fillRect(X, Y, k, k);
    const gr = g.createLinearGradient(X, Y, X, Y + k);
    gr.addColorStop(0, 'rgba(255,255,255,.16)');
    gr.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = gr;
    g.fillRect(X, Y, k, k);
    const inkt = licht ? '#1c1c1c' : '#fff',
      acc = ['#fff', '#ffe066', '#ffd8a8', '#111'][(r(1) * 4) | 0];
    g.fillStyle = acc;
    g.globalAlpha = 0.9;
    const v = (r(2) * 4) | 0;
    if (v === 0) {
      g.beginPath();
      g.ellipse(X + k * 0.5, Y + k * 0.74, k * 0.36, k * 0.17, -0.15, 0, 7);
      g.fill();
    } else if (v === 1) {
      g.fillRect(X, Y + k * 0.6, k, k * 0.24);
    } else if (v === 2) {
      for (let q = 0; q < 6; q++) {
        g.beginPath();
        g.arc(X + k * (0.12 + q * 0.155), Y + k * (0.72 + 0.07 * Math.sin(q * 2)), k * 0.075, 0, 7);
        g.fill();
      }
    } else {
      g.beginPath();
      g.moveTo(X, Y + k * 0.82);
      g.quadraticCurveTo(X + k * 0.4, Y + k * 0.45, X + k, Y + k * 0.66);
      g.lineTo(X + k, Y + k);
      g.lineTo(X, Y + k);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#' + kl;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(X + k * (0.3 + r(3) * 0.4), Y + k * 0.75, k * 0.085, 0, 7);
    g.fill();
    g.globalAlpha = 1;
    g.fillStyle = inkt;
    let s = 40;
    do g.font = `900 ${s--}px Overpass,Arial`;
    while (g.measureText(a).width > k * 0.88);
    g.fillText(a, X + k / 2, Y + k * 0.27);
    s = 24;
    do g.font = `700 ${s--}px Overpass,Arial`;
    while (g.measureText(b).width > k * 0.86);
    g.fillText(b, X + k / 2, Y + k * 0.46);
    g.font = '800 11px Overpass,Arial';
    g.fillText('NIEUWE GEIN ★ HUISMERK', X + k / 2, Y + k * 0.1);
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 3;
    g.strokeRect(X + 1, Y + 1, k - 2, k - 2);
    g.restore();
  });
  const t = eenmalig(new T.CanvasTexture(c));
  t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8;
  return t;
}
// ---- drukwerk: affiches, tijdschriften, kaarten, menuborden, schermen, bordjes, flesetiketten en prijskaarten (een plaat van 2048 x 2048)
export const DR = {};
/** geeft uitsnede i van drukwerksoort n, rondlopend door de lijst */
export const DRK = (n, i) => {
  const L = DR[n];
  return L[((i % L.length) + L.length) % L.length];
};
/** tekent al het drukwerk van de winkels op één tekenvel als textuur */
export function drukwerk() {
  const c = document.createElement('canvas'),
    Z = G.licht ? 0.5 : 1;
  c.width = c.height = 2048 * Z;
  const g = c.getContext('2d');
  g.scale(Z, Z);
  const R = rng(77),
    F = (s, w = 900, f = 'Overpass,Arial') => (g.font = `${w} ${s}px ${f}`),
    cel = (n, x, y, w, h, f) => {
      (DR[n] ||= []).push([(x + 1) / 2048, (y + 1) / 2048, (x + w - 1) / 2048, (y + h - 1) / 2048]);
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.translate(x, y);
      f(w, h);
      g.restore();
    };
  const vul = (k, w, h) => {
      g.fillStyle = k;
      g.fillRect(0, 0, w, h);
    },
    loop = (w, h, ks, hoek = 0) => {
      const q = hoek ? g.createLinearGradient(0, 0, w, h) : g.createLinearGradient(0, 0, 0, h);
      ks.forEach((k, i) => q.addColorStop(i / (ks.length - 1), k));
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    },
    rondje = (x, y, r, k) => {
      g.fillStyle = k;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    },
    licht = (x, y, r, k) => {
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, k);
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    },
    pad = (k, f) => {
      g.fillStyle = k;
      g.beginPath();
      f();
      g.fill();
    },
    tk = (s, x, y, m, max, k = '#fff', w = 900, al = 'center', f) => {
      do F(m--, w, f);
      while (g.measureText(s).width > max && m > 6);
      g.fillStyle = k;
      g.textAlign = al;
      g.textBaseline = 'middle';
      g.fillText(s, x, y);
    };
  /** gezicht en schouders, half in de schaduw, als uit een blad */
  const kop = (x, y, r, huid, haar, jas, v = 0) => {
    pad(jas, () => {
      g.ellipse(x, y + r * 2.35, r * 1.75, r * 1.15, 0, PI, 0);
      g.rect(x - r * 1.75, y + r * 2.3, r * 3.5, r * 3);
    });
    pad(haar, () => g.ellipse(x, y - r * 0.05, r * (v ? 1.18 : 1.02), r * (v ? 1.55 : 1.18), 0, 0, 7));
    pad(huid, () => {
      g.rect(x - r * 0.32, y + r * 0.6, r * 0.64, r * 0.9);
      g.ellipse(x, y + r * 0.1, r * 0.78, r * 1.02, 0, 0, 7);
    });
    const q = g.createLinearGradient(x - r, 0, x + r, 0);
    q.addColorStop(0.3, 'rgba(0,0,0,0)');
    q.addColorStop(1, 'rgba(40,10,0,.42)');
    g.save();
    g.beginPath();
    g.ellipse(x, y + r * 0.1, r * 0.78, r * 1.02, 0, 0, 7);
    g.clip();
    g.fillStyle = q;
    g.fillRect(x - r, y - r * 1.5, 2 * r, 3 * r);
    g.restore();
    pad(haar, () => {
      g.moveTo(x - r * 0.84, y - r * 0.1);
      g.quadraticCurveTo(x - r * 0.5, y - r * 1.25, x + r * 0.1, y - r * 0.62);
      g.quadraticCurveTo(x + r * 0.7, y - r * 0.7, x + r * 0.84, y + r * 0.1);
      g.quadraticCurveTo(x + r * 1.05, y - r * 1.35, x, y - r * 1.3);
      g.quadraticCurveTo(x - r * 1.05, y - r * 1.3, x - r * 0.84, y - r * 0.1);
    });
    for (const e of [-1, 1]) {
      rondje(x + e * r * 0.32, y + r * 0.06, r * 0.075, '#1a1210');
      g.fillStyle = haar;
      g.fillRect(x + e * r * 0.32 - r * 0.16, y - r * 0.14, r * 0.32, r * 0.055);
    }
    pad('#a8413c', () => g.ellipse(x, y + r * 0.62, r * 0.24, r * 0.085, 0, 0, 7));
  };
  const HUID = ['#e8b996', '#c98a5e', '#8a5637', '#f0cbb0', '#a86d47'],
    HAAR = ['#22150f', '#5b3417', '#b98645', '#2a2a2e', '#7a2f1c', '#d9b877'],
    JAS = ['#d8cfc0', '#1f2a44', '#8c2f2f', '#2e4a3b', '#e6a13c', '#3b3b40', '#c9a7b8'];
  // affiches 256 x 384
  const A = [
    (w, h) => {
      loop(w, h, ['#d9c3a5', '#a57c55']);
      licht(180, 90, 220, 'rgba(255,240,210,.7)');
      kop(128, 150, 52, HUID[0], HAAR[1], '#6b3f26', 1);
      tk('HERFST', 128, 330, 58, 220);
      tk('nieuwe jas, zelfde weer', 128, 364, 20, 220, '#fff', 600);
    },
    (w, h) => {
      vul('#c8102e', w, h);
      tk('SALE', 128, 120, 96, 230);
      tk('-50%', 128, 215, 84, 230);
      tk('op alles wat', 128, 290, 26, 220, '#fff', 600);
      tk('u niet past', 128, 322, 26, 220, '#fff', 600);
    },
    (w, h) => {
      loop(w, h, ['#9fb4c9', '#3c546e']);
      kop(128, 140, 50, HUID[1], HAAR[0], '#27405f');
      tk('DENIM', 128, 326, 60, 225);
      tk('strakker dan uw agenda', 128, 362, 20, 220, '#fff', 600);
    },
    (w, h) => {
      loop(w, h, ['#f3efe8', '#cfc7ba']);
      pad('#222', () => {
        g.moveTo(40, 220);
        g.quadraticCurveTo(60, 150, 110, 165);
        g.quadraticCurveTo(150, 205, 215, 205);
        g.quadraticCurveTo(236, 212, 228, 236);
        g.lineTo(42, 236);
      });
      pad('#fff', () => g.rect(38, 232, 192, 14));
      g.strokeStyle = '#fff';
      g.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(108 + i * 14, 172 + i * 9);
        g.lineTo(98 + i * 16, 190 + i * 7);
        g.stroke();
      }
      tk('LOOP MAAR', 128, 70, 42, 225, '#222');
      tk('DOOR', 128, 118, 60, 225, '#222');
      tk('tot 21 km (met de tram)', 128, 330, 20, 220, '#444', 600);
    },
    (w, h) => {
      loop(w, h, ['#2b1c33', '#8a5a86', '#e9b9a7']);
      licht(128, 190, 150, 'rgba(255,225,190,.9)');
      pad('rgba(255,235,215,.92)', () => g.roundRect(88, 150, 80, 110, 12));
      pad('#e2a35e', () => g.roundRect(94, 185, 68, 69, 8));
      pad('#1b1216', () => g.rect(112, 118, 32, 30));
      pad('#c9a35c', () => g.rect(108, 144, 40, 8));
      tk('EAU DE GEIN', 128, 318, 38, 226, '#fff', 700);
      tk('vleugje polder, hint van tram', 128, 352, 18, 226, '#fff', 500);
    },
    (w, h) => {
      loop(w, h, ['#f7d9d9', '#e58ea0']);
      kop(128, 150, 58, HUID[3], HAAR[5], '#b23a55', 1);
      tk('KLEUR', 128, 332, 62, 220);
      tk('u bent al mooi, dit is extra', 128, 366, 17, 226, '#fff', 600);
    },
    (w, h) => {
      loop(w, h, ['#2f9fd8', '#a9e0ee', '#f3e2b3', '#e8cb8c']);
      rondje(190, 74, 30, '#fff3c4');
      pad('#1f8fb0', () => g.rect(0, 190, w, 46));
      g.strokeStyle = '#6b4a2a';
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(66, 300);
      g.quadraticCurveTo(76, 210, 104, 150);
      g.stroke();
      for (let i = 0; i < 7; i++) {
        const a = -2.9 + i * 0.47;
        pad('#1e6b3a', () => {
          g.moveTo(104, 150);
          g.quadraticCurveTo(
            104 + Math.cos(a) * 46,
            128 + Math.sin(a) * 46,
            104 + Math.cos(a) * 82,
            156 + Math.sin(a) * 52
          );
          g.quadraticCurveTo(104 + Math.cos(a) * 40, 146 + Math.sin(a) * 28, 104, 150);
        });
      }
      tk('ZON', 150, 300, 84, 200, '#e2571e');
      tk('gegarandeerd ergens', 128, 356, 22, 226, '#7a4a18', 700);
    },
    (w, h) => {
      loop(w, h, ['#5d7fb8', '#f2b48a']);
      for (const [x, y, k] of [
        [40, 120, '#5b6f95'],
        [190, 100, '#48597c'],
        [110, 60, '#34435f'],
      ])
        pad(k, () => {
          g.moveTo(x - 150, 300);
          g.lineTo(x, y);
          g.lineTo(x + 150, 300);
        });
      pad('#f4f7fb', () => {
        g.moveTo(110, 60);
        g.lineTo(82, 104);
        g.lineTo(104, 96);
        g.lineTo(118, 110);
        g.lineTo(140, 104);
      });
      vul2('#23402f', 0, 262, w, 130);
      tk('BERGEN', 128, 312, 56, 226);
      tk('hoger dan het Lekkanaal', 128, 354, 20, 226, '#fff', 600);
    },
    (w, h) => {
      loop(w, h, ['#10162e', '#4a3569', '#d9774f']);
      for (let i = 0; i < 12; i++) {
        const H = 70 + R() * 130;
        g.fillStyle = '#0c1020';
        g.fillRect(i * 22, 290 - H, 21, H);
        g.fillStyle = '#ffd98a';
        for (let k = 0; k < H / 13; k++)
          for (let q = 0; q < 2; q++) if (R() < 0.5) g.fillRect(i * 22 + 4 + q * 8, 296 - H + k * 13, 4, 6);
      }
      vul2('#0c1020', 0, 288, w, 96);
      tk('CITYTRIP', 128, 318, 48, 226, '#ffd98a');
      tk('Drie dagen, alles inbegrepen', 128, 356, 19, 226, '#fff', 600);
    },
    (w, h) => {
      loop(w, h, ['#f6b21b', '#e8590c']);
      const y = 120;
      pad('#c97a2b', () => g.ellipse(128, y + 6, 84, 62, 0, PI, 0));
      for (let i = 0; i < 16; i++) rondje(70 + R() * 116, y - 36 + R() * 30, 2.6, '#fbe7c0');
      vul2('#5fa83a', 40, y + 8, 176, 12);
      vul2('#d8352a', 48, y + 20, 160, 10);
      vul2('#f9c62f', 40, y + 30, 176, 9);
      vul2('#4a2414', 46, y + 39, 164, 24);
      pad('#c97a2b', () => g.roundRect(46, y + 64, 164, 30, 12));
      tk('DUBBELE', 128, 276, 54, 226);
      tk('GEINBURGER', 128, 322, 38, 226);
      tk('met saus en spijt', 128, 358, 20, 226, '#fff', 600);
    },
    (w, h) => {
      loop(w, h, ['#3a2416', '#7a4c2b']);
      rondje(128, 150, 98, '#f2ece2');
      rondje(128, 150, 78, '#6b3b1d');
      rondje(128, 150, 74, '#b67a48');
      pad('#f3e2c8', () => {
        g.moveTo(128, 206);
        g.bezierCurveTo(60, 160, 82, 96, 128, 128);
        g.bezierCurveTo(174, 96, 196, 160, 128, 206);
      });
      tk('WAKKER', 128, 306, 56, 226, '#f3e2c8');
      tk('voor wie nog niet praat', 128, 350, 20, 226, '#f3e2c8', 600);
    },
    (w, h) => {
      loop(w, h, ['#bfe9ea', '#ffe3ec']);
      pad('#d9a45c', () => {
        g.moveTo(84, 176);
        g.lineTo(172, 176);
        g.lineTo(128, 306);
      });
      g.strokeStyle = '#b57f3a';
      g.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.moveTo(88 + i * 15, 178);
        g.lineTo(122 + i * 3, 290 - i * 6);
        g.stroke();
      }
      for (const [x, y, k] of [
        [96, 150, '#f3a7bd'],
        [160, 150, '#fff3cf'],
        [128, 100, '#8a5230'],
      ]) {
        rondje(x, y, 42, k);
        licht(x - 14, y - 16, 26, 'rgba(255,255,255,.65)');
      }
      tk('3 BOLLEN', 128, 334, 48, 226, '#c2255c');
      tk('want 2 is ook zo wat', 128, 366, 18, 226, '#7a3350', 600);
    },
    (w, h) => {
      loop(w, h, ['#111827', '#3730a3'], 1);
      licht(128, 160, 170, 'rgba(125,211,252,.5)');
      pad('#0a0a0c', () => g.roundRect(80, 50, 96, 200, 16));
      g.save();
      g.beginPath();
      g.roundRect(86, 57, 84, 186, 11);
      g.clip();
      const q = g.createLinearGradient(80, 50, 176, 250);
      q.addColorStop(0, '#f472b6');
      q.addColorStop(0.5, '#8b5cf6');
      q.addColorStop(1, '#22d3ee');
      g.fillStyle = q;
      g.fillRect(80, 50, 96, 200);
      g.restore();
      tk('ONBEPERKT', 128, 300, 46, 226);
      tk('bellen met uw moeder', 128, 344, 21, 226, '#fff', 600);
    },
    (w, h) => {
      loop(w, h, ['#e9edf0', '#b9c6cf']);
      kop(128, 140, 54, HUID[2], HAAR[3], '#2f4a5a');
      g.strokeStyle = '#15151a';
      g.lineWidth = 6;
      for (const e of [-1, 1]) {
        g.beginPath();
        g.roundRect(128 + e * 19 - 15 + (e > 0 ? 0 : 0), 130, 31, 25, 9);
        g.stroke();
      }
      tk('ZIE JE WEL', 128, 322, 46, 226, '#22323c');
      tk('(tweede paar voor uw partner)', 128, 358, 17, 226, '#22323c', 600);
    },
    (w, h) => {
      loop(w, h, ['#1c1c1f', '#55504a']);
      kop(128, 150, 58, HUID[0], '#c9622b', '#0f0f12', 1);
      tk('GEKNIPT', 128, 324, 54, 226);
      tk('voor u, en voor Henk', 128, 360, 20, 226, '#fff', 600);
    },
    (w, h) => {
      loop(w, h, ['#0d1b2a', '#274060']);
      licht(128, 120, 120, 'rgba(255,255,255,.55)');
      g.strokeStyle = '#e6c46a';
      g.lineWidth = 13;
      g.beginPath();
      g.ellipse(128, 200, 58, 60, 0, 0, 7);
      g.stroke();
      pad('#e8f6ff', () => {
        g.moveTo(100, 112);
        g.lineTo(156, 112);
        g.lineTo(170, 128);
        g.lineTo(128, 160);
        g.lineTo(86, 128);
      });
      tk('JA!', 128, 304, 62, 226, '#e6c46a');
      tk('(of eerst even ruilen)', 128, 350, 20, 226, '#fff', 600);
    },
  ];
  function vul2(k, x, y, w, h) {
    g.fillStyle = k;
    g.fillRect(x, y, w, h);
  }
  A.forEach((f, i) => cel('affiche', (i % 8) * 256, ((i / 8) | 0) * 384, 256, 384, f));
  // bladen 128 x 170
  `TRAM 21;LEK&LEVEN;BREIEN NU;KNAP;HUIS&HEG;PUZZEL?;KATTEN;AUTO STUK;SLAAP;BOOS;TUIN-ISH;KAAS!;WATERPAS;REIZIGER;DE BUREN;GEIN`
    .split(';')
    .forEach((t, i) =>
      cel('blad', i * 128, 768, 128, 170, (w, h) => {
        const K = [
          ['#e63946', '#f1d5c4'],
          ['#1d7874', '#cfe8df'],
          ['#f4a261', '#fff1df'],
          ['#3d348b', '#d9d4f2'],
          ['#2a9d8f', '#e4f3e0'],
          ['#ffd166', '#7a3b12'],
          ['#ef476f', '#ffe3e9'],
          ['#343a40', '#ced4da'],
        ][i % 8];
        loop(w, h, [K[1], K[0]]);
        if (i % 3 !== 2) kop(64 + (i % 2 ? 10 : -8), 78, 25, HUID[i % 5], HAAR[i % 6], JAS[i % 7], i & 1);
        else {
          for (let q = 0; q < 5; q++)
            rondje(20 + R() * 90, 60 + R() * 60, 10 + R() * 18, `hsl(${(R() * 360) | 0} 60% ${(40 + R() * 35) | 0}%)`);
        }
        vul2(K[0], 0, 0, w, 34);
        tk(t, 64, 19, 30, 118);
        const L = [
          '10 tips tegen tips',
          'Zo wordt u nét niet rijk',
          'Interview met een stoep',
          'Test: 8 emmers',
          'Win een halve fiets',
          'Recept: water',
        ][i % 6];
        vul2('rgba(0,0,0,.45)', 0, 130, w, 40);
        tk(L, 6, 142, 12, 116, '#fff', 700, 'left');
        tk('€ 4,99 · nr. ' + (3 + i), 6, 158, 10, 100, '#ffd', 600, 'left');
      })
    );
  // wenskaarten 96 x 128
  `Hoera|weer ouder;Beterschap|of niet;Gefopt|gefeliciteerd;Sorry|nog een keer;Bedankt|denk ik;Geslaagd|op het nippertje;Baby|jullie slaap;Trouw|kortingskaart;Verhuisd|van 3 naar 4;Dikke|kus;Zomaar|echt;Pensioen|eindelijk koffie;Sterkte|met de buren;Rijbewijs|7e keer;Nieuwjaar|zelfde baan;Opa|cool;Oma|cooler;Poes|weg;Bon|appetit;Jarig|alweer`
    .split(';')
    .forEach((t, i) =>
      cel('kaart', i * 96, 938, 96, 128, (w, h) => {
        const q = (i * 47) % 360,
          [a, b] = t.split('|');
        vul(`hsl(${q} ${45 + (i % 3) * 15}% ${i % 2 ? 88 : 62}%)`, w, h);
        for (let k = 0; k < 9; k++) {
          const x = R() * w,
            y = 50 + R() * 60;
          i % 3 === 0
            ? rondje(x, y, 4 + R() * 9, `hsl(${(q + 90 + R() * 80) % 360} 70% 60%)`)
            : i % 3 === 1
              ? vul2(`hsl(${(q + 180) % 360} 60% ${50 + R() * 30}%)`, x, y, 5 + R() * 12, 5 + R() * 12)
              : pad(`hsl(${(q + 200 + R() * 40) % 360} 75% 58%)`, () => {
                  g.moveTo(x, y);
                  g.bezierCurveTo(x - 12, y - 14, x - 14, y + 4, x, y + 14);
                  g.bezierCurveTo(x + 14, y + 4, x + 12, y - 14, x, y);
                });
        }
        const k = i % 2 ? '#2b2330' : '#fff';
        tk(a, 48, 24, 22, 84, k, 900, 'center', '"Caveat Brush",Overpass');
        tk(b, 48, 44, 14, 84, k, 600);
      })
    );
  // menuborden 512 x 288
  const menu = (naam, bg, k1, k2, L) =>
    cel('menu', DR.menu ? DR.menu.length * 512 : 0, 1066, 512, 288, (w, h) => {
      loop(w, h, bg);
      for (let i = 0; i < 500; i++) {
        g.fillStyle = `rgba(255,255,255,${R() * 0.03})`;
        g.fillRect(R() * w, R() * h, 30, 1);
      }
      tk(naam, 256, 32, 40, 470, k1, 900, 'center', '"Caveat Brush",Overpass');
      g.fillStyle = k1;
      g.fillRect(24, 58, 464, 2);
      L.forEach(([a, p], i) => {
        const x = i % 2 ? 268 : 24,
          y = 84 + ((i / 2) | 0) * 40;
        tk(a, x, y, 23, 164, k2, 700, 'left');
        tk(p, x + 220, y, 23, 52, k1, 900, 'right');
        g.fillStyle = 'rgba(255,255,255,.18)';
        for (let q = 0; q < 24; q++) g.fillRect(x + q * 9, y + 14, 3, 1.5);
      });
    });
  menu('Uit de muur en uit het vet', ['#8f1212', '#4a0808'], '#ffd23f', '#fff', [
    ['Friet zonder', '2,60'],
    ['Friet met', '3,20'],
    ['Friet oorlog', 'vrede'],
    ['Kroket', '2,10'],
    ['Frikandel XXL', '2,80'],
    ['Kaassoufflé', '2,40'],
    ['Bamischijf', '2,50'],
    ['Bal gehakt', '3,10'],
    ['Berenhap', 'grr'],
    ['Salade', 'mag ook'],
  ]);
  menu('Koffie', ['#1d1a18', '#0e0c0b'], '#f0d9b5', '#f7f1e8', [
    ['Zwart', '2,75'],
    ['Met melk', '3,25'],
    ['Met schuim', '3,45'],
    ['Met heel veel schuim', '4,95'],
    ['Dubbel zwart', '3,60'],
    ['Decaf (waarom)', '2,75'],
    ['Thee, ook goed', '2,60'],
    ['Appelgebak', '4,25'],
    ['Kaneelbroodje', '3,10'],
    ['Haver', '+0,50'],
  ]);
  menu('IJs', ['#fbe3ec', '#f2b8cd'], '#b0174f', '#5a2238', [
    ['Vanille', '1,80'],
    ['Aardbei', '1,80'],
    ['Chocola', '1,80'],
    ['Stroopwafel', '2,10'],
    ['Drop (dubbel zout)', '2,10'],
    ['Pistache', '2,20'],
    ['Hagelslag', '2,00'],
    ['Karnemelk', 'durft u?'],
    ['Hoorntje', 'gratis'],
    ['Slagroom', '0,70'],
  ]);
  menu('Vers belegd', ['#26352b', '#141d17'], '#f2c14e', '#f4efe4', [
    ['Broodje kaas', '3,50'],
    ['Broodje jong', 'van gisteren'],
    ['Tosti', '4,75'],
    ['Saucijs', '2,95'],
    ['Kip, warm', '5,50'],
    ['Kip, koud', '5,50'],
    ['Soep v/d dag', 'erwt'],
    ['Halve kip', '6,25'],
    ['Hele kip', '2x halve'],
    ['Gezond', '5,95'],
  ]);
  // schermen 256 x 144
  const sch = f => cel('scherm', (DR.scherm?.length || 0) * 256, 1354, 256, 144, f);
  sch((w, h) => {
    loop(w, h, ['#0b4f8a', '#59b7e8', '#f0d9a0']);
    rondje(200, 50, 18, '#fff7d6');
    for (let i = 0; i < 5; i++)
      pad(['#0d3b2e', '#14523f', '#1d6b50'][i % 3], () => {
        g.moveTo(i * 60 - 60, 144);
        g.lineTo(i * 60 + 10, 70 + (i % 2) * 24);
        g.lineTo(i * 60 + 80, 144);
      });
  });
  sch((w, h) => {
    loop(w, h, ['#120021', '#5b0f8a', '#ff4d8d'], 1);
    for (let i = 0; i < 26; i++) licht(R() * w, R() * h, 10 + R() * 34, `hsla(${(R() * 360) | 0},90%,70%,.35)`);
    tk('8K-ISH', 128, 72, 46, 220);
  });
  sch((w, h) => {
    loop(w, h, ['#0a7a35', '#0f9a45']);
    g.strokeStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 2;
    g.strokeRect(10, 12, 236, 120);
    g.beginPath();
    g.moveTo(128, 12);
    g.lineTo(128, 132);
    g.arc(128, 72, 24, 0, 7);
    g.stroke();
    for (let i = 0; i < 14; i++) rondje(20 + R() * 216, 20 + R() * 104, 3.4, i % 2 ? '#e4572e' : '#f7f7ff');
    vul2('#111', 8, 6, 74, 14);
    tk('GEI 0 - 0 LEK', 45, 13, 10, 70);
  });
  sch((w, h) => {
    vul('#f4f6f8', w, h);
    vul2('#1f6feb', 0, 0, w, 20);
    for (let i = 0; i < 6; i++) {
      vul2('#cfd8e3', 14, 34 + i * 17, 90 + R() * 50, 7);
      vul2(i % 2 ? '#ffd166' : '#8ecae6', 170, 32 + i * 17, 70, 11);
    }
    tk('Mijn Dossier (kwijt)', 8, 10, 12, 200, '#fff', 700, 'left');
  });
  sch((w, h) => {
    loop(w, h, ['#7f1d1d', '#f59e0b'], 1);
    for (let i = 0; i < 3; i++) {
      vul2('#fff', 30 + i * 68, 34, 60, 74);
      tk('7' || '7', 60 + i * 68, 72, 60, 50, '#c1121f');
    }
    tk('BIJNA!', 128, 122, 24, 200, '#fff');
    tk('LEKKANAAL JACKPOT', 128, 18, 18, 230, '#fff3bf');
  });
  sch((w, h) => {
    loop(w, h, ['#111', '#2b2b2f']);
    tk('VOLGNUMMER', 128, 34, 22, 220, '#bbb');
    tk('A 847', 128, 88, 64, 220, '#ffd23f');
  });
  sch((w, h) => {
    loop(w, h, ['#0ea5e9', '#0369a1']);
    for (let i = 0; i < 18; i++) {
      const x = R() * w,
        y = R() * h,
        k = `hsl(${20 + R() * 40} 95% 58%)`;
      pad(k, () => {
        g.ellipse(x, y, 9, 5, 0, 0, 7);
        g.moveTo(x + 7, y);
        g.lineTo(x + 16, y - 6);
        g.lineTo(x + 16, y + 6);
      });
    }
  });
  sch((w, h) => {
    loop(w, h, ['#fce7f3', '#fbcfe8']);
    kop(86, 62, 26, HUID[0], HAAR[2], '#9d174d', 1);
    tk('NIEUW', 186, 52, 30, 120, '#9d174d');
    tk('nu nog glanzender', 186, 82, 13, 124, '#9d174d', 600);
  });
  // telefoons 64 x 128
  for (let i = 0; i < 16; i++)
    cel('mobiel', i * 64, 1498, 64, 128, (w, h) => {
      const q = (i * 67) % 360;
      loop(w, h, [`hsl(${q} 80% 62%)`, `hsl(${(q + 60) % 360} 75% 38%)`, `hsl(${(q + 130) % 360} 80% 24%)`], 1);
      licht(20 + R() * 30, 30 + R() * 30, 40, 'rgba(255,255,255,.45)');
      tk('12:0' + (i % 10), 32, 24, 17, 56, '#fff', 500);
      for (let r = 0; r < 4; r++)
        for (let k = 0; k < 4; k++)
          pad(`hsl(${(R() * 360) | 0} 75% ${(50 + R() * 20) | 0}%)`, () =>
            g.roundRect(6 + k * 14, 56 + r * 15 + (r === 3 ? 6 : 0), 10, 10, 3)
          );
    });
  // laptopscherm en kaartjes naast de telefoons
  for (let i = 0; i < 8; i++)
    cel('prijs', 1024 + i * 128, 1498, 128, 64, (w, h) => {
      const L = ['0,99', '2,49', '3 voor 2', '9,95', '1+1', '49,-', 'NU 5,-', '19,95'],
        k = ['#ffd23f', '#e63946', '#ffffff'][i % 3];
      vul(k, w, h);
      tk(L[i], 64, 28, 44, 116, i % 3 === 1 ? '#fff' : '#111');
      tk('zolang het duurt', 64, 54, 12, 110, i % 3 === 1 ? '#fff' : '#333', 600);
    });
  for (let i = 0; i < 8; i++)
    cel('spec', 1024 + i * 128, 1562, 128, 64, (w, h) => {
      vul('#fafafa', w, h);
      tk(
        ['Fonetel 9', 'Belding Pro', 'Hallofoon X', 'Klep 3', 'Swipe Max', 'Ringring 12', 'Tikker Mini', 'Snoerloos'][
          i
        ],
        6,
        14,
        17,
        116,
        '#111',
        900,
        'left'
      );
      for (let q = 0; q < 3; q++) vul2('#c3c8ce', 6, 28 + q * 8, 50 + R() * 30, 3);
      tk(['€ 499', '€ 879', '€ 1.099', '€ 89'][i % 4], 122, 46, 22, 60, '#d00', 900, 'right');
    });
  // bordjes 256 x 64
  const BD =
    `KASSA|1b1b1e|fff;PASKAMERS|1b1b1e|fff;SALE|c8102e|fff;UIT|0a8f3c|fff;DAMES|f4f1ea|222;HEREN|f4f1ea|222;KIDS|ffd23f|222;NIEUW|1d4ed8|fff;VERS|2f7d32|fff;2e HALVE PRIJS|ffd23f|c1121f;ALLEEN PERSONEEL|e5e5e2|333;INFORMATIE|1d3557|fff;AANBIEDING|e63946|fff;OP = OP|ff7b00|fff;RUILEN MAG|f4f1ea|222;SCHEP ZELF|c8102e|fff;TREK EEN NUMMER|c8102e|fff;GROENTE & FRUIT|2f7d32|fff;ZUIVEL|1d6fb8|fff;BROOD|8a5a2b|fff;DRANK|5b2a86|fff;SCHOONMAAK|0891b2|fff;HIER WACHTEN|1b1b1e|ffd23f;BIJNA OP|ff7b00|fff`
      .split(';')
      .map(q => q.split('|'));
  BD.forEach(([t, bg, k], i) => {
    DR['b:' + t] = null;
    cel('bord', (i % 8) * 256, 1626 + ((i / 8) | 0) * 64, 256, 64, (w, h) => {
      vul('#' + bg, w, h);
      tk(t, 128 + (t === 'UIT' ? 26 : 0), 34, 42, t === 'UIT' ? 120 : 234, '#' + k);
      if (t === 'UIT') {
        rondje(60, 16, 7, '#fff');
        g.strokeStyle = '#fff';
        g.lineWidth = 7;
        g.lineCap = 'round';
        for (const L of [
          [60, 24, 54, 40],
          [54, 40, 66, 54],
          [54, 40, 42, 52],
          [58, 28, 74, 34],
          [58, 28, 44, 34],
        ]) {
          g.beginPath();
          g.moveTo(L[0], L[1]);
          g.lineTo(L[2], L[3]);
          g.stroke();
        }
        g.strokeRect(90, 8, 1, 48);
      }
    });
    DR['b:' + t] = [DR.bord[i]];
  });
  // etiketten voor flessen en potjes 64 x 96
  for (let i = 0; i < 32; i++)
    cel(i < 16 ? 'wijn' : 'geur', i * 64, 1818, 64, 96, (w, h) => {
      if (i < 16) {
        const k = ['#f6f0e0', '#fff', '#1c1c1e', '#7a1f2b', '#e9dcc0', '#203a2f'][i % 6],
          d = ['#fff', '#f0d9a0', '#f0d9a0'][i % 3],
          l = i % 6 < 2 || i % 6 === 4;
        vul(k, w, h);
        const q = l ? '#3b1f1a' : d;
        g.strokeStyle = q;
        g.strokeRect(4, 4, 56, 88);
        pad(q, () => {
          i % 3 === 0
            ? (g.moveTo(16, 50), g.lineTo(32, 24), g.lineTo(48, 50))
            : i % 3 === 1
              ? g.arc(32, 36, 12, 0, 7)
              : g.rect(18, 26, 28, 22);
        });
        tk(['Château', 'Domein', 'Cuvée', 'Huiswijn', 'Oude', 'Jonge'][i % 6], 32, 62, 13, 52, q, 700);
        tk(
          (STAD.wijnen || ['de la Rue', 'Bord d’Eau', 'Vieux Pont', 'Clair', 'Rouge', 'Le Coin'])[(i * 5) % 6],
          32,
          76,
          11,
          52,
          q,
          600
        );
      } else {
        const q = (i * 53) % 360,
          l = i % 3;
        vul(l ? '#fbf8f3' : `hsl(${q} 35% 22%)`, w, h);
        const k = l ? `hsl(${q} 40% 30%)` : '#f3e6c8';
        tk(['LEK', 'Gein', 'POLDER', 'Sluis', 'REGEN', 'Tram'][i % 6], 32, 38, 18, 56, k, 700);
        vul2(k, 20, 52, 24, 2);
        tk('no. ' + ((i * 3) % 21), 32, 64, 11, 52, k, 500);
      }
    });
  // wereldkaart (grof maar herkenbaar) en krijtbord
  cel('wereld', 0, 1914, 268, 134, (w, h) => {
    loop(w, h, ['#bfe1ee', '#8cc5dc']);
    const V = [
      [52, 46, 40, 22, 0.3],
      [66, 88, 15, 30, 0.25],
      [140, 34, 22, 12, 0],
      [144, 78, 22, 32, 0.1],
      [196, 42, 54, 24, 0.05],
      [206, 66, 16, 14, 0.4],
      [234, 98, 18, 11, 0],
      [92, 18, 13, 10, 0],
      [34, 28, 22, 10, -0.2],
    ];
    for (const [x, y, a, b, r] of V)
      pad('#7fae5b', () => {
        for (let i = 0; i <= 24; i++) {
          const t = (i / 24) * 2 * PI,
            q = 1 + 0.16 * Math.sin(t * 5 + x) + 0.1 * Math.sin(t * 9 + y),
            X = Math.cos(t) * a * q,
            Y = Math.sin(t) * b * q;
          i
            ? g.lineTo(x + X * Math.cos(r) - Y * Math.sin(r), y + X * Math.sin(r) + Y * Math.cos(r))
            : g.moveTo(x + X * Math.cos(r) - Y * Math.sin(r), y + X * Math.sin(r) + Y * Math.cos(r));
        }
      });
    rondje(141, 33, 4, '#e11d48');
    tk('u bent hier', 141, 22, 9, 80, '#9f1239', 800);
  });
  const t = eenmalig(new T.CanvasTexture(c));
  t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8;
  return t;
}

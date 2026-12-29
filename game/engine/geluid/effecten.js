// Losse geluiden: klikken, botsen, dieren, wapens en opnamen.
import { G, lerp, clamp } from '../kern/core.js';
import { speel } from './klank.js';
import { railBel } from '../ov/railklank.js';
import { ac, wereld, nb, sqG } from './installatie.js';
import { doel, zaal, inHal, zonderKlank } from './binnenklank.js';
import { GRAS } from './audio.js';

let lastOptrekT = 0;
/** speelt een toon van f naar f2 hertz, duur t, volume v, na vertraging dl */
export const tone = (f, t, v, type = 'sine', f2 = f, dl = 0) => {
  if (!ac) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    n = ac.currentTime + dl;
  o.type = type;
  o.frequency.setValueAtTime(f, n);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), n + t);
  g.gain.setValueAtTime(0, n);
  g.gain.linearRampToValueAtTime(v, n + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, n + t);
  o.connect(g).connect(doel || wereld);
  o.start(n);
  o.stop(n + t + 0.05);
};
/** speelt een kort gefilterd ruisgeluid op frequentie f met duur t en volume v */
export const burst = (f, t, v, type = 'bandpass', q = 1, dl = 0) => {
  if (!ac) return;
  const s = ac.createBufferSource(),
    fl = ac.createBiquadFilter(),
    g = ac.createGain(),
    n = ac.currentTime + dl;
  s.buffer = nb;
  fl.type = type;
  fl.frequency.value = f;
  fl.Q.value = q;
  g.gain.setValueAtTime(v, n);
  g.gain.exponentialRampToValueAtTime(0.0001, n + t);
  s.connect(fl)
    .connect(g)
    .connect(doel || wereld);
  s.start(n, Math.random());
  s.stop(n + t + 0.05);
};
/** een schot: v sterkte, f klapkleur, t duur, laag = dreun in Hz, echo = lengte van de galm */
const schotKlank = o => {
  if (!ac) return;
  const p = 0.96 + Math.random() * 0.08;
  burst(5200, 0.012, o.v * 0.55, 'highpass', 0.7);
  burst(o.f * p, o.t, o.v * 0.95, 'bandpass', 0.55);
  burst(o.f * 2.3 * p, o.t * 0.55, o.v * 0.42, 'bandpass', 0.8, 0.002);
  burst(o.laag * 2.2, o.dreun, o.v * 0.85, 'lowpass', 0.8);
  tone(o.laag * p, o.dreun * 1.2, o.v * 0.62, 'sine', o.laag * 0.42);
  const binnen = zaal && G.droog;
  for (const [dl, v, k] of binnen
    ? [
        [0.018, 0.3, 1.4],
        [0.045, 0.22, 1.2],
        [0.09, 0.16, 1],
      ]
    : [
        [0.055, 0.11, 1],
        [0.13, 0.075, 0.8],
        [0.24, 0.045, 0.6],
      ])
    burst(o.el * k * p, o.echo * (binnen ? 0.6 : 1), o.v * v, 'lowpass', 0.6, dl);
};
export const sfx = {
  step(c, v) {
    const soft = [10, 11, 12, 13, 23].includes(c);
    burst(
      soft ? 500 : 1500 + Math.random() * 500,
      soft ? 0.1 : 0.055,
      (v > 3 ? 0.16 : 0.08) * (soft ? 0.8 : 1),
      'bandpass',
      0.8
    );
    if (!soft) burst(160, 0.05, 0.1, 'lowpass');
    if (G.wet > 0.5 && !G.droog) burst(3200, 0.08, 0.05);
    if (G.droog && !soft) inHal(() => burst(1300 + Math.random() * 400, 0.05, v > 3 ? 0.1 : 0.045));
  },
  swim() {
    burst(700, 0.35, 0.12, 'lowpass');
  },
  splash() {
    burst(900, 0.8, 0.5, 'lowpass');
    burst(3000, 0.5, 0.2, 'highpass');
  },
  hit(v) {
    burst(240, 0.28, 0.9 * v, 'lowpass');
    burst(2100, 0.18, 0.4 * v, 'bandpass', 2);
    tone(90, 0.2, 0.5 * v, 'triangle', 45);
  },
  door() {
    burst(320, 0.1, 0.4, 'lowpass');
    burst(1400, 0.04, 0.12, 'bandpass', 1, 0.05);
  },
  bell() {
    for (const d of [0, 0.13]) {
      tone(2350, 0.5, 0.09, 'sine', 2340, d);
      tone(3900, 0.3, 0.04, 'sine', 3890, d);
    }
  },
  tram(v = 1) {
    if (railBel(v)) return;
    for (const d of [0, 0.22, 0.44]) {
      tone(860, 0.5, 0.13 * v, 'sine', 850, d);
      tone(1720, 0.3, 0.05 * v, 'sine', 1700, d);
    }
  },
  horn(v = 1) {
    tone(415, 0.38, 0.13 * v, 'square', 412);
    tone(520, 0.38, 0.11 * v, 'square', 517);
  },
  flap() {
    for (let i = 0; i < 5; i++) burst(1100 + Math.random() * 500, 0.05, 0.06, 'bandpass', 1.5, i * 0.055);
  },
  gak() {
    for (const d of [0, 0.17]) {
      tone(520, 0.13, 0.1, 'sawtooth', 380, d);
      tone(780, 0.1, 0.05, 'square', 600, d);
    }
  },
  kwak() {
    tone(900, 0.16, 0.16, 'square', 1500);
    tone(1500, 0.22, 0.14, 'square', 700, 0.16);
  },
  swoosh() {
    burst(900, 0.5, 0.1, 'bandpass', 1.2);
    burst(2400, 0.35, 0.05, 'bandpass', 1.5, 0.12);
  },
  piep() {
    tone(1900, 0.09, 0.1, 'square');
    tone(2500, 0.12, 0.08, 'square', 2500, 0.1);
  },
  gong() {
    tone(784, 0.7, 0.1, 'sine', 780);
    tone(622, 0.9, 0.1, 'sine', 620, 0.28);
  },
  doorT(v = 1) {
    if (v < 0.03) return;
    for (const d of [0, 0.16, 0.32]) tone(1650, 0.1, 0.06 * v, 'square', 1650, d);
    burst(700, 0.7, 0.14 * v, 'lowpass', 1, 0.4);
    burst(1800, 0.4, 0.05 * v, 'bandpass', 1, 0.45);
  },
  squeal(v) {
    if (!sqG) return;
    sqG.gain.value = lerp(sqG.gain.value, v * 0.05, 0.2);
  },
  ok() {
    tone(660, 0.16, 0.14, 'triangle');
    tone(990, 0.28, 0.14, 'triangle', 990, 0.11);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 0.15, 'triangle', f, i * 0.12));
  },
  bad() {
    tone(300, 0.3, 0.14, 'triangle', 190);
  },
  tick() {
    tone(1250, 0.05, 0.07, 'sine');
  },
  /** drie tonen voor de omroep */ omroep() {
    inHal(() => {
      [659, 523, 784].forEach((f, i) => {
        tone(f, 0.9, 0.1, 'sine', f, i * 0.3);
        tone(f * 2, 0.5, 0.02, 'sine', f * 2, i * 0.3);
      });
    });
  },
  kassa(v = 1) {
    if (v > 0.02)
      inHal(() => {
        tone(1060, 0.075, 0.055 * v, 'square', 1060);
        if (Math.random() < 0.25) {
          burst(2600, 0.1, 0.06 * v, 'bandpass', 2, 0.5);
          burst(500, 0.12, 0.07 * v, 'lowpass', 1, 0.72);
        }
      });
  },
  schuif(v = 1) {
    if (v > 0.03)
      inHal(() => {
        burst(620, 0.75, 0.1 * v, 'lowpass');
        burst(1500, 0.55, 0.025 * v, 'bandpass', 1.4, 0.08);
      });
  },
  lift() {
    inHal(() => {
      tone(880, 0.8, 0.1, 'sine', 878);
      tone(660, 1.1, 0.1, 'sine', 658, 0.3);
    });
  },
  liftdeur() {
    inHal(() => {
      burst(420, 0.95, 0.16, 'lowpass');
      burst(1700, 0.8, 0.03, 'bandpass', 2, 0.1);
      burst(180, 0.1, 0.25, 'lowpass', 1, 0.92);
    });
  },
  knop() {
    tone(1480, 0.06, 0.06, 'triangle', 1470);
    burst(900, 0.03, 0.08);
  },
  plop() {
    tone(320, 0.11, 0.16, 'sine', 780);
  },
  tring() {
    for (const d of [0, 0.1, 0.2]) tone(2100, 0.09, 0.05, 'square', 2100, d);
  },
  shutter() {
    burst(3500, 0.03, 0.3, 'bandpass');
    burst(2600, 0.04, 0.25, 'bandpass', 1, 0.09);
  },
};
/** een koperblazer of een koe: zaagtand door een filter dat met de adem meebeweegt */
const adem = (
  f,
  t,
  v,
  { f1 = f * 0.97, f2 = f, open = 6, dicht = 3.6, op = 0.045, tril = 0.007, vol = 0.13, q = 1.2 } = {}
) => {
  if (!ac || v < 0.01) return;
  const n = ac.currentTime,
    g = ac.createGain(),
    fl = ac.createBiquadFilter(),
    tr = ac.createOscillator(),
    tg = ac.createGain();
  fl.type = 'lowpass';
  fl.Q.value = q;
  fl.frequency.setValueAtTime(f * 1.2, n);
  fl.frequency.linearRampToValueAtTime(f * open, n + op * 1.8);
  fl.frequency.linearRampToValueAtTime(f * dicht, n + t * 0.85);
  g.gain.setValueAtTime(0, n);
  g.gain.linearRampToValueAtTime(v * vol, n + op);
  g.gain.setValueAtTime(v * vol * 0.85, n + Math.max(op + 0.01, t - 0.07));
  g.gain.linearRampToValueAtTime(0, n + t + 0.03);
  tr.frequency.value = 5.4;
  tg.gain.value = f * tril;
  tr.connect(tg);
  for (const [k, w] of [
    [1, 0.55],
    [1.004, 0.35],
    [0.5, 0.16],
  ]) {
    const o = ac.createOscillator(),
      og = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f1 * k, n);
    o.frequency.exponentialRampToValueAtTime(f * k, n + op * 1.3);
    o.frequency.exponentialRampToValueAtTime(f2 * k, n + t);
    tg.connect(o.frequency);
    og.gain.value = w;
    o.connect(og).connect(fl);
    o.start(n);
    o.stop(n + t + 0.06);
  }
  fl.connect(g).connect(doel || wereld);
  tr.start(n);
  tr.stop(n + t + 0.06);
};
/** geluiden bij de geheimen (grappen.js) en de opdrachten (game.js); v = hoe dichtbij */
Object.assign(sfx, {
  bazuin(f, t, v) {
    adem(f, t, v);
  },
  koe(v = 1) {
    adem(112 + Math.random() * 18, 1.2 + Math.random() * 0.7, v, {
      f1: 92,
      f2: 98,
      open: 7.5,
      dicht: 4,
      op: 0.22,
      tril: 0.012,
      vol: 0.16,
      q: 3,
    });
  },
  botten() {
    for (let i = 0; i < 8; i++) {
      burst(1900 + Math.random() * 1500, 0.022, 0.16, 'bandpass', 7, i * 0.07 + Math.random() * 0.03);
      tone(760 + Math.random() * 380, 0.035, 0.035, 'triangle', 700, i * 0.07);
    }
  },
  monster(v = 1) {
    if (v < 0.02) return;
    tone(64, 1.9, 0.24 * v, 'sine', 47);
    tone(97, 1.4, 0.09 * v, 'triangle', 58, 0.35);
    burst(260, 1.6, 0.2 * v, 'lowpass', 1, 0.1);
    for (let i = 0; i < 12; i++)
      tone(
        170 + Math.random() * 200,
        0.09,
        0.05 * v,
        'sine',
        430 + Math.random() * 320,
        0.3 + i * 0.1 + Math.random() * 0.06
      );
  },
  belcel(v = 1) {
    if (v < 0.02) return;
    for (const b of [0, 0.62]) {
      for (let i = 0; i < 9; i++)
        tone(i % 2 ? 1180 : 1410, 0.07, 0.055 * v, 'triangle', i % 2 ? 1175 : 1405, b + i * 0.046);
      tone(1290, 0.55, 0.026 * v, 'sine', 1284, b + 0.4);
    }
  },
  hoorn() {
    burst(1300, 0.035, 0.28);
    burst(520, 0.05, 0.2, 'lowpass', 1, 0.03);
    tone(425, 0.95, 0.05, 'sine', 425, 0.16);
  },
  piepdeur(v = 1) {
    if (v > 0.03) {
      const f = 820 + Math.random() * 420;
      tone(f, 0.3, 0.02 * v, 'sawtooth', f * 1.32);
      tone(f * 2.02, 0.24, 0.008 * v, 'sawtooth', f * 2.6, 0.02);
    }
  },
  graaf(v = 1) {
    if (v > 0.03) {
      burst(430, 0.18, 0.3 * v, 'lowpass');
      burst(2100, 0.1, 0.06 * v, 'bandpass', 1, 0.06);
    }
  },
  stapje(v = 1) {
    if (v > 0.03) {
      burst(760, 0.04, 0.13 * v, 'bandpass', 1.5);
      burst(230, 0.05, 0.16 * v, 'lowpass');
    }
  },
  ritsel(v = 1) {
    burst(3400, 0.26, 0.09 * v, 'highpass', 0.7);
    burst(1500, 0.34, 0.06 * v, 'bandpass', 0.8, 0.04);
  },
  plof() {
    burst(290, 0.14, 0.3, 'lowpass');
    tone(170, 0.2, 0.18, 'sine', 62);
    tone(880, 0.42, 0.05, 'sine', 240, 0.12);
  },
  klots(v = 1) {
    burst(620, 0.24, 0.16 * v, 'lowpass');
    tone(400, 0.1, 0.05 * v, 'sine', 780, 0.05);
    tone(520, 0.08, 0.04 * v, 'sine', 900, 0.15);
  },
  klok(v = 1) {
    for (const d of [0, 1.05, 2.1])
      for (const [f, w, t] of [
        [392, 0.1, 2.4],
        [470, 0.05, 1.8],
        [784, 0.05, 1.4],
        [1176, 0.02, 0.8],
      ])
        tone(f, t, w * v, 'sine', f * 0.997, d);
  },
  blikje(v = 1) {
    tone(1500 + Math.random() * 900, 0.05, 0.035 * v, 'triangle', 1300);
    burst(3100, 0.03, 0.06 * v, 'bandpass', 5);
  },
  schraap() {
    burst(900, 0.7, 0.22, 'lowpass');
    burst(2300, 0.5, 0.05, 'bandpass', 2, 0.05);
    tone(120, 0.25, 0.16, 'triangle', 70, 0.62);
  },
  sloop(soort, v = 1) {
    const z = soort === 'lamp' || soort === 'verkeerslicht';
    burst(z ? 320 : 480, z ? 0.26 : 0.18, 0.75 * v, 'lowpass');
    burst(z ? 3200 : 1900, z ? 0.28 : 0.14, 0.45 * v, 'bandpass', 3);
    tone(z ? 185 : 320, 0.22, 0.38 * v, 'triangle', z ? 55 : 140);
    if (z) {
      for (let i = 0; i < 4; i++) tone(2400 + Math.random() * 1800, 0.12, 0.08 * v, 'sine', 1600, 0.02 + i * 0.035);
    }
  },
  countdown(go) {
    if (go) {
      tone(880, 0.38, 0.22, 'triangle', 880);
      tone(1320, 0.32, 0.12, 'sine', 1320);
    } else tone(440, 0.22, 0.18, 'triangle', 440);
  },
  checkpoint() {
    tone(740, 0.1, 0.14, 'triangle');
    tone(1110, 0.16, 0.12, 'sine', 1110, 0.055);
  },
  vuurwerk() {
    tone(520, 0.55, 0.04, 'sine', 1480);
    burst(180, 0.65, 0.38, 'lowpass', 0.8, 0.52);
    burst(2600, 0.45, 0.14, 'bandpass', 2, 0.56);
  },
  spray() {
    burst(2400, 0.42, 0.22, 'bandpass', 1.5);
    burst(4200, 0.32, 0.08, 'highpass', 1, 0.08);
  },
  knal() {
    burst(240, 0.1, 0.26, 'lowpass');
    tone(135, 0.09, 0.18, 'triangle', 55);
  },
  geiser(v = 1) {
    burst(1200, 0.5, 0.18 * v, 'bandpass', 0.9);
  },
  /** de bel van een overweg: twee metalen slagen per halve seconde, v = hoe dichtbij */ overweg(v = 1) {
    if (v < 0.03) return;
    for (const d of [0, 0.27]) {
      tone(1055, 0.26, 0.085 * v, 'triangle', 1046, d);
      tone(2637, 0.15, 0.028 * v, 'sine', 2630, d);
      tone(1480, 0.09, 0.022 * v, 'square', 1470, d);
    }
  },
  alarm() {
    for (let i = 0; i < 4; i++) {
      tone(440, 0.14, 0.1, 'square', 435, i * 0.28);
      tone(554, 0.14, 0.09, 'square', 548, i * 0.28);
    }
  },
  /** kartmodus */ kartspring() {
    tone(300, 0.1, 0.1, 'triangle', 520);
    burst(700, 0.05, 0.08);
  },
  kartlading(t) {
    const f = [0, 620, 830, 1100][t];
    tone(f, 0.13, 0.1, 'triangle', f * 1.5);
    burst(3400, 0.1, 0.06, 'bandpass', 4);
  },
  kartvlieg() {
    burst(900, 0.45, 0.14, 'bandpass', 1);
    tone(260, 0.4, 0.05, 'sine', 620);
  },
  munt() {
    tone(1320, 0.07, 0.08, 'triangle');
    tone(1980, 0.22, 0.08, 'triangle', 1980, 0.06);
  },
  kist() {
    burst(2600, 0.1, 0.2, 'highpass');
    for (let i = 0; i < 4; i++) tone(900 + i * 260, 0.1, 0.06, 'triangle', 900 + i * 260, i * 0.035);
  },
  kartraak() {
    for (let i = 0; i < 5; i++) tone(720 - i * 95, 0.1, 0.11, 'square', 500 - i * 70, i * 0.1);
    burst(420, 0.25, 0.3, 'lowpass');
  },
  turbo(k = 1) {
    burst(700, 0.55, 0.26 * k, 'bandpass', 0.8);
    burst(2400, 0.4, 0.1 * k, 'bandpass', 1.2, 0.03);
    tone(150, 0.45, 0.14 * k, 'sawtooth', 330);
  },
  /** startmotor en aanslaan */ start(zwaar) {
    for (let i = 0; i < (zwaar ? 6 : 4); i++) {
      burst(zwaar ? 300 : 520, 0.09, 0.2, 'bandpass', 2.5, 0.05 + i * 0.11);
      tone(zwaar ? 74 : 118, 0.1, 0.1, 'sawtooth', zwaar ? 88 : 142, 0.05 + i * 0.11);
    }
    burst(210, 0.3, 0.34, 'lowpass', 1, zwaar ? 0.66 : 0.5);
  },
  shift() {
    burst(420, 0.09, 0.18, 'bandpass', 1.4);
    burst(240, 0.12, 0.22, 'lowpass', 1, 0.02);
    tone(95, 0.1, 0.16, 'sawtooth', 48);
  },
  boom() {
    tone(95, 0.65, 0.65, 'sine', 24);
    burst(140, 0.85, 0.75, 'lowpass', 0.8);
    burst(850, 0.42, 0.38, 'bandpass', 1.2, 0.02);
    burst(2400, 0.28, 0.18, 'highpass', 1, 0.04);
  },
  // schoten in lagen: droge klik, klap uit de loop, dreun en de weerkaatsing tussen de huizen
  shot() {
    schotKlank({ v: 0.62, f: 1500, t: 0.085, laag: 150, dreun: 0.1, echo: 0.3, el: 700 });
  },
  smg() {
    schotKlank({ v: 0.42, f: 1900, t: 0.055, laag: 190, dreun: 0.055, echo: 0.14, el: 900 });
  },
  geweer() {
    schotKlank({ v: 0.6, f: 1250, t: 0.1, laag: 125, dreun: 0.11, echo: 0.34, el: 620 });
  },
  shotgun() {
    schotKlank({ v: 0.92, f: 760, t: 0.17, laag: 88, dreun: 0.22, echo: 0.55, el: 480 });
  },
  zwaar() {
    schotKlank({ v: 1.0, f: 900, t: 0.16, laag: 78, dreun: 0.26, echo: 0.95, el: 420 });
  },
  rpg() {
    schotKlank({ v: 0.7, f: 420, t: 0.3, laag: 70, dreun: 0.3, echo: 0.5, el: 380 });
    burst(900, 0.9, 0.26, 'bandpass', 0.6, 0.05);
    burst(2600, 0.7, 0.1, 'highpass', 0.7, 0.05);
  },
  boomKraak(d = 5) {
    const v = 1 / (1 + d * 0.04);
    for (let i = 0; i < 9; i++)
      burst(
        700 + Math.random() * 1700,
        0.03 + Math.random() * 0.04,
        0.34 * v * Math.random(),
        'bandpass',
        2.4,
        i * 0.05 + Math.random() * 0.05
      );
    burst(260, 0.5, 0.22 * v, 'lowpass', 1);
  },
  boomPlof(d = 5) {
    const v = 1 / (1 + d * 0.04);
    burst(150, 0.5, 0.75 * v, 'lowpass', 0.8);
    tone(62, 0.4, 0.4 * v, 'sine', 30);
    burst(3300, 0.9, 0.16 * v, 'highpass', 0.6);
    for (let i = 0; i < 6; i++) burst(1200 + Math.random() * 1500, 0.05, 0.16 * v, 'bandpass', 2, Math.random() * 0.4);
  },
  worp() {
    burst(900, 0.16, 0.1, 'bandpass', 0.8);
    tone(2600, 0.05, 0.04, 'triangle', 3100);
  },
  droog() {
    burst(3800, 0.018, 0.16, 'highpass', 0.8);
    tone(1700, 0.02, 0.05, 'square', 1300);
  },
  sluiter() {
    burst(3400, 0.02, 0.2, 'bandpass', 2);
    burst(1500, 0.05, 0.13, 'bandpass', 1.6, 0.06);
  },
  wapenklik(p = 1) {
    burst(2600 * p, 0.028, 0.15, 'bandpass', 2.5);
    burst(1200 * p, 0.05, 0.1, 'bandpass', 1.5, 0.045);
  },
  magazijn(n) {
    if (n === 0) {
      burst(1700, 0.04, 0.16, 'bandpass', 2);
      burst(600, 0.09, 0.11, 'bandpass', 1.2, 0.05);
    } else if (n === 1) {
      burst(1100, 0.05, 0.22, 'bandpass', 1.6);
      burst(2900, 0.03, 0.2, 'bandpass', 3, 0.04);
      burst(2100, 0.03, 0.18, 'bandpass', 2.5, 0.24);
      burst(1500, 0.05, 0.2, 'bandpass', 1.8, 0.33);
    } else {
      burst(1400, 0.035, 0.17, 'bandpass', 2);
      burst(2500, 0.03, 0.13, 'bandpass', 3, 0.03);
    }
  },
  wapenpomp(g) {
    const d = g ? 0.16 : 0.11;
    burst(1300, 0.07, 0.2, 'bandpass', 1.4);
    burst(2400, 0.035, 0.16, 'bandpass', 2.6, 0.05);
    burst(1000, 0.07, 0.22, 'bandpass', 1.4, d);
    burst(2800, 0.03, 0.19, 'bandpass', 3, d + 0.05);
  },
  huls(gr) {
    const p = 0.9 + Math.random() * 0.25;
    if (gr) {
      burst(1300 * p, 0.05, 0.05, 'bandpass', 3);
      tone(900 * p, 0.05, 0.02, 'triangle', 700);
      return;
    }
    for (const [f, v] of [
      [5200, 0.022],
      [7300, 0.014],
    ]) {
      tone(f * p, 0.16, v, 'sine', f * p * 0.985);
      tone(f * p * 1.03, 0.08, v * 0.6, 'sine', f * p, 0.1);
    }
  },
  inslag(d = 10) {
    const v = 0.22 / (1 + d * 0.06);
    burst(1500 + Math.random() * 900, 0.06, v, 'bandpass', 1.1, d / 340);
    burst(4200, 0.1, v * 0.35, 'highpass', 0.8, d / 340 + 0.02);
  },
  metaal() {
    const p = 0.85 + Math.random() * 0.4;
    burst(2300 * p, 0.035, 0.2, 'bandpass', 4);
    tone(1250 * p, 0.13, 0.045, 'triangle', 1180 * p);
    tone(2870 * p, 0.09, 0.03, 'sine', 2790 * p);
  },
  granaat() {
    tone(1900, 0.06, 0.05, 'triangle', 1750);
    burst(1500, 0.04, 0.1, 'bandpass', 3);
  },
  tik(dood) {
    tone(dood ? 740 : 1180, 0.05, 0.1, 'triangle', dood ? 520 : 1100);
  },
  /** kreun van een ondode: schorre keelklank door twee klinkerfilters, op zijn plek in de ruimte */
  kreun(d = 8, p = 0, soort = 'loper', dood = false) {
    if (!ac) return;
    const n = ac.currentTime,
      v = 0.34 / (1 + d * 0.13),
      T = dood ? 0.55 : 0.8 + Math.random() * 1.1,
      f = (soort === 'reus' ? 48 : soort === 'renner' ? 128 : 78) * (0.85 + Math.random() * 0.35),
      g = ac.createGain(),
      pn = ac.createStereoPanner(),
      lp = ac.createBiquadFilter();
    pn.pan.value = p * 0.8;
    lp.type = 'lowpass';
    lp.frequency.value = 3200 / (1 + d * 0.05);
    g.gain.setValueAtTime(0, n);
    g.gain.linearRampToValueAtTime(v, n + T * 0.25);
    g.gain.setValueAtTime(v, n + T * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, n + T);
    lp.connect(pn)
      .connect(g)
      .connect(doel || wereld);
    const F = [
      [520, 5, 1],
      [980 + Math.random() * 350, 7, 0.55],
      [2500, 6, 0.14],
    ].map(([q, Q, a]) => {
      const b = ac.createBiquadFilter(),
        k = ac.createGain();
      b.type = 'bandpass';
      b.Q.value = Q;
      b.frequency.setValueAtTime(q * 0.75, n);
      b.frequency.linearRampToValueAtTime(q * 1.15, n + T * 0.4);
      b.frequency.linearRampToValueAtTime(q * 0.7, n + T);
      k.gain.value = a * 2.4;
      b.connect(k).connect(lp);
      return b;
    });
    const o = ac.createOscillator(),
      ruw = ac.createOscillator(),
      rg = ac.createGain(),
      s = ac.createBufferSource(),
      sg = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, n);
    o.frequency.linearRampToValueAtTime(f * (dood ? 1.5 : 1.18), n + T * 0.3);
    o.frequency.exponentialRampToValueAtTime(f * 0.62, n + T);
    ruw.type = 'square';
    ruw.frequency.value = 23 + Math.random() * 14;
    rg.gain.value = f * 0.16;
    ruw.connect(rg).connect(o.frequency);
    s.buffer = nb;
    s.loop = true;
    sg.gain.value = 0.3;
    for (const b of F) {
      o.connect(b);
      s.connect(sg).connect(b);
    }
    for (const q of [o, ruw, s]) {
      q.start(n);
      q.stop(n + T + 0.05);
    }
  },
  zombie() {
    tone(88 + Math.random() * 28, 0.75, 0.18, 'sawtooth', 54);
    burst(340, 0.65, 0.14, 'bandpass', 3.2, 0.04);
  },
  hurt() {
    tone(110, 0.22, 0.45, 'triangle', 42);
    burst(260, 0.18, 0.38, 'lowpass');
  },
  ring() {
    tone(659, 0.18, 0.16, 'triangle', 880);
    tone(988, 0.28, 0.15, 'sine', 1318, 0.08);
  },
  knetter() {
    for (let i = 0; i < 3; i++) {
      const d = i * (0.045 + Math.random() * 0.05);
      burst(420 + Math.random() * 520, 0.055, 0.14, 'bandpass', 1.6, d);
      tone(120 + Math.random() * 50, 0.045, 0.07, 'sawtooth', 55, d);
    }
  },
  optrekken() {
    const now = performance.now();
    if (now - lastOptrekT < 1300) return;
    lastOptrekT = now;
    tone(920, 0.14, 0.11, 'square', 640);
    tone(920, 0.14, 0.11, 'square', 640, 0.19);
  },
  arrest() {
    tone(1420, 0.06, 0.12, 'square');
    tone(1840, 0.06, 0.1, 'square', 1840, 0.08);
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 0.12, 'triangle', f, 0.18 + i * 0.07));
  },
});
let winT = -9;
const palen = {
  lamp: ['paal', 0.85],
  verkeerslicht: ['paal', 0.95],
  bord: ['paal', 1.3],
  naam: ['paal', 1.4],
  paaltje: ['paal', 1.55],
  prullenbak: ['blik', 0.95],
  brandkraan: ['steen', 0.8],
  spul: ['hout', 1],
};
const OPNAME = {
  step(c, v) {
    const zacht = GRAS.includes(c),
      h = v > 3 ? 0.3 : 0.16;
    if (G.wet > 0.5 && !G.droog) speel('druppel', 0.1);
    return speel(
      (G.snow || 0) > 0.4 && !G.droog ? 'stapsneeuw' : zacht ? 'stapgras' : 'stapsteen',
      zacht ? h * 1.2 : h,
      { wis: 0.09 }
    );
  },
  klapVer(v, k, h) {
    return speel(k > 8 ? 'botshard' : 'bots', v, { pan: h.pan, dl: h.dl, min: 0.05 });
  },
  hit(v) {
    if (v > 0.45) speel('blik', v * 0.5, { p: 0.7, dl: 0.06, min: 0.1 });
    return speel(v > 0.55 ? 'botshard' : 'bots', Math.min(1, 0.25 + v * 0.8), { duik: v > 0.55 ? 0.25 : 0, min: 0.09 });
  },
  door() {
    return speel('autodeur', 0.55);
  },
  splash() {
    return speel('plons', 0.8, { min: 0.2 });
  },
  boom(h = { d: 0, pan: 0, dl: 0 }, v = 1) {
    if (
      !speel(h.d < 90 ? 'knal' : 'donder', Math.max(0.05, v), {
        duik: v > 0.3 ? 0.7 : 0,
        min: 0.08,
        dl: h.dl,
        pan: h.pan,
        p: h.d < 90 ? 1 - h.d * 0.003 : 0.8,
      })
    )
      return false;
    if (h.d < 60) {
      speel('blik', 0.5 * v, { dl: h.dl + 0.55 + Math.random() * 0.3, pan: h.pan, p: 0.8 });
      speel('glas', 0.4 * v, { dl: h.dl + 0.8 + Math.random() * 0.4, pan: h.pan });
      speel('donder', 0.35 * v, { dl: h.dl + 0.12, p: 0.7 });
    }
    return true;
  },
  donder(v = 1) {
    return speel('donder', 0.9 * v, { duik: 0.8 });
  },
  swoosh() {
    return speel('gooi', 0.5);
  },
  worp() {
    return speel('zwaai', 0.5);
  },
  hurt() {
    return speel('klap', 0.75, { p: 0.9 });
  },
  zwaai() {
    return speel('zwaai', 0.55);
  },
  klap(v = 1) {
    return speel('klap', 0.8 * v);
  },
  drab(d = 5) {
    return speel('drab', 0.8 / (1 + d * 0.06));
  },
  ok() {
    return speel('goed', 0.42, { wis: 0 });
  },
  bad() {
    return speel('fout', 0.42, { wis: 0 });
  },
  tick() {
    return speel('rol', 0.3, { wis: 0.03, min: 0.02 });
  },
  knop() {
    return speel('knop', 0.4);
  },
  menu() {
    return speel('kies', 0.22, { wis: 0.02 });
  },
  shutter: null,
  win() {
    const n = performance.now() / 1000,
      kort = n - winT < 6;
    winT = n;
    return speel(kort ? 'klaar' : 'gewonnen', 0.62, { wis: 0, duik: kort ? 1.2 : 2.6 });
  },
  klaar() {
    return speel('klaar', 0.5, { wis: 0, duik: 1 });
  },
  record() {
    return speel('record', 0.5, { wis: 0, duik: 1 });
  },
  verloren() {
    return speel('verloren', 0.62, { wis: 0, duik: 2.8 });
  },
  klaroen() {
    return speel('ronde', 0.7, { wis: 0, duik: 2 });
  },
  golf() {
    return speel('golf', 0.9, { wis: 0, duik: 2.4 });
  },
  rust() {
    return speel('rust', 0.5, { wis: 0, duik: 2 });
  },
  countdown(go) {
    return speel(go ? 'start' : 'tel', go ? 0.75 : 0.6, { wis: 0, duik: 0.5 });
  },
  checkpoint() {
    return speel('blij', 0.5, { wis: 0 });
  },
  arrest() {
    speel('grendel', 0.6);
    speel('grendel', 0.5, { dl: 0.16, min: 0, p: 1.15 });
    return speel('klaar', 0.55, { wis: 0, dl: 0.3, duik: 1.4 });
  },
  kist() {
    return speel('kist', 0.6, { wis: 0.02 });
  },
  munt() {
    return speel('munt', 0.34, { wis: 0 });
  },
  kartraak() {
    return speel('tol', 0.6, { wis: 0.03 });
  },
  kartspring() {
    return speel('spring', 0.42);
  },
  landing(v = 1) {
    return speel('landing', 0.5 * v);
  },
  kartvlieg() {
    return speel('suis', 0.5);
  },
  kartlading(t) {
    return speel('lading' + clamp(t, 1, 3), 0.42, { wis: 0 });
  },
  turbo(k = 1) {
    return speel('turbo', Math.min(0.8, 0.55 * k), { p: 0.92 + k * 0.1 });
  },
  gekregen() {
    return speel('gekregen', 0.45, { wis: 0 });
  },
  klein() {
    return speel('klein', 0.5);
  },
  klots(v = 1) {
    return speel('zacht', 0.5 * v);
  },
  inslag(d = 10) {
    return speel('steen', 0.42 / (1 + d * 0.06), { p: 1.3, dl: d / 340 });
  },
  metaal() {
    return speel('blik', 0.32, { p: 1.5 });
  },
  glas(v = 1) {
    return speel('glas', 0.7 * v);
  },
  knal() {
    return speel('klap', 0.5);
  },
};
Object.assign(sfx, {
  zwaai() {},
  klap() {},
  drab() {},
  menu() {},
  klaar() {
    sfx.checkpoint();
  },
  record() {
    sfx.ok();
  },
  verloren() {},
  klaroen: null,
  golf() {},
  rust() {},
  landing() {},
  gekregen() {
    sfx.ok();
  },
  klein() {},
  glas() {},
  ...sfx,
});
for (const k in OPNAME)
  if (OPNAME[k]) {
    const oud = sfx[k],
      nieuw = OPNAME[k];
    sfx[k] = (...a) => {
      if (ac && !nieuw(...a)) (oud || (k === 'klaroen' ? sfx.checkpoint : null))?.call(sfx, ...a);
    };
  }
{
  const oud = sfx.sloop;
  sfx.sloop = (soort, v = 1) => {
    const q = palen[soort] || ['hout', 1];
    if (!ac) return;
    if (!speel(q[0], Math.min(1, 0.75 * v), { p: q[1], duik: v > 0.6 ? 0.2 : 0 })) oud.call(sfx, soort, v);
  };
  const mag = sfx.magazijn;
  sfx.magazijn = n => {
    mag.call(sfx, n);
    speel(n === 1 ? 'grendel' : 'klik', 0.3);
  };
}
// ---------- seintjes van het spel zelf horen niet bij de plek waar je staat
for (const k of 'ok bad tick knop menu win klaar record verloren klaroen golf rust countdown checkpoint munt gekregen kartlading tik'.split(
  ' '
))
  if (sfx[k]) {
    const oud = sfx[k];
    sfx[k] = (...a) => zonderKlank(() => oud.call(sfx, ...a));
  }

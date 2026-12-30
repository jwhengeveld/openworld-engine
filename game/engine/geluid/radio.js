// Autoradio met zelfgemaakte muziek: elke zender is een klein muziekprogramma, live gespeeld met WebAudio.
let ac = null,
  out = null,
  nb = null,
  flt,
  next = 0,
  st = 0,
  cur = -1,
  dj = 0,
  onTxt = () => {};
/** zoveel seconden muziek staat er klaar: een beeld dat even blijft hangen laat dan geen gat vallen */
export const VOORUIT = 0.7;
const N = n => 440 * 2 ** ((n - 69) / 12),
  pick = a => a[(Math.random() * a.length) | 0];
const R = [
  {
    n: 'Radio Rotonde',
    bpm: 124,
    dj: [
      'Rij je nog? Dan zit je goed. Eerste, tweede of derde afslag: wij draaien door',
      'Het verkeer: er staat één auto stil. Dat is Gerrit. Gerrit zoekt zijn bril',
      'Dit nummer gaat ook in rondjes',
      'Weerbericht: boven de rotonde hangt een rotonde wolken',
    ],
    f(s, t, b) {
      const C = [
        [45, 57, 60, 64],
        [41, 57, 60, 65],
        [48, 55, 60, 64],
        [43, 55, 59, 62],
      ][(s >> 4) & 3];
      if (s % 4 === 0) kick(t, 0.5);
      if (s % 4 === 2) hat(t, 0.1, 0.06);
      hat(t, 0.035, 0.025);
      if (s % 8 === 4) clap(t, 0.16);
      if (s % 4 !== 0) note(C[0] - (s % 8 > 4 ? 0 : 0), t, b * 0.8, 0.17, 'sawtooth', 420);
      if ([0, 3, 6, 10, 13].includes(s % 16))
        for (const n of C.slice(1)) note(n + 12, t, b * 1.1, 0.035, 'sawtooth', 1900);
      if (s % 64 > 31)
        note([76, 72, 69, 72, 76, 79, 76, 72][(s >> 1) % 8], t, b * 0.8, s % 2 ? 0 : 0.05, 'square', 2600);
    },
  },
  {
    n: 'Geinstad FM',
    bpm: 132,
    dj: [
      'Meezingen met de buurvrouw! Tekst: la la la beton, la la la balkon',
      'Deze is voor Henk van de derde galerij: je was hangt nog buiten',
      'De polonaise begint bij de fietsenstalling en eindigt bij de fysio',
      'Gefeliciteerd aan iedereen die vandaag niet jarig is',
    ],
    f(s, t, b) {
      const ch = [
        [48, 64, 67, 72],
        [48, 64, 67, 72],
        [43, 62, 67, 71],
        [48, 64, 67, 72],
        [53, 65, 69, 72],
        [48, 64, 67, 72],
        [43, 62, 65, 71],
        [48, 64, 67, 72],
      ][(s >> 4) & 7];
      if (s % 4 === 0) {
        kick(t, 0.32);
        note(s % 8 ? ch[0] - 5 : ch[0], t, b * 2, 0.24, 'triangle', 500);
      }
      if (s % 4 === 2) {
        snare(t, 0.09);
        for (const n of ch.slice(1)) note(n, t, b * 1.2, 0.055, 'square', 1500);
      }
      const m = [
        79, 0, 79, 76, 79, 0, 84, 0, 83, 0, 81, 79, 76, 0, 0, 0, 79, 0, 79, 77, 74, 0, 77, 0, 76, 0, 74, 76, 72, 0, 0,
        0,
      ];
      const k = m[(s >> 1) % 32];
      if (k && !(s & 1)) {
        note(k, t, b * 2.1, 0.075, 'sawtooth', 2200, 6);
        note(k - 12, t, b * 2, 0.035, 'square', 1500, 6);
      }
    },
  },
  {
    n: 'Polderbeat',
    bpm: 78,
    dj: [
      'Zet de verwarming op negentien. Adem in. Adem uit. Dat was de gasrekening',
      'Beats om je belastingaangifte bij uit te stellen',
      'Je luistert naar regen op een golfplaten dak, met drums',
    ],
    f(s, t, b) {
      const C = [
          [50, 65, 69, 72, 76],
          [43, 65, 71, 74, 76],
          [48, 64, 67, 71, 74],
          [45, 64, 67, 72, 76],
        ][(s >> 4) & 3],
        sw = s & 1 ? b * 0.22 : 0;
      t += sw;
      if (s % 16 === 0 || s % 16 === 7 || s % 16 === 10) kick(t, 0.42);
      if (s % 8 === 4) snare(t, 0.13);
      if (s % 2 === 0) hat(t, 0.05, 0.04);
      if (s % 16 === 0 || s % 16 === 9) for (const n of C.slice(1)) note(n, t, b * 6, 0.045, 'triangle', 900, 2);
      if (s % 4 === 0) note(C[0], t, b * 3, 0.22, 'sine', 400);
      if (Math.random() < 0.22) note(pick(C.slice(2)) + 12, t, b * 3, 0.035, 'sine', 2400);
      if (s % 4 === 0) crackle(t);
    },
  },
  {
    n: 'Jazz aan het water',
    bpm: 104,
    dj: [
      'En dat was een solo van acht minuten over een sluisdeur',
      'De bassist heeft vier snaren en nul haast',
      'Ssst. De eenden luisteren ook',
    ],
    f(s, t, b) {
      if (s & 1) t += b * 0.32;
      const c = (s >> 4) & 3,
        root = [50, 43, 48, 45][c],
        W = [
          [0, 3, 7, 10],
          [0, 4, 7, 10],
          [0, 4, 7, 11],
          [0, 3, 7, 10],
        ][c];
      if (s % 4 === 0) note(root + W[(s >> 2) & 3] - 12 + 12, t, b * 3.6, 0.24, 'triangle', 520);
      if (s % 8 === 4) hat(t, 0.08, 0.05);
      if (s % 4 === 0 || s % 8 === 7) hat(t, 0.05, 0.16);
      if (s % 16 === 3 || s % 16 === 10) for (const w of W) note(root + 12 + w, t, b * 1.6, 0.035, 'triangle', 1600);
      if (Math.random() < 0.42)
        note(
          root + 24 + pick(W) + (Math.random() < 0.2 ? 2 : 0),
          t,
          b * (1 + Math.random() * 2.4),
          0.06,
          'sawtooth',
          1300,
          5
        );
    },
  },
];

const env = (g, t, v, d) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
};
function note(n, t, d, v, type, cut, vib = 0) {
  if (!v) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    f = ac.createBiquadFilter();
  o.type = type;
  o.frequency.value = N(n);
  f.type = 'lowpass';
  f.frequency.value = cut;
  if (vib) {
    const l = ac.createOscillator(),
      lg = ac.createGain();
    l.frequency.value = 5.6;
    lg.gain.value = vib;
    l.connect(lg).connect(o.detune ? o.detune : o.frequency);
    lg.gain.value = vib * 3;
    l.start(t);
    l.stop(t + d + 0.05);
  }
  env(g, t, v, d);
  o.connect(f).connect(g).connect(flt);
  o.start(t);
  o.stop(t + d + 0.05);
}
function kick(t, v) {
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.frequency.setValueAtTime(130, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
  env(g, t, v, 0.24);
  o.connect(g).connect(flt);
  o.start(t);
  o.stop(t + 0.3);
}
function nz(t, v, d, ft, fq) {
  const s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = nb;
  f.type = ft;
  f.frequency.value = fq;
  env(g, t, v, d);
  s.connect(f).connect(g).connect(flt);
  s.start(t, Math.random());
  s.stop(t + d + 0.05);
}
const hat = (t, v, d) => nz(t, v, d, 'highpass', 7500),
  snare = (t, v) => {
    nz(t, v, 0.16, 'bandpass', 1900);
    note(50, t, 0.1, v * 0.6, 'triangle', 900);
  },
  clap = (t, v) => {
    for (const d of [0, 0.012, 0.026]) nz(t + d, v * 0.7, 0.1, 'bandpass', 1500);
  },
  crackle = t => {
    for (let i = 0; i < 3; i++) nz(t + Math.random() * 0.7, 0.05, 0.006, 'highpass', 3000);
  };
/** sluit de radio aan op het geluidssysteem, met ruisbuffer en functie voor de zendertekst */
export function attach(ctx, dest, noise, cb) {
  ac = ctx;
  nb = noise;
  onTxt = cb;
  out = ac.createGain();
  out.gain.value = 0;
  flt = ac.createBiquadFilter();
  flt.type = 'peaking';
  flt.frequency.value = 900;
  flt.gain.value = 2;
  flt.connect(out).connect(dest);
}
/** geeft het nummer van de huidige zender, -1 als de radio uit staat */
export const station = () => cur;
/** zet de radio op zender i, voorbij de laatste gaat hij uit */
export function tune(i) {
  cur = i >= R.length ? -1 : i;
  st = 0;
  next = 0;
  dj = 6;
  if (out) out.gain.value = 0; // wat er van de vorige zender nog klaarstaat hoor je zo niet
  onTxt(cur < 0 ? null : R[cur].n, cur < 0 ? '' : pick(R[cur].dj));
  return cur;
}
/** on: hoort de speler de radio nu; far: gedempt, van buiten */
export function playRadio(dt, on) {
  if (!ac || !out) return;
  const v = on && cur >= 0 ? 0.42 : 0;
  out.gain.value += (v - out.gain.value) * Math.min(1, dt * 5);
  if (cur < 0 || !on) {
    next = 0;
    return;
  }
  const r = R[cur],
    b = 60 / r.bpm / 4,
    n = ac.currentTime;
  if (next < n) next = n + 0.06;
  while (next < n + VOORUIT) {
    r.f(st++, next, b);
    next += b;
  }
  dj -= dt;
  if (dj < 0) {
    dj = 24 + Math.random() * 20;
    onTxt(r.n, pick(r.dj));
  }
}

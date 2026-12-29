// Hoe het binnen klinkt: galm van de ruimte en een muziekje in de winkel.
import { lerp, G, clamp } from '../kern/core.js';
import { ac, dak, fx, loop, out } from './installatie.js';
import { inside } from '../wereld/shops.js';
import { tone, burst, sfx } from './effecten.js';

export let doel, zaal, pratG, rolG, dakG, liftG;
/** geluid dat door de hal galmt */
export const inHal = f => {
  if (!zaal) return;
  naarBus(inside.on ? doel : zaal, f); /* in een winkel of huis galmt de kamer zelf, zie omgevingsklank.js */
};
const naarBus = (bus, f) => {
  const oud = doel;
  doel = bus;
  try {
    f();
  } finally {
    doel = oud;
  }
};
/** geluid van de bediening: zonder echo en galm */
export const zonderKlank = f => naarBus(out, f);
/** los geluid van buiten: gaat met de straat mee, dus dof als je binnen bent */
export const opStraat = f => naarBus(fx, f);
/** de klank van de overdekte gangen: galm, geroezemoes, roltrap, regen op glas */
export function binnenklank() {
  zaal = ac.createGain();
  const n = (ac.sampleRate * 1.9) | 0,
    b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      l = lerp(Math.random() * 2 - 1, l, 0.35 + 0.5 * t);
      d[i] = l * (1 - t) ** 3.2 * (i < 700 ? i / 700 : 1);
    }
  }
  const k = ac.createConvolver();
  k.buffer = b;
  const na = ac.createGain(),
    dr = ac.createGain();
  na.gain.value = 0.55;
  dr.gain.value = 0.7;
  zaal.connect(k).connect(na).connect(dak);
  zaal.connect(dr).connect(dak);
  [rolG] = loop('lowpass', 150, 1.2, zaal);
  [dakG] = loop('lowpass', 640, 0.5, dak);
  [liftG] = loop('lowpass', 105, 3, dak);
  try {
    // geroezemoes: een stuk of twintig stemmen die net niet te verstaan zijn
    const D = 11,
      R = 22050,
      oc = new OfflineAudioContext(1, D * R, R),
      uit = oc.createGain();
    uit.connect(oc.destination);
    const nz = oc.createBuffer(1, R, R),
      nd = nz.getChannelData(0);
    for (let i = 0; i < R; i++) nd[i] = Math.random() * 2 - 1;
    for (let v = 0; v < 20; v++) {
      const vr = v % 5 < 3,
        f0 = vr ? 175 + Math.random() * 70 : 95 + Math.random() * 45,
        o = oc.createOscillator(),
        g = oc.createGain(),
        a = oc.createBiquadFilter(),
        c = oc.createBiquadFilter(),
        e = oc.createGain();
      o.type = 'sawtooth';
      a.type = c.type = 'bandpass';
      a.Q.value = 6;
      c.Q.value = 9;
      e.gain.value = 0.55;
      g.gain.value = 0;
      o.connect(a).connect(g);
      o.connect(c).connect(e).connect(g);
      g.connect(uit);
      let t = 0.1 + Math.random() * 2.5;
      const hard = 0.1 + Math.random() * 0.16;
      while (t < D - 0.6) {
        const m = (3 + Math.random() * 9) | 0;
        for (let q = 0; q < m && t < D - 0.4; q++) {
          const d = 0.11 + Math.random() * 0.15,
            f1 = 320 + Math.random() * 480,
            f2 = 900 + Math.random() * 1500;
          o.frequency.setValueAtTime(f0 * (1.12 - (q / m) * 0.22 + Math.random() * 0.08), t);
          a.frequency.setTargetAtTime(f1, t, 0.03);
          c.frequency.setTargetAtTime(f2, t, 0.03);
          g.gain.setTargetAtTime(hard * (0.6 + Math.random() * 0.4), t, 0.02);
          g.gain.setTargetAtTime(hard * 0.12, t + d * 0.72, 0.025);
          t += d;
        }
        g.gain.setTargetAtTime(0, t, 0.05);
        t += 0.5 + Math.random() * 3;
      }
      g.gain.setTargetAtTime(0, D - 0.3, 0.05);
      o.start();
      o.stop(D);
    }
    for (let i = 0; i < 60; i++) {
      const q = oc.createBufferSource(),
        fl = oc.createBiquadFilter(),
        g = oc.createGain(),
        t = 0.2 + Math.random() * (D - 1);
      q.buffer = nz;
      fl.type = 'highpass';
      fl.frequency.value = 3200;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.02, t + 0.02);
      g.gain.linearRampToValueAtTime(0, t + 0.09);
      q.connect(fl).connect(g).connect(uit);
      q.start(t, Math.random() * 0.5, 0.12);
    }
    oc.startRendering().then(b => {
      const s = ac.createBufferSource();
      s.buffer = b;
      s.loop = true;
      const fl = ac.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.value = 2100;
      pratG = ac.createGain();
      pratG.gain.value = 0;
      s.connect(fl).connect(pratG).connect(zaal);
      s.start();
      const s2 = ac.createBufferSource();
      s2.buffer = b;
      s2.loop = true;
      s2.playbackRate.value = 0.91;
      s2.connect(fl);
      s2.start(0, D / 2);
    });
  } catch {}
}
// ---- achtergrondmuziek: een eigen deuntje, in de hal zacht en ver weg, in de lift pal boven je hoofd
const AK = [
    [41, 57, 60, 64, 67],
    [38, 57, 60, 65, 69],
    [43, 58, 62, 65, 69],
    [36, 58, 62, 64, 69],
    [45, 55, 60, 64, 67],
    [38, 54, 60, 64, 69],
    [43, 58, 62, 65, 70],
    [36, 58, 60, 64, 67],
  ],
  WIJS =
    '72.7.. 74.72.6967.. |69..72.. 77.76.74.72.. |74..70.. 74.77.. 74.72.70|67....69.70.72.. 69..|76.. 72.. 79.. 76.74.72|78..74..69....72..74.. |77.. 74..70.. 74.72.. 70|72......67.. 65.. 64....'
      .split('|')
      .map(r => {
        const m = r.match(/\d\d|\./g) || [];
        return Array.from({ length: 16 }, (_, i) => (m[i] && m[i] !== '.' ? +m[i] : 0));
      }),
  HZ = m => 440 * 2 ** ((m - 69) / 12);
let mk = 0,
  mt = 0,
  mv = 0,
  mb;
function deuntje(dt, vol, lift) {
  if (!mb) {
    mb = ac.createGain();
    mb.gain.value = 0;
    const fl = ac.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = 2600;
    fl.connect(mb);
    mb.connect(zaal);
    mb.in = fl;
  }
  mv = lerp(mv, vol, Math.min(1, dt * 1.6));
  mb.gain.value = mv;
  if (mv < 0.004) {
    mt = 0;
    return;
  }
  const n = ac.currentTime,
    b = 60 / (lift ? 112 : 96) / 4;
  if (mt < n) mt = n + 0.06;
  doel = mb.in;
  while (mt < n + 0.25) {
    const s = mk % 16,
      A = AK[(mk >> 4) % 8],
      d = mt - n,
      w = WIJS[(mk >> 4) % 8][s];
    if (s === 0 || s === 6 || s === 10)
      tone(HZ(A[0] + (s === 10 ? 7 : 0)), 0.42, 0.2, 'triangle', HZ(A[0] + (s === 10 ? 7 : 0)), d);
    if (s === 0 || s === 3 || s === 7 || s === 10)
      for (let i = 1; i < 5; i++) {
        tone(HZ(A[i]), s ? 0.34 : 0.8, 0.045, 'sine', HZ(A[i]), d + i * 0.006);
        tone(HZ(A[i]) * 2, 0.16, 0.012, 'sine', HZ(A[i]) * 2, d + i * 0.006);
      }
    if (s % 2 === 0) burst(6200, 0.045, s % 4 === 2 ? 0.035 : 0.016, 'bandpass', 0.8, d);
    if (w && (lift || (mk >> 7) % 2)) {
      tone(HZ(w), 0.36, 0.075, 'sine', HZ(w), d);
      tone(HZ(w) * 2, 0.22, 0.02, 'triangle', HZ(w) * 2, d);
      tone(HZ(w) * 1.004, 0.36, 0.03, 'sine', HZ(w) * 1.004, d + 0.02);
    }
    mk++;
    mt += b;
  }
  doel = null;
}
let kasT = 4;
const ROL = [
  [-198, -112.4],
  [-170.6, -112.3],
  [-184.35, -118.6],
];
/** geluid onder het dak: hoe meer mensen in de buurt, hoe meer gepraat */
export function binnen(dt, pl, hal) {
  if (!zaal) return;
  const k = Math.min(1, dt * 3),
    S = (g, v) => {
      if (g) g.gain.value = lerp(g.gain.value, v, k);
    },
    druk = G.halDruk || 0,
    open = G.halOpen ?? 1;
  S(pratG, hal * clamp(druk / 16, 0, 1) * 0.34);
  let r = 99;
  for (const q of ROL) r = Math.min(r, Math.hypot(q[0] - G.eye.x, q[1] - G.eye.z));
  S(rolG, hal * clamp(1.15 - r / 17, 0, 1) * 0.5);
  S(liftG, G.liftV ? 0.5 : 0);
  deuntje(dt, pl.lift ? 0.85 : hal * open * 0.16, !!pl.lift);
  if (hal > 0.5 && open && (kasT -= dt) < 0) {
    kasT = 1.2 + Math.random() * 6;
    if (druk > 1) sfx.kassa(0.25 + Math.random() * 0.5);
  }
}

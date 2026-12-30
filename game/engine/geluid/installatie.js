// De geluidsinstallatie: kanalen, galm, dempen en wakker worden na de eerste aanraking.
import { G } from '../kern/core.js';
import { maakVoorbij } from './voorbij.js';
import { maakMotor } from './motor.js';
import { initKlank, lus } from './klank.js';
import { maakRail } from '../ov/railklank.js';
import { attach } from './radio.js';
import { binnenklank } from './binnenklank.js';
import { maakOmgeving } from './omgevingsklank.js';

export let klinkG,
  klinkF,
  bandG,
  bandF,
  gierG,
  ac,
  out,
  fx,
  wereld,
  lucht,
  dak,
  nb,
  eng,
  eg,
  ef,
  e2,
  rainG,
  regenDof,
  windG,
  humG,
  tyreG,
  tyreF,
  roadG,
  sqG,
  sirO,
  sirG,
  sirF,
  nitroG,
  nitroO,
  nitroOG,
  turboO,
  turboG,
  rotorG,
  rotorBodyO,
  rotorBodyG,
  jetWhineO,
  jetWhineG,
  jetRoarG,
  jetRoarF;
const noise = () => {
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
    d = b.getChannelData(0);
  let l = 0;
  for (let i = 0; i < d.length; i++) {
    l = l * 0.02 + (Math.random() * 2 - 1) * 0.98;
    d[i] = l;
  }
  return b;
};
/** start doorlopende ruis door een filter en geeft volumeknop en filter terug */
export const loop = (type, f, q = 0.7, uit = fx) => {
  const s = ac.createBufferSource();
  s.buffer = nb;
  s.loop = true;
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = f;
  fl.Q.value = q;
  const g = ac.createGain();
  g.gain.value = 0;
  s.connect(fl).connect(g).connect(uit);
  s.start();
  return [g, fl];
};
const maakRotorBuf = () => {
  const sr = ac.sampleRate,
    len = Math.floor(sr * 1.6),
    b = ac.createBuffer(1, len, sr),
    d = b.getChannelData(0),
    slaps = 64,
    per = len / slaps;
  for (let i = 0; i < len; i++) {
    const p = (i % per) / per;
    const env = Math.exp(-p * 9) * (p < 0.08 ? p / 0.08 : 1);
    d[i] = (Math.random() * 2 - 1) * env * 0.7 + Math.sin(p * Math.PI * 2) * env * 0.4;
  }
  return b;
};
/** bouwt bij de eerste keer de hele geluidsinstallatie, daarna alleen weer wakker maken */
export function initAudio() {
  if (ac) {
    ac.resume?.().catch?.(() => {});
    return;
  }
  try {
    /* een telefoon hapert weleens: met een ruimere voorraad geluid hoor je dat niet. Een computer houdt de kortste vertraging */
    ac = new (window.AudioContext || window.webkitAudioContext)(
      G.mobile && !globalThis.NG_SWITCH ? { latencyHint: 0.085 } : {}
    );
  } catch {
    return;
  }
  out = ac.createGain();
  out.gain.value = G.set.vol;
  const cp1 = ac.createDynamicsCompressor();
  cp1.threshold.value = -18;
  cp1.knee.value = 18;
  cp1.ratio.value = 2.5;
  cp1.attack.value = 0.008;
  cp1.release.value = 0.14;
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -2;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.002;
  lim.release.value = 0.06;
  out.connect(cp1).connect(lim).connect(ac.destination);
  /* alles in de stad loopt langs wereld: droog door naar out, en van daaruit ook de echo en de galm van de plek in. Muziek, radio en bediening gaan rechtstreeks naar out */
  wereld = ac.createGain();
  wereld.connect(out);
  /* alles wat blijft doorklinken loopt langs een van deze drie, zodat het in het menu dicht kan: fx = de straat, lucht = regen, wind en stadsruis (zonder echo), dak = wat al binnen is */
  fx = ac.createGain();
  lucht = ac.createGain();
  dak = ac.createGain();
  dak.connect(out);
  /* de muur tussen buiten en de luisteraar; buiten staat hij wagenwijd open */
  const muur = (van, naar) => {
    const f = ac.createBiquadFilter(),
      g = ac.createGain();
    f.type = 'lowpass';
    f.frequency.value = 18000;
    f.Q.value = -3;
    van.connect(f).connect(g).connect(naar);
    return [f, g];
  };
  maakOmgeving(ac, wereld, out, muur(fx, wereld), muur(lucht, out));
  nb = noise();
  attach(ac, out, nb, (n, t) => G.radioTxt?.(n, t));
  maakMotor(ac, fx);
  maakRail(ac, fx);
  maakVoorbij(ac, fx, nb);
  initKlank(ac, out, wereld);
  [klinkG, klinkF] = loop('bandpass', 90, 2.2);
  [bandG, bandF] = loop('bandpass', 1500, 9);
  [gierG] = loop('highpass', 2600, 0.6);
  /* binnen en onder een dak wordt de regen dof: audio.js schuift dit filter */
  regenDof = ac.createBiquadFilter();
  regenDof.type = 'lowpass';
  regenDof.frequency.value = 14000;
  regenDof.connect(lucht);
  [rainG] = loop('highpass', 1800, 0.7, regenDof);
  [windG] = loop('bandpass', 380, 0.5, lucht);
  [humG] = loop('lowpass', 210, 0.7, lucht);
  [roadG] = loop('lowpass', 700);
  [tyreG, tyreF] = loop('bandpass', 950, 5);
  [sqG] = loop('bandpass', 3100, 22);
  binnenklank();
  eng = ac.createOscillator();
  eng.type = 'sawtooth';
  e2 = ac.createOscillator();
  e2.type = 'square';
  ef = ac.createBiquadFilter();
  ef.type = 'lowpass';
  ef.frequency.value = 300;
  eg = ac.createGain();
  eg.gain.value = 0;
  const h = ac.createGain();
  h.gain.value = 0.35;
  eng.connect(ef);
  e2.connect(h).connect(ef);
  ef.connect(eg).connect(fx);
  eng.start();
  e2.start();
  // helikopterrotor (64-blad buffer + 52 Hz lichaamstoon)
  const rs = ac.createBufferSource();
  rs.buffer = maakRotorBuf();
  rs.loop = true;
  const rfl = ac.createBiquadFilter();
  rfl.type = 'lowpass';
  rfl.frequency.value = 420;
  rotorG = ac.createGain();
  rotorG.gain.value = 0;
  rs.connect(rfl).connect(rotorG).connect(fx);
  rs.start();
  rotorBodyO = ac.createOscillator();
  rotorBodyO.type = 'triangle';
  rotorBodyO.frequency.value = 52;
  rotorBodyG = ac.createGain();
  rotorBodyG.gain.value = 0;
  rotorBodyO.connect(rotorBodyG).connect(fx);
  rotorBodyO.start();
  // extra straaljagerlagen (compressor-huil & naverbrander-ruis)
  jetWhineO = ac.createOscillator();
  jetWhineO.type = 'sine';
  jetWhineO.frequency.value = 1450;
  jetWhineG = ac.createGain();
  jetWhineG.gain.value = 0;
  jetWhineO.connect(jetWhineG).connect(fx);
  jetWhineO.start();
  [jetRoarG, jetRoarF] = loop('bandpass', 280, 0.8);
  // officiële Nederlandse tweetonige politiesirene (Regeling optische en geluidssignalen 2009: 375 Hz & 500 Hz)
  sirO = ac.createOscillator();
  sirO.type = 'sawtooth';
  sirF = ac.createBiquadFilter();
  sirF.type = 'bandpass';
  sirF.frequency.value = 900;
  sirF.Q.value = 1.4;
  sirG = ac.createGain();
  sirG.gain.value = 0;
  sirO.connect(sirF).connect(sirG).connect(fx);
  sirO.start();
  [nitroG] = loop('bandpass', 1100, 1.4);
  nitroO = ac.createOscillator();
  nitroO.type = 'sine';
  nitroO.frequency.value = 180;
  nitroOG = ac.createGain();
  nitroOG.gain.value = 0;
  nitroO.connect(nitroOG).connect(fx);
  nitroO.start();
  turboO = ac.createOscillator();
  turboO.type = 'sine';
  turboO.frequency.value = 1100;
  turboG = ac.createGain();
  turboG.gain.value = 0;
  turboO.connect(turboG).connect(fx);
  turboO.start();
  ac.resume?.().catch?.(() => {});
}
/** in het menu: motor, sirene, regen en ander doorlopend geluid dicht; muziek en menutikken blijven. Na het sluiten zet updateAudio de rest weer goed */
export function demp(aan) {
  if (!fx) return;
  for (const g of [fx, lucht, dak]) g.gain.setTargetAtTime(aan ? 0 : 1, ac.currentTime, 0.05);
  if (aan) lus('nitrolus', 0);
}
/** een browser start geluid pas na een tik of toets, en iOS kan het onderbreken: bij elke aanraking opnieuw proberen zolang het niet loopt */
const wek = () => {
  if (ac && ac.state !== 'running') ac.resume?.().catch?.(() => {});
};
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown'])
  addEventListener(e, wek, { capture: true, passive: true });
G.wekGeluid = wek;

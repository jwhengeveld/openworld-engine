// Motorgeluid: elke cilinder ontsteekt apart en klinkt door een uitlaat met een echte lengte. Alles wordt berekend, er is geen opname bij.
import { clamp, lerp } from '../kern/core.js';
import { regels } from '../kern/spelregels.js';

/** cil = tijdstippen van ontsteking binnen één cyclus (0..1), bank = welke uitlaat, slag = 4- of 2-takt, L = uitlaatlengte in meters, demp = hoe dof, plof = kans op knallen bij gas los, tik = kleppen of diesel, turbo = fluit, volt = elektrisch */
const rij = n => Array.from({ length: n }, (_, i) => i / n),
  nul = n => Array(n).fill(0);
const M = {
  vier: {
    cil: rij(4),
    bank: nul(4),
    L: [1.5],
    stat: 820,
    rood: 6300,
    demp: 0.34,
    ruis: 0.5,
    tik: 0.16,
    plof: 0,
    turbo: 0.15,
    luid: 0.9,
  },
  klein: {
    cil: [0, 0.33, 0.67],
    bank: nul(3),
    L: [1.25],
    stat: 880,
    rood: 6000,
    demp: 0.36,
    ruis: 0.45,
    tik: 0.2,
    plof: 0,
    turbo: 0.1,
    luid: 0.85,
  },
  sport: {
    cil: rij(4),
    bank: nul(4),
    L: [1.05],
    stat: 900,
    rood: 7000,
    demp: 0.62,
    ruis: 0.75,
    tik: 0.12,
    plof: 0.75,
    turbo: 0.55,
    luid: 1,
  },
  zes: {
    cil: rij(6),
    bank: [0, 1, 0, 1, 0, 1],
    L: [1.3, 1.42],
    stat: 760,
    rood: 6600,
    demp: 0.52,
    ruis: 0.55,
    tik: 0.1,
    plof: 0.45,
    turbo: 0.3,
    luid: 1,
  },
  v8: {
    cil: rij(8),
    bank: [0, 1, 1, 0, 1, 0, 0, 1],
    ongelijk: [1.1, 0.8, 0.62, 1.12, 0.7, 1.02, 0.86, 0.66],
    L: [1.9, 2.12],
    stat: 690,
    rood: 5800,
    demp: 0.66,
    ruis: 0.6,
    tik: 0.12,
    plof: 0.6,
    turbo: 0,
    luid: 1.15,
  },
  boxer: {
    cil: [0, 0.235, 0.5, 0.735],
    bank: [0, 0, 1, 1],
    ongelijk: [1, 0.8, 0.95, 0.84],
    L: [0.8, 0.92],
    stat: 860,
    rood: 4400,
    demp: 0.5,
    ruis: 0.7,
    tik: 0.42,
    plof: 0.25,
    turbo: 0,
    luid: 0.95,
  },
  een: {
    cil: [0],
    bank: [0],
    L: [0.6],
    stat: 950,
    rood: 5600,
    demp: 0.55,
    ruis: 0.4,
    tik: 0.3,
    plof: 0.1,
    turbo: 0,
    luid: 0.8,
  },
  diesel: {
    cil: rij(4),
    bank: nul(4),
    L: [1.9],
    stat: 780,
    rood: 4300,
    demp: 0.3,
    ruis: 0.45,
    tik: 0.75,
    plof: 0,
    turbo: 0.5,
    luid: 0.95,
  },
  zwaar: {
    cil: rij(6),
    bank: nul(6),
    ongelijk: [1, 0.93, 1.05, 0.9, 1, 0.95],
    L: [3.1],
    stat: 560,
    rood: 2300,
    demp: 0.3,
    ruis: 0.55,
    tik: 0.85,
    plof: 0,
    turbo: 0.8,
    luid: 1.2,
  },
  twee: {
    cil: [0, 0.375],
    bank: [0, 0],
    L: [0.85],
    stat: 1150,
    rood: 9200,
    demp: 0.6,
    ruis: 0.6,
    tik: 0.2,
    plof: 0.5,
    turbo: 0,
    luid: 0.95,
  },
  kart: {
    cil: [0],
    bank: [0],
    L: [0.5],
    stat: 1900,
    rood: 9800,
    demp: 0.7,
    ruis: 0.5,
    tik: 0.15,
    plof: 0.35,
    turbo: 0,
    slag: 2,
    luid: 0.8,
  },
  stroom: {
    volt: 1,
    cil: [0],
    bank: [0],
    L: [1],
    stat: 0,
    rood: 12000,
    demp: 0.3,
    ruis: 0,
    tik: 0,
    plof: 0,
    turbo: 0,
    luid: 0.7,
  },
};
const WIE = {
  c3: 'klein',
  micra: 'klein',
  leon: 'vier',
  a2: 'klein',
  mini: 'sport',
  mini21: 'sport',
  gran: 'vier',
  prius: 'stroom',
  tesla: 'stroom',
  etron: 'stroom',
  merc: 'zes',
  tt: 'sport',
  patrol: 'zes',
  sprinter: 'diesel',
  t221: 'boxer',
  t2: 'boxer',
  isetta: 'een',
  mustang: 'v8',
  motor: 'twee',
  bus: 'zwaar',
  hgv: 'zwaar',
  brand: 'zwaar',
  cola: 'zwaar',
};
const soortMotor = t => M[WIE[t]] || M.vier;

/** draait in de geluidsdraad, dus mag niets van buiten gebruiken */
const KERN = `registerProcessor('ng-motor', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'toeren', defaultValue: 0 }, { name: 'gas', defaultValue: 0 }, { name: 'aan', defaultValue: 0 }, { name: 'binnen', defaultValue: 0 }]; }
  constructor() { super(); this.f = 0; this.z = [new Float32Array(2048), new Float32Array(2048)]; this.i = 0; this.v = [0, 0]; this.lp = 0; this.lp2 = 0; this.dc = 0; this.dx = 0; this.r1 = 0; this.r2 = 0; this.kn = 0; this.kt = 0; this.tk = 0; this.gg = 0; this.w = [0, 0, 0, 0]; this.tu = 0; this.tf = 0; this.sp = []; this.js = []; this.nj = []; this.fo = []; this.b1 = 0; this.b2 = 0; this.vg = 0; this.m = null; this.port.onmessage = e => { this.m = e.data; this.sp = e.data.cil.map(() => 1); this.js = e.data.cil.map(() => 0); this.nj = e.data.cil.map(() => 0); this.fo = [[430, .985, .34], [1150, .975, .26], [2500, .955, .20]].map(([f, d, v], i) => ({ a: 2 * d * Math.cos(2 * Math.PI * f / (.75 + .35 * e.data.L[0]) / sampleRate), b: -d * d, v: v * (1 - d) * 2 * Math.sin(2 * Math.PI * f / (.75 + .35 * e.data.L[0]) / sampleRate) * 1.6, x: 0, y: 0 })); }; }
  process(_, uit, P) {
    const o = uit[0][0], m = this.m; if (!m) return true; const sr = sampleRate, rpm = P.toeren[0], doel = P.gas[0], aan = P.aan[0], bin = P.binnen[0]; if (aan < .0005 && this.vg < .0005) { o.fill(0); return true; }
    const T2 = Math.PI * 2, n = m.cil.length, h = Math.max(0, Math.min(1, (rpm - m.stat) / (m.rood - m.stat)));
    if (m.volt) { // elektromotor: een paar hoge ordes, tandwielgezoem en de omvormer
      for (let i = 0; i < o.length; i++) { this.gg += (doel - this.gg) * .0004; this.vg += (aan - this.vg) * .0008; const g = this.gg, b = rpm / 60; const W = this.w; W[0] = (W[0] + b * 6 / sr) % 1; W[1] = (W[1] + b * 9.03 / sr) % 1; W[2] = (W[2] + b * 24 / sr) % 1; W[3] = (W[3] + (1150 + b * 11) / sr) % 1; const l = Math.abs(g); this.r1 += (Math.random() * 2 - 1 - this.r1) * .08; this.r2 += (Math.random() * 2 - 1 - this.r2) * (.02 + .10 * h); const tr = 1 + .25 * this.r1 * 6; o[i] = this.vg * m.luid * Math.min(1, rpm / 900) * ((.022 + .050 * l) * Math.sin(T2 * W[0]) * tr + (.014 + .036 * l) * Math.sin(T2 * W[1]) * tr + (.004 + .012 * l) * Math.sin(T2 * W[2]) * tr * (1 - bin * .5) + .007 * l * (1 - h) * Math.sin(T2 * W[3]) + this.r2 * (.12 + .25 * l) * (.3 + h)); } return true; }
    const cyc = rpm / 60 / (m.slag === 2 ? 1 : 2) / sr, br = m.slag === 2 ? .42 : Math.min(.30, 1.15 / n + .05), D = m.L.map(L => Math.min(2000, L * 2 / 460 * sr));
    for (let i = 0; i < o.length; i++) {
      this.gg += (doel - this.gg) * .0012; this.vg += (aan - this.vg) * .0008; const g = this.gg, wit = Math.random() * 2 - 1; let f0 = this.f; this.f += cyc; if (this.f >= 1) this.f -= 1; const A = [0, 0]; let kr = 0;
      for (let k = 0; k < n; k++) { const c0 = m.cil[k] + this.js[k]; let q = this.f - c0; if (q < 0) q += 1; let p0 = f0 - c0; if (p0 < 0) p0 += 1;
        if (q < p0) { this.sp[k] = (m.ongelijk ? m.ongelijk[k] : 1) * (.86 + Math.random() * .28); this.nj[k] = (Math.random() - .5) * .022 / n; this.tk = 1; if (m.plof && g < .08 && h > .38 && Math.random() < m.plof * .16 * h) { this.kn = .8 + Math.random() * .9; this.kt = 0; } }
        if (q > .5 && q < .6) this.js[k] = this.nj[k]; if (q < br) { const x = q / br, s = Math.sin(Math.PI * Math.pow(x, .62 - .24 * g)); A[m.bank[k]] += this.sp[k] * s * (1 - x * .7) * (.50 + .50 * g); kr += s * (.35 + .65 * g); } }
      this.tk *= .9965; this.r1 += (wit - this.r1) * .35; this.r2 += (this.r1 - this.r2) * .06; const ruis = this.r1 - this.r2;
      if (this.kn > .01) { this.kt++; A[0] += this.kn * (this.kt < 60 ? 1.6 : ruis * 1.6); this.kn *= .9972; }
      let s = 0; for (let b = 0; b < D.length; b++) { const z = this.z[b]; let r = this.i - D[b]; if (r < 0) r += 2048; const j = r | 0, t = r - j, e = z[j] * (1 - t) + z[(j + 1) & 2047] * t; this.v[b] += (e - this.v[b]) * (.30 + .28 * m.demp); const x = A[b] + ruis * .22 * A[b] * m.ruis - this.v[b] * .66; z[this.i] = x; s += x + e * .55; }
      this.i = (this.i + 1) & 2047; const y = s - this.dx + .9965 * this.dc; this.dx = s; this.dc = y;
      const dr = Math.tanh(y * (.75 + 1.2 * g * m.demp)), op = Math.min(.9, (.045 + .30 * m.demp * (.25 + .75 * g) + .10 * h) * (1 - .72 * bin)); this.lp += (dr - this.lp) * op; this.lp2 += (this.lp - this.lp2) * Math.min(.95, op * 1.9);
      let u = this.lp2 * (1.05 - .05 * g); u += ruis * kr * kr * .040 * m.ruis * g * (.35 + h) * (1 - bin * .4); let kl = 0; const x0 = dr + ruis * this.tk * m.tik * .8; for (const q of this.fo) { const y0 = q.a * q.x + q.b * q.y + x0 * q.v; q.y = q.x; q.x = y0; kl += y0; } u += kl * (.30 + .85 * g) * (.5 + m.demp) * (1 - bin * .55); u += ruis * this.tk * this.tk * .17 * m.tik * (1 - .45 * h) * (1 - .55 * bin);
      if (m.turbo) { this.tu += ((g * (.25 + h)) - this.tu) * .00006; this.tf = (this.tf + (1900 + 6200 * this.tu) / sr) % 1; u += Math.sin(T2 * this.tf) * .016 * m.turbo * this.tu * (1 - .5 * bin); }
      if (bin > .01) { this.b1 += (u - this.b1) * .018; u += this.b1 * 1.1 * bin; }
      o[i] = Math.tanh(u * 1.1) * this.vg * m.luid * .60; }
    return true; }
});`;

let ac,
  kn = null,
  uit,
  soort = null,
  toeren = 0,
  gas = 0,
  vorige = 0,
  start = 0,
  ooit = null;
/** klaarzetten; geeft pas geluid als de browser een geluidsdraad heeft (anders blijft het oude motorgeluid in audio.js gelden) */
export async function maakMotor(a, doel) {
  ac = a;
  if (!ac.audioWorklet) return false;
  try {
    const u = URL.createObjectURL(new Blob([KERN], { type: 'text/javascript' }));
    await ac.audioWorklet.addModule(u);
    URL.revokeObjectURL(u);
    kn = new AudioWorkletNode(ac, 'ng-motor', { numberOfInputs: 0, outputChannelCount: [1] });
    uit = ac.createGain();
    uit.gain.value = 1.5;
    kn.connect(uit).connect(doel);
    return true;
  } catch (e) {
    console.warn('motorgeluid', e.message);
    kn = null;
    return false;
  }
}
/** zegt of het berekende motorgeluid beschikbaar is */
export const heeftMotor = () => !!kn;
const zet = (n, v, t = 0.03) => kn.parameters.get(n).setTargetAtTime(v, ac.currentTime, t);
/** één keer per beeld: rijdt de speler een auto, dan het geluid daarbij */
export function stapMotor(dt, pl, sfx) {
  if (!kn) return;
  const c = pl.mode === 'car' && pl.car,
    eigen = regels.besturing?.motor,
    m = !c ? null : M[eigen] || soortMotor(c.type);
  if (c !== ooit) {
    ooit = c;
    if (c) {
      start = 0.001;
      toeren = 0;
      if (!m.volt && !eigen) sfx.start?.(m === M.zwaar || m === M.diesel);
    }
  }
  if (m && m !== soort) {
    soort = m;
    kn.port.postMessage(m);
  }
  if (!m) {
    zet('aan', 0, 0.12);
    return;
  }
  if (start) {
    start += dt;
    if (start > 0.62 || m.volt || eigen) start = 0;
  }
  const v = Math.abs(pl.v),
    thr = clamp(pl.thr || 0, 0, 1),
    nu = typeof pl.gear === 'number' ? pl.gear : 0;
  let r;
  if (m.volt) r = v * 250;
  else if (eigen) r = lerp(m.stat, m.rood, clamp(v / 30 + (v < 4 ? thr * 0.22 : 0) + (pl.nitroOn ? 0.1 : 0), 0, 1.06));
  else r = lerp(m.stat, m.rood, clamp(((pl.rpm || 0.18) - 0.18) / 0.82, 0, 1)) + (pl.nitroOn ? m.rood * 0.05 : 0);
  if (pl.fly && thr > 0.2 && !m.volt) r = Math.min(m.rood * 1.04, r + m.rood * 0.35);
  if ((pl.skid || 0) > 0.5 && thr > 0.5 && !m.volt) r = Math.min(m.rood, r * 1.12);
  if (nu !== vorige) {
    if (nu > vorige && vorige > 0) gas = -0.35;
    else if (nu && nu < vorige) toeren *= 1.12;
    vorige = nu;
  }
  const wil = start ? 0 : thr;
  gas = lerp(gas, wil, 1 - Math.exp(-dt * (wil > gas ? 9 : 14)));
  toeren = lerp(toeren, start ? m.stat * 0.35 : r, 1 - Math.exp(-dt * (m === M.zwaar ? 4.5 : r < toeren ? 7 : 10)));
  if (!m.volt && toeren >= m.rood * 0.985 && thr > 0.6) toeren *= 0.965 + Math.random() * 0.02;
  zet('toeren', toeren);
  zet('gas', clamp(gas, 0, 1));
  zet('binnen', pl.fp ? 1 : 0, 0.08);
  zet('aan', start ? 0 : 0.2 + 0.1 * clamp(gas, 0, 1) + 0.05 * clamp(v / 40, 0, 1), start ? 0.02 : 0.06);
}

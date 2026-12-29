// Het geluid van de tram: motor, tandwielen, wielen op de rails, bogen, deuren en bel. Alles met WebAudio gemaakt, zonder opnames.
// Overgenomen en aangepast uit Ratikka van Emilia (github.com/emiliarepo/ratikka: audio/index.ts en audio/voices.ts).
const eenheid = x => Math.max(0, Math.min(1, x)),
  stijg = (x, a, b) => {
    const u = eenheid((x - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
let c,
  K = null,
  vorig = null,
  voeg = 17,
  as = 0,
  belT = -9;
/** bouwt alle tramgeluiden met WebAudio en sluit ze op uitgang uit aan */
export function maakRail(ac, uit) {
  c = ac;
  const L = Math.ceil(c.sampleRate * 4.7),
    ruis = c.createBuffer(1, L, c.sampleRate),
    d = ruis.getChannelData(0);
  for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1;
  const doel = new WeakMap(),
    glij = (p, v, tau = 0.045) => {
      if (doel.get(p) === v) return;
      doel.set(p, v);
      p.setTargetAtTime(v, c.currentTime, tau);
    };
  const bus = (naar, pan = 0) => {
    const g = c.createGain(),
      f = c.createBiquadFilter(),
      p = c.createStereoPanner();
    f.frequency.value = 9000;
    f.Q.value = -0.5;
    p.pan.value = pan;
    g.connect(f).connect(p).connect(naar);
    return { in: g, af: f.frequency, pan: p.pan };
  };
  const bron = (naar, q, t, hz) => {
    const g = c.createGain();
    g.gain.value = 0;
    g.connect(naar);
    let s, p;
    if (q) {
      const f = c.createBiquadFilter();
      s = c.createBufferSource();
      f.type = 'bandpass';
      f.Q.value = q;
      s.buffer = ruis;
      s.loop = true;
      s.connect(f).connect(g);
      s.start(t, Math.random() * ruis.duration);
      p = f.frequency;
    } else {
      s = c.createOscillator();
      s.connect(g);
      s.start(t);
      p = s.frequency;
    }
    p.value = hz;
    s.onended = () => {
      s.disconnect();
      g.disconnect();
    };
    return { s, p, g: g.gain };
  };
  const laag = (b, q = 0) => {
    const { p, g } = bron(b.in, q, c.currentTime, 100);
    return (hz, v) => {
      glij(p, hz, 0.025);
      glij(g, v);
    };
  };
  const tik = (b, hz, v, duur, na = 0, q = 0, eind = hz, op = 0.004) => {
    if (v < 0.0001) return;
    const t = c.currentTime + na,
      { s, p, g } = bron(b.in, q, t, hz);
    p.setValueAtTime(hz, t);
    p.exponentialRampToValueAtTime(eind, t + duur * 0.7);
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(v, t + op);
    g.exponentialRampToValueAtTime(0.00001, t + duur);
    s.stop(t + duur);
  };
  const hoofd = c.createGain();
  hoofd.gain.value = 0;
  hoofd.connect(uit);
  const wagen = bus(hoofd),
    deur = bus(hoofd, 0.36),
    boog = bus(wagen.in);
  K = {
    glij,
    tik,
    hoofd,
    wagen,
    deur,
    boog,
    fan: laag(wagen, 0.75),
    vloer: laag(wagen, 1.7),
    rail: laag(wagen, 0.65),
    tand: laag(wagen),
    motor: laag(wagen),
    laag: laag(wagen),
    hoog: laag(wagen),
    flens: laag(boog, 24),
    ring: laag(boog),
    schuif: laag(deur, 1),
    servo: laag(deur),
  };
}
/** elk beeld. s = null of { zicht: 'cabine' | 'binnen' | 'buiten', v, trek, rem, bocht, deuren, afstand, nat, sneeuw, brug } */
export function stapRail(dt, s, tijd) {
  if (!K) return;
  const { glij, tik } = K;
  if (!s || s.afstand > 140) {
    glij(K.hoofd.gain, 0, 0.15);
    vorig = null;
    return;
  }
  glij(K.hoofd.gain, 1, 0.08);
  const cab = s.zicht === 'cabine',
    in_ = cab || s.zicht === 'binnen',
    dicht = 1 / (1 + (in_ ? 0 : s.afstand) / 8),
    v = Math.abs(s.v),
    rol = Math.sqrt(eenheid(v / 21)),
    gaat = stijg(v, 0, 0.85),
    kracht = Math.max(s.trek, s.rem * 0.82) * gaat,
    buig = stijg(Math.abs(s.bocht), 0.003, 0.036),
    tril = Math.sin(tijd * 4.3) * Math.sin(tijd * 2.8);
  glij(K.wagen.in.gain, in_ ? (cab ? 0.72 : 0.91) : dicht);
  glij(K.wagen.af, in_ ? (cab ? 2400 : 3200) : 850 + dicht * 11500);
  glij(K.deur.in.gain, in_ ? (cab ? 0.49 : 1) : dicht);
  glij(K.deur.af, in_ ? (cab ? 2000 : 6500) : 950 + dicht * 9600);
  glij(K.deur.pan, 0.36 * (s.kant || 1), 0.1);
  K.fan(185, in_ ? 0.104 : 0.044);
  K.vloer(77 + v * 3, rol * (s.brug ? 0.69 : 0.48));
  K.rail(375 + v * 36, rol * (0.115 + 0.016 * tril + 0.035 * buig));
  const wissel = stijg(v, 4.1, 6.4),
    terug = s.rem > 0.03;
  K.motor(38 + v * 12.6, kracht * 0.028);
  K.tand(89 + v * 36, (0.004 * rol + 0.011 * kracht) * (1 + 0.07 * tril));
  K.laag(395 + 74 * v + (terug ? -35 : 0), kracht * (1 - wissel) * 0.014);
  K.hoog(755 + v * 26 + (terug ? 43 : 0), kracht * wissel * 0.008);
  const schuur = buig * gaat * (0.65 + 0.35 * tril) * (1 - 0.44 * s.nat);
  glij(K.boog.pan, -0.37 * Math.sign(s.bocht), 0.18);
  K.flens(2010 + 65 * tril, schuur * 0.19);
  K.ring(1255 + 9 * tril + 2 * v, schuur * 0.01);
  const o = s.deuren,
    r = vorig ? Math.sign(o - vorig.o) : 0,
    reis = Math.sin(Math.PI * o);
  K.schuif(620 + reis * 355, r ? 0.115 : 0);
  K.servo(184 + 113 * reis, r ? 0.013 : 0);
  if (r && r !== vorig.r)
    for (const na of r > 0 ? [0, 0.15] : [0, 0.23, 0.46]) {
      const n = r > 0 ? (na ? 988 : 740) : 1120;
      tik(K.deur, n, 0.046, 0.42, na, 0, n, 0.012);
      tik(K.deur, n * 2, 0.009, 0.18, na);
    }
  if (r && (o === 0 || o === 1)) {
    tik(K.deur, 155, 0.072, 0.22, 0, 0, 73);
    tik(K.deur, 950, 0.19, 0.13, 0.012, 0.75);
  }
  vorig = { o, r };
  voeg -= v * dt;
  if (voeg <= 0) {
    tik(K.wagen, 129, 0.064 * rol, 0.24, 0, 0, 78);
    tik(K.wagen, 1370, 0.23 * rol, 0.115, 0, 1.3);
    voeg = as++ % 2 ? 31 + Math.random() * 48 : 1.85;
  }
}
/** de trambel */
export function railBel(v = 1) {
  if (!K || c.currentTime - belT < 0.28) return false;
  belT = c.currentTime;
  const b = K.wagen;
  K.tik(b, 2600, 0.13 * v, 0.067, 0, 1);
  for (const [hz, l, t] of [
    [712, 0.097, 2.4],
    [716, 0.051, 1.9],
    [1093, 0.061, 1.52],
    [1851, 0.042, 0.85],
    [2834, 0.021, 0.51],
    [4176, 0.011, 0.23],
  ])
    K.tik(b, hz, l * v, t);
  return true;
}
/** zand dat voor de wielen valt */
export const railZand = () => {
  if (!K) return;
  K.tik(K.wagen, 4200, 0.5, 2.2, 0, 0.6, 3300, 0.06);
  K.tik(K.wagen, 1900, 0.16, 1.8, 0.05, 0.8, 1500, 0.1);
};

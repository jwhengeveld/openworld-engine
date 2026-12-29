// De omgeving klinkt mee: meet een paar keer per seconde de muren rond de speler en stelt daarop echo, galm en de demping van de straat af.
import { G, clamp, rayWalls, overdekt, inGarage, plafond, deck } from '../kern/core.js';
import { inside } from '../wereld/shops.js';
import { DUUR, DROOG, LIJNEN, klankVan, leesRuimte, nieuweLijn, schuif, straal } from './ruimte.js';

/** aan = false zet alles droog en stopt het meten; de rest is om uit te lezen: ruimte, klank en wat de laatste metingen kostten (ms) */
export const omgeving = { aan: true, ruimte: null, klank: DROOG(), kost: 0, rondes: 0 };
const OOR = 1.7; // m boven de voeten: over heggen en lage muurtjes heen

/** galmbak: ruis die uitdooft, naar het eind toe doffer */
function galmbak(ac, duur, kanalen, dof) {
  const n = (ac.sampleRate * duur * 1.1) | 0,
    b = ac.createBuffer(kanalen, n, ac.sampleRate),
    in0 = ac.sampleRate * 0.006;
  for (let c = 0; c < kanalen; c++) {
    const d = b.getChannelData(c);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        k = dof + (0.92 - dof) * u;
      l += (Math.random() * 2 - 1 - l) * (1 - k);
      d[i] = l * Math.exp((-6.9 * i) / (ac.sampleRate * duur)) * Math.min(1, i / in0) * Math.min(1, (1 - u) * 12);
    }
  }
  return b;
}

/**
 * Bouwt alle knooppunten één keer: van bron door echolijnen en galmbakken naar uit. licht = telefoon: één korte galmbak met één kanaal.
 * Geeft { zet(klank, opt) }: opt.draai = kijkrichting, opt.dt = tijd sinds de vorige keer, opt.zend = hoeveel erin gaat, opt.galm = false laat de galm weg.
 */
export function bouwOmgeving(ac, bron, uit, licht = false) {
  const zend = ac.createGain(),
    hoog = ac.createBiquadFilter(),
    nu = {};
  hoog.type = 'highpass';
  hoog.frequency.value = 160;
  /* één kanaal erin: dat halveert het werk van de galm; links en rechts ontstaan pas in de echo's en de galmbak */
  zend.channelCount = 1;
  zend.channelCountMode = 'explicit';
  zend.connect(hoog);
  const L = Array.from({ length: licht ? LIJNEN - 1 : LIJNEN }, () => {
    const d = ac.createDelay(0.5),
      f = ac.createBiquadFilter(),
      g = ac.createGain(),
      p = ac.createStereoPanner?.();
    f.type = 'lowpass';
    f.Q.value = -3;
    g.gain.value = 0;
    d.channelCount = 1;
    d.channelCountMode = 'explicit';
    hoog.connect(d).connect(f).connect(g);
    if (p) g.connect(p).connect(uit);
    else g.connect(uit);
    return { d, f, g, p, s: nieuweLijn() };
  });
  const bak = (naam, duur, kanalen, dof) => {
    const g = ac.createGain(),
      k = ac.createConvolver();
    g.gain.value = 0;
    k.buffer = galmbak(ac, duur, kanalen, dof);
    g.connect(k).connect(uit);
    return { naam, g, vast: false, stil: 9 };
  };
  const B = licht
    ? [bak('licht', 0.8, 1, 0.5)]
    : [bak('kort', DUUR.kort, 2, 0.45), bak('lang', DUUR.lang, 2, 0.55), bak('kamer', DUUR.kamer, 2, 0.6)];
  let vast = false,
    rust = 9;
  /* alleen een opdracht aan de geluidskaart als er echt iets verandert */
  const naar = (sleutel, p, v, tau, marge = 0.002) => {
    if (Math.abs((nu[sleutel] ?? 1e9) - v) <= marge) return;
    nu[sleutel] = v;
    p.setTargetAtTime(v, ac.currentTime, tau);
  };
  const zet = (K, { draai = 0, dt = 0.05, zend: sterk = 1, galm = true } = {}) => {
    const rx = Math.cos(draai),
      rz = -Math.sin(draai);
    let nat = 0;
    L.forEach((q, i) => {
      const w = K.lijnen[i],
        s = schuif(q.s, w, dt);
      nat += s.g + w.g;
      if (s.spring) {
        q.d.delayTime.cancelScheduledValues(ac.currentTime);
        q.d.delayTime.setValueAtTime((nu['t' + i] = s.t), ac.currentTime);
      } else naar('t' + i, q.d.delayTime, s.t, 0.06, 0.0002);
      naar('g' + i, q.g.gain, s.g, s.g ? 0.12 : 0.035);
      if (!s.g) return;
      naar('f' + i, q.f.frequency, w.lpf, 0.15, 60);
      /* noord (0,-1), oost (1,0), zuid (0,1), west (-1,0) ten opzichte van rechts */
      if (q.p)
        naar('p' + i, q.p.pan, i > 3 ? 0 : clamp((i % 2 ? (2 - i) * rx : (i - 1) * rz) * 0.8, -1, 1), 0.08, 0.02);
    });
    for (const b of B) {
      const v = galm ? (b.naam === 'licht' ? (K.galm.kort + K.galm.lang + K.galm.kamer) * 0.8 : K.galm[b.naam]) : 0;
      nat += v;
      naar(b.naam, b.g.gain, v, 0.25);
      /* een galmbak zonder toevoer kost niets: na het uitglijden los */
      b.stil = v ? 0 : b.stil + dt;
      if (v && !b.vast) hoog.connect(b.g);
      else if (b.vast && b.stil > 2) hoog.disconnect(b.g);
      b.vast = v ? true : b.vast && b.stil <= 2;
    }
    naar('zend', zend.gain, sterk, 0.15);
    rust = nat ? 0 : rust + dt;
    if (nat && !vast) bron.connect(zend);
    else if (vast && rust > 2) bron.disconnect(zend);
    vast = nat ? true : vast && rust <= 2;
  };
  return { zet, lijnen: L, bakken: B, loopt: () => vast };
}

/** binnen staat een losse kamer hoog boven de stad: voor een bron op straat (hoogte y) luister je dan bij de pui. Buiten en voor bronnen in de kamer: null */
export const straatOor = y => (inside.on && G.portalEye && G.eye.y - y > 50 ? G.portalEye : null);

// ---------- in het spel
let ac = null,
  O = null,
  muren = null, // filters tussen de straat en de luisteraar
  afst = null,
  VER = 60,
  i = 0,
  tel = 0,
  rust = 0,
  klok = 0,
  lx = 1e9,
  lz = 0,
  ly = 0,
  lb = null;
/** sluit de omgevingsklank aan; straat en lucht: [filter, sterkte] van de buitengeluiden */
export function maakOmgeving(ctx, wereld, uit, straat, lucht) {
  ac = ctx;
  O = bouwOmgeving(ctx, wereld, uit, !!G.mobile);
  muren = [straat, lucht];
  afst = new Float32Array(G.mobile ? 8 : 24).fill(1e4);
  VER = G.mobile ? 40 : 60;
}
function rondeKlaar(pl) {
  const y = pl.y + 0.3,
    kamer = inside.on ? Math.max(12, (inside.W || 6) * (inside.D || 6)) : 0;
  let n = 0;
  if (!kamer) for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) if (overdekt(pl.x + a, pl.z + b, y)) n++; // prettier-ignore
  const garage = !kamer && inGarage(pl.x, pl.z, y),
    p = n ? plafond(pl.x, pl.z, y) : null,
    h = p ?? (n ? deck(pl.x, pl.z) : null);
  omgeving.ruimte = leesRuimte(afst, {
    ver: VER,
    dak: n / 5,
    dakhoogte: h === null ? 4 : h - pl.y - OOR,
    garage,
    hal: !garage && p !== null,
    binnen: kamer,
  });
  omgeving.klank = klankVan(omgeving.ruimte);
  omgeving.rondes++;
}
/** een paar stralen per beeld; na een hele ronde de nieuwe klank. Wie stilstaat wordt maar eens per twee seconden gemeten */
function meet(dt, pl) {
  rust += dt;
  if (i === 0) {
    const verzet = Math.abs(pl.x - lx) + Math.abs(pl.z - lz) + Math.abs(pl.y - ly) > 0.6 || lb !== inside.on;
    if (rust < (verzet ? 0.25 : 2)) return;
    rust = 0;
    lx = pl.x;
    lz = pl.z;
    ly = pl.y;
    lb = inside.on;
  }
  const t0 = performance.now(),
    n = afst.length;
  if (inside.on) i = n;
  else
    for (let k = G.mobile ? 1 : 2; k-- && i < n; i++) {
      const [dx, dz] = straal(i, n),
        y = pl.y + OOR;
      afst[i] = rayWalls(pl.x, y, pl.z, pl.x + dx * VER, y, pl.z + dz * VER) * VER;
    }
  if (i >= n) {
    i = 0;
    rondeKlaar(pl);
  }
  omgeving.kost += (performance.now() - t0 - omgeving.kost) * 0.05;
}
/** elk beeld vanuit updateAudio */
export function stapOmgeving(dt, pl) {
  if (!O || ac.state !== 'running' || G.set.vol < 0.01) return;
  if (omgeving.aan) {
    if (!G.mobile || ++tel % 3 === 0) meet(G.mobile ? dt * 3 : dt, pl);
  } else omgeving.klank = DROOG();
  if ((klok += dt) < (G.mobile ? 0.1 : 0.05)) return;
  const K = omgeving.klank;
  O.zet(K, {
    draai: G.viewYaw ?? pl.yaw ?? 0,
    dt: klok,
    zend: pl.mode === 'car' && pl.fp ? 0.45 : 1,
    galm: !(G.mobile && G.zuinig > 1),
  });
  klok = 0;
  for (const m of muren)
    if (m.nu !== K.straat.g) {
      m.nu = K.straat.g;
      m[0].frequency.setTargetAtTime(K.straat.lpf, ac.currentTime, 0.12);
      m[1].gain.setTargetAtTime(K.straat.g, ac.currentTime, 0.12);
    }
}

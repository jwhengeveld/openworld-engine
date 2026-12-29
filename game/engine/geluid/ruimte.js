// Rekenwerk voor de omgevingsklank: van afstanden tot de muren naar echo's en galm. Kent geen browser en geen stad, dus los te toetsen.
const SNELHEID = 343, // m/s
  klem = (v, a, b) => (v > a ? (v < b ? v : b) : a); // geeft bij NaN de ondergrens
/** grenzen waar de klank nooit buiten komt; lijnen en galm zijn de som van alle sterktes samen */
export const GRENS = { tMin: 0.012, tMax: 0.36, lijnen: 0.5, galm: 0.5 };
/** nagalmtijd (s) van de drie galmbakken */
export const DUUR = { kort: 0.6, lang: 2.2, kamer: 0.32 };
/** zoveel echolijnen: noord, oost, zuid, west en het dak */
export const LIJNEN = 5;

/** richting (dx, dz) van straal i van n; in vier gelijke kwarten rond noord, oost, zuid en west */
export function straal(i, n) {
  const a = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 4;
  return [Math.sin(a), -Math.cos(a)];
}

/**
 * Vat een ronde stralen samen. afst[i] = afstand tot de muur in meters, ver of meer = niets geraakt.
 * opt: ver = bereik, dak = deel overdekt 0..1, dakhoogte = meters boven het oor, garage/hal = soort dak, binnen = vloeroppervlak van de kamer in m² (0 = buiten)
 */
export function leesRuimte(afst, { ver = 60, dak = 0, dakhoogte = 4, garage = false, hal = false, binnen = 0 } = {}) {
  const n = afst.length,
    per = n / 4,
    zij = [];
  const meter = i => {
    const a = afst[(i + n) % n];
    return Number.isFinite(a) ? klem(a, 0, ver) : ver;
  };
  let raak = 0,
    som = 0;
  for (let k = 0; k < 4; k++) {
    let d = ver,
      m = 0;
    for (let i = k * per; i < (k + 1) * per; i++) {
      const a = meter(i);
      if (a >= ver) continue;
      m++;
      som += a;
      if (a < d) d = a;
    }
    raak += m;
    /* loopt de muur voorbij de rand van dit kwart nog dichterbij, dan kaatst hij daar en niet hier: geen eigen echo */
    const elders = Math.min(meter(k * per - 1), meter((k + 1) * per)) < d * 0.97;
    zij.push({ d, deel: m / per, echo: m > 0 && !elders });
  }
  const open = 1 - raak / n,
    gem = raak ? som / raak : ver,
    breed = (a, b) => (a.echo && b.echo ? a.d + b.d : 99),
    smal = Math.min(breed(zij[0], zij[2]), breed(zij[1], zij[3]));
  dak = klem(dak, 0, 1);
  const soort =
    binnen > 0
      ? 'kamer'
      : dak > 0.5
        ? garage
          ? 'garage'
          : hal
            ? 'hal'
            : 'viaduct'
        : open > 0.72
          ? 'veld'
          : smal < 7 && open < 0.5
            ? 'steeg'
            : gem > 24
              ? 'plein'
              : 'straat';
  return {
    soort,
    open,
    gem,
    zij,
    dak,
    dakhoogte: klem(dakhoogte, 0.5, 30),
    garage,
    hal,
    binnen: klem(binnen, 0, 4000),
  };
}

/** maakt alle sterktes samen hooguit max */
function begrens(o, max) {
  let s = 0;
  for (const k in o) s += o[k].g ?? o[k];
  if (s <= max) return;
  const f = max / s;
  for (const k in o)
    if (o[k].g === undefined) o[k] *= f;
    else o[k].g *= f;
}

/** droog: geen echo, geen galm, de straat helder */
export const DROOG = () => ({
  lijnen: Array.from({ length: LIJNEN }, () => ({ t: GRENS.tMin, g: 0, lpf: 5000 })),
  galm: { kort: 0, lang: 0, kamer: 0 },
  duur: 0,
  straat: { lpf: 18000, g: 1 },
});

/** van gemeten ruimte (leesRuimte) naar echolijnen, galm en demping van de straat */
export function klankVan(r) {
  const K = DROOG(),
    G = K.galm;
  if (r.binnen > 0) {
    // tussen vier muren zijn losse echo's te kort om te horen: alleen de galm van de kamer, en de straat dof erachter
    G.kamer = 0.16 + 0.16 * klem(r.binnen / 140, 0, 1);
    K.straat = { lpf: 620, g: 0.45 };
  } else {
    const lijn = (L, d, sterk) => {
      L.t = klem((2 * d) / SNELHEID, GRENS.tMin, GRENS.tMax);
      L.g = klem((sterk * klem(d / 2.5, 0.25, 1)) / (1 + d / 14), 0, 0.3);
      if (L.g < 0.012) L.g = 0;
      L.lpf = klem(5600 / (1 + d / 45), 900, 5600);
    };
    r.zij.forEach((z, k) => lijn(K.lijnen[k], z.d, z.echo ? 0.3 * Math.sqrt(z.deel) : 0));
    if (r.dak > 0) lijn(K.lijnen[4], r.dakhoogte, 0.26 * r.dak);
    const dicht = klem(1 - r.open, 0, 1);
    G.kort = (0.42 * dicht ** 1.3 * (1 - r.dak * 0.5) * 14) / (14 + r.gem);
    G.lang =
      r.dak * (r.hal ? 0.14 : r.garage ? 0.4 : 0.24 + 0.14 * dicht) + 0.05 * dicht * klem((r.gem - 18) / 20, 0, 1);
    if (G.kort < 0.02) G.kort = 0;
    if (G.lang < 0.01) G.lang = 0;
  }
  begrens(K.lijnen, GRENS.lijnen);
  begrens(G, GRENS.galm);
  const s = G.kort + G.lang + G.kamer;
  K.duur = s ? (G.kort * DUUR.kort + G.lang * DUUR.lang + G.kamer * DUUR.kamer) / s : 0;
  return K;
}

const SPRONG = 0.012, // s: een muur die meer dan zo'n twee meter verspringt
  WACHT = 0.2, // s: zo lang is de lijn stil voordat hij verspringt
  LOOP = 0.05; // hooguit 5 procent toonverschil terwijl een echo meeschuift
/** nieuwe echolijn in rust */
export const nieuweLijn = () => ({ t: GRENS.tMin, g: 0, wacht: 0, stil: 1, spring: false });
/** schuift lijn l rustig naar wens w; bij een grote sprong eerst zacht, dan verzetten (spring = true), dan weer aan */
export function schuif(l, w, dt) {
  l.spring = false;
  dt = klem(dt, 0, 0.25);
  if (l.wacht > 0) {
    l.wacht -= dt;
    l.g = 0;
    if (l.wacht > 0) return l;
    l.wacht = 0;
    l.stil = WACHT;
  }
  if (!(w.g > 0)) {
    l.g = 0;
    l.stil += dt;
    return l;
  }
  const v = klem(w.t, GRENS.tMin, GRENS.tMax) - l.t;
  if (Math.abs(v) > SPRONG) {
    if (l.stil < WACHT) {
      l.wacht = WACHT;
      l.g = 0;
      return l;
    }
    l.t += v;
    l.spring = true;
  } else l.t += klem(v, -LOOP * dt, LOOP * dt);
  l.t = klem(l.t, GRENS.tMin, GRENS.tMax);
  l.g = klem(w.g, 0, 0.3);
  l.stil = 0;
  return l;
}

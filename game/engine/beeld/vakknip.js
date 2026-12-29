// Een grote lijst driehoeken in vakken knippen, met per vak de grote onderdelen vooraan (zie afstand.js). Zonder three.js, zodat ook de hulpdraden (tegelwerk.js) het kunnen.
/** maat van een vak in meters, en in hoeveel groottes de onderdelen verdeeld worden */
export const VAK = 40,
  SOORTEN = 12;
/** maat van een onderdeel in stappen van een factor twee: 0 = 32 m en groter, 11 = een centimeter of twee */
const soort = d => Math.max(0, Math.min(SOORTEN - 1, 5 - Math.floor(Math.log2(d + 1e-6))));
/** de grootste maat in meters binnen soort s */
export const maat = s => 2 ** (6 - s);
/** Zoekt de driehoeken bij elkaar die samen een onderdeel zijn: een bouwer zet de hoekpunten van elk onderdeel achter elkaar, dus een driehoek met alleen nieuwe punten begint een nieuw onderdeel.
 *  I = driehoeken, p = hoekpunten met stap st vanaf of, vak = maat van een vak rond (cx, cz). Geeft per vak { I, b: [min, max], tot: hoeveel er te tekenen is tot en met elke grootte } */
export function vakknip(I, p, st, of, vak, cx, cz, grond) {
  const n = I.length,
    begin = [],
    sleutel = [],
    vakken = new Map();
  let hoogste = -1,
    s0 = 0,
    x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  const af = () => {
    const k = Math.round(((x0 + x1) / 2 - cx) / vak) * 4096 + Math.round(((z0 + z1) / 2 - cz) / vak);
    let v = vakken.get(k);
    if (!v) vakken.set(k, (v = { n: new Uint32Array(SOORTEN), b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }));
    const s = grond ? 0 : soort(Math.hypot(x1 - x0, y1 - y0, z1 - z0)),
      b = v.b;
    begin.push(s0);
    sleutel.push(v, s);
    if (x0 < b[0]) b[0] = x0;
    if (y0 < b[1]) b[1] = y0;
    if (z0 < b[2]) b[2] = z0;
    if (x1 > b[3]) b[3] = x1;
    if (y1 > b[4]) b[4] = y1;
    if (z1 > b[5]) b[5] = z1;
  };
  for (let i = 0; i < n; i += 3) {
    if (i && I[i] > hoogste && I[i + 1] > hoogste && I[i + 2] > hoogste) {
      af();
      s0 = i;
      x0 = y0 = z0 = 1e9;
      x1 = y1 = z1 = -1e9;
    }
    for (let k = 0; k < 3; k++) {
      const q = I[i + k];
      if (q > hoogste) hoogste = q;
      const o = q * st + of,
        x = p[o],
        y = p[o + 1],
        z = p[o + 2];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
  }
  af();
  begin.push(n);
  for (let i = 0; i < begin.length - 1; i++) sleutel[i * 2].n[sleutel[i * 2 + 1]] += begin[i + 1] - begin[i];
  for (const v of vakken.values()) {
    let t = 0;
    v.w = new Uint32Array(SOORTEN);
    v.tot = new Uint32Array(SOORTEN);
    for (let s = 0; s < SOORTEN; s++) {
      v.w[s] = t;
      t += v.n[s];
      v.tot[s] = t;
    }
    v.I = new I.constructor(t);
  }
  for (let i = 0; i < begin.length - 1; i++) {
    const v = sleutel[i * 2],
      s = sleutel[i * 2 + 1],
      d = I.subarray(begin[i], begin[i + 1]);
    v.I.set(d, v.w[s]);
    v.w[s] += d.length;
  }
  return [...vakken.values()].map(v => ({ I: v.I, b: v.b, tot: v.tot }));
}
/** middelpunt en straal om alle hoekpunten: [x, y, z, r] */
export function bol(p) {
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < p.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const v = p[i + k];
      if (v < b[k]) b[k] = v;
      if (v > b[k + 3]) b[k + 3] = v;
    }
  const x = (b[0] + b[3]) / 2,
    y = (b[1] + b[4]) / 2,
    z = (b[2] + b[5]) / 2;
  let r = 0;
  for (let i = 0; i < p.length; i += 3) {
    const d = (p[i] - x) ** 2 + (p[i + 1] - y) ** 2 + (p[i + 2] - z) ** 2;
    if (d > r) r = d;
  }
  return [x, y, z, Math.sqrt(r)];
}

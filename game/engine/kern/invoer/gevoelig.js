// Het gevoel van sticks en trekkers: dode zone, stuurcurve en draaisnelheid van het beeld. Alleen rekenwerk.
const klem = (x, a, b) => (x < a ? a : x > b ? b : x);

/** negeert kleine uitslag van een stick binnen dz (rondom, niet per as) en schaalt de rest; vlak voor de rand telt als vol
 *  (aangepast van depixeled-chris, MIT; zie licenties.txt bij 'bediening met een controller') */
export function radialDeadzone(x, y, dz = 0.12, rand = 0.95) {
  const mag = Math.hypot(x, y);
  if (!(mag > dz)) return { x: 0, y: 0 };
  const s = Math.min(1, (mag - dz) / (rand - dz)) / mag;
  return { x: x * s, y: y * s };
}
/** trekker: speling onderin weg, bovenin meteen vol */
export const trekker = (v, dz = 0.06) => (v > dz ? klem((v - dz) / (0.97 - dz), 0, 1) : 0);
/** maakt sturen rond het midden rustiger en bij volle uitslag even sterk; bij hoge snelheid (m/s) nog wat rustiger */
export function steerCurve(x, v = 0, gev = 1) {
  const k = klem((0.45 + klem(Math.abs(v) / 45, 0, 1) * 0.35) / klem(gev, 0.4, 2.5), 0, 0.95);
  return (1 - k) * x + k * x * x * x;
}
/** draaisnelheid van het beeld in radialen per tel bij stickuitslag (x, y); `vol` = hoe lang de stick al tegen de rand staat */
export function kijkTempo(x, y, vol = 0, gev = 1) {
  const m = Math.hypot(x, y);
  if (!m) return { x: 0, y: 0 };
  const k = Math.pow(m, 1.7) / m,
    extra = 1 + 0.75 * klem((vol - 0.22) / 0.45, 0, 1);
  return { x: x * k * 2.5 * extra * gev, y: y * k * 1.7 * gev };
}
/** een knop die alleen aan of uit kan, voelt als trekker rustiger als hij kort oploopt */
export const loopOp = (nu, doel, dt) => (doel > nu ? Math.min(doel, nu + dt / 0.16) : doel);

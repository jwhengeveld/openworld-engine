// Botsgeluiden in het spel: onthoudt waar je net tegenaan kwam en speelt de klap of het schuren erbij. De keuze staat in botskeuze.js.
import { G, ground, terrain, clamp } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { botsKeuze, botsStof, hardheid, schampt, maakRust, SCHUUR } from './botskeuze.js';
import { speel } from './klank.js';
import { sfx, burst } from './effecten.js';

const rust = maakRust();
let contact = null,
  tegen = -9,
  geschuurd = -9,
  hoogte = null;
const waarmee = () =>
  G.pl?.mode === 'bike' ? 'fiets' : G.pl?.mode === 'walk' ? 'voet' : TYPES[G.pl?.car?.type]?.big ? 'zwaar' : 'auto';

/** speelt de klap; v = snelheid dwars op het ding */
export function botsGeluid(stof, v, met = waarmee()) {
  const K = botsKeuze({ stof, v, waarmee: met });
  if (!K || !rust(G.time, hardheid(v, met))) return;
  G.botsKlank = { stof, v, waarmee: met, ...K };
  if (K.ritsel) return sfx.ritsel?.(K.ritsel);
  let gehoord = false;
  for (const l of K.lagen) gehoord = speel(l.naam, l.v, { p: l.p, dl: l.dl, wis: 0.09, min: 0.05 }) || gehoord;
  /* de opnamen zijn er nog niet: de berekende klap */ if (!gehoord) sfx.hit(clamp(v / 14, 0.1, 1));
}
function schuren(stof, vt) {
  const q = SCHUUR[stof];
  if (!q || G.time - geschuurd < 0.09) return;
  geschuurd = G.time;
  const v = clamp(vt / 14, 0.1, 1) * 0.22;
  G.schuurKlank = { stof, v };
  burst(q[0] * (0.85 + Math.random() * 0.3), 0.16, v, 'bandpass', q[1]);
}
/** een voertuig raakt iets: n = de richting van het ding af, vel = snelheid. Onthoudt het materiaal en laat schampen schuren */
export function botsContact(wat, n, vel) {
  contact = { stof: botsStof(wat), t: G.time };
  if (!n || !vel) return;
  const vn = vel.vx * n.x + vel.vz * n.z,
    vt = Math.abs(vel.vx * n.z - vel.vz * n.x);
  if (vn < 0.5 && schampt(vn, vt)) schuren(contact.stof, vt);
}
/** de klap van crash(): wat er net geraakt is, en anders een andere auto of tram */
export function botsKlap(v) {
  const stof = contact && G.time - contact.t < 0.05 ? contact.stof : 'metaal';
  contact = null;
  botsGeluid(stof, v);
}
/** te voet ergens tegenaan rennen: alleen bij het eerste raken. (dx, dz) = hoe ver je teruggeduwd bent */
export function botsTeVoet(wat, dx, dz, pl) {
  const nieuw = G.time - tegen > 0.3,
    d = Math.hypot(dx, dz);
  tegen = G.time;
  if (!nieuw || d < 1e-4) return;
  botsGeluid(botsStof(wat), -(pl.vx * dx + pl.vz * dz) / d, 'voet');
}
/** met de auto of fiets een stoeprand op of af: je hoort het, en het beeld en de controller geven een tik; per beeld vanuit audio.js */
export function stoeprand(pl) {
  if ((pl.mode !== 'car' && pl.mode !== 'bike') || pl.fly) return (hoogte = null);
  const g = ground(pl.x, pl.z, pl.y + 0.5),
    nu = g.deck ? null : g.h - terrain(pl.x, pl.z),
    stap = nu === null || hoogte === null ? 0 : nu - hoogte;
  hoogte = nu;
  const hard = Math.abs(stap);
  if (hard < 0.055 || hard > 0.3) return;
  const v = Math.abs(pl.v),
    k = Math.min(1, v / 22) * (stap > 0 ? 1 : 0.6); // eraf is zachter dan erop
  if (stap > 0) botsGeluid('stoep', v * 0.45);
  if (v < 2) return;
  G.rumble?.(0.25 + 0.4 * k, 0.2 + 0.25 * k, 90);
  G.shake?.(0.2 + 0.25 * k);
}

// De kinderen: eigen figuren (kindmodellen van de engine), rennen over het raster van het veld, worden moe en halen adem.
// Tekenen gaat via de haak 'figuren', zodat ze net als voorbijgangers opzij springen voor wat te hard aankomt.
import { G, clamp, angDiff, collide } from '../../engine/kern/core.js';
import { outfit, say } from '../../engine/leven/actors.js';
import { gebaar, figuren } from '../../engine/leven/mensen.js';
import { NAMEN, ROEP, kies } from './teksten.js';

const MODELLEN = ['mk01', 'fk01', 'mk02', 'fk02'],
  SHIRT = [
    [0.62, 0.05, 0.04],
    [0.04, 0.16, 0.55],
    [0.04, 0.34, 0.1],
    [0.8, 0.5, 0.02],
    [0.35, 0.06, 0.4],
    [0.02, 0.32, 0.36],
    [0.75, 0.75, 0.72],
  ];
export const SNEL = { loop: 1.7, ren: 4.6, sprint: 6.0 };

export function maakKinderen(n, veld, weg) {
  const namen = [...NAMEN].sort(() => Math.random() - 0.5),
    staan = [...weg],
    er = figuren();
  return Array.from({ length: n }, (_, i) => {
    const p = veld.los(staan, 5);
    staan.push(p);
    const model = MODELLEN.filter(m => er.includes(m)),
      h = {
        ...outfit(),
        rol: 'kind',
        fig: model[i % model.length],
        t1: [...SHIRT[i % SHIRT.length], 0.92],
        s: 1,
        x: p.x,
        z: p.z,
        y: veld.hoogte(p.x, p.z),
        h: Math.random() * 6.28,
        ph: Math.random() * 6,
        v: 0,
      };
    return {
      naam: namen[i],
      h,
      adem: 1,
      hijg: 0,
      pad: [],
      pi: 0,
      denk: Math.random() * 0.3,
      toestand: 'vrij',
      kleur: SHIRT[i % SHIRT.length],
      weg: 0,
      kijk: null,
      tempo: 0.94 + Math.random() * 0.1,
      praat: 0,
    };
  });
}
export const roep = (k, soort, kans = 1) => {
  if (Math.random() > kans || k.praat > G.time) return;
  k.praat = G.time + 3;
  say(k.h, typeof soort === 'string' && ROEP[soort] ? kies(ROEP[soort]) : soort);
};
export const zegt = (k, t, s) => {
  k.praat = G.time + (s || 2.5);
  say(k.h, t, s);
};
export const doe = (k, n) => gebaar(k.h, n);
export const zet = (k, p, veld) => {
  k.h.x = p.x;
  k.h.z = p.z;
  k.h.y = veld.hoogte(p.x, p.z);
  k.pad = [];
  k.pi = 0;
  k.h.v = 0;
};
export const ga = (k, pad) => {
  k.pad = pad;
  k.pi = 0;
};
export const aangekomen = k => k.pi >= k.pad.length;
export const afst = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** een stap langs de route; wil = gewenste snelheid. Wie leeg is moet even op adem komen */
export function stapKind(k, dt, wil, veld, anderen) {
  const h = k.h;
  let doel = k.pad[k.pi];
  while (doel && Math.hypot(doel.x - h.x, doel.z - h.z) < (k.pi === k.pad.length - 1 ? 0.25 : 0.6))
    doel = k.pad[++k.pi];
  if (k.hijg > 0) {
    k.hijg -= dt;
    wil = Math.min(wil, 0.9);
  }
  if (wil > SNEL.ren + 0.2) k.adem -= dt / 6.5;
  else if (wil > 3) k.adem -= dt / 22;
  else k.adem += dt / (wil < 0.5 ? 3 : 6);
  k.adem = clamp(k.adem, 0, 1);
  if (k.adem <= 0 && k.hijg <= 0) {
    k.hijg = 2.6;
    roep(k, 'moe', 0.7);
  }
  if (k.adem < 0.25) wil = Math.min(wil, SNEL.ren);
  if (!doel) wil = 0;
  h.v += clamp(wil * k.tempo - h.v, -14 * dt, 9 * dt);
  if (doel) {
    let dx = doel.x - h.x,
      dz = doel.z - h.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    for (const o of anderen) {
      if (o === h) continue;
      const ex = h.x - o.x,
        ez = h.z - o.z,
        d = Math.hypot(ex, ez);
      if (d < 1 && d > 0.01) {
        dx += (ex / d) * (1 - d) * 1.4;
        dz += (ez / d) * (1 - d) * 1.4;
      }
    }
    const m = Math.hypot(dx, dz) || 1,
      st = Math.min(h.v * dt, l);
    dx = (dx / m) * st;
    dz = (dz / m) * st;
    const x = h.x + dx,
      z = h.z + dz;
    if (veld.isVrij(x, z)) {
      h.x = x;
      h.z = z;
    } else if (veld.isVrij(x, h.z)) h.x = x;
    else if (veld.isVrij(h.x, z)) h.z = z;
    else if (!veld.isVrij(h.x, h.z)) {
      const p = veld.punt(veld.bij(h.x, h.z));
      h.x += clamp(p.x - h.x, -st, st);
      h.z += clamp(p.z - h.z, -st, st);
    } else k.pi++;
    collide(h, 0.26, h.y);
    if (h.v > 0.15) h.h += angDiff(h.h, Math.atan2(-dz, dx)) * Math.min(1, dt * 10);
  } else if (k.kijk !== null) h.h += angDiff(h.h, k.kijk) * Math.min(1, dt * 5);
  h.ph += h.v * dt * (h.v > 2.5 ? 2.9 : 4.1);
  const y = veld.hoogte(h.x, h.z);
  h.y += (y - h.y) * Math.min(1, dt * 12);
}

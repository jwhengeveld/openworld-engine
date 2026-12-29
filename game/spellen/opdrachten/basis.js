// Wat elke opdracht deelt: niveau, afronden, mislukken, het logboek en de gebeurtenis voor wie erop wil aansluiten.
import { STAD } from '../../engine/kern/stad.js';
import { G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { sfx } from '../../engine/geluid/audio.js';
import { game, stopJob, setWay, goTo } from '../game.js';
import { briefje, vraagWeg } from './beeld.js';

/** wat er bewaard wordt: hoe vaak je elke soort deed en het logboek */
export const stand = () => {
  const s = ((S.klus ||= {}).opd ||= {});
  s.n ||= {};
  s.log ||= [];
  return s;
};
export const niveau = id => 1 + Math.min(2, ((stand().n[id] || 0) / 2) | 0);

/** de gebeurtenis waar niveaus, prestaties en dagopdrachten op aansluiten */
export function gedaan(soort, id, punten) {
  try {
    window.dispatchEvent(new CustomEvent('ng-gedaan', { detail: { soort, id, punten, stad: STAD.id } }));
  } catch {}
}
export function noteer(id, naam, eur) {
  const s = stand();
  s.n[id] = (s.n[id] || 0) + 1;
  s.log.unshift([naam, eur, Date.now()]);
  s.log.length = Math.min(s.log.length, 40);
  save();
}
/** wie luistert na een geslaagde opdracht: de beheerder zet dan het vervolg klaar */
export const na = { klaar: null };

export function klaar(j, eur, zin) {
  eur = Math.max(5, Math.round((eur + (j.d.keten || 0) * 10) / 5) * 5);
  addMoney(eur);
  noteer(j.d.soort.id, j.d.soort.titel, eur);
  sfx.win?.();
  G.big?.('Gelukt', `${j.d.soort.titel}. € ${eur} erbij`, 'win');
  const soort = j.d.soort;
  vraagWeg();
  stopJob();
  setWay(null);
  gedaan(soort.id, `${soort.id}-${stand().n[soort.id]}`, eur);
  briefje(j.d.wie, zin, na.klaar?.(j.d) || '');
}
export function mislukt(j, zin) {
  sfx.bad?.();
  vraagWeg();
  const wie = j.d.wie;
  stopJob();
  setWay(null);
  briefje(wie, zin, 'Niets aan de hand. Vraag gerust nog een keer.');
}

// ---- kleine hulp voor de spelregels
export const dicht = (p, r) => Math.hypot(p.x - pl.x, p.z - pl.z) < r;
export const ver = p => Math.hypot(p.x - pl.x, p.z - pl.z);
/** sta (bijna) stil bij p: dan mag je iets doen */
export const bij = (p, r = 4) => dicht(p, r) && (pl.mode === 'walk' || Math.abs(pl.v) < 4);
/** een knop onderin; zonder toetsenbord tik je erop */
export const knop = (j, t, f) => {
  j.near = [t, f];
};
/** wijs de weg naar p, maar niet elk beeld opnieuw */
export function heen(p) {
  if (!p) {
    setWay(null);
    return;
  }
  const w = game.way;
  if (!w || Math.hypot(w.x - p.x, w.z - p.z) > 6) goTo(p.x, p.z, 1);
}
/** hoe wild je rijdt: versnellen, remmen en bochten samen, gedempt */
export function schok(j, dt) {
  const m = (j.m ||= { v: pl.v, h: pl.h, g: 0 });
  let dh = pl.h - m.h;
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  const g = Math.min(14, Math.hypot((pl.v - m.v) / Math.max(dt, 0.001), (pl.v * dh) / Math.max(dt, 0.001)));
  m.v = pl.v;
  m.h = pl.h;
  m.g += (g - m.g) * Math.min(1, dt * 6);
  return m.g;
}
export const tijd = t => `${(t / 60) | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

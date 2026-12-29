// Af en toe een klein bericht in de nieuwsbalk, ook als er niets gebeurt. Juist als er niets gebeurt.
import { G } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { game } from '../game.js';
import { actief } from '../praat/praat.js';
import { postNieuws } from '../extra/nieuws.js';
import { NIEUWS } from './teksten/nieuws.js';

let straks = 70,
  zak = [];
export function stapNieuwtjes() {
  if (G.time < straks) return;
  straks = G.time + 20;
  // niet tijdens een klus, een achtervolging of een rit
  if (!actief() || game.job || Math.abs(G.pl?.v || 0) > 12) return;
  if (!zak.length) zak = NIEUWS.slice();
  const t = zak.splice((Math.random() * zak.length) | 0, 1)[0];
  if (postNieuws(t.replaceAll('{stad}', STAD.naam))) straks = G.time + 150 + Math.random() * 120;
}

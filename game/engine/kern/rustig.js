// Rustig beeld: wat er tijdens het spelen in beeld mag komen. De speler kan het uitzetten bij de instellingen (G.set.kalm); dan komt alles weer langs.
// Een melding mag als hij antwoord geeft op iets wat je net deed, bij je opdracht of rit hoort, of als je hem echt moet weten. De rest staat in het logboek.
import { G } from './staat.js';

/** meldingen die altijd mogen: bewaren, bijwerken, spelers erbij, vastzitten */
const MOET = /^(bewaren|bijwerken|pak-|pad$|mode$|vast|baan|lek|verder|rand|fs$|pol$|reis|route)/,
  /** leuk om te weten, maar nooit de moeite om je voor te storen */
  SFEER = /^(sprong|jrec|rakel|drec|race$|groeidag|opdrach$|geheim-|vondst|praatvaart|dag$|buren|kabouters|park$)/,
  /** zoveel milliseconden na een knop hoort een melding bij wat je deed */
  NET = 1600,
  RUST = 3500;
let gedaan = -1e9,
  laatst = -1e9;
/** de speler doet iets: een knop, niet het lopen en sturen zelf */
export const daad = () => (gedaan = performance.now());
export const rustig = () => G.set?.kalm !== false;
const net = () => performance.now() - gedaan < NET;
/** is de speler met iets bezig: een ander spel dan vrij rondlopen, een opdracht of een rit? De spellen vullen G.bezigMet */
export const bezig = () => !!G.bezigMet?.() || G.pl?.mode === 'tram';
/** 0: niet tonen, 1: nu tonen, of hoeveel milliseconden wachten omdat er net al iets stond */
export function mag(sleutel = '') {
  if (!rustig() || G.startOpen || document.body.classList.contains('paused')) return 1;
  const t = performance.now();
  if (!MOET.test(sleutel) && !net() && (SFEER.test(sleutel) || !bezig())) return 0;
  const over = net() ? 0 : laatst + RUST - t;
  if (over > 0) return Math.max(2, over);
  laatst = t;
  return 1;
}
/** mag iemand op straat nu iets zeggen? Alleen wie dichtbij is als je net iets deed, of de speler zelf */
export function magPraten(wie) {
  if (!rustig() || wie === G.pl) return true;
  const p = G.pl;
  return !p || (performance.now() - gedaan < 7000 && Math.hypot(wie.x - p.x, wie.z - p.z) < 7);
}
// lopen, sturen en kijken zijn geen vraag om antwoord
const LOOP = /^(Key[WASD]|Arrow|Shift|Space|Control|Alt|Meta|Digit[1-3]$|Tab$)/;
addEventListener('keydown', e => !e.repeat && !LOOP.test(e.code) && daad(), true);
addEventListener('click', e => e.target?.closest?.('button') && daad(), true);
